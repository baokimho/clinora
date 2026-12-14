import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import express from 'express'
import { conversationRoutes } from '../dist/conversation.js'
import { generateOpenAiTurn } from '../dist/openai-conversation.js'

const learner = text => ({ role: 'learner', text })
const courier = text => ({ role: 'courier', text })
const activityId = 'delivery-conversation'

async function setup(t, generate) {
  const app = express()
  app.use(express.json({ limit: '4kb' }))
  app.use('/api/conversation', conversationRoutes(generate))
  app.use((error, _req, res, _next) => res.sendStatus(error.status ?? 500))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const endpoint = `http://127.0.0.1:${server.address().port}/api/conversation`
  return (turns, id = activityId) => fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ activityId: id, turns }),
  })
}

test('conversation validates input before calling the provider and derives completion from both conditions', async t => {
  const calls = []
  const post = await setup(t, async turns => {
    calls.push(turns)
    const text = turns.at(-1).text
    return { reply: 'Nähdään B-ovella!', agreedAtEntrance: text !== 'Tulen A-ovelle.', learnerComingDown: text !== 'Oletko B-ovella?' }
  })
  for (const turns of [
    [], [courier('B')], [learner('   ')], [learner('x'.repeat(121))],
    [learner('hey\u0000')], [null], [learner('A'), learner('B'), learner('C')],
    [learner('A'), courier('B')], Array.from({ length: 11 }, (_, i) => i % 2 ? courier('B') : learner('A')),
  ]) {
    assert.equal((await post(turns)).status, 400)
  }
  assert.equal((await post([learner('Hi')], 'delivery-door-b')).status, 400)
  assert.equal((await post([learner('x'.repeat(4100))])).status, 413)
  assert.equal(calls.length, 0)

  const question = learner('Oletko B-ovella?')
  const wrong = learner('Tulen A-ovelle.')
  assert.equal((await (await post([question])).json()).objectiveStatus, 'in_progress')
  assert.equal((await (await post([question, courier('Oon B-ovella.'), wrong])).json()).objectiveStatus, 'in_progress')
  const success = await post([question, courier('Oon B-ovella.'), wrong, courier('Oon B-ovella.'), learner('  Joo, mä tuun alas.  ')])
  assert.deepEqual(await success.json(), { reply: 'Nähdään B-ovella!', objectiveStatus: 'completed' })
  assert.match(calls[2][0].text, /oon B-ovella/)
  assert.deepEqual(calls[2].at(-1), learner('Joo, mä tuun alas.'))
})

test('provider failures give retryable messages and guest requests are rate limited', async t => {
  let calls = 0
  const post = await setup(t, async () => {
    calls++
    if (calls === 1) return { reply: 'Moi!', agreedAtEntrance: 'yes', learnerComingDown: true }
    throw new Error('Sensitive upstream error')
  })
  for (let i = 0; i < 30; i++) {
    const response = await post([learner('Moi!')])
    assert.equal(response.status, 502)
    assert.match((await response.json()).error, /Try again/)
  }
  assert.equal((await post([learner('Moi!')])).status, 429)
  assert.equal(calls, 30)
})

test('conversation timeouts return a retryable 504', async t => {
  const post = await setup(t, (_turns, signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const response = await post([learner('Moi!')])
  assert.equal(response.status, 504)
  assert.match((await response.json()).error, /Try again/)
})

test('Responses adapter handles missing configuration, refusals, provider throttling and valid output', async t => {
  const values = { OPENAI_API_KEY: process.env.OPENAI_API_KEY, OPENAI_MODEL: process.env.OPENAI_MODEL }
  t.after(() => Object.entries(values).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }))
  delete process.env.OPENAI_API_KEY
  delete process.env.OPENAI_MODEL
  const { signal } = new AbortController()
  await assert.rejects(() => generateOpenAiTurn([], signal), { status: 503 })
  process.env.OPENAI_API_KEY = 'fake-api-key'
  process.env.OPENAI_MODEL = 'fake-model'
  const realFetch = globalThis.fetch
  const history = [courier('Oon B-ovella.'), learner('Joo, mä tuun alas.')]
  const answer = { reply: 'Hyvä, nähdään!', agreedAtEntrance: true, learnerComingDown: true }
  const stub = t.mock.method(globalThis, 'fetch', async (_url, _options) => Response.json({}, { status: 429 }))
  await assert.rejects(() => generateOpenAiTurn(history, signal), { status: 429 })
  stub.mock.mockImplementation(async () => Response.json({
    status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'refusal' }] }],
  }))
  await assert.rejects(() => generateOpenAiTurn(history, signal), { status: 502 })
  stub.mock.mockImplementation(async (url, options) => {
    if (url !== 'https://api.openai.com/v1/responses') return realFetch(url, options)
    const payload = JSON.parse(options.body)
    assert.equal(payload.model, 'fake-model')
    assert.equal(payload.store, false)
    assert.equal(payload.text.format.strict, true)
    assert.equal(options.signal, signal)
    assert.deepEqual(JSON.parse(payload.input), history)
    return Response.json({ status: 'completed', output: [
      { type: 'reasoning' },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify(answer) }] },
    ] })
  })
  assert.deepEqual(await generateOpenAiTurn(history, signal), answer)
})
