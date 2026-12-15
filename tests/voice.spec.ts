import { expect, test, type Page } from '@playwright/test'

const offer = 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'
const answer = offer.replace('1 1 IN', '2 1 IN')
const sessionPath = '**/api/voice/session'
type Options = { holdMic?: boolean; micError?: string; blocked?: boolean }

async function install(page: Page, options: Options = {}) {
  await page.addInitScript(({ options, offer, answer }) => {
    const state = {
      mic: [] as MediaStreamTrack[],
      peers: [] as Peer[],
      requests: [] as AbortSignal[],
      playCalls: 0,
      holdMic: options.holdMic,
      micError: options.micError,
      blocked: options.blocked,
      releaseMic: () => {},
      event: (payload: object) => state.peers.at(-1)?.channel.onmessage?.({ data: JSON.stringify(payload) }),
      snapshot: () => ({
        microphone: state.mic.map(track => ({ enabled: track.enabled, state: track.readyState })),
        peer: state.peers.at(-1)?.connectionState,
        channel: state.peers.at(-1)?.channel.readyState,
        answer: state.peers.at(-1)?.answer,
        peerCount: state.peers.length,
        requests: state.requests.map(signal => signal.aborted),
        playCalls: state.playCalls,
        attached: !!document.querySelector('audio')?.srcObject,
      }),
      disconnect: () => {
        const peer = state.peers.at(-1)!
        peer.connectionState = 'disconnected'
        peer.onconnectionstatechange?.()
      },
    }
    class Channel {
      readyState = 'connecting'
      onopen?: () => void
      onclose?: () => void
      onmessage?: (event: { data: string }) => void
      close() {
        this.readyState = 'closed'
        this.onclose?.()
      }
    }
    class Peer {
      connectionState = 'new'
      channel = new Channel()
      localDescription?: RTCSessionDescriptionInit
      answer?: string
      ontrack?: (event: { track: MediaStreamTrack; streams: MediaStream[] }) => void
      onconnectionstatechange?: () => void
      private stream?: MediaStream

      constructor() { state.peers.push(this) }
      addTrack(track: MediaStreamTrack, stream: MediaStream) {
        if (!stream.getAudioTracks().includes(track)) throw new Error('Missing microphone track')
        this.stream = stream
      }
      createDataChannel(label: string) {
        if (label !== 'oai-events') throw new Error('Unexpected channel label')
        return this.channel
      }
      async createOffer() { return { type: 'offer', sdp: offer } }
      async setLocalDescription(description: RTCSessionDescriptionInit) { this.localDescription = description }
      async setRemoteDescription(description: RTCSessionDescriptionInit) {
        if (description.type !== 'answer' || description.sdp !== answer || !this.stream) throw new Error('Invalid SDP answer')
        this.answer = description.sdp
        this.ontrack?.({ track: this.stream.getAudioTracks()[0], streams: [this.stream] })
        this.channel.readyState = 'open'
        this.channel.onopen?.()
        this.connectionState = 'connected'
        this.onconnectionstatechange?.()
      }
      close() {
        this.connectionState = 'closed'
        this.onconnectionstatechange?.()
      }
    }
    Object.defineProperty(window, 'voiceFixture', { value: state })
    Object.defineProperty(window, 'RTCPeerConnection', { value: Peer })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        if (state.micError) throw new DOMException('Fixture', state.micError)
        if (state.holdMic) await new Promise<void>(resolve => { state.releaseMic = resolve })
        const stream = new AudioContext().createMediaStreamDestination().stream
        state.mic.push(...stream.getTracks())
        return stream
      },
    })
    HTMLMediaElement.prototype.play = async function () {
      if (!this.srcObject) throw new Error('No remote audio')
      state.playCalls++
      if (state.blocked) throw new DOMException('Fixture', 'NotAllowedError')
    }
    const fetchRequest = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (input === '/api/voice/session' && init?.signal) state.requests.push(init.signal)
      return fetchRequest(input, init)
    }
  }, { options, offer, answer })
}

declare global {
  interface Window {
    voiceFixture: {
      releaseMic(): void
      disconnect(): void
      event(payload: object): void
      blocked?: boolean
      micError?: string
      snapshot(): {
        microphone: { enabled: boolean; state: string }[]
        peer?: string
        channel?: string
        answer?: string
        peerCount: number
        requests: boolean[]
        playCalls: number
        attached: boolean
      }
    }
  }
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const status = (page: Page) => page.getByRole('status')
const snapshot = (page: Page) => page.evaluate(() => window.voiceFixture.snapshot())
const event = (page: Page, type: string, fields: object = {}) =>
  page.evaluate(message => window.voiceFixture.event(message), { type, ...fields })

async function acceptOffers(page: Page) {
  if (process.env.VOICE_E2E === '1') return
  await page.route(sessionPath, async route => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers()['content-type']).toBe('application/sdp')
    expect(route.request().postData()).toBe(offer)
    await route.fulfill({ contentType: 'application/sdp', body: answer })
  })
}

async function expectReleased(page: Page) {
  expect(await snapshot(page)).toMatchObject({
    peer: 'closed', channel: 'closed', attached: false,
  })
  expect((await snapshot(page)).microphone.at(-1)?.state).toBe('ended')
}

async function learnerTurn(page: Page, itemId: string, responseId: string) {
  await event(page, 'input_audio_buffer.speech_started', { item_id: itemId })
  await expect(status(page)).toHaveText('Listening')
  await event(page, 'input_audio_buffer.speech_stopped', { item_id: itemId })
  await expect(status(page)).toHaveText('Thinking')
  await event(page, 'response.created', { response: { id: responseId } })
  await event(page, 'output_audio_buffer.started', { response_id: responseId })
  await expect(status(page)).toHaveText('AI speaking')
}

test('keyboard opens Talk with AI and Start supports multiple turns, interruption, mute and End in one call', async ({ page }) => {
  await install(page)
  await acceptOffers(page)
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Talk with AI' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/voice$/)
  await expect(page.getByRole('heading', { name: 'Talk with AI' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Start')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(status(page)).toHaveText('Listening')
  await expect(button(page, 'End')).toBeFocused()
  expect(await snapshot(page)).toMatchObject({ peerCount: 1, answer, playCalls: 1, attached: true })

  await event(page, 'input_audio_buffer.speech_started', { item_id: 'first' })
  await event(page, 'input_audio_buffer.speech_stopped', { item_id: 'unrelated' })
  await expect(status(page)).toHaveText('Listening')
  await event(page, 'input_audio_buffer.speech_stopped', { item_id: 'first' })
  await expect(status(page)).toHaveText('Thinking')
  await event(page, 'response.created', { response: { id: 'reply-1' } })
  await event(page, 'output_audio_buffer.started', { response_id: 'reply-1' })
  await expect(status(page)).toHaveText('AI speaking')
  await event(page, 'response.done', { response: { id: 'reply-1', status: 'completed', output: [{}] } })
  await expect(status(page)).toHaveText('AI speaking')
  await event(page, 'output_audio_buffer.stopped', { response_id: 'reply-1' })
  await expect(status(page)).toHaveText('Listening')

  await learnerTurn(page, 'second', 'reply-2')
  await learnerTurn(page, 'interrupt', 'reply-3')
  await event(page, 'output_audio_buffer.cleared', { response_id: 'reply-2' })
  await event(page, 'output_audio_buffer.stopped', { response_id: 'reply-2' })
  await event(page, 'response.done', { response: { id: 'reply-2', status: 'cancelled' } })
  await expect(status(page)).toHaveText('AI speaking')
  await event(page, 'output_audio_buffer.cleared', { response_id: 'reply-3' })
  await expect(status(page)).toHaveText('Listening')

  await button(page, 'Mute').click()
  await expect(status(page)).toHaveText('Listening · Mic muted')
  expect((await snapshot(page)).microphone).toEqual([{ enabled: false, state: 'live' }])
  await button(page, 'Unmute').click()
  expect((await snapshot(page)).microphone).toEqual([{ enabled: true, state: 'live' }])
  expect((await snapshot(page)).requests).toEqual([false])
  await button(page, 'End').click()
  await expect(status(page)).toHaveText('Call ended')
  await expect(button(page, 'Start')).toBeFocused()
  await expectReleased(page)
})

test('End while permission is pending stops the late track without setting up a peer', async ({ page }) => {
  await install(page, { holdMic: true })
  await page.goto('/#/voice')
  await button(page, 'Start').click()
  await expect(status(page)).toHaveText('Connecting')
  await button(page, 'End').click()
  await page.evaluate(() => window.voiceFixture.releaseMic())
  await expect.poll(async () => (await snapshot(page)).microphone.at(-1)?.state).toBe('ended')
  expect(await snapshot(page)).toMatchObject({ peerCount: 0, requests: [], attached: false })
  await expect(status(page)).toHaveText('Call ended')
})

test('End while SDP is pending aborts the request and ignores the late answer', async ({ page }) => {
  await install(page)
  let sendAnswer: () => void
  const waitForEnd = new Promise<void>(resolve => { sendAnswer = resolve })
  await page.route(sessionPath, async route => {
    await waitForEnd
    await route.fulfill({ contentType: 'application/sdp', body: answer }).catch(() => {})
  })
  await page.goto('/#/voice')
  const request = page.waitForRequest(sessionPath)
  await button(page, 'Start').click()
  await request
  await expect(status(page)).toHaveText('Connecting')
  await button(page, 'End').click()
  sendAnswer!()
  await expectReleased(page)
  expect(await snapshot(page)).toMatchObject({ requests: [true], playCalls: 0 })
  expect((await snapshot(page)).answer).toBeUndefined()
  await expect(status(page)).toHaveText('Call ended')
})

for (const [reason, message] of [['NotAllowedError', /access was denied/], ['NotFoundError', /No microphone/]] as const) {
  test(`explains ${reason} and Retry gets a new microphone attempt`, async ({ page }) => {
    await install(page, { micError: reason })
    await acceptOffers(page)
    await page.goto('/#/voice')
    await button(page, 'Start').click()
    await expect(page.getByRole('alert')).toHaveText(message)
    await expect(button(page, 'Retry')).toBeFocused()
    expect((await snapshot(page)).peerCount).toBe(0)
    await page.evaluate(() => { window.voiceFixture.micError = undefined })
    await button(page, 'Retry').click()
    await expect(status(page)).toHaveText('Listening')
    await button(page, 'End').click()
    await expectReleased(page)
  })
}

test('a provider setup error releases the mic and shows the server message', async ({ page }) => {
  await install(page)
  await page.route(sessionPath, route => route.fulfill({
    status: 503, json: { error: 'Talk with AI is not configured on this server. Try again later.' },
  }))
  await page.goto('/#/voice')
  await button(page, 'Start').click()
  await expect(page.getByRole('alert')).toHaveText(/not configured/)
  await expect(button(page, 'Retry')).toBeVisible()
  await expectReleased(page)
})

for (const [width, colorScheme] of [[360, 'light'], [430, 'dark']] as const) {
  test(`${width}px ${colorScheme} can enable blocked audio, retry a dropped call and leave with Back`, async ({ page }) => {
    await install(page, { blocked: true })
    await acceptOffers(page)
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 600 })
    await page.goto('/')
    await page.getByRole('link', { name: 'Talk with AI' }).click()
    await page.reload()
    await button(page, 'Start').click()
    await expect(page.getByRole('alert')).toHaveText(/browser blocked the AI audio/)
    await expect(button(page, 'End')).toBeInViewport()
    await expect(button(page, 'Enable audio')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.evaluate(() => { window.voiceFixture.blocked = false })
    await button(page, 'Enable audio').click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.evaluate(() => window.voiceFixture.disconnect())
    await expect(page.getByRole('alert')).toHaveText(/connection was lost/)
    await expectReleased(page)
    await button(page, 'Retry').click()
    await expect(status(page)).toHaveText('Listening')
    expect((await snapshot(page)).peerCount).toBe(2)
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Conversation practice' })).toBeFocused()
    await expectReleased(page)
    await page.goForward()
    await expect(status(page)).toHaveText('Ready to start')
    expect((await snapshot(page)).microphone.map(track => track.state)).toEqual(['ended', 'ended'])
  })
}

test('server rejects a voice offer without a trusted Origin', async ({ request }) => {
  test.skip(process.env.VOICE_E2E !== '1', 'Requires the same-origin backend')
  const response = await request.post('/api/voice/session', {
    headers: { 'Content-Type': 'application/sdp', Origin: 'https://untrusted.example' },
    data: offer,
  })
  expect(response.status()).toBe(403)
})
