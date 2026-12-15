import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } })

const room = '/#/lesson/delivery-conversation'
const opening = 'Moi! Mä oon B-ovella. Pääsetkö alas?'
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const input = (page: Page) => page.getByRole('textbox', { name: 'Your reply' })
const log = (page: Page) => page.getByRole('log', { name: 'Conversation transcript' })

async function send(page: Page, message: string) {
  await input(page).fill(message)
  await input(page).press('Enter')
}

async function openGuided(page: Page) {
  await page.goto('/')
  await link(page, 'Deliveries').click()
  await link(page, 'A1 · Beginner').click()
  await link(page, 'Pick up a delivery').click()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await button(page, 'Continue to the call').click()
}

for (const account of [false, true]) {
  test(`guided delivery reaches the recap and saves once (${account ? 'account desktop' : 'guest mobile'})`, async ({ page, baseURL }) => {
    test.skip(process.env.CONVERSATION_E2E !== '1', 'Requires the same-origin API started with the OpenAI test fixture.')
    test.setTimeout(90_000)
    const width = account ? 1200 : 360
    await page.setViewportSize({ width, height: 760 })
    if (account) {
      const registration = await page.request.post('/api/auth/register', {
        headers: { Origin: baseURL! },
        data: { email: `courier-${randomUUID()}@example.test`, password: 'courier-e2e-only-password' },
      })
      expect(registration.status()).toBe(201)
    }
    await openGuided(page)
    await expect(log(page).locator('[lang=fi]')).toHaveText(opening)
    await expect(log(page).getByText('Hi! I’m at entrance B. Can you come down?')).toBeVisible()
    await log(page).getByRole('button', { name: 'Play message' }).click()
    await expect(heading(page, 'Listen to the model')).toBeVisible()
    await log(page).getByRole('button', { name: 'Replay' }).click()
    await button(page, 'Play model').click()
    for (const label of ['Record', 'Record again']) {
      await button(page, label).click()
      await expect(button(page, 'Stop')).toBeEnabled()
      await page.waitForTimeout(450)
      await button(page, 'Stop').click()
      await expect(button(page, 'Play recording')).toBeVisible()
      await expect(button(page, 'Continue to reply')).toBeDisabled()
      await button(page, 'Play recording').click()
      await expect(button(page, 'Continue to reply')).toBeEnabled()
    }
    await expect(page.getByText('Pronunciation assessment is unavailable.', { exact: false })).toBeVisible()
    await button(page, 'Continue to reply').click()
    await expect(input(page)).toBeFocused()
    if (!account) await page.setViewportSize({ width, height: 380 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await button(page, 'Get a hint').click()
    await expect(page.getByText('tulen alas', { exact: true })).toBeVisible()

    const question = 'Anteeksi, A- vai B-ovella?'
    await page.route('**/api/conversation', route => route.fulfill({ status: 503, json: { error: 'Try again.' } }), { times: 1 })
    await input(page).fill(question)
    await button(page, 'Send').scrollIntoViewIfNeeded()
    await expect(button(page, 'Send')).toBeInViewport()
    await button(page, 'Send').click()
    await expect(page.getByRole('alert')).toContainText('Try again')
    await expect(log(page).getByText(question, { exact: true })).toHaveCount(1)
    const retry = page.waitForRequest(request => request.url().endsWith('/api/conversation'))
    await button(page, 'Retry').click()
    expect((await retry).postDataJSON()).toEqual({
      activityId: 'delivery-conversation', turns: [{ role: 'learner', text: question }],
    })
    await expect(log(page).getByText('Oon B-ovella.', { exact: true })).toBeVisible()
    await send(page, 'Tavataan A-ovella')
    await expect(log(page).getByText('Oon B-ovella. Pääsetkö tänne?', { exact: true })).toBeVisible()
    await expect(heading(page, 'You agreed to meet')).toHaveCount(0)
    await send(page, 'En pääse alas nyt')
    await expect(log(page).getByText('Ei haittaa. Mä odotan B-ovella.', { exact: true })).toBeVisible()
    await expect(heading(page, 'You agreed to meet')).toHaveCount(0)
    if (account) {
      await page.route('**/api/progress/delivery-practice', route => route.fulfill({ status: 503 }), { times: 1 })
    } else {
      expect(await page.evaluate(() => localStorage.getItem('sano-vaan:completed:delivery-practice'))).toBeNull()
    }
    await send(page, 'Joo, mä tuun alas')
    await expect(heading(page, 'You agreed to meet')).toBeFocused()
    await expect(page.getByText('Entrance B', { exact: true })).toBeVisible()
    await expect(page.getByText(/Speaking practice self-reviewed/)).toBeVisible()
    if (account) {
      await expect(page.getByRole('alert')).toContainText('Could not save completion')
      await button(page, 'Retry save').click()
      await expect(button(page, 'Retry save')).toHaveCount(0)
      await expect(heading(page, 'You agreed to meet')).toBeVisible()
    }
    await link(page, 'View progress').click()
    await page.reload()
    await expect(page.getByText('1 of 4 conversations completed')).toBeVisible()
    if (account) {
      const after = await page.request.get('/api/progress')
      expect((await after.json()).completions).toEqual([
        expect.objectContaining({ lessonId: 'delivery-practice', revision: 1 }),
      ])
    }
  })
}

test('guided delivery continues after microphone denial and can restart after reload', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 720 })
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Test denial', 'NotAllowedError') }
  })
  await openGuided(page)
  await page.reload()
  await expect(heading(page, 'Learn the phrases')).toBeVisible()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await button(page, 'Continue to the call').click()
  await button(page, 'Read and continue').click()
  await button(page, 'Record').click()
  await expect(page.getByRole('alert')).toContainText('Microphone access was denied')
  await button(page, 'Continue without recording').click()
  await expect(input(page)).toBeFocused()
  await page.route('**/api/conversation', route => route.fulfill({ json: {
    reply: 'Hyvä, nähdään B-ovella!', objectiveStatus: 'completed',
  } }))
  await send(page, 'Joo, tulen alas.')
  await expect(page.getByText(/Speaking practice skipped/)).toBeVisible()
  await link(page, 'Back to conversations').click()
  await expect(link(page, 'Pick up a delivery')).toBeFocused()
})

test('starting over and Back abort pending replies and ignore late results', async ({ page }) => {
  await page.addInitScript(() => {
    const resolveCallbacks: (() => void)[] = []
    const signals: AbortSignal[] = []
    Object.defineProperty(window, 'testLateReplies', { value: resolveCallbacks })
    Object.defineProperty(window, 'testReplySignals', { value: signals })
    const fetchNormally = window.fetch.bind(window)
    window.fetch = (resource, init) => {
      if (resource !== '/api/conversation') return fetchNormally(resource, init)
      signals.push(init!.signal!)
      return new Promise(resolve => resolveCallbacks.push(() =>
        resolve(Response.json({ reply: 'Nähdään B-ovella!', objectiveStatus: 'completed' }))))
    }
  })
  const signals = () => page.evaluate(() =>
    ((Object.getOwnPropertyDescriptor(window, 'testReplySignals')!.value) as AbortSignal[]).map(signal => signal.aborted))
  const resolve = (index: number) => page.evaluate(index =>
    Object.getOwnPropertyDescriptor(window, 'testLateReplies')!.value[index](), index)

  await page.goto('/#/practice/deliveries/a1')
  await page.goto(room)
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await send(page, 'Can this reply be late?')
  await expect(page.getByText('Waiting for the courier…')).toBeVisible()
  await expect(button(page, 'Send')).toBeDisabled()
  await input(page).press('Enter')
  expect(await signals()).toEqual([false])
  await button(page, 'Start over').click()
  await expect(input(page)).toBeFocused()
  await expect.poll(signals).toEqual([true])
  await send(page, 'Anteeksi, A- vai B-ovella?')
  await resolve(0)
  await expect(log(page).getByRole('listitem')).toHaveCount(2)
  await page.goBack()
  await expect(heading(page, 'A1 · Beginner')).toBeFocused()
  await expect.poll(signals).toEqual([true, true])
  await resolve(1)
  await link(page, 'Progress').click()
  await expect(page.getByText('0 of 4 conversations completed')).toBeVisible()
})

test('malformed replies are retryable, chat stays text-only and turn exhaustion allows a fresh attempt', async ({ page }) => {
  await page.route('**/api/conversation', route => route.fulfill({
    json: { reply: 'Moi!', objectiveStatus: 'unknown' },
  }), { times: 1 })
  await page.goto(room)
  await page.reload()
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await input(page).fill('   ')
  await expect(button(page, 'Send')).toBeDisabled()
  await send(page, 'Moi!')
  await expect(page.getByRole('alert')).toContainText('Try again')
  const markup = '<img src=x onerror=alert(1)>'
  await page.route('**/api/conversation', route => route.fulfill({
    json: { reply: markup, objectiveStatus: 'in_progress' },
  }))
  await button(page, 'Retry').click()
  await expect(log(page).getByText(markup, { exact: true })).toBeVisible()
  await expect(log(page).locator('img')).toHaveCount(0)
  for (let i = 1; i < 5; i++) {
    await send(page, `Vielä ${i}`)
    await expect(log(page).getByRole('listitem')).toHaveCount(1 + 2 * (i + 1))
  }
  await expect(page.getByText('Practice turn limit reached.', { exact: false })).toBeVisible()
  await expect(button(page, 'Send')).toHaveCount(0)
  await button(page, 'Start over').click()
  await expect(input(page)).toBeFocused()
  await expect(log(page).getByRole('listitem')).toHaveCount(1)
  await link(page, 'Back to conversations').click()
  await expect(heading(page, 'A1 · Beginner')).toBeFocused()
})

test('composer stays usable with a reduced phone viewport in light and dark mode', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  for (const [width, colorScheme] of [[360, 'dark'], [430, 'light']] as const) {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width, height: 740 })
    await page.goto(room)
    await page.reload()
    await expect(heading(page, 'Pick up a delivery')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(log(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(button(page, 'Get a hint')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(input(page)).toBeFocused()
    // Emulate the reduced area above a software keyboard.
    await page.setViewportSize({ width, height: 380 })
    await input(page).scrollIntoViewIfNeeded()
    await input(page).fill('Tulen alas.')
    await expect(button(page, 'Send')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: testInfo.outputPath(`${width}-${colorScheme}-composer.png`) })
  }
})
