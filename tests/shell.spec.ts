import { expect, test, type Page } from '@playwright/test'

const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main navigation' })
  .getByRole('link', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const homeTitle = 'Practise Finnish for everyday situations.'
const deliveryTitle = 'Pick up a delivery'

test('keyboard navigation, Back, and refresh work across shell destinations', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 })
  await page.goto('/')
  await expect(heading(page, homeTitle)).toBeVisible()
  await expect(nav(page, 'Home')).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Tab')
  await expect(link(page, 'Sano Vaan')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(nav(page, 'Home')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(nav(page, 'Library')).toBeFocused()
  await expect(nav(page, 'Library')).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Enter')
  await expect(heading(page, 'Library')).toBeFocused()
  await expect(nav(page, 'Library')).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Tab')
  await expect(link(page, deliveryTitle)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(heading(page, deliveryTitle)).toBeFocused()
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(link(page, 'Back to lessons')).toHaveCount(1)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.reload()
  await expect(heading(page, deliveryTitle)).toBeFocused()
  await expect(heading(page, 'Learn')).toBeVisible()
  await page.goBack()
  await expect(link(page, deliveryTitle)).toBeFocused()
  await nav(page, 'Progress').click()
  await expect(nav(page, 'Progress')).toHaveAttribute('aria-current', 'page')
  await expect(heading(page, 'Complete your first lesson')).toBeVisible()
  await page.reload()
  await expect(heading(page, 'Progress')).toBeFocused()
  await link(page, 'Browse lessons').click()
  await expect(heading(page, 'Library')).toBeFocused()
  await nav(page, 'Home').click()
  await expect(heading(page, homeTitle)).toBeFocused()
})

test('only Review records completion and each lesson is counted once across reloads', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      this.playbackRate = 4
      return play.call(this)
    }
  })
  await page.goto('/')
  await link(page, 'Start lesson').click()
  await button(page, 'A').click()
  await link(page, 'Back to Home').click()
  await expect(link(page, 'Start lesson')).toBeFocused()
  await nav(page, 'Progress').click()
  await expect(page.getByText('0 of 3 lessons completed')).toBeVisible()
  await nav(page, 'Home').click()
  await link(page, 'Start lesson').click()
  await expect(button(page, 'Try the call')).toHaveCount(0)
  await button(page, 'A').click()
  await button(page, 'Try the call').click()
  await button(page, 'Entrance A').click()
  await expect(heading(page, 'The courier is at entrance B.')).toBeFocused()
  await link(page, 'Back to Home').click()
  await expect(link(page, 'Start lesson')).toBeFocused()
  await nav(page, 'Progress').click()
  await expect(page.getByText('1 of 3 lessons completed')).toBeVisible()
  await page.reload()
  await expect(page.getByText('1 of 3 lessons completed')).toBeVisible()
  await link(page, deliveryTitle).click()
  await button(page, 'A').click()
  await button(page, 'Try the call').click()
  await button(page, 'Entrance B').click()
  await link(page, 'Back to Progress').click()
  await expect(link(page, deliveryTitle)).toBeFocused()
  await expect(page.getByText('1 of 3 lessons completed')).toBeVisible()
  await expect(link(page, deliveryTitle)).toHaveCount(1)
})

test('browser Back stops room audio and a direct room link exits to Library', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      Object.defineProperty(window, 'activeClip', { value: this, configurable: true })
      return play.call(this)
    }
  })
  const title = 'Reschedule an apartment viewing'
  await page.goto('/#/library')
  await link(page, title).click()
  await button(page, 'Wednesday, 16:00').click()
  await button(page, 'Try the call').click()
  await expect(page.getByRole('status')).toHaveText('Playing')
  await page.goBack()
  await expect(link(page, title)).toBeFocused()
  expect(await page.evaluate(() => Object.getOwnPropertyDescriptor(window, 'activeClip')?.value.paused)).toBe(true)
  await page.goto('/#/lesson/maintenance-reschedule')
  await expect(heading(page, 'Reschedule a maintenance visit')).toBeFocused()
  await link(page, 'Back to lessons').click()
  await expect(page).toHaveURL(/#\/library$/)
  await expect(link(page, 'Reschedule a maintenance visit')).toBeFocused()
})

test('shell layout supports phone and desktop in both appearance modes', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  for (const width of [360, 430, 1200]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: 800 })
      await page.emulateMedia({ colorScheme })
      await page.goto('/')
      await expect(heading(page, homeTitle)).toBeVisible()
      const capture = async (view: string) => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        await page.screenshot({ path: testInfo.outputPath(`${width}-${colorScheme}-${view}.png`), fullPage: true })
      }
      await expect(page.locator('html')).toHaveCSS('background-color', colorScheme === 'dark' ? 'rgb(13, 22, 38)' : 'rgb(247, 245, 239)')
      const navigation = page.getByRole('navigation')
      await expect(navigation).toHaveCSS('position', width < 704 ? 'fixed' : 'static')
      for (const item of await navigation.getByRole('link').all()) {
        const box = await item.boundingBox()
        expect(box!.height).toBeGreaterThanOrEqual(44)
        expect(box!.width).toBeGreaterThanOrEqual(44)
      }
      await capture('home')
      await nav(page, 'Library').click()
      await expect(heading(page, 'Library')).toBeVisible()
      await expect(page.getByRole('main').getByRole('link')).toHaveCount(3)
      await capture('library')
      await nav(page, 'Progress').click()
      await expect(heading(page, 'Complete your first lesson')).toBeVisible()
      await capture('progress')
      await link(page, 'Browse lessons').click()
      await link(page, 'Reschedule an apartment viewing').click()
      await expect(heading(page, 'Reschedule an apartment viewing')).toBeFocused()
      await expect(page.getByRole('navigation')).toHaveCount(0)
      await capture('room')
    }
  }
})
