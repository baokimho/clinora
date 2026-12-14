import assert from 'node:assert/strict'

// Preload only for local browser tests. All non-OpenAI requests use the real network.
const originalFetch = globalThis.fetch
globalThis.fetch = async (resource, options) => {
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
