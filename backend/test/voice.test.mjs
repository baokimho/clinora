import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { setTimeout } from 'node:timers/promises'
import { test } from 'node:test'
import express from 'express'
import { voiceRoutes } from '../dist/voice.js'

const offer = 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'
const answer = offer.replace('1 1 IN', '2 1 IN')

async function endpoint(t, upstream, timeoutMs) {
  const app = express()
  app.use('/api/voice', voiceRoutes(upstream, timeoutMs))
  app.use((error, _req, res, _next) => res.status(error.status ?? 500).json({ error: 'Invalid request body.' }))
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise(resolve => server.close(resolve)))
  await once(server, 'listening')
  return (body = offer, type = 'application/sdp', signal) => fetch(`http://127.0.0.1:${server.address().port}/api/voice/session`, {
    method: 'POST', headers: { 'Content-Type': type }, body, signal,
  })
}

function config(t, values = {}) {
  for (const [name, value] of Object.entries({
    OPENAI_API_KEY: 'test-credential',
    OPENAI_REALTIME_MODEL: '',
    OPENAI_REALTIME_VOICE: '',
    OPENAI_REALTIME_VAD: '',
    ...values,
  })) {
    const original = process.env[name]
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
    process.env[name] = value
  }
}

test('voice answers SDP with an audio Realtime session and interruptible low-eagerness semantic VAD', async t => {
  config(t)
  let requests = 0
  const post = await endpoint(t, async (url, init) => {
    requests++
    assert.equal(url, 'https://api.openai.com/v1/realtime/calls')
    assert.equal(init.method, 'POST')
    assert.equal(init.headers.Authorization, 'Bearer test-credential')
    assert.equal(init.body.get('sdp'), offer)
    const session = JSON.parse(init.body.get('session'))
    assert.equal(session.type, 'realtime')
    assert.equal(session.model, 'gpt-realtime-2.1')
    assert.match(session.instructions, /Finnish.*A1–A2/)
    assert.deepEqual(session.output_modalities, ['audio'])
    assert.deepEqual(session.audio, {
      input: { turn_detection: { type: 'semantic_vad', eagerness: 'low', create_response: true, interrupt_response: true } },
      output: { voice: 'marin' },
    })
    return new Response(answer, { status: 201 })
  })
  const response = await post()
  assert.equal(response.status, 200)
  assert.match(response.headers.get('Content-Type'), /^application\/sdp/)
  assert.equal(await response.text(), answer)
  assert.equal(requests, 1)
})

test('voice sends configured model, voice and acoustic VAD override', async t => {
  config(t, { OPENAI_REALTIME_MODEL: 'test-realtime', OPENAI_REALTIME_VOICE: 'cedar', OPENAI_REALTIME_VAD: 'server_vad' })
  const post = await endpoint(t, async (_url, init) => {
    const session = JSON.parse(init.body.get('session'))
    assert.equal(session.model, 'test-realtime')
    assert.equal(session.audio.output.voice, 'cedar')
    assert.deepEqual(session.audio.input.turn_detection, {
      type: 'server_vad', silence_duration_ms: 1000, create_response: true, interrupt_response: true,
    })
    return new Response(answer)
  })
  assert.equal((await post()).status, 200)
})

test('voice rejects empty, malformed, wrong-type and oversized offers before contacting the provider', async t => {
  config(t)
  let calls = 0
  const post = await endpoint(t, async () => { calls++; return new Response(answer) })
  assert.equal((await post('')).status, 400)
  assert.equal((await post('v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 111\r\n')).status, 400)
  assert.equal((await post(offer, 'text/plain')).status, 415)
  assert.equal((await post(offer + 'x'.repeat(32 * 1024))).status, 413)
  assert.equal(calls, 0)
})

test('voice reports missing configuration and rate limits repeated starts from one address', async t => {
  config(t, { OPENAI_API_KEY: '' })
  let calls = 0
  const post = await endpoint(t, async () => { calls++; return new Response(answer) })
  const response = await post()
  assert.equal(response.status, 503)
  assert.match((await response.json()).error, /not configured/)
  for (let i = 1; i < 10; i++) assert.equal((await post()).status, 503)
  const limited = await post()
  assert.equal(limited.status, 429)
  assert.match((await limited.json()).error, /Too many calls/)
  assert.equal(calls, 0)
})

test('voice maps provider rate limits, failures, invalid answers and timeouts to retryable errors', async t => {
  config(t)
  const fixtures = [
    () => new Response('provider-only details', { status: 429 }),
    () => new Response('provider-only details', { status: 500 }),
    () => new Response('provider-only details'),
    () => { throw new Error('provider-only details') },
    async (_url, { signal }) => setTimeout(1000, undefined, { signal }),
  ]
  const post = await endpoint(t, (...args) => fixtures.shift()(...args), 100)
  for (const status of [429, 502, 502, 502, 504]) {
    const response = await post()
    assert.equal(response.status, status)
    const { error } = await response.json()
    assert.match(error, /retry|try again/i)
    assert.doesNotMatch(error, /provider-only details/)
  }
})

test('voice aborts the upstream request when the browser cancels the handshake', { timeout: 5000 }, async t => {
  config(t)
  const handshake = new EventEmitter()
  const started = once(handshake, 'started')
  const cancelled = once(handshake, 'cancelled')
  const post = await endpoint(t, async (_url, { signal }) => {
    handshake.emit('started')
    try {
      await setTimeout(1000, undefined, { signal })
    } finally {
      handshake.emit('cancelled', signal.aborted)
    }
  })
  const controller = new AbortController()
  const pending = post(offer, 'application/sdp', controller.signal)
  await started
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.deepEqual(await cancelled, [true])
})
