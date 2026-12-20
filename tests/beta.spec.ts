import { randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const password = 'original-browser-beta-password'
const delivery = 'Courier entrance call'

async function enterAccount(page: Page, mode: 'Sign up' | 'Sign in', email: string, secret = password) {
  await page.getByRole('banner').getByRole('button', { name: 'Account options' }).click()
  await page.getByRole('group', { name: 'Account actions' }).getByRole('button', {
    name: mode === 'Sign up' ? 'Create account' : mode, exact: true,
  }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Email').fill(email)
  await dialog.getByLabel('Password').fill(secret)
  await dialog.getByRole('button', { name: mode, exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await button(page, 'Account options').click()
  await expect(page.getByRole('group', { name: 'Account actions' }).getByText(email)).toBeVisible()
  await button(page, 'Account options').click()
}

async function signOutAccount(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Account options' }).click()
  await page.getByRole('banner').getByRole('button', { name: 'Sign out' }).click()
}

test('account progress recovers from failures and follows the signed-in account across browsers', async ({ page, browser, baseURL }) => {
  test.skip(process.env.AUTH_E2E !== '1', 'Requires the API and dedicated beta database.')
  test.setTimeout(75_000)
  const a = 'a-' + randomUUID() + '@example.test'
  const b = 'b-' + randomUUID() + '@example.test'
  await page.setViewportSize({ width: 430, height: 720 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.route('**/api/progress', route => route.fulfill({ status: 503, json: { error: 'Temporary failure' } }), { times: 1 })
  await page.goto('/')
  await enterAccount(page, 'Sign up', a)
  await link(page, 'Progress').click()
  await expect(page.getByRole('alert')).toHaveText('Could not load your progress.')
  await button(page, 'Retry progress').click()
  await expect(page.getByText('0 of 4 conversations completed')).toBeVisible()
  await page.goto('/#/practice/deliveries/a1')
  await link(page, 'Courier entrance call').click()
  await expect(page.getByRole('progressbar', { name: 'Lesson steps' })).toHaveAttribute('value', '1')
  await button(page, 'A').click()
  await button(page, 'Try the call').click()
  await expect(page.getByRole('progressbar', { name: 'Lesson steps' })).toHaveAttribute('value', '2')
  await page.route('**/api/progress/delivery-door-b', route => route.fulfill({ status: 503, json: { error: 'Temporary failure' } }), { times: 1 })
  await button(page, 'Entrance B').click({ timeout: 12_000 })
  await expect(page.getByRole('progressbar', { name: 'Lesson steps' })).toHaveAttribute('value', '3')
  await expect(page.getByRole('alert')).toContainText('Could not save completion')
  await expect(page.getByRole('heading', { name: /Correct/ })).toBeVisible()
  const saved = page.waitForResponse(response => response.url().endsWith('/api/progress/delivery-door-b') && response.ok())
  await button(page, 'Retry save').click()
  await saved
  await expect(button(page, 'Retry save')).toHaveCount(0)
  await link(page, 'Back to conversations').click()
  await link(page, 'Progress').click()
  await expect(page.getByText('1 of 4 conversations completed')).toBeVisible()
  await page.reload()
  await expect(link(page, delivery)).toBeVisible()

  await page.goto('/#/lesson/delivery-vocabulary')
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance A' }).check()
  await page.route('**/api/progress/delivery-vocabulary', route => route.fulfill({ status: 503 }), { times: 1 })
  await button(page, 'Check answer').click()
  await expect(page.getByRole('heading', { name: 'Not quite' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Could not save completion')
  const vocabularySaved = page.waitForResponse(response => response.url().endsWith('/api/progress/delivery-vocabulary') && response.ok())
  await button(page, 'Retry save').click()
  await vocabularySaved
  await expect(button(page, 'Retry save')).toHaveCount(0)
  const savedProgress = await page.request.get('/api/progress')
  const completion = (await savedProgress.json()).completions.find((item: { lessonId: string }) =>
    item.lessonId === 'delivery-vocabulary')
  expect(completion).toMatchObject({ lessonId: 'delivery-vocabulary', revision: 1 })
  await button(page, 'Try again').click()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  await page.goto('/#/progress')
  await page.reload()
  await expect(page.getByText('Vocabulary · Completed', { exact: true })).toBeVisible()
  const readProgress = await page.request.get('/api/progress')
  expect((await readProgress.json()).completions.filter((item: { lessonId: string }) =>
    item.lessonId === 'delivery-vocabulary')).toEqual([completion])

  const context = await browser.newContext({ baseURL })
  try {
    const second = await context.newPage()
    await second.goto('/#/progress')
    await enterAccount(second, 'Sign in', a)
    await expect(link(second, delivery)).toBeVisible()
    await expect(second.getByText('Vocabulary · Completed', { exact: true })).toBeVisible()
    await signOutAccount(second)
    await enterAccount(second, 'Sign up', b)
    await expect(second.getByText('0 of 4 conversations completed')).toBeVisible()
    await expect(second.getByText('Earlier delivery practice')).toHaveCount(0)
    await expect(link(second, delivery)).toHaveCount(0)
  } finally {
    await context.close()
  }

  await page.route('**/api/progress', route => route.fulfill({ status: 401, json: { error: 'Sign-in required.' } }), { times: 1 })
  await page.reload()
  await expect(page.getByText('Your session expired. Sign in to sync your progress.')).toBeVisible()
  await button(page, 'Sign in to continue').click()
  await expect(page.getByRole('dialog').getByLabel('Email')).toBeFocused()
})

test('missing lessons, privacy and help have usable navigation at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/#/lesson/unknown')
  await expect(page.getByRole('heading', { name: 'Lesson unavailable' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(link(page, 'Back to topics')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Conversation practice' })).toBeFocused()
  await link(page, 'Settings').click()
  await expect(page).toHaveTitle('Settings · Clinora')
  await link(page, 'Privacy').click()
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeFocused()
  await expect(page).toHaveTitle('Privacy · Clinora')
  await expect(page.getByText(/Clinora’s server/)).toBeVisible()
  await expect(page.getByText(/session cookie keeps/)).toBeVisible()
  await link(page, 'Help').click()
  await expect(page.getByRole('heading', { name: 'Help' })).toBeFocused()
  await expect(link(page, 'Browse conversations')).toBeVisible()
})

test('the test inbox link resets the password and returns to normal sign-in', async ({ page }) => {
  const sink = process.env.AUTH_MAIL_SINK
  test.skip(process.env.AUTH_E2E !== '1' || !sink, 'Requires the API and test mail sink.')
  test.setTimeout(60_000)
  const email = 'recover-' + randomUUID() + '@example.test'
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await enterAccount(page, 'Sign up', email)
  await signOutAccount(page)
  await page.getByRole('banner').getByRole('button', { name: 'Account options' }).click()
  await page.getByRole('group', { name: 'Account actions' }).getByRole('button', { name: 'Sign in' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Forgot password?' }).click()
  await dialog.getByLabel('Email').fill(email)
  await dialog.getByRole('button', { name: 'Send reset link' }).click()
  await expect(dialog.getByRole('status')).toContainText('If an account matches that email')
  let resetLink: string | undefined
  await expect.poll(async () => {
    for (const file of await readdir(sink!).catch(() => [])) {
      if (!file.endsWith('.json')) continue
      const mail = await readFile(join(sink!, file), 'utf8').then(JSON.parse).catch(() => null)
      if (mail?.to === email) resetLink = mail.link
    }
    return Boolean(resetLink)
  }).toBe(true)
  const response = await page.request.get(new URL(resetLink!).origin)
  expect(response.headers()['referrer-policy']).toBe('no-referrer')
  await page.goto(resetLink!)
  await expect(page).toHaveURL(/#\/reset-password$/)
  await expect(page).toHaveTitle('Reset password · Clinora')
  await expect(dialog).toHaveCount(0)
  await page.setViewportSize({ width: 360, height: 400 })
  const newPassword = 'changed-browser-beta-password'
  await page.getByLabel('New password').fill(newPassword)
  await button(page, 'Reset password').click()
  await expect(page.getByRole('status')).toContainText('Password updated')
  await button(page, 'Sign in').click()
  await expect(dialog.getByLabel('Email')).toBeFocused()
  await dialog.getByLabel('Email').fill(email)
  await dialog.getByLabel('Password').fill(newPassword)
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  await expect(dialog).toHaveCount(0)
  await button(page, 'Account options').click()
  await expect(page.getByRole('group', { name: 'Account actions' }).getByText(email)).toBeVisible()
  await button(page, 'Account options').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
