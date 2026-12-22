import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { evidence, url } from '../playwright.config'

const muscle = '/atlas-assets/muscular-system.glb'
const skeleton = '/atlas-assets/skeletal-system.glb'
const allowedAssets = [muscle, skeleton]
const canvas = (page: Page) => page.locator('canvas')
const status = (page: Page) => page.locator('.stage-top').getByRole('status')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const state = async (page: Page, key: 'camera' | 'target') =>
  (await canvas(page).getAttribute('data-' + key))!.split(',').map(Number)
const distance = async (page: Page) => {
  const eye = await state(page, 'camera')
  const target = await state(page, 'target')
  return Math.hypot(...eye.map((value, index) => value - target[index]))
}
async function ready(page: Page) {
  await expect(status(page)).toHaveText('2 layers visible', { timeout: 60_000 })
  await expect(canvas(page)).toHaveAttribute('data-muscular-system-triangles', '3830537')
  await expect(canvas(page)).toHaveAttribute('data-skeletal-system-triangles', '1888680')
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}
const shot = (page: Page, name: string) => page.screenshot({ path: join(evidence, name + '.png') })

test('desktop render, request isolation and controls', async ({ page, request }) => {
  const assetRequests: string[] = []
  const unexpected: string[] = []
  const externalResponses: string[] = []
  const errors: string[] = []
  const network = await page.context().newCDPSession(page)
  await network.send('Network.enable')
  network.on('Network.requestWillBeSent', event => {
    if (/^https?:/.test(event.request.url) && new URL(event.request.url).origin !== url &&
      event.initiator.stack?.callFrames.some(frame => frame.url.startsWith(url + '/src/'))) {
      unexpected.push(event.request.url)
    }
  })
  // The host browser can inject traffic independently of the application's modules.
  await page.context().route(/^https?:\/\//, route => new URL(route.request().url()).origin === url
    ? route.continue() : route.abort('blockedbyclient'))
  page.on('response', response => {
    if (/^https?:/.test(response.url()) && new URL(response.url()).origin !== url) externalResponses.push(response.url())
  })
  page.on('request', req => {
    if (req.url().startsWith('data:') || req.url().startsWith('blob:')) return
    const target = new URL(req.url())
    if (target.origin !== url) return
    if (target.pathname.startsWith('/atlas-assets/')) assetRequests.push(target.pathname)
    if (['fetch', 'xhr'].includes(req.resourceType()) && !allowedAssets.includes(target.pathname)) unexpected.push(req.url())
  })
  page.on('pageerror', error => {
    const stack = error.stack ?? error.message
    // The workspace document has no inline script. The host can report its blocked
    // fetch as an unhandled rejection from an injected script in that document.
    if (error.message === 'Failed to fetch' && stack.includes(url + '/:') &&
      !stack.includes(url + '/src/') && !stack.includes(url + '/node_modules/')) return
    errors.push(stack)
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await shot(page, 'desktop-1366-front')
  const renderer = await canvas(page).evaluate(element => {
    const context = (element as HTMLCanvasElement).getContext('webgl2')!
    const extension = context.getExtension('WEBGL_debug_renderer_info')
    return extension ? context.getParameter(extension.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER)
  })
  console.log('WebGL renderer:', renderer)
  expect(renderer).toBeTruthy()

  await button(page, 'Back view').click()
  expect((await state(page, 'camera'))[2]).toBeLessThan((await state(page, 'target'))[2])
  await shot(page, 'desktop-back')
  await button(page, 'Left view').click()
  expect((await state(page, 'camera'))[0]).toBeGreaterThan((await state(page, 'target'))[0])
  await shot(page, 'desktop-left')
  await button(page, 'Right view').click()
  expect((await state(page, 'camera'))[0]).toBeLessThan((await state(page, 'target'))[0])
  await button(page, 'Front view').click()
  expect((await state(page, 'camera'))[2]).toBeGreaterThan((await state(page, 'target'))[2])
  const framed = await distance(page)
  await button(page, 'Zoom in').click()
  expect(await distance(page)).toBeLessThan(framed)
  await button(page, 'Zoom in').click()
  await button(page, 'Zoom in').click()
  await shot(page, 'desktop-zoom')
  await button(page, 'Zoom out').click()
  const viewport = page.getByRole('region', { name: 'Interactive anatomy viewport' })
  await viewport.focus()
  const target = await state(page, 'target')
  await page.keyboard.press('ArrowLeft')
  expect(await state(page, 'target')).not.toEqual(target)
  await page.keyboard.press('Home')
  expect(await state(page, 'target')).toEqual(target)
  const eye = await state(page, 'camera')
  const box = (await canvas(page).boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 95, box.y + box.height / 2 + 32, { steps: 8 })
  await page.mouse.up()
  expect(await state(page, 'camera')).not.toEqual(eye)
  await shot(page, 'combined-three-quarter')
  const beforePan = await state(page, 'target')
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(box.x + box.width / 2 + 130, box.y + box.height / 2 + 56, { steps: 6 })
  await page.mouse.up({ button: 'right' })
  expect(await state(page, 'target')).not.toEqual(beforePan)
  const beforeWheel = await distance(page)
  await page.mouse.wheel(0, -95)
  await expect.poll(() => distance(page)).toBeLessThan(beforeWheel)

  const opacity = page.getByRole('slider', { name: 'Muscular System opacity' })
  const boneOpacity = page.getByRole('slider', { name: 'Skeletal System opacity' })
  await opacity.fill('30')
  await boneOpacity.fill('50')
  await button(page, 'Reset camera').click()
  await expect(opacity).toHaveValue('30')
  await expect(boneOpacity).toHaveValue('50')
  await shot(page, 'both-reduced')
  await button(page, 'Hide Muscular System').click()
  await expect(status(page)).toHaveText('1 layer visible')
  await button(page, 'Hide Skeletal System').click()
  await expect(page.getByText('No layers visible')).toBeVisible()
  await button(page, 'Reset viewer').click()
  await expect(opacity).toHaveValue('100')
  await expect(boneOpacity).toHaveValue('100')
  await ready(page)
  await button(page, 'Left view').click()
  const beforeCollapse = await state(page, 'camera')
  await button(page, 'Hide panel').click()
  await expect(page.getByRole('complementary')).toBeHidden()
  expect(await state(page, 'camera')).toEqual(beforeCollapse)
  await shot(page, 'desktop-panel-collapsed')
  await button(page, 'Show panel').click()
  await button(page, 'Focus view').click()
  await expect(page.getByRole('complementary')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Focus view')).toBeFocused()
  await expect(page.getByRole('complementary')).toBeVisible()
  expect(assetRequests.sort()).toEqual([...allowedAssets].sort())
  expect(unexpected).toEqual([])
  expect(externalResponses).toEqual([])
  expect(errors).toEqual([])
  for (const name of ['body-surface', 'muscular-insertions', 'cardiovascular-system', 'nervous-system', 'visceral-systems']) {
    expect((await request.get(`/atlas-assets/${name}.glb`)).status()).toBe(404)
  }
  expect((await request.get('/@fs/D:/clinora/Clinora-Assets/exports/z-anatomy-1.0/baseline/body-surface.glb')).status()).toBe(403)
})

test('musculoskeletal configurations and detailed evidence', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  const area = page.getByRole('region', { name: 'Interactive anatomy viewport' })
  const capture = async (name: string) => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    return shot(page, name)
  }
  const combined = await capture('combined-front')
  await button(page, 'Hide Skeletal System').click()
  const muscleOnly = await capture('muscular-only-front')
  await button(page, 'Back view').click()
  await capture('muscular-only-back')
  await button(page, 'Front view').click()
  await button(page, 'Show Skeletal System').click()
  const slider = page.getByRole('slider', { name: 'Muscular System opacity' })
  for (const alpha of [85, 50, 30, 15, 0]) {
    await slider.fill(String(alpha))
    await expect(status(page)).toHaveText(alpha ? '2 layers visible' : '1 layer visible')
    await capture(alpha ? `muscular-${alpha}-skeletal-100` : 'skeletal-only-front')
  }
  expect(muscleOnly.equals(combined)).toBe(false)
  await button(page, 'Reset viewer').click()
  for (const [label, vertical, horizontal] of [
    ['head-face', 9, 0], ['hands', -1, 4], ['pelvis-internal', -2, 0], ['feet', -12, 0],
  ] as const) {
    await button(page, 'Front view').click()
    for (let index = 0; index < 4; index++) await button(page, 'Zoom in').click()
    await area.focus()
    for (let index = 0; index < Math.abs(vertical); index++) await area.press(vertical > 0 ? 'ArrowUp' : 'ArrowDown')
    for (let index = 0; index < horizontal; index++) await area.press('ArrowRight')
    await capture(label)
  }
})

for (const [width, height] of [[1920, 1080], [1536, 864], [1040, 850], [768, 1024], [390, 844], [360, 800]]) {
  test(`responsive ${width}×${height}`, async ({ browser }) => {
    const touch = width < 800
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    try {
      await page.goto(url)
      await ready(page)
      await expect.poll(() => page.evaluate(() => ({
        width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight,
      }))).toEqual({ width, height })
      await expect(button(page, 'Reset camera')).toBeInViewport()
      await shot(page, `viewport-${width}x${height}`)
      if (touch) {
        await button(page, 'Show panel').tap()
        await expect(page.getByRole('slider', { name: 'Muscular System opacity' })).toBeInViewport()
        if (width === 390) await shot(page, 'mobile-layers')
        await button(page, 'Hide panel').tap()
      }
      if (width === 390) {
        const initial = await state(page, 'camera')
        const session = await page.context().newCDPSession(page)
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 360 }] })
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 245, y: 375 }] })
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect.poll(() => state(page, 'camera')).not.toEqual(initial)
        const beforePinch = await distance(page)
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart', touchPoints: [{ x: 170, y: 360, id: 0 }, { x: 210, y: 360, id: 1 }],
        })
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x: 128, y: 360, id: 0 }, { x: 252, y: 360, id: 1 }],
        })
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect.poll(() => distance(page)).toBeLessThan(beforePinch)
        await page.setViewportSize({ width: height, height: width })
        await button(page, 'Reset camera').tap()
        await expect.poll(async () => Math.abs((await state(page, 'camera'))[0] - (await state(page, 'target'))[0])).toBeLessThan(0.001)
        await expect(button(page, 'Reset camera')).toBeInViewport()
        await shot(page, 'mobile-landscape')
      }
    } finally {
      await page.close()
    }
  })
}

test('asset failure and retry stay in the viewer', async ({ page }) => {
  let requests = 0
  let boneRequests = 0
  page.on('request', req => { if (req.url().endsWith(skeleton)) boneRequests++ })
  let fail!: () => void
  const hold = new Promise<void>(resolve => { fail = resolve })
  await page.route('**' + muscle, async route => {
    if (++requests === 1) {
      await hold
      await route.fulfill({ status: 404 })
    } else await route.continue()
  })
  await page.goto('/')
  try {
    await expect(status(page)).toHaveText('1 visible · Loading', { timeout: 60_000 })
  } finally {
    fail()
  }
  await expect(page.getByRole('alert')).toContainText('Muscular System')
  const camera = await state(page, 'camera')
  await button(page, 'Back view').click()
  const moved = await state(page, 'camera')
  expect(moved).not.toEqual(camera)
  await shot(page, 'asset-failure')
  await button(page, 'Retry Muscular System').click()
  await ready(page)
  expect(await state(page, 'camera')).toEqual(moved)
  expect(requests).toBe(2)
  expect(boneRequests).toBe(1)
})

test('late load honors the current visibility and camera', async ({ page }) => {
  let release!: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  await page.route('**' + muscle, async route => {
    await hold
    await route.continue()
  })
  try {
    await page.goto('/')
    await expect(status(page)).toHaveText('1 visible · Loading', { timeout: 60_000 })
    await button(page, 'Hide Muscular System').click()
    await button(page, 'Left view').click()
    const camera = await state(page, 'camera')
    release()
    await expect(canvas(page)).toHaveAttribute('data-muscular-system-triangles', '3830537', { timeout: 60_000 })
    await expect(status(page)).toHaveText('1 layer visible')
    expect(await state(page, 'camera')).toEqual(camera)
    await button(page, 'Show Muscular System').click()
    await ready(page)
  } finally {
    release()
  }
})

test('context loss tears down the canvas and can retry', async ({ page }) => {
  let requests = 0
  page.on('request', req => { if (allowedAssets.some(asset => req.url().endsWith(asset))) requests++ })
  await page.goto('/')
  await ready(page)
  expect(requests).toBe(2)
  await canvas(page).evaluate(element =>
    (element as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(page.getByRole('alert')).toContainText('3D view unavailable')
  await expect(canvas(page)).toHaveCount(0)
  await shot(page, 'webgl-context-lost')
  await button(page, 'Retry 3D view').click()
  await ready(page)
  await expect(canvas(page)).toHaveCount(1)
  expect(requests).toBe(4)
})

test('teardown aborts a pending asset request and ignores its completion', async ({ page }) => {
  await page.addInitScript(asset => {
    const fetchAsset = window.fetch
    window.fetch = (input, init) => {
      if (typeof input === 'string' && input === asset) {
        init?.signal?.addEventListener('abort', () => {
          document.documentElement.dataset.atlasRequestAborted = 'true'
        }, { once: true })
      }
      return fetchAsset(input, init)
    }
  }, muscle)
  let finish!: () => void
  const hold = new Promise<void>(resolve => { finish = resolve })
  const started = page.waitForRequest(request => request.url().endsWith(muscle))
  await page.route('**' + muscle, async route => {
    await hold
    await route.continue()
  })
  try {
    await page.goto('/')
    await started
    await expect(page.getByText('Loading Muscular System', { exact: true })).toBeVisible()
    await canvas(page).evaluate(element =>
      (element as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
    await expect(canvas(page)).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('data-atlas-request-aborted', 'true')
  } finally {
    finish()
  }
  await expect(page.getByRole('alert')).toContainText('3D view unavailable')
})

test('unavailable WebGL shows a fallback without requesting the model', async ({ page }) => {
  let requests = 0
  page.on('request', req => { if (req.url().includes('/atlas-assets/')) requests++ })
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
        return args[0] === 'webgl2' ? null : Reflect.apply(getContext, this, args)
      },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('3D view unavailable')
  await expect(button(page, 'Retry 3D view')).toBeEnabled()
  expect(requests).toBe(0)
})
