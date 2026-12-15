import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// Preload only for local browser tests. All non-OpenAI requests use the real network.
const replyClip = await readFile(new URL('../../public/audio/delivery-door-b/reply.wav', import.meta.url))
const originalFetch = globalThis.fetch
globalThis.fetch = async (resource, options) => {
  if (resource === 'https://api.openai.com/v1/realtime/calls') {
    assert.equal(options.method, 'POST')
    assert.match(options.body.get('sdp'), /^v=0\r?\n/)
    const session = JSON.parse(options.body.get('session'))
    assert.equal(session.type, 'realtime')
    assert.deepEqual(session.audio.input.turn_detection, {
      type: 'semantic_vad', eagerness: 'low', create_response: true, interrupt_response: true,
    })
    return new Response('v=0\r\no=- 2 1 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n', { status: 201 })
  }
  if (resource === 'https://api.openai.com/v1/audio/transcriptions') {
    assert.equal(options.body.get('languages[]'), 'fi')
    const file = options.body.get('file')
    assert.match(file.name, /^reply\.(webm|mp4|ogg)$/)
    assert.ok(file.size > 0)
    return Response.json({ text: 'Anteeksi, A vai B ovella?' })
  }
  if (resource === 'https://api.openai.com/v1/chat/completions') {
    const payload = JSON.parse(options.body)
    assert.equal(payload.store, false)
    assert.deepEqual(payload.modalities, ['text', 'audio'])
    assert.equal(payload.audio.format, 'wav')
    return Response.json({
      choices: [{
        finish_reason: 'stop',
        message: { audio: { data: replyClip.toString('base64'), transcript: payload.messages.at(-1).content } },
      }],
    })
  }
  if (resource !== 'https://api.openai.com/v1/responses') return originalFetch(resource, options)
  const payload = JSON.parse(options.body)
  assert.equal(payload.store, false)
  assert.equal(payload.text.format.type, 'json_schema')
  assert.equal(payload.text.format.strict, true)
  assert.match(payload.instructions, /Entrance B/)
  const transcript = JSON.parse(payload.input)
  assert.match(transcript[0].text, /oon B-ovella/)
  const text = transcript.at(-1).text.replace(/\.$/, '')
  const result = text === 'Anteeksi, A- vai B-ovella?'
    ? { reply: 'Oon B-ovella.', agreedAtEntrance: false, learnerComingDown: false }
    : text === 'Tulen A-ovelle' || text === 'Tavataan A-ovella'
    ? { reply: 'Oon B-ovella. Pääsetkö tänne?', agreedAtEntrance: false, learnerComingDown: text === 'Tulen A-ovelle' }
    : text === 'En pääse alas nyt'
    ? { reply: 'Ei haittaa. Mä odotan B-ovella.', agreedAtEntrance: true, learnerComingDown: false }
    : text === 'Joo, mä tuun alas' || text === 'Joo, tulen alas'
    ? { reply: 'Hyvä, nähdään B-ovella!', agreedAtEntrance: true, learnerComingDown: true }
    : { reply: 'Pääsetkö B-ovelle?', agreedAtEntrance: false, learnerComingDown: false }
  return Response.json({
    status: 'completed',
    output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify(result) }] }],
  })
}
