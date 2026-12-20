import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import pg from 'pg'

test('PostgreSQL auth normalizes, rotates, expires and revokes sessions', async t => {
  const api = process.env.AUTH_TEST_URL ?? 'http://127.0.0.1:3001'
  const origin = process.env.AUTH_ORIGINS.split(',')[0].trim()
  const email = 'auth-' + randomUUID() + '@example.test'
  const password = 'test-password-for-this-run'
  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  t.after(async () => {
    try {
      await db.query('DELETE FROM session WHERE sess->>\'userId\' IN (SELECT id::text FROM "User" WHERE email = $1)', [email])
      await db.query('DELETE FROM "User" WHERE email = $1', [email])
    } finally {
      await db.end()
    }
  })
  const post = (path, body, cookie, requestOrigin = origin) => fetch(api + '/api/auth/' + path, {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  })
  const me = cookie => fetch(api + '/api/auth/me', { headers: { Cookie: cookie } })
  const cookiePair = response => response.headers.get('set-cookie')?.split(';')[0]

  for (const path of ['register', 'login', 'logout']) {
    assert.equal((await post(path, { email, password }, undefined, 'https://unrelated.example')).status, 403)
  }
  const noOrigin = await fetch(api + '/api/auth/login', { method: 'POST' })
  assert.equal(noOrigin.status, 403)
  const registered = await post('register', { email: ' ' + email.toUpperCase() + ' ', password })
  assert.equal(registered.status, 201)
  assert.match(registered.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(registered.headers.get('set-cookie'), /SameSite=Lax/i)
  const firstCookie = cookiePair(registered)
  assert.ok(firstCookie)
  const { user } = await registered.json()
  assert.equal(user.email, email)
  assert.deepEqual(Object.keys(user).sort(), ['createdAt', 'email', 'id'])
  assert.equal((await post('register', { email, password })).status, 409)
  const stored = await db.query('SELECT "passwordHash" FROM "User" WHERE id = $1', [user.id])
  assert.match(stored.rows[0].passwordHash, /^\$argon2id\$/)
  const restored = await me(firstCookie)
  assert.equal(restored.status, 200)
  assert.deepEqual((await restored.json()).user, user)

  const wrong = await post('login', { email, password: password + 'wrong' })
  const missing = await post('login', { email: 'missing-' + email, password })
  assert.equal(wrong.status, 401)
  assert.equal(missing.status, 401)
  assert.deepEqual(await wrong.json(), await missing.json())

  const loggedIn = await post('login', { email: email.toUpperCase(), password }, firstCookie)
  assert.equal(loggedIn.status, 200)
  const rotated = cookiePair(loggedIn)
  assert.ok(rotated)
  assert.notEqual(rotated, firstCookie)
  assert.equal((await me(firstCookie)).status, 401)
  assert.equal((await post('logout', {}, rotated, 'https://unrelated.example')).status, 403)
  assert.equal((await me(rotated)).status, 200)
  const loggedOut = await post('logout', {}, rotated)
  assert.equal(loggedOut.status, 204)
  assert.match(loggedOut.headers.get('set-cookie'), /clinora\.sid=;/i)
  const revoked = await me(rotated)
  assert.equal(revoked.status, 401)
  assert.equal((await revoked.json()).expired, true)

  const active = cookiePair(await post('login', { email, password }))
  assert.ok(active)
  const expiry = await db.query(
    "UPDATE session SET sess = jsonb_set(sess::jsonb, '{expiresAt}', '0'::jsonb)::json WHERE sess->>'userId' = $1 AND expire > now()",
    [user.id],
  )
  assert.equal(expiry.rowCount, 1)
  assert.equal((await me(active)).status, 401)
})
