import { expect, test, type Page } from '@playwright/test'

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const practice = 'Conversation practice'
const delivery = 'Pick up a delivery'
const scripted = 'Courier entrance call'
const deliveryLevel = '/#/practice/deliveries/a1'

test('topic, level and conversation navigation support keyboard, Back and refresh', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.goto('/')
  await expect(heading(page, practice)).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Main navigation' })
  await expect(nav.getByRole('link')).toHaveText([practice, 'Talk with AI'])
  await expect(nav.getByRole('link', { name: practice })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Tab')
  await expect(link(page, 'Clinora')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(link(page, practice)).toBeFocused()
  await expect(link(page, practice)).toHaveCSS('outline-width', '2px')
  await link(page, 'Deliveries').click()
  await expect(heading(page, 'Deliveries')).toBeFocused()
  await link(page, 'A1 · Beginner').click()
  await expect(heading(page, 'A1 · Beginner')).toBeFocused()
  await page.reload()
  await expect(link(page, delivery)).toBeVisible()
  await link(page, delivery).click()
  await expect(heading(page, delivery)).toBeFocused()
  await page.reload()
  await expect(page.getByRole('log', { name: 'Conversation transcript' })
    .getByRole('button', { name: 'Play message', exact: true })).toBeVisible()
  await page.goBack()
  await expect(link(page, delivery)).toBeFocused()
  await page.goBack()
  await expect(link(page, 'A1 · Beginner')).toBeFocused()
  await page.goBack()
  await expect(link(page, 'Deliveries')).toBeFocused()
  await link(page, 'Progress').click()
  await expect(page.getByText('0 of 4 conversations completed')).toBeVisible()
  await link(page, 'Browse conversations').click()
  await expect(heading(page, practice)).toBeFocused()
})

test('shared Home, Library and skill URLs lead to the new catalogue', async ({ page }) => {
  for (const path of ['home', 'library']) {
    await page.goto('/#/' + path)
    await expect(page).toHaveURL(/#\/practice$/)
    await expect(heading(page, practice)).toBeVisible()
  }
  for (const path of ['vocabulary', 'listen-and-speak', 'conversation']) {
    await page.goto('/#/' + path)
    await expect(page).toHaveURL(/#\/practice\/deliveries\/a1$/)
    await expect(link(page, delivery)).toBeVisible()
  }
})

test('scripted reviews count once and keep their original progress ID', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.playbackRate = 4
      return play.call(this)
    }
  })
  await page.goto(deliveryLevel)
  await link(page, scripted).click()
  await button(page, 'A').click()
  await link(page, 'Back to conversations').click()
  await expect(link(page, scripted)).toBeFocused()
  await link(page, 'Progress').click()
  await expect(page.getByText('0 of 4 conversations completed')).toBeVisible()
  await page.goto(deliveryLevel)
  await link(page, scripted).click()
  await button(page, 'A').click()
  await button(page, 'Try the call').click()
  await button(page, 'Entrance A').click()
  await expect(heading(page, 'The courier is at entrance B.')).toBeFocused()
  await link(page, 'Back to conversations').click()
  await link(page, 'Progress').click()
  await page.reload()
  await expect(page.getByText('1 of 4 conversations completed')).toBeVisible()
  await link(page, scripted).click()
  await button(page, 'A').click()
  await button(page, 'Try the call').click()
  await button(page, 'Entrance B').click()
  await link(page, 'Back to Progress').click()
  await expect(link(page, scripted)).toBeFocused()
  await expect(page.getByText('1 of 4 conversations completed')).toBeVisible()
})

test('browser Back stops room audio and direct calls exit to their level', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      Object.defineProperty(window, 'activeClip', { value: this, configurable: true })
      return play.call(this)
    }
  })
  const title = 'Reschedule an apartment viewing'
  await page.goto('/#/practice/housing/a2')
  await link(page, title).click()
  await button(page, 'Wednesday, 16:00').click()
  await button(page, 'Try the call').click()
  await expect(page.getByRole('status')).toHaveText('Playing')
  await page.goBack()
  await expect(link(page, title)).toBeFocused()
  expect(await page.evaluate(() => Object.getOwnPropertyDescriptor(window, 'activeClip')?.value.paused)).toBe(true)
  await page.goto('/#/lesson/maintenance-reschedule')
  await link(page, 'Back to conversations').click()
  await expect(page).toHaveURL(/#\/practice\/maintenance\/a2$/)
  await expect(link(page, 'Reschedule a maintenance visit')).toBeFocused()
})

test('desktop sidebar and mobile toolbar keep sign-in in the account menu', async ({ page }) => {
  for (const width of [1200, 360, 430]) {
    await page.setViewportSize({ width, height: 720 })
    await page.goto('/')
    const shell = page.getByRole('banner')
    const openAccount = button(page, 'Account options')
    await expect(shell).toHaveCSS('position', width === 1200 ? 'fixed' : 'relative')
    await expect(button(page, 'Sign in')).toHaveCount(0)
    if (width === 1200) {
      expect((await openAccount.boundingBox())!.y).toBeGreaterThan((await link(page, 'Settings').boundingBox())!.y)
      expect((await link(page, 'Settings').boundingBox())!.y).toBeGreaterThan((await link(page, practice).boundingBox())!.y)
    }
    await link(page, 'Settings').click()
    await expect(heading(page, 'Settings')).toBeFocused()
    await openAccount.click()
    await expect(page.getByRole('group', { name: 'Account actions' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(openAccount).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('Clinora keeps earlier guest progress after reload', async ({ page }) => {
  const legacy = 'sano-vaan:completed:delivery-vocabulary'
  const current = 'clinora:completed:delivery-vocabulary'
  await page.addInitScript(key => {
    if (!sessionStorage.getItem('block-migration')) return
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) throw new DOMException('Storage full', 'QuotaExceededError')
      setItem.call(this, name, value)
    }
  }, current)
  await page.goto('/#/progress')
  await page.evaluate(({ legacy }) => {
    localStorage.setItem(legacy, '1')
    sessionStorage.setItem('block-migration', '1')
  }, { legacy })

  await page.reload()
  await expect(page).toHaveTitle('Progress · Clinora')
  await expect(page.getByText('Vocabulary · Completed')).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), legacy)).toBe('1')
  expect(await page.evaluate(key => localStorage.getItem(key), current)).toBeNull()

  await page.evaluate(() => sessionStorage.removeItem('block-migration'))
  await page.reload()
  await expect(page.getByText('Vocabulary · Completed')).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), legacy)).toBeNull()
  expect(await page.evaluate(key => localStorage.getItem(key), current)).toBe('1')

  await page.reload()
  await expect(page.getByText('Vocabulary · Completed')).toBeVisible()
})
