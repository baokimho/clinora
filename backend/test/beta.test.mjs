import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import test from 'node:test'
import pg from 'pg'

const base = process.env.AUTH_TEST_URL ?? 'http://127.0.0.1:3001'
const origin = process.env.AUTH_ORIGINS.split(',')[0].trim()
const request = (path, { method = 'GET', cookie, body, from = origin, headers = {} } = {}) =>
  fetch(base + '/api/' + path, {
    method,
    headers: {
      Origin: from, ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}), ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
const post = (path, body, cookie) => request('auth/' + path, { method: 'POST', body, cookie })
const pair = res => res.headers.get('set-cookie')?.split(';')[0]
const password = 'initial-beta-test-password'

async function register(email) {
  const response = await post('register', { email, password })
  assert.equal(response.status, 201)
  return { cookie: pair(response), user: (await response.json()).user }
}

function database(t, emails) {
  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })
  t.after(async () => {
    try {
      await db.query('DELETE FROM session WHERE sess->>\'userId\' IN (SELECT id::text FROM "User" WHERE email = ANY($1))', [emails])
      await db.query('DELETE FROM "User" WHERE email = ANY($1)', [emails])
    } finally { await db.end() }
  })
  return db
}

test('progress is isolated, authenticated and stable under concurrent writes', async t => {
  const emailA = randomUUID() + '@example.test'
  const emailB = randomUUID() + '@example.test'
  const db = database(t, [emailA, emailB])
  const [a, b] = await Promise.all([register(emailA), register(emailB)])
  const lesson = 'progress/delivery-door-b'
  const put = (cookie, path = lesson) => request(path, { method: 'PUT', cookie })
  assert.equal((await put(undefined)).status, 401)
  assert.equal((await put(a.cookie, 'progress/not-in-the-catalogue')).status, 404)
  assert.equal((await request(lesson, { method: 'PUT', cookie: a.cookie, from: 'https://outside.example' })).status, 403)
  assert.equal((await request(lesson, {
    method: 'PUT', cookie: b.cookie, headers: { 'X-Progress-Account': a.user.id },
  })).status, 409)

  const writes = await Promise.all(Array.from({ length: 10 }, () => put(a.cookie)))
  const canonical = await Promise.all(writes.map(async response => {
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control'), /no-store/)
    return (await response.json()).completion
  }))
  assert.ok(canonical[0].revision > 0)
  assert.ok(canonical[0].completedAt)
  assert.ok(canonical.every(item => JSON.stringify(item) === JSON.stringify(canonical[0])))
  const mine = await request('progress', { cookie: a.cookie })
  assert.match(mine.headers.get('cache-control'), /no-store/)
  assert.deepEqual((await mine.json()).completions, [canonical[0]])
  assert.deepEqual((await (await request('progress', { cookie: b.cookie })).json()).completions, [])
  assert.equal((await put(b.cookie, 'progress/maintenance-reschedule')).status, 200)
  const other = await request('progress', { cookie: b.cookie })
  assert.deepEqual((await other.json()).completions.map(item => item.lessonId), ['maintenance-reschedule'])
  assert.equal((await db.query('SELECT count(*)::int AS n FROM "LessonCompletion" WHERE "userId" = $1', [a.user.id])).rows[0].n, 1)
})

async function inbox(email, excluded = []) {
  const folder = process.env.MAIL_SINK_DIR
  for (let attempt = 0; attempt < 50; attempt++) {
    const names = await readdir(folder).catch(error => error.code === 'ENOENT' ? [] : Promise.reject(error))
    for (const name of names) {
      if (excluded.includes(name) || !name.endsWith('.json')) continue
      const mail = await readFile(join(folder, name), 'utf8').then(JSON.parse).catch(() => null)
      if (mail?.to === email) return { name, ...mail }
    }
    await setTimeout(75)
  }
  assert.fail('Recovery message did not reach the test inbox')
}

test('recovery email expires, succeeds once and revokes even a delayed old-version session', {
  skip: !process.env.MAIL_SINK_DIR,
}, async t => {
  const email = randomUUID() + '@example.test'
  const db = database(t, [email])
  const { cookie, user } = await register(email)
  const second = pair(await post('login', { email, password }))
  const [firstRow, delayedRow] = await Promise.all([cookie, second].map(async value => {
    const sid = decodeURIComponent(value.split('=')[1]).slice(2).split('.')[0]
    const { rows } = await db.query('SELECT sid, sess, expire FROM session WHERE sid = $1', [sid])
    return rows[0]
  }))
  await db.query('DELETE FROM session WHERE sid = $1', [delayedRow.sid])
  assert.equal((await request('auth/forgot-password', { method: 'POST', body: { email }, from: 'https://outside.example' })).status, 403)
  const unknown = await post('forgot-password', { email: 'unused-' + email })
  const requested = await post('forgot-password', { email })
  assert.equal(unknown.status, 202)
  assert.equal(requested.status, 202)
  assert.deepEqual(await requested.json(), await unknown.json())
  const first = await inbox(email)
  assert.equal(first.subject, 'Reset your Clinora password')
  assert.equal(new URL(first.link).origin, process.env.PUBLIC_ORIGIN)
  const tokenFrom = mail => new URLSearchParams(new URL(mail.link).hash.split('?')[1]).get('token')
  const expired = tokenFrom(first)
  const digest = createHash('sha256').update(expired).digest('hex')
  const { rows } = await db.query(
    'SELECT digest, extract(epoch FROM "expiresAt" - (CURRENT_TIMESTAMP AT TIME ZONE \'UTC\')) AS seconds FROM "PasswordReset" WHERE "userId" = $1',
    [user.id],
  )
  assert.equal(rows.length, 1)
  assert.equal(rows[0].digest, digest)
  assert.ok(Number(rows[0].seconds) > 1700 && Number(rows[0].seconds) <= 1800)
  await db.query('UPDATE "PasswordReset" SET "expiresAt" = TIMESTAMP \'2000-01-01\' WHERE digest = $1', [digest])
  const newPassword = 'replacement-beta-test-password'
  assert.equal((await post('reset-password', { token: expired, password: newPassword })).status, 400)
  assert.equal((await post('forgot-password', { email })).status, 202)
  const token = tokenFrom(await inbox(email, [first.name]))
  const attempts = await Promise.all([
    post('reset-password', { token, password: newPassword }),
    post('reset-password', { token, password: newPassword }),
  ])
  assert.deepEqual(attempts.map(result => result.status).sort(), [204, 400])
  assert.equal((await post('reset-password', { token, password: newPassword })).status, 400)
  assert.equal((await request('auth/me', { cookie })).status, 401)
  await db.query('INSERT INTO session (sid, sess, expire) VALUES ($1, $2, $3)',
    [delayedRow.sid, delayedRow.sess, delayedRow.expire])
  assert.equal((await request('progress', { cookie: second })).status, 401)
  assert.equal((await post('login', { email, password })).status, 401)
  const current = await post('login', { email, password: newPassword })
  assert.equal(current.status, 200)
  const freshCookie = pair(current)
  const legacy = { ...firstRow.sess }
  delete legacy.authVersion
  await db.query('INSERT INTO session (sid, sess, expire) VALUES ($1, $2, $3)',
    [firstRow.sid, legacy, firstRow.expire])
  assert.equal((await request('auth/me', { cookie })).status, 401)
  assert.equal((await request('auth/me', { cookie: freshCookie })).status, 200)
})
