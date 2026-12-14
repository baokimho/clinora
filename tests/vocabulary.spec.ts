import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

test('guest vocabulary records one completion after submission and keeps it after reload', async ({ page }) => {
  await page.goto('/')
  await link(page, 'Start vocabulary').click()
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance A' }).check()
  await page.goBack()
  await expect(link(page, 'Start vocabulary')).toBeFocused()
  await link(page, 'Progress').click()
  await expect(page.getByText('0 of 3 activities completed')).toBeVisible()

  await page.goto('/#/lesson/delivery-vocabulary')
  await page.reload()
  await expect(heading(page, 'Pick up a delivery')).toBeFocused()
  await expect(page.locator('[lang=fi]').getByText('ovi', { exact: true })).toBeVisible()
  await expect(page.locator('[lang=fi]').getByText('tulen alas', { exact: true })).toBeVisible()
  await button(page, 'Check your recall').click()
  await expect(heading(page, 'Check your recall')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'At entrance A' })).toBeFocused()
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await expect(button(page, 'Check answer')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(heading(page, 'Not quite')).toBeFocused()
  await expect(page.locator('[lang=fi]').getByText('B-ovella', { exact: true })).toBeVisible()
  await button(page, 'Try again').click()
  await expect(heading(page, 'Learn the phrases')).toBeFocused()
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await expect(heading(page, 'Correct!')).toBeFocused()
  await link(page, 'Continue to Listen & Speak').click()
  await expect(heading(page, 'Listen & Speak')).toBeFocused()
  await page.reload()
  await expect(heading(page, 'Listen & Speak')).toBeFocused()
  await expect(link(page, 'Start listening and speaking')).toBeVisible()
  await page.goto('/#/conversation')
  await page.reload()
  await expect(heading(page, 'Conversation')).toBeFocused()
  await expect(link(page, 'Start conversation')).toBeVisible()
  await link(page, 'Progress').click()
  await page.reload()
  await expect(page.getByText('1 of 3 activities completed')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Vocabulary' })).toHaveText('VocabularyCompleted')
  await expect(page.getByText('0 of 3 lessons completed')).toBeVisible()
})

test('vocabulary audio can retry, switches clips and stops on exit', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    const clips: HTMLMediaElement[] = []
    Object.defineProperty(window, 'vocabularyClips', { value: clips })
    HTMLMediaElement.prototype.play = function () {
      clips.push(this)
      if (clips.length === 1) return Promise.reject(new Error('Audio failed'))
      this.playbackRate = 0.5
      return play.call(this)
    }
  })
  await page.goto('/')
  await link(page, 'Start vocabulary').click()
  const examples = page.getByRole('button', { name: 'Play example', exact: true })
  await expect(page.getByText('Demo voice', { exact: true })).toHaveCount(2)
  await examples.first().click()
  await expect(page.getByText('Audio unavailable')).toBeVisible()
  await expect(page.getByText('Mä oon A-ovella.', { exact: true })).toBeVisible()
  await button(page, 'Try audio again').click()
  await expect(page.getByText('Playing', { exact: true })).toHaveCount(1)
  await button(page, 'Pause').click()
  await button(page, 'Resume').click()
  await examples.click()
  await expect(page.getByText('Playing', { exact: true })).toHaveCount(1)
  const pausedClips = () => page.evaluate(() =>
    (Object.getOwnPropertyDescriptor(window, 'vocabularyClips')?.value as HTMLMediaElement[])
      .map(clip => clip.paused))
  expect(await pausedClips()).toEqual([true, true, true, false])
  await link(page, 'Back to Vocabulary').click()
  await expect(link(page, 'Start vocabulary')).toBeFocused()
  expect(await pausedClips()).toEqual([true, true, true, true])
})

test('guest vocabulary can retry browser persistence without leaving feedback', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    let failed = false
    Storage.prototype.setItem = function (key, value) {
      if (key === 'sano-vaan:completed:delivery-vocabulary' && !failed) {
        failed = true
        throw new DOMException('Temporary storage failure', 'QuotaExceededError')
      }
      return setItem.call(this, key, value)
    }
  })
  await page.goto('/#/lesson/delivery-vocabulary')
  await button(page, 'Check your recall').click()
  await page.getByRole('radio', { name: 'At entrance B' }).check()
  await button(page, 'Check answer').click()
  await expect(page.getByRole('alert')).toContainText('Could not save completion')
  await button(page, 'Retry save').click()
  await expect(heading(page, 'Correct!')).toBeVisible()
  await expect(button(page, 'Retry save')).toHaveCount(0)
  await link(page, 'Back to Vocabulary').click()
  await expect(page).toHaveURL(/#\/vocabulary$/)
  await expect(link(page, 'Start vocabulary')).toBeFocused()
  await link(page, 'Progress').click()
  await page.reload()
  await expect(page.getByText('1 of 3 activities completed')).toBeVisible()
})
