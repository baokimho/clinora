import { expect, test, type Page } from '@playwright/test'

const lessons = [
  {
    id: 'delivery-door-b',
    title: 'Pick up a delivery',
    goal: 'Find the courier’s entrance',
    sampleCue: 'A-ovella',
    sampleCorrect: 'A',
    sampleWrong: 'B',
    sampleFeedback: 'The example mentions entrance A.',
    question: 'Which entrance is the courier at?',
    ask: 'Ask which entrance',
    learner: 'Anteeksi, A- vai B-ovella?',
    correct: 'Entrance B',
    wrong: 'Entrance A',
    outcome: 'The courier is at entrance B.',
    callCue: 'B-ovella',
    meaning: 'at entrance B',
  },
  {
    id: 'maintenance-reschedule',
    title: 'Reschedule a maintenance visit',
    goal: 'Confirm a new time',
    sampleCue: 'Käviskö sulle',
    sampleCorrect: '08:00',
    sampleWrong: '09:00',
    sampleFeedback: 'The example suggests 08:00.',
    question: 'Choose the new time',
    ask: 'Ask for the new time',
    learner: 'Anteeksi, monelta sä tuut?',
    correct: '10:00',
    wrong: '09:00',
    outcome: 'The new time is 10:00.',
    callCue: 'Käviskö sulle kymmeneltä?',
    meaning: 'Would ten work for you?',
    detail: '09:00 was the original time. 10:00 is the new time.',
  },
  {
    id: 'apartment-viewing-reschedule',
    title: 'Reschedule an apartment viewing',
    goal: 'Confirm a new day and time',
    sampleCue: 'keskiviikkona neljältä iltapäivällä',
    sampleCorrect: 'Wednesday, 16:00',
    sampleWrong: 'Thursday, 16:00',
    sampleFeedback: '16:00 is right. The example suggests Wednesday.',
    question: 'Choose the new viewing',
    ask: 'Ask for the new day and time',
    learner: 'Anteeksi, mikä päivä ja monelta?',
    correct: 'Thursday, 18:00',
    wrong: 'Tuesday, 18:00',
    outcome: 'The new viewing is Thursday at 18:00.',
    callCue: 'Käviskö torstaina kuudelta illalla?',
    meaning: 'Would Thursday at six in the evening work?',
    detail: '18:00 is the right time. Tuesday was the original day. The new day is Thursday.',
  },
] as const

const choose = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true })
const link = (page: Page, label: string) => page.getByRole('link', { name: label, exact: true })
const heading = (page: Page, label: string) => page.getByRole('heading', { name: label, exact: true })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play
    const clips: HTMLMediaElement[] = []
    Object.defineProperty(window, 'playedClips', { value: clips })
    HTMLMediaElement.prototype.play = function () {
      clips.push(this)
      this.playbackRate = 4
      return play.call(this)
    }
  })
})

const cataloguePath = {
  'delivery-door-b': '/#/practice/deliveries/a1',
  'maintenance-reschedule': '/#/practice/maintenance/a2',
  'apartment-viewing-reschedule': '/#/practice/housing/a2',
} as const
const catalogueTitle = (lesson: typeof lessons[number]) =>
  lesson.id === 'delivery-door-b' ? 'Courier entrance call' : lesson.title

const playedClips = (page: Page) => page.evaluate(() => {
  const clips = Object.getOwnPropertyDescriptor(window, 'playedClips')?.value as HTMLMediaElement[]
  return clips.map(clip => ({ file: new URL(clip.src).pathname, paused: clip.paused }))
})

for (const lesson of lessons) {
  test(`${lesson.id} runs the shared warm-up, direct call, clarification, and review`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto(cataloguePath[lesson.id])
    await expect(link(page, catalogueTitle(lesson))).toHaveAccessibleDescription(lesson.goal)
    await link(page, catalogueTitle(lesson)).click()
    await expect(heading(page, lesson.title)).toBeFocused()
    await expect(page.getByText(lesson.goal, { exact: true })).toBeVisible()
    const learn = page.getByRole('region', { name: 'Learn' })
    const practice = page.getByRole('region', { name: 'Practise' })
    await expect(learn.locator('mark')).toHaveText(lesson.sampleCue)
    await expect(learn.locator('p[lang=fi]')).toBeVisible()
    if (lesson.id === 'delivery-door-b') {
      await learn.getByRole('button', { name: 'Play example' }).click()
      await expect(learn.getByText('Demo voice')).toBeVisible()
      await expect(learn.getByRole('status')).toHaveText('Playback finished')
      expect((await playedClips(page)).at(-1)?.file).toBe('/audio/delivery-door-b/example-entrance-a.wav')
    } else {
      await expect(learn.getByText('Text example')).toBeVisible()
      await expect(learn.getByRole('button')).toHaveCount(0)
    }

    await choose(page, lesson.sampleWrong).click()
    await expect(practice.getByText(lesson.sampleFeedback, { exact: false })).toBeVisible()
    await choose(page, lesson.sampleCorrect).click()
    await expect(practice.getByText(/^Correct\./)).toBeVisible()
    await choose(page, 'Try the call').click()
    await expect(learn).toHaveCount(0)
    const conversation = page.getByRole('list', { name: 'Conversation' })
    const answer = page.getByRole('region', { name: lesson.question })
    await expect(answer).toBeVisible()
    await expect(conversation.locator('.voice-message + .answer-card')).toHaveCount(1)
    expect((await playedClips(page)).at(-1)?.file).toBe(`/audio/${lesson.id}/opening.wav`)
    await choose(page, lesson.wrong).click()
    await expect(heading(page, lesson.outcome)).toBeFocused()
    const review = page.locator('.review-card')
    await expect(review.locator('mark')).toHaveText(lesson.callCue)
    await expect(review.getByText(lesson.meaning, { exact: true })).toBeVisible()
    if ('detail' in lesson) await expect(review.getByText(lesson.detail)).toBeVisible()

    await choose(page, 'Try again').click()
    await expect(page.getByText('Warm-up', { exact: true })).toBeFocused()
    await expect(choose(page, 'Try the call')).toHaveCount(0)
    await choose(page, lesson.sampleCorrect).click()
    await choose(page, 'Try the call').click()
    await choose(page, lesson.ask).click()
    await expect(conversation.getByRole('listitem')).toHaveCount(3)
    await expect(conversation.getByText(lesson.learner)).toHaveAttribute('lang', 'fi')
    await expect(answer).toBeVisible()
    await expect(conversation.getByRole('listitem').last().locator('.voice-message + .answer-card')).toBeVisible()
    await expect(choose(page, lesson.ask)).toHaveCount(0)
    expect((await playedClips(page)).at(-1)?.file).toBe(`/audio/${lesson.id}/reply.wav`)
    await choose(page, lesson.correct).click()
    await expect(heading(page, `Correct. ${lesson.outcome}`)).toBeFocused()
    await link(page, 'Back to conversations').click()
    await expect(link(page, catalogueTitle(lesson))).toBeFocused()
  })
}

test('keyboard navigation reaches the inline answers after audio failure and explains a wrong viewing time', async ({ page }) => {
  const lesson = lessons[2]
  await page.route('**/apartment-viewing-reschedule/opening.wav', route => route.abort())
  await page.goto(cataloguePath[lesson.id])
  await link(page, catalogueTitle(lesson)).click()
  await choose(page, lesson.sampleCorrect).click()
  await choose(page, 'Try the call').click()
  const turn = page.locator('.voice-turn')
  await expect(turn.getByRole('status')).toHaveText('Audio unavailable')
  await expect(turn.locator('p[lang=fi]')).toContainText(lesson.callCue)
  await expect(heading(page, lesson.question)).toBeFocused()
  for (let i = 0; i < 2; i++) await page.keyboard.press('Tab')
  await expect(choose(page, 'Thursday, 17:00')).toBeFocused()
  await expect(choose(page, 'Thursday, 17:00')).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Enter')
  await expect(heading(page, lesson.outcome)).toBeFocused()
  await expect(page.getByText('Thursday is the right day. 17:00 was the original time. The new time is 18:00.')).toBeVisible()
})

test('replay keeps an open answer and switching or retrying stops audio', async ({ page }) => {
  const lesson = lessons[0]
  await page.goto(cataloguePath[lesson.id])
  await link(page, catalogueTitle(lesson)).click()
  await choose(page, lesson.sampleCorrect).click()
  await choose(page, 'Try the call').click()
  await expect(choose(page, lesson.correct)).toBeVisible()
  await choose(page, 'Replay').click()
  await expect(page.getByRole('status')).toHaveText('Playing')
  await expect(choose(page, lesson.correct)).toBeVisible()
  await choose(page, lesson.correct).click()
  await choose(page, 'Try again').click()
  expect((await playedClips(page)).every(clip => clip.paused)).toBe(true)

  await choose(page, 'Play example').click()
  await expect(page.getByRole('status')).toHaveText('Playing')
  await link(page, 'Back to conversations').click()
  expect((await playedClips(page)).every(clip => clip.paused)).toBe(true)
  const next = lessons[1]
  await link(page, 'Conversation practice').click()
  await link(page, 'Home maintenance').click()
  await link(page, 'A2 · Elementary').click()
  await link(page, next.title).click()
  await expect(heading(page, next.title)).toBeFocused()
  await expect(choose(page, 'Try the call')).toHaveCount(0)
  await choose(page, next.sampleCorrect).click()
  await choose(page, 'Try the call').click()
  await expect(page.getByRole('status')).toHaveText('Playing')
  const clips = await playedClips(page)
  expect(clips.slice(0, -1).every(clip => clip.paused)).toBe(true)
  expect(clips.at(-1)).toEqual({ file: '/audio/maintenance-reschedule/opening.wav', paused: false })
})

test('phone layouts keep warm-up content together and attach the answer to its voice turn', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  for (const width of [360, 430]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      const lesson = colorScheme === 'dark' ? lessons[2] : width === 360 ? lessons[0] : lessons[1]
      const screenshot = (phase: string) => page.screenshot({
        path: testInfo.outputPath(`${width}-${colorScheme}-${phase}.png`),
        fullPage: true,
      })
      await page.setViewportSize({ width, height: 680 })
      await page.emulateMedia({ colorScheme })
      await page.goto(cataloguePath[lesson.id])
      await expect(link(page, catalogueTitle(lesson))).toBeVisible()
      await screenshot('picker')
      await link(page, catalogueTitle(lesson)).click()
      const practice = page.getByRole('region', { name: 'Practise' })
      expect((await practice.boundingBox())!.y + (await practice.boundingBox())!.height).toBeLessThan(680)
      await screenshot('warmup')
      await choose(page, lesson.sampleCorrect).click()
      await choose(page, 'Try the call').click()
      const card = page.locator('.voice-message + .answer-card')
      await expect(card).toBeVisible()
      await expect(card).toHaveCSS('position', 'static')
      const turn = await page.locator('.voice-message').boundingBox()
      const answer = await card.boundingBox()
      expect(Math.abs(turn!.y + turn!.height - answer!.y)).toBeLessThan(2)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      for (const control of await card.getByRole('button').all()) {
        const box = await control.boundingBox()
        expect(box!.height).toBeGreaterThanOrEqual(44)
        expect(box!.width).toBeGreaterThanOrEqual(44)
      }
      await screenshot('answer')
    }
  }
})
