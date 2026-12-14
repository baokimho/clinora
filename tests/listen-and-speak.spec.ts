import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const room = '/#/lesson/delivery-listen-and-speak'
const launch = 'Start listening and speaking'
const exit = 'Back to Listen & Speak'

async function record(page: Page, start = 'Record') {
  await button(page, start).click()
  await expect(page.getByRole('status').filter({ hasText: 'Recording…' })).toBeVisible()
  await expect(button(page, 'Play model')).toBeDisabled()
  // Give the real encoder time to receive audio from the fake device.
  await page.waitForTimeout(400)
  await button(page, 'Stop').click()
  await expect(button(page, 'Play recording')).toBeEnabled()
  await expect(button(page, 'Finish')).toBeDisabled()
}

test('fake microphone records, switches playback and saves guest progress once after Finish', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    const players: HTMLMediaElement[] = []
    Object.defineProperty(window, 'speakingPlayers', { value: players })
    HTMLMediaElement.prototype.play = function () {
      players.push(this)
      return play.call(this)
    }
    const revoke = URL.revokeObjectURL
    const revoked: string[] = []
    Object.defineProperty(window, 'speakingRevoked', { value: revoked })
    URL.revokeObjectURL = function (url) {
      revoked.push(url)
      revoke.call(this, url)
    }
  })
  const players = () => page.evaluate(() =>
    (Object.getOwnPropertyDescriptor(window, 'speakingPlayers')!.value as HTMLMediaElement[])
      .map(player => ({ src: player.src, paused: player.paused })))
  const revoked = () => page.evaluate(() =>
    Object.getOwnPropertyDescriptor(window, 'speakingRevoked')!.value as string[])

  await page.goto('/')
  await link(page, 'Start vocabulary').click()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await link(page, 'Continue to Listen & Speak').click()
  await expect(heading(page, 'Listen & Speak')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(link(page, launch)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await expect(page.locator('[lang=fi]').getByText('Anteeksi, A- vai B-ovella?', { exact: true })).toBeVisible()
  await expect(page.getByText('Sorry, are you at entrance A or B?', { exact: true })).toBeVisible()
  await expect(page.getByText('Demo voice')).toBeVisible()
  await button(page, 'Play model').click()
  await expect(page.getByText('Playing', { exact: true })).toHaveCount(1)
  await record(page)
  expect((await players())[0]).toMatchObject({
    src: expect.stringContaining('model-entrance-question.wav'), paused: true,
  })
  await button(page, 'Play recording').click()
  await expect(button(page, 'Finish')).toBeEnabled()
  const firstRecording = (await players()).at(-1)!.src
  await record(page, 'Record again')
  expect(await revoked()).toContain(firstRecording)
  expect((await players()).at(-1)!.paused).toBe(true)
  await button(page, 'Play model').click()
  await button(page, 'Play recording').click()
  await expect(button(page, 'Finish')).toBeEnabled()
  const beforeFinish = await players()
  expect(beforeFinish.at(-2)!.paused).toBe(true)
  await button(page, 'Finish').click()
  await expect(heading(page, 'Speaking practice complete')).toBeFocused()
  expect(await revoked()).toContain(beforeFinish.at(-1)!.src)
  await link(page, 'Continue to Conversation').click()
  await expect(heading(page, 'Conversation')).toBeFocused()
  await expect(link(page, 'Start conversation')).toBeVisible()
  await link(page, 'Progress').click()
  await page.reload()
  await expect(page.getByText('2 of 3 activities completed')).toBeVisible()

  await page.goto(room)
  await page.reload()
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await expect(button(page, 'Play recording')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(button(page, 'Play model')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Record')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Stop')).toBeFocused()
  await expect(button(page, 'Stop')).toBeEnabled()
  await page.waitForTimeout(400)
  await page.keyboard.press('Enter')
  await expect(button(page, 'Play recording')).toBeEnabled()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Play recording')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Finish')).toBeEnabled()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Finish')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(heading(page, 'Speaking practice complete')).toBeFocused()
  await link(page, exit).click()
  await expect(link(page, launch)).toBeFocused()
  await link(page, 'Progress').click()
  await expect(page.getByText('2 of 3 activities completed')).toBeVisible()
})

for (const [problem, message] of [
  ['NotAllowedError', 'Microphone access was denied.'],
  ['NotFoundError', 'No microphone was found.'],
  ['unsupported', 'This browser does not support microphone recording.'],
] as const) {
  test(`can continue without completion when the microphone is unavailable (${problem})`, async ({ page }) => {
    await page.addInitScript(name => {
      if (name === 'unsupported') {
        Object.defineProperty(window, 'MediaRecorder', { value: undefined })
      } else {
        navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Test microphone error', name) }
      }
    }, problem)
    await page.goto(room)
    await button(page, 'Record').click()
    await expect(page.getByRole('alert')).toHaveText(message)
    await expect(button(page, 'Play model')).toBeEnabled()
    await expect(button(page, 'Finish')).toHaveCount(0)
    await link(page, 'Continue to Conversation').click()
    await expect(heading(page, 'Conversation')).toBeFocused()
    await link(page, 'Start conversation').click()
    await expect(page.getByRole('log')).toContainText('Moi! Mä oon B-ovella.')
    await link(page, 'Back to Conversation').click()
    await expect(link(page, 'Start conversation')).toBeFocused()
    await link(page, 'Progress').click()
    await expect(page.getByText('0 of 3 activities completed')).toBeVisible()
  })
}

test('waits for final media, recovers from empty and unplayable recordings and keeps the model transcript', async ({ page }) => {
  await page.route('**/model-entrance-question.wav', route => route.abort(), { times: 1 })
  await page.addInitScript(() => {
    let attempt = 0
    class Recorder extends EventTarget {
      state = 'inactive'
      mimeType = 'audio/webm'
      onstop?: () => void
      ondataavailable?: (event: { data: Blob }) => void
      static isTypeSupported() { return true }
      start() { this.state = 'recording'; attempt++ }
      stop() {
        this.state = 'inactive'
        window.setTimeout(() => {
          this.ondataavailable?.({ data: new Blob(attempt === 1 ? [] : ['broken audio'], { type: this.mimeType }) })
          this.onstop?.()
        }, 500)
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { value: Recorder })
  })
  await page.goto(room)
  await button(page, 'Play model').click()
  await expect(page.getByText('Audio unavailable')).toBeVisible()
  await expect(page.locator('[lang=fi]').getByText('Anteeksi, A- vai B-ovella?', { exact: true })).toBeVisible()
  await button(page, 'Try audio again').click()
  await expect(page.getByText('Playing', { exact: true })).toHaveCount(1)
  await button(page, 'Record').click()
  await button(page, 'Stop').click()
  await expect(button(page, 'Stop')).toBeDisabled()
  await expect(button(page, 'Play recording')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveText('The recording was empty. Try recording again.')
  await record(page, 'Record again')
  await button(page, 'Play recording').click()
  await expect(page.getByText('Audio unavailable')).toBeVisible()
  await expect(button(page, 'Finish')).toBeDisabled()
  await expect(button(page, 'Record again')).toBeEnabled()
  await link(page, exit).click()
  await link(page, 'Progress').click()
  await expect(page.getByText('0 of 3 activities completed')).toBeVisible()
})

test('Back and exit release the microphone during a pending request or while recording', async ({ page }) => {
  await page.addInitScript(() => {
    const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    const streams: MediaStream[] = []
    let finishPermission: (() => void) | undefined
    Object.defineProperty(window, 'microphoneStreams', { value: streams })
    Object.defineProperty(window, 'finishMicrophonePermission', { value: () => finishPermission?.() })
    navigator.mediaDevices.getUserMedia = async options => {
      const stream = await getMedia(options)
      streams.push(stream)
      if (streams.length === 1) await new Promise<void>(resolve => { finishPermission = resolve })
      return stream
    }
  })
  const tracks = () => page.evaluate(() =>
    (Object.getOwnPropertyDescriptor(window, 'microphoneStreams')!.value as MediaStream[])
      .flatMap(stream => stream.getTracks().map(track => track.readyState)))
  await page.goto('/#/listen-and-speak')
  await link(page, launch).click()
  await button(page, 'Record').click()
  await expect(page.getByText('Waiting for microphone permission…')).toBeVisible()
  await expect(button(page, 'Record')).toBeDisabled()
  await expect.poll(tracks).toEqual(['live'])
  await page.goBack()
  await expect(link(page, launch)).toBeFocused()
  await page.evaluate(() => Object.getOwnPropertyDescriptor(window, 'finishMicrophonePermission')!.value())
  await expect.poll(tracks).toEqual(['ended'])
  await link(page, launch).click()
  await button(page, 'Record').click()
  await expect(button(page, 'Stop')).toBeEnabled()
  await expect.poll(tracks).toEqual(['ended', 'live'])
  await link(page, exit).click()
  await expect(link(page, launch)).toBeFocused()
  await expect.poll(tracks).toEqual(['ended', 'ended'])
})

test('account completion stays on the result after a save error and retries through the API', async ({ page, baseURL }) => {
  test.skip(process.env.AUTH_E2E !== '1', 'Requires the API and dedicated beta database.')
  const account = await page.request.post('/api/auth/register', {
    headers: { Origin: baseURL! },
    data: { email: `speaking-${randomUUID()}@example.test`, password: 'listen-and-speak-test-password' },
  })
  expect(account.status()).toBe(201)
  await page.goto(room)
  await record(page)
  await button(page, 'Play recording').click()
  await page.route('**/api/progress/delivery-listen-and-speak', route => route.fulfill({ status: 503 }), { times: 1 })
  await expect(button(page, 'Finish')).toBeEnabled()
  const before = await page.request.get('/api/progress')
  expect((await before.json()).completions).toEqual([])
  await button(page, 'Finish').click()
  await expect(page.getByRole('alert')).toContainText('Could not save completion')
  await expect(heading(page, 'Speaking practice complete')).toBeVisible()
  await button(page, 'Retry save').click()
  await expect(button(page, 'Retry save')).toHaveCount(0)
  await page.goto('/#/progress')
  await page.reload()
  await expect(page.getByText('1 of 3 activities completed')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Listen & Speak' })).toHaveText('Listen & SpeakCompleted')
  const progress = await page.request.get('/api/progress')
  expect((await progress.json()).completions).toEqual([
    expect.objectContaining({ lessonId: 'delivery-listen-and-speak', revision: 1 }),
  ])
})

test('Listen & Speak fits 360 px and 430 px screens in light and dark mode', async ({ page }, testInfo) => {
  for (const width of [360, 430]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: 740 })
      await page.emulateMedia({ colorScheme })
      await page.goto('/')
      await page.getByRole('navigation', { name: 'Learning modes' }).getByRole('link', { name: 'Listen & Speak' }).click()
      await link(page, launch).click()
      await record(page)
      await expect(button(page, 'Finish')).toBeInViewport()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.screenshot({ path: testInfo.outputPath(`${width}-${colorScheme}-recorded.png`), fullPage: true })
      await button(page, 'Play recording').click()
      await button(page, 'Finish').click()
      await expect(link(page, 'Continue to Conversation')).toBeInViewport()
      await link(page, exit).click()
      await expect(link(page, launch)).toBeFocused()
    }
  }
})
