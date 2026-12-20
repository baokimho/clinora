import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('sign up, restore on reload, sign out and sign in from the app shell', async ({ page }) => {
  test.skip(process.env.AUTH_E2E !== '1', 'Set AUTH_E2E=1 with the backend and a test database running.')
  test.setTimeout(60_000)
  const email = 'browser-' + randomUUID() + '@example.test'
  const password = 'only-for-this-test-run'
  const dialog = page.getByRole('dialog')
  const shell = page.getByRole('banner')
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/')
  await shell.getByRole('button', { name: 'Account options' }).click()
  await page.getByRole('group', { name: 'Account actions' }).getByRole('button', { name: 'Create account' }).click()
  await dialog.getByLabel('Email').fill(email)
  await dialog.getByLabel('Password').fill(password)
  await dialog.getByRole('button', { name: 'Sign up' }).click()
  await expect(shell.getByRole('button', { name: 'Account options' })).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  const saved = await page.context().cookies()
  expect(saved.find(cookie => cookie.name === 'clinora.sid')).toMatchObject({ httpOnly: true, sameSite: 'Lax' })
  await page.reload()
  await shell.getByRole('button', { name: 'Account options' }).click()
  await expect(shell.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await expect(shell.getByRole('group', { name: 'Account actions' }).getByText(email)).toBeVisible()
  await shell.getByRole('button', { name: 'Sign out' }).click()
  await expect(shell.getByRole('button', { name: 'Account options' })).toBeFocused()
  expect((await page.context().cookies()).some(cookie => cookie.name === 'clinora.sid')).toBe(false)

  await shell.getByRole('button', { name: 'Account options' }).click()
  await shell.getByRole('button', { name: 'Sign in' }).click()
  await dialog.getByLabel('Email').fill(email)
  await dialog.getByLabel('Password').fill(password)
  await dialog.getByRole('button', { name: 'Sign in' }).click()
  await expect(shell.getByRole('button', { name: 'Account options' })).toBeFocused()
  await shell.getByRole('button', { name: 'Account options' }).click()
  await shell.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('link', { name: 'Conversation practice' })).toBeVisible()
})
