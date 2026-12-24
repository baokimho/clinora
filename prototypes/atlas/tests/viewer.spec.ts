import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'
import { PerspectiveCamera, Vector3 } from 'three'
import { evidence, url } from '../playwright.config'

const muscle = '/atlas-assets/muscular-system.glb'
const skeleton = '/atlas-assets/skeletal-system.glb'
const insertions = '/atlas-assets/muscular-insertions.glb'
const respiratory = '/atlas-assets/respiratory-system.glb'
const digestive = '/atlas-assets/digestive-system.glb'
const urinary = '/atlas-assets/urinary-system.glb'
const heart = '/atlas-assets/heart.glb'
const vascular = '/atlas-assets/vascular-network.glb'
const cardiovascularGroups = '/atlas-assets/cardiovascular-groups.json'
const allowedAssets = [muscle, skeleton]
const canvas = (page: Page) => page.locator('canvas')
const status = (page: Page) => page.locator('.stage-top').getByRole('status')
const layerSwitch = (page: Page, name: string) => page.getByRole('switch', { name, exact: true })
const cardioParent = (page: Page) => page.getByRole('checkbox', { name: 'Cardiovascular System' })
const openCardio = (page: Page) => page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
const layerNames = [
  'Muscular System', 'Skeletal System', 'Muscular Insertions', 'Respiratory System', 'Digestive System', 'Urinary System',
]
const switchNames = [...layerNames, 'Heart', 'Arteries', 'Veins']
const button = (page: Page, name: string) => {
  const layer = name.replace(/^(Show|Hide) /, '')
  return layer !== name && switchNames.includes(layer) ? layerSwitch(page, layer) : page.getByRole('button', { name, exact: true })
}
const sheet = (page: Page) => page.getByRole('button', { name: /^Layers/ })
const state = async (page: Page, key: 'camera' | 'target' | 'orientation') =>
  (await canvas(page).getAttribute('data-' + key))!.split(',').map(Number)
const cameraPose = async (page: Page) => ({
  camera: await state(page, 'camera'),
  target: await state(page, 'target'),
  orientation: await state(page, 'orientation'),
})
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
const slider = (page: Page, layer: string) => page.getByRole('slider', { name: `${layer} opacity` })
const assetCounts = (page: Page) => {
  const counts: Record<string, number> = {}
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/atlas-assets/')) counts[path] = (counts[path] ?? 0) + 1
  })
  return counts
}
const painted = (page: Page) => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))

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
  await button(page, 'Clean view').click()
  await expect(page.getByRole('complementary')).toBeHidden()
  await shot(page, 'clean-view')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Clean view')).toBeFocused()
  await expect(page.getByRole('complementary')).toBeVisible()
  expect(assetRequests.sort()).toEqual([...allowedAssets].sort())
  expect(unexpected).toEqual([])
  expect(externalResponses).toEqual([])
  expect(errors).toEqual([])
  await expect(page.getByRole('region', { name: 'Nervous System' })).toHaveCount(0)
  for (const name of ['body-surface', 'cardiovascular-system', 'nervous-system', 'visceral-systems', 'unknown']) {
    expect((await request.get(`/atlas-assets/${name}.glb`)).status()).toBe(404)
  }
  for (const name of ['arteries', 'veins']) {
    expect((await request.get(`/atlas-assets/${name}.glb`)).status()).toBe(404)
  }
  for (const asset of [heart, vascular]) {
    expect((await request.head(asset)).headers()['content-type']).toBe('model/gltf-binary')
  }
  const groups = await request.get(cardiovascularGroups)
  expect(groups.status()).toBe(200)
  const groupMetadata = await groups.json()
  expect(Object.keys(groupMetadata).sort()).toEqual(['asset_sha256', 'groups'])
  expect(Object.keys(groupMetadata.groups).sort()).toEqual(['arteries', 'veins'])
  expect(groupMetadata.groups.arteries).toHaveLength(283)
  expect(groupMetadata.groups.veins).toHaveLength(131)
  expect(JSON.stringify(groupMetadata)).not.toContain('source_objects')
  expect(JSON.stringify(groupMetadata)).not.toContain('source_collection_paths')
  for (const asset of [insertions, respiratory, digestive, urinary]) {
    expect((await request.head(asset)).headers()['content-type']).toBe('model/gltf-binary')
  }
  expect((await request.get('/@fs/D:/clinora/Clinora-Assets/exports/z-anatomy-1.0/baseline/body-surface.glb')).status()).toBe(403)
  expect((await request.get('/@fs/D:/clinora/Clinora-Assets/originals/Z-Anatomy/Z-Anatomy.blend')).status()).toBe(403)
  expect((await request.get('/@fs/D:/clinora/package.json')).status()).toBe(403)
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

for (const [width, height] of [[1920, 1080], [1536, 864], [1040, 850], [1024, 768], [768, 1024], [430, 932], [390, 844], [360, 800]]) {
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
        await sheet(page).tap()
        await expect(page.getByRole('slider', { name: 'Muscular System opacity' })).toBeInViewport()
        if (width === 390) await shot(page, 'mobile-layers')
        await layerSwitch(page, 'Urinary System').scrollIntoViewIfNeeded()
        await expect(layerSwitch(page, 'Urinary System')).toBeInViewport()
        await sheet(page).tap()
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

test('extended layers render on demand and preserve the workspace', async ({ page }) => {
  // Real exports and screenshots exercise several independent configurations on software renderers.
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  const defaults = { [muscle]: 1, [skeleton]: 1 }
  await page.goto('/')
  await ready(page)
  expect(requests).toEqual(defaults)
  await expect(page.getByRole('slider')).toHaveCount(2)
  for (const layer of layerNames.slice(2)) await expect(layerSwitch(page, layer)).not.toBeChecked()
  await expect(slider(page, 'Respiratory System')).toHaveCount(0)
  expect(requests).toEqual(defaults)
  await button(page, 'Reset viewer').click()
  expect(requests).toEqual(defaults)

  const frame = await state(page, 'camera')
  await button(page, 'Show Muscular Insertions').click()
  await expect(canvas(page)).toHaveAttribute('data-muscular-insertions-triangles', '623592', { timeout: 60_000 })
  expect(requests).toEqual({ ...defaults, [insertions]: 1 })
  expect(await state(page, 'camera')).toEqual(frame)
  await button(page, 'Hide Muscular System').click()
  await expect(canvas(page)).toHaveAttribute('data-skeletal-system-shared', '2')
  await painted(page)
  await shot(page, 'skeletal-insertions')
  await button(page, 'Hide Skeletal System').click()
  await expect(status(page)).toHaveText('1 layer visible')
  await painted(page)
  await shot(page, 'insertions-only')

  await button(page, 'Hide Muscular Insertions').click()
  await expect(page.getByText('No layers visible')).toBeVisible()
  await button(page, 'Show Respiratory System').click()
  await expect(canvas(page)).toHaveAttribute('data-respiratory-system-triangles', '100772', { timeout: 60_000 })
  await expect(status(page)).toHaveText('1 layer visible')
  await painted(page)
  await shot(page, 'respiratory-only')
  await button(page, 'Show Skeletal System').click()
  await slider(page, 'Skeletal System').fill('30')
  await painted(page)
  await shot(page, 'respiratory-skeletal-30')
  await button(page, 'Show Muscular System').click()
  await slider(page, 'Muscular System').fill('15')
  await expect(canvas(page)).toHaveAttribute('data-muscular-system-shared', '0')
  await expect(canvas(page)).toHaveAttribute('data-skeletal-system-shared', '2')
  await expect(status(page)).toHaveText('3 layers visible')
  await painted(page)
  await shot(page, 'respiratory-muscular-15-skeletal-30')

  await slider(page, 'Respiratory System').fill('0')
  await expect(status(page)).toHaveText('2 layers visible')
  await painted(page)
  const zero = await canvas(page).screenshot()
  await button(page, 'Hide Respiratory System').click()
  await painted(page)
  expect((await canvas(page).screenshot()).equals(zero)).toBe(true)
  await expect(slider(page, 'Respiratory System')).toHaveCount(0)
  await painted(page)
  expect((await canvas(page).screenshot()).equals(zero)).toBe(true)
  await button(page, 'Show Respiratory System').click()
  await button(page, 'Show Muscular Insertions').click()
  await button(page, 'Reset camera').click()
  await expect(slider(page, 'Muscular System')).toHaveValue('15')
  await expect(slider(page, 'Skeletal System')).toHaveValue('30')
  await expect(status(page)).toHaveText('4 layers visible')
  await painted(page)
  await shot(page, 'respiratory-insertions-transparent-reference')
  for (const layer of ['Muscular System', 'Skeletal System']) await slider(page, layer).fill('100')
  await expect(canvas(page)).toHaveAttribute('data-muscular-system-shared', '2')
  await expect(canvas(page)).toHaveAttribute('data-skeletal-system-shared', '0')
  await painted(page)
  await shot(page, 'musculoskeletal-respiratory-solid')
  const viewport = page.getByRole('region', { name: 'Interactive anatomy viewport' })
  for (let i = 0; i < 4; i++) await button(page, 'Zoom in').click()
  for (let i = 0; i < 5; i++) await viewport.press('ArrowUp')
  await painted(page)
  await shot(page, 'extended-chest-closeup')
  await button(page, 'Reset viewer').click()
  await ready(page)
  for (const layer of ['Muscular Insertions', 'Respiratory System']) await expect(layerSwitch(page, layer)).not.toBeChecked()
  await expect(canvas(page)).toHaveAttribute('data-respiratory-system-triangles', '100772')
  await expect(canvas(page)).toHaveAttribute('data-muscular-insertions-triangles', '623592')
  expect(requests).toEqual({ ...defaults, [respiratory]: 1, [insertions]: 1 })
  console.log('Atlas GLB requests:', requests)
})

test('extended layers share in-flight activation and retry only the failed layer', async ({ page }) => {
  const requests = assetCounts(page)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**' + respiratory, async route => { await gate; await route.continue() })
  await page.route('**' + insertions, route => requests[insertions] === 1 ? route.fulfill({ status: 503 }) : route.continue())
  try {
    await page.goto('/')
    await ready(page)
    await button(page, 'Show Respiratory System').click()
    await expect(page.getByText('Loading Respiratory System')).toBeVisible()
    await button(page, 'Hide Respiratory System').click()
    await button(page, 'Show Respiratory System').click()
    await button(page, 'Hide Respiratory System').click()
    await button(page, 'Show Muscular Insertions').click()
    await expect(page.getByRole('alert')).toContainText('Muscular Insertions')
    await button(page, 'Back view').click()
    const camera = await state(page, 'camera')
    await shot(page, 'optional-failure')
    await button(page, 'Retry Muscular Insertions').click()
    await expect(canvas(page)).toHaveAttribute('data-muscular-insertions-triangles', '623592', { timeout: 60_000 })
    await expect(page.getByText('Loading Respiratory System')).toBeVisible()
    release()
    await expect(canvas(page)).toHaveAttribute('data-respiratory-system-triangles', '100772', { timeout: 60_000 })
    await expect(layerSwitch(page, 'Respiratory System')).not.toBeChecked()
    await expect(status(page)).toHaveText('3 layers visible')
    expect(await state(page, 'camera')).toEqual(camera)
    expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1, [respiratory]: 1, [insertions]: 2 })
  } finally {
    release()
  }
})

test('derived organ layers load independently and align in the same scene', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  const seen: Record<string, number> = { [muscle]: 1, [skeleton]: 1 }
  const muscleLabel = 'Muscular System'
  const skeletonLabel = 'Skeletal System'
  const organs = [
    { label: 'Respiratory System', id: 'respiratory-system', asset: respiratory, triangles: '100772' },
    { label: 'Digestive System', id: 'digestive-system', asset: digestive, triangles: '606558' },
    { label: 'Urinary System', id: 'urinary-system', asset: urinary, triangles: '9504' },
  ]
  const capture = async (name: string) => { await painted(page); return shot(page, name) }
  await page.goto('/')
  await ready(page)
  await capture('visceral-default-front')
  expect(requests).toEqual(seen)
  await slider(page, muscleLabel).fill('15')
  await slider(page, skeletonLabel).fill('30')
  await button(page, `Hide ${muscleLabel}`).click()
  await button(page, `Hide ${skeletonLabel}`).click()
  const frame = await state(page, 'camera')
  for (const organ of organs) {
    await button(page, `Show ${organ.label}`).click()
    await expect(canvas(page)).toHaveAttribute(`data-${organ.id}-triangles`, organ.triangles, { timeout: 60_000 })
    await expect(status(page)).toHaveText('1 layer visible')
    seen[organ.asset] = 1
    expect(requests).toEqual(seen)
    expect(await state(page, 'camera')).toEqual(frame)
    await expect(slider(page, organ.label)).toHaveValue('100')
    await capture(`${organ.id}-only`)
    await button(page, `Show ${skeletonLabel}`).click()
    await capture(`${organ.id}-skeletal-30`)
    await button(page, `Show ${muscleLabel}`).click()
    await expect(slider(page, muscleLabel)).toHaveValue('15')
    await expect(slider(page, skeletonLabel)).toHaveValue('30')
    await capture(`${organ.id}-muscular-15-skeletal-30`)
    await button(page, `Hide ${organ.label}`).click()
    await button(page, `Hide ${muscleLabel}`).click()
    await button(page, `Hide ${skeletonLabel}`).click()
  }
  for (const { label } of organs.slice(0, 2)) await button(page, `Show ${label}`).click()
  await expect(status(page)).toHaveText('2 layers visible')
  await capture('respiratory-digestive')
  await button(page, `Show ${organs[2].label}`).click()
  await expect(status(page)).toHaveText('3 layers visible')
  await capture('all-internal-front')
  await button(page, `Show ${muscleLabel}`).click()
  await button(page, `Show ${skeletonLabel}`).click()
  await slider(page, muscleLabel).fill('10')
  await slider(page, skeletonLabel).fill('20')
  await capture('all-internal-muscular-10-skeletal-20')
  await button(page, 'Show Muscular Insertions').click()
  await expect(status(page)).toHaveText('6 layers visible', { timeout: 60_000 })
  seen[insertions] = 1
  await capture('all-eligible-layers')
  await button(page, 'Reset camera').click()
  await expect(slider(page, muscleLabel)).toHaveValue('10')
  await expect(slider(page, skeletonLabel)).toHaveValue('20')
  expect(requests).toEqual(seen)
  console.log('Visceral GLB GET counts:', requests)

  await button(page, 'Hide Muscular Insertions').click()
  await button(page, `Hide ${muscleLabel}`).click()
  const viewport = page.getByRole('region', { name: 'Interactive anatomy viewport' })
  for (const [name, view, up] of [
    ['chest-lungs', 'Front', 8], ['liver-stomach', 'Front', 5], ['intestinal-region', 'Front', 1],
    ['kidney-region', 'Back', 4], ['internal-side', 'Left', 5],
  ] as const) {
    await button(page, `${view} view`).click()
    for (let i = 0; i < 5; i++) await button(page, 'Zoom in').click()
    for (let i = 0; i < up; i++) await viewport.press('ArrowUp')
    await capture(name)
  }
  await button(page, 'Reset viewer').click()
  await ready(page)
  for (const { label } of organs) {
    await expect(layerSwitch(page, label)).not.toBeChecked()
    await expect(slider(page, label)).toHaveCount(0)
    await layerSwitch(page, label).click()
    await expect(slider(page, label)).toHaveValue('100')
    await layerSwitch(page, label).click()
  }
  expect(requests).toEqual(seen)
})

test('extended reset aborts pending work and ignores a stale failure', async ({ page }) => {
  await page.addInitScript(asset => {
    const original = window.fetch
    let intercepted = false
    window.fetch = async (input, init) => {
      if (input !== asset || intercepted) return original(input, init)
      intercepted = true
      // Allow an old request to finish even after cancellation, as a decoder can.
      init?.signal?.addEventListener('abort', () => { document.body.dataset.optionalAborted = 'true' }, { once: true })
      return original(input)
    }
  }, respiratory)
  const requests = assetCounts(page)
  let finish!: () => void
  const gate = new Promise<void>(resolve => { finish = resolve })
  await page.route('**' + respiratory, async route => {
    if (requests[respiratory] === 1) {
      await gate
      await route.fulfill({ status: 503 })
    } else await route.continue()
  })
  try {
    await page.goto('/')
    await ready(page)
    const started = page.waitForRequest(req => req.url().endsWith(respiratory))
    await button(page, 'Show Respiratory System').click()
    await started
    await button(page, 'Reset viewer').click()
    await expect(page.locator('body')).toHaveAttribute('data-optional-aborted', 'true')
    await expect(status(page)).toHaveText('2 layers visible')
    await expect(page.getByRole('slider')).toHaveCount(2)
    for (const layer of layerNames.slice(2)) await expect(layerSwitch(page, layer)).not.toBeChecked()
    await button(page, 'Show Respiratory System').click()
    await expect(status(page)).toHaveText('3 layers visible', { timeout: 60_000 })
    const oldFailure = page.waitForResponse(response => response.url().endsWith(respiratory) && response.status() === 503)
    finish()
    await oldFailure
    await painted(page)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(status(page)).toHaveText('3 layers visible')
    expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1, [respiratory]: 2 })
  } finally {
    finish()
  }
})

test('extended context teardown disposes a late decoded model and recovers requested layers', async ({ page }) => {
  const requests = assetCounts(page)
  await page.goto('/')
  await ready(page)
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').find(entry => entry.name.includes('GLTFLoader'))?.name
    if (!url) throw new Error('GLTFLoader module request missing')
    const { GLTFLoader } = await import(/* @vite-ignore */ url) as typeof import('three/addons/loaders/GLTFLoader.js')
    const parse = GLTFLoader.prototype.parseAsync
    GLTFLoader.prototype.parseAsync = async function (...args) {
      GLTFLoader.prototype.parseAsync = parse
      const asset = await parse.apply(this, args)
      const geometries = new Set<import('three').BufferGeometry>()
      asset.scene.traverse(object => {
        if ('geometry' in object) geometries.add(object.geometry as import('three').BufferGeometry)
      })
      for (const geometry of geometries) geometry.addEventListener('dispose', () => {
        geometries.delete(geometry)
        if (!geometries.size) document.body.dataset.lateGeometryDisposed = 'true'
      })
      document.body.dataset.decodeHeld = 'true'
      await new Promise<void>(resolve => document.addEventListener('atlas-test-finish-decode', () => resolve(), { once: true }))
      return asset
    }
  })
  await button(page, 'Show Respiratory System').click()
  await expect(page.locator('body')).toHaveAttribute('data-decode-held', 'true', { timeout: 60_000 })
  await slider(page, 'Respiratory System').fill('35')
  await button(page, 'Hide Respiratory System').click()
  await canvas(page).evaluate(element =>
    (element as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext())
  await expect(canvas(page)).toHaveCount(0)
  await page.evaluate(() => document.dispatchEvent(new Event('atlas-test-finish-decode')))
  await expect(page.locator('body')).toHaveAttribute('data-late-geometry-disposed', 'true')
  await button(page, 'Retry 3D view').click()
  await ready(page)
  await expect(canvas(page)).toHaveAttribute('data-respiratory-system-triangles', '100772', { timeout: 60_000 })
  await expect(status(page)).toHaveText('2 layers visible')
  await expect(layerSwitch(page, 'Respiratory System')).not.toBeChecked()
  await layerSwitch(page, 'Respiratory System').click()
  await expect(slider(page, 'Respiratory System')).toHaveValue('35')
  expect(requests).toEqual({ [muscle]: 2, [skeleton]: 2, [respiratory]: 2 })
})

async function expectFramed(page: Page) {
  const bounds = (await canvas(page).getAttribute('data-frame-bounds'))!.split(',').map(Number)
  const box = (await canvas(page).boundingBox())!
  const eye = await state(page, 'camera')
  const target = await state(page, 'target')
  const camera = new PerspectiveCamera(33, box.width / box.height, .008, 30)
  camera.position.fromArray(eye)
  camera.lookAt(new Vector3().fromArray(target))
  camera.updateMatrixWorld()
  for (const [axis, middle] of target.entries()) expect(middle).toBeCloseTo((bounds[axis] + bounds[axis + 3]) / 2, 6)
  for (const x of [bounds[0], bounds[3]]) {
    for (const y of [bounds[1], bounds[4]]) {
      for (const z of [bounds[2], bounds[5]]) {
        const point = new Vector3(x, y, z).project(camera)
        expect(Math.max(Math.abs(point.x), Math.abs(point.y))).toBeLessThan(.93)
        expect(point.z).toBeGreaterThan(-1)
        expect(point.z).toBeLessThan(1)
      }
    }
  }
}

test('compact switches preserve opacity, keyboard and coverage behavior', async ({ page }) => {
  const requests = assetCounts(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await expect(page.getByRole('switch')).toHaveCount(6)
  await expect(page.getByRole('slider')).toHaveCount(2)
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })
  const muscles = layerSwitch(page, 'Muscular System')
  const opacity = slider(page, 'Muscular System')
  await opacity.fill('28')
  await opacity.press('ArrowRight')
  await expect(opacity).toHaveValue('29')
  await opacity.fill('0')
  await expect(muscles).toBeChecked()
  await expect(page.getByText('Transparent', { exact: true })).toBeVisible()
  await expect(opacity).toBeVisible()
  await muscles.press('Space')
  await expect(muscles).not.toBeChecked()
  await expect(opacity).toHaveCount(0)
  await page.getByText('Muscular System', { exact: true }).click()
  await expect(muscles).toBeChecked()
  await expect(opacity).toHaveValue('29')
  const coverage = button(page, 'Coverage for Urinary System')
  await coverage.press('Enter')
  await expect(page.getByText('Urethra.', { exact: false })).toBeVisible()
  await expect(layerSwitch(page, 'Urinary System')).not.toBeChecked()
  await shot(page, 'urinary-coverage')
  await page.keyboard.press('Escape')
  await expect(coverage).toBeFocused()
  await expect(coverage).toHaveAttribute('aria-expanded', 'false')
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })
})

test('Focus, Isolate and Restore share one exploration snapshot', async ({ page }) => {
  const requests = assetCounts(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await expectFramed(page)
  await slider(page, 'Muscular System').fill('20')
  await slider(page, 'Skeletal System').fill('40')
  await layerSwitch(page, 'Respiratory System').click()
  await expect(status(page)).toHaveText('3 layers visible')
  await shot(page, 'multiple-enabled')
  const unfocused = await state(page, 'target')
  await button(page, 'Focus Respiratory System').click()
  expect(await state(page, 'target')).not.toEqual(unfocused)
  await expectFramed(page)
  await expect(slider(page, 'Muscular System')).toHaveValue('20')
  await expect(slider(page, 'Skeletal System')).toHaveValue('40')
  await expect(layerSwitch(page, 'Respiratory System')).toBeChecked()
  await painted(page)
  await shot(page, 'respiratory-focus')
  await button(page, 'Left view').click()
  await button(page, 'Zoom in').click()
  const viewport = page.getByRole('region', { name: 'Interactive anatomy viewport' })
  await viewport.press('ArrowUp')
  const savedEye = await state(page, 'camera')
  const savedTarget = await state(page, 'target')
  await button(page, 'Isolate Digestive System').click()
  await expect(page.getByText('Viewing Digestive System', { exact: true })).toBeVisible()
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(1)
  await expect(slider(page, 'Digestive System')).toHaveValue('100')
  await expectFramed(page)
  const isolatedTarget = await state(page, 'target')
  await viewport.press('ArrowUp')
  expect(await state(page, 'target')).not.toEqual(isolatedTarget)
  await button(page, 'Reset camera').click()
  ;(await state(page, 'target')).forEach((value, index) => expect(value).toBeCloseTo(isolatedTarget[index], 8))
  await expectFramed(page)
  await painted(page)
  await shot(page, 'digestive-isolate')
  await button(page, 'Isolate Respiratory System').click()
  await expect(page.getByText('Viewing Respiratory System', { exact: true })).toBeVisible()
  await expectFramed(page)
  await painted(page)
  await shot(page, 'respiratory-isolate')
  await button(page, 'Restore view').click()
  await expect(status(page)).toHaveText('3 layers visible')
  ;(await state(page, 'camera')).forEach((value, index) => expect(value).toBeCloseTo(savedEye[index], 8))
  ;(await state(page, 'target')).forEach((value, index) => expect(value).toBeCloseTo(savedTarget[index], 8))
  await expect(button(page, 'Isolate Digestive System')).toBeFocused()
  await expect(slider(page, 'Muscular System')).toHaveValue('20')
  await expect(slider(page, 'Skeletal System')).toHaveValue('40')
  await expect(layerSwitch(page, 'Digestive System')).not.toBeChecked()
  await painted(page)
  await shot(page, 'restored-exploration')
  await layerSwitch(page, 'Digestive System').click()
  await button(page, 'Focus Digestive System').click()
  await expectFramed(page)
  await painted(page)
  await shot(page, 'digestive-focus')

  await button(page, 'Isolate Urinary System').click()
  await expect(page.getByText('Viewing Urinary System', { exact: true })).toBeVisible()
  await expectFramed(page)
  await painted(page)
  await shot(page, 'urinary-isolate')
  await layerSwitch(page, 'Skeletal System').click()
  await expect(button(page, 'Restore view')).toHaveCount(0)
  await expect(layerSwitch(page, 'Skeletal System')).toBeChecked()
  await button(page, 'Isolate Urinary System').click()
  await button(page, 'Reset viewer').click()
  await ready(page)
  await expectFramed(page)
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1, [respiratory]: 1, [digestive]: 1, [urinary]: 1 })
  console.log('Focus and isolation GLB GET counts:', requests)
})

test('isolation failure, cancellation and late completion preserve current intent', async ({ page }) => {
  const requests = assetCounts(page)
  let done!: () => void
  const gate = new Promise<void>(resolve => { done = resolve })
  await page.route('**' + digestive, async route => { await gate; await route.continue() })
  await page.route('**' + urinary, route => requests[urinary] === 1 ? route.fulfill({ status: 503 }) : route.continue())
  try {
    await page.goto('/')
    await ready(page)
    const initial = await state(page, 'camera')
    await button(page, 'Isolate Digestive System').click()
    await expect(page.getByText('Loading Digestive System to isolate')).toBeVisible()
    await expect(page.getByRole('switch', { checked: true })).toHaveCount(2)
    await button(page, 'Cancel isolation').click()
    await button(page, 'Isolate Urinary System').click()
    await expect(page.getByText('Could not isolate system')).toBeVisible()
    await expect(page.getByRole('switch', { checked: true })).toHaveCount(2)
    expect(await state(page, 'camera')).toEqual(initial)
    await shot(page, 'isolation-failure')
    await button(page, 'Retry Urinary System').click()
    await expect(page.getByText('Viewing Urinary System', { exact: true })).toBeVisible()
    done()
    await expect(canvas(page)).toHaveAttribute('data-digestive-system-triangles', '606558')
    await expect(page.getByText('Viewing Urinary System', { exact: true })).toBeVisible()
    await expect(page.getByRole('switch', { checked: true })).toHaveCount(1)
    await page.keyboard.press('Escape')
    await ready(page)
    expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1, [digestive]: 1, [urinary]: 2 })
  } finally { done() }
})

test('mobile sheet reserves model space and keeps camera stable during gestures', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    await page.goto(url)
    await ready(page)
    const stage = page.getByRole('main')
    const resizedCanvas = async () => {
      await expect.poll(() => canvas(page).evaluate(element => {
        const surface = element as HTMLCanvasElement
        const host = element.closest('.viewport')!.getBoundingClientRect()
        return Math.abs(surface.height - host.height * surface.width / host.width)
      })).toBeLessThan(2)
      await painted(page)
    }
    const pose = await state(page, 'camera')
    const closed = (await stage.boundingBox())!.height
    await shot(page, 'mobile-sheet-collapsed')
    await sheet(page).tap()
    await expect(sheet(page)).toHaveAttribute('aria-expanded', 'true')
    const half = (await stage.boundingBox())!.height
    expect(half).toBeLessThan(closed)
    await resizedCanvas()
    await shot(page, 'mobile-sheet-half')
    await slider(page, 'Muscular System').fill('23')
    expect(await state(page, 'camera')).toEqual(pose)
    await shot(page, 'mobile-opacity')
    const handle = (await button(page, 'Resize layer sheet').boundingBox())!
    const x = handle.x + handle.width / 2
    const y = handle.y + handle.height / 2
    const touch = await page.context().newCDPSession(page)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 70 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(button(page, 'Show less')).toBeVisible()
    expect((await stage.boundingBox())!.height).toBeLessThan(half)
    expect(await state(page, 'camera')).toEqual(pose)
    await layerSwitch(page, 'Urinary System').scrollIntoViewIfNeeded()
    await expect(layerSwitch(page, 'Urinary System')).toBeInViewport()
    await resizedCanvas()
    await shot(page, 'mobile-sheet-expanded')
    await button(page, 'Show less').tap()
    await sheet(page).tap()
    await expect(sheet(page)).toHaveAttribute('aria-expanded', 'false')
    await sheet(page).tap()
    await button(page, 'Isolate Digestive System').tap()
    await expect(page.getByText('Viewing Digestive System', { exact: true })).toBeVisible()
    await expectFramed(page)
    await shot(page, 'mobile-isolated')
    await page.keyboard.press('Escape')
    await expect(sheet(page)).toBeFocused()
    await expect(page.getByText('Viewing Digestive System', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await ready(page)
    await expect(button(page, 'Reset camera')).toBeInViewport()
  } finally { await page.close() }
})

test('cursor zoom moves the orbit target and motion can be interrupted', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  const box = (await canvas(page).boundingBox())!
  const initial = await state(page, 'target')
  const initialDistance = await distance(page)
  // Screen positions for head, chest, hand, abdomen, feet and empty space.
  for (const [x, y] of [[.50,.14], [.50,.31], [.577,.56], [.50,.44], [.51,.91], [.23,.46]]) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
    await page.mouse.wheel(0, -132)
    await expect.poll(() => distance(page)).toBeLessThan(initialDistance)
    await expect.poll(() => state(page, 'target')).not.toEqual(initial)
    await button(page, 'Reset camera').click()
  }
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5)
  for (let index = 0; index < 12; index++) await page.mouse.wheel(0, -1200)
  await expect.poll(() => distance(page)).toBeCloseTo(.08, 3)
  for (let index = 0; index < 12; index++) await page.mouse.wheel(0, 1200)
  await expect.poll(() => distance(page)).toBeCloseTo(12, 2)
  await button(page, 'Reset camera').click()
  await expectFramed(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button(page, 'Back view').click()
  await expect(canvas(page)).toHaveAttribute('data-transitioning', 'true')
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5)
  await page.mouse.down()
  await expect(canvas(page)).not.toHaveAttribute('data-transitioning', 'true')
  await page.mouse.move(box.x + box.width * .5 + 25, box.y + box.height * .5)
  await page.mouse.up()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, 'Front view').click()
  await expect(canvas(page)).not.toHaveAttribute('data-transitioning', 'true')
  await expectFramed(page)
})

test('Cardiovascular children stay lazy and share one mapped vascular asset', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  await page.goto('/')
  await ready(page)
  const parent = page.getByRole('checkbox', { name: 'Cardiovascular System' })
  await expect(parent).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByRole('button', { name: 'Expand Cardiovascular System' })).toHaveAttribute('aria-expanded', 'false')
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })
  await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
  for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).not.toBeChecked()
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })

  await button(page, 'Hide Muscular System').click()
  await button(page, 'Hide Skeletal System').click()
  await layerSwitch(page, 'Arteries').click()
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283', { timeout: 60_000 })
  await expect(status(page)).toHaveText('1 layer visible')
  expect(requests).toEqual({
    [muscle]: 1, [skeleton]: 1, [vascular]: 1, [cardiovascularGroups]: 1,
  })
  await shot(page, 'cardiovascular-arteries-only')

  await slider(page, 'Arteries').fill('30')
  await layerSwitch(page, 'Veins').click()
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
  await expect(status(page)).toHaveText('2 layers visible')
  await shot(page, 'cardiovascular-arteries-veins')
  await layerSwitch(page, 'Arteries').click()
  await expect(layerSwitch(page, 'Arteries')).not.toBeChecked()
  await expect(layerSwitch(page, 'Veins')).toBeChecked()
  await expect(status(page)).toHaveText('1 layer visible')
  await shot(page, 'cardiovascular-veins-only')
  await layerSwitch(page, 'Arteries').click()
  expect(requests[vascular]).toBe(1)
  expect(requests[cardiovascularGroups]).toBe(1)
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283')
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')

  await button(page, 'Focus Arteries').click()
  const arterialBounds = await canvas(page).getAttribute('data-frame-bounds')
  await button(page, 'Focus Veins').click()
  const venousBounds = await canvas(page).getAttribute('data-frame-bounds')
  expect(arterialBounds).toBeTruthy()
  expect(venousBounds).toBeTruthy()
  expect(venousBounds).not.toEqual(arterialBounds)
  await button(page, 'Isolate Veins').click()
  await expect(page.getByText('Viewing Veins', { exact: true })).toBeVisible()
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(1)
  await button(page, 'Restore view').click()
  await expect(layerSwitch(page, 'Arteries')).toBeChecked()
  await expect(layerSwitch(page, 'Veins')).toBeChecked()
  await expect(slider(page, 'Arteries')).toHaveValue('30')
  expect(requests[vascular]).toBe(1)
})

test('Cardiovascular parent reports mixed state and restores child settings', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  await page.goto('/')
  await ready(page)
  const parent = page.getByRole('checkbox', { name: 'Cardiovascular System' })
  await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })

  await parent.click()
  await expect(parent).toHaveAttribute('aria-checked', 'true')
  for (const name of ['Heart', 'Arteries', 'Veins']) {
    await expect(layerSwitch(page, name)).toBeChecked()
    await expect(slider(page, name)).toHaveValue('100')
  }
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19', { timeout: 60_000 })
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283')
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
  expect(requests).toEqual({
    [muscle]: 1, [skeleton]: 1, [heart]: 1, [vascular]: 1, [cardiovascularGroups]: 1,
  })

  await slider(page, 'Arteries').fill('31')
  await slider(page, 'Veins').fill('56')
  await layerSwitch(page, 'Heart').click()
  await expect(parent).toHaveAttribute('aria-checked', 'mixed')
  await shot(page, 'cardiovascular-parent-mixed')
  await parent.click()
  await expect(parent).toHaveAttribute('aria-checked', 'true')
  await expect(slider(page, 'Arteries')).toHaveValue('31')
  await expect(slider(page, 'Veins')).toHaveValue('56')

  await parent.click()
  await expect(parent).toHaveAttribute('aria-checked', 'false')
  for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).not.toBeChecked()
  await expect(slider(page, 'Arteries')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Collapse Cardiovascular System' })).toHaveAttribute('aria-expanded', 'true')
  await parent.click()
  await expect(parent).toHaveAttribute('aria-checked', 'true')
  for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).toBeChecked()
  await expect(slider(page, 'Arteries')).toHaveValue('31')
  await expect(slider(page, 'Veins')).toHaveValue('56')
  expect(requests[heart]).toBe(1)
  expect(requests[vascular]).toBe(1)
  expect(requests[cardiovascularGroups]).toBe(1)
})

test('Cardiovascular isolate requests share loading and honor the latest group', async ({ page }) => {
  const requests = assetCounts(page)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**' + vascular, async route => { await gate; await route.continue() })
  try {
    await page.goto('/')
    await ready(page)
    await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
    await button(page, 'Isolate Arteries').click()
    await expect(page.getByText('Loading Arteries to isolate', { exact: true })).toBeVisible()
    await button(page, 'Isolate Veins').click()
    await expect(page.getByText('Loading Veins to isolate', { exact: true })).toBeVisible()
    expect(requests[vascular]).toBe(1)
    release()
    await expect(page.getByText('Viewing Veins', { exact: true })).toBeVisible()
    await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131', { timeout: 60_000 })
    await expect(layerSwitch(page, 'Veins')).toBeChecked()
    await expect(layerSwitch(page, 'Arteries')).not.toBeChecked()
    await button(page, 'Restore view').click()
    await expect(status(page)).toHaveText('2 layers visible')
    await expect(layerSwitch(page, 'Veins')).not.toBeChecked()
    expect(requests).toEqual({
      [muscle]: 1, [skeleton]: 1, [vascular]: 1, [cardiovascularGroups]: 1,
    })
  } finally {
    release()
  }
})

test('Cardiovascular failed shared load retries without duplicate decoded assets', async ({ page }) => {
  const requests = assetCounts(page)
  await page.route('**' + vascular, route =>
    requests[vascular] === 1 ? route.fulfill({ status: 503 }) : route.continue())
  await page.goto('/')
  await ready(page)
  await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
  await layerSwitch(page, 'Arteries').click()
  await expect(page.getByRole('alert')).toContainText('Arteries couldn’t load.')
  await layerSwitch(page, 'Veins').click()
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131', { timeout: 60_000 })
  await button(page, 'Retry Arteries').click()
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283')
  await expect(layerSwitch(page, 'Arteries')).toBeChecked()
  await expect(layerSwitch(page, 'Veins')).toBeChecked()
  expect(requests).toEqual({
    [muscle]: 1, [skeleton]: 1, [vascular]: 2, [cardiovascularGroups]: 2,
  })
})

test('Cardiovascular hierarchy fits desktop, tablet and phone viewports', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  await page.goto('/')
  await ready(page)
  await shot(page, 'cardiovascular-parent-desktop')
  await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
  await shot(page, 'cardiovascular-expanded-desktop')

  for (const [width, height] of [[768, 1024], [430, 932], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height })
    if (await sheet(page).getAttribute('aria-expanded') === 'false') await sheet(page).click()
    await expect(sheet(page)).toHaveAttribute('aria-expanded', 'true')
    await layerSwitch(page, 'Heart').scrollIntoViewIfNeeded()
    await expect(layerSwitch(page, 'Heart')).toBeInViewport()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await shot(page, `cardiovascular-expanded-${width}x${height}`)
  }
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })
})

test('Cardiovascular unmount aborts pending shared resource work', async ({ page }) => {
  const requests = assetCounts(page)
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route('**' + vascular, async route => {
    await gate
    try { await route.continue() } catch { /* The canvas teardown intentionally aborts this request. */ }
  })
  try {
    await page.goto('/')
    await ready(page)
    await page.getByRole('button', { name: 'Expand Cardiovascular System' }).click()
    await layerSwitch(page, 'Arteries').click()
    await expect(page.getByText('Loading Arteries', { exact: true })).toBeVisible()
    await canvas(page).evaluate(element =>
      element.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))
    await expect(page.getByRole('alert')).toContainText('3D view unavailable')
    release()
    await expect(canvas(page)).toHaveCount(0)
    expect(requests[vascular]).toBe(1)
  } finally {
    release()
  }
})

test('Cardiovascular Focus frames the visible child bounds without changing configuration', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const requests = assetCounts(page)
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  const focus = button(page, 'Focus Cardiovascular System')
  await expect(focus).toBeDisabled()
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1 })

  await cardioParent(page).click()
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19', { timeout: 60_000 })
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283')
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
  const childBounds: number[][] = []
  for (const name of ['Heart', 'Arteries', 'Veins']) {
    await button(page, `Focus ${name}`).click()
    childBounds.push((await canvas(page).getAttribute('data-frame-bounds'))!.split(',').map(Number))
  }
  const expected = [
    Math.min(...childBounds.map(bounds => bounds[0])),
    Math.min(...childBounds.map(bounds => bounds[1])),
    Math.min(...childBounds.map(bounds => bounds[2])),
    Math.max(...childBounds.map(bounds => bounds[3])),
    Math.max(...childBounds.map(bounds => bounds[4])),
    Math.max(...childBounds.map(bounds => bounds[5])),
  ]
  const before = await cameraPose(page)
  await expect(focus).toBeEnabled()
  await focus.click()
  expect((await canvas(page).getAttribute('data-frame-bounds'))!.split(',').map(Number)).toEqual(expected)
  const after = await cameraPose(page)
  after.orientation.forEach((value, index) => expect(value).toBeCloseTo(before.orientation[index], 7))
  for (const name of ['Heart', 'Arteries', 'Veins']) {
    await expect(layerSwitch(page, name)).toBeChecked()
    await expect(slider(page, name)).toHaveValue('100')
  }
  await expectFramed(page)
  await shot(page, 'cardiovascular-parent-focused')
})

test('Cardiovascular parent isolation from Off loads atomically and restores the full exploration pose', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const requests = assetCounts(page)
  await page.route('**' + heart, async route => { await gate; await route.continue() })
  try {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/')
    await ready(page)
    await openCardio(page)
    const pose = await cameraPose(page)
    await button(page, 'Isolate Cardiovascular System').click()
    await expect(page.getByText('Loading Cardiovascular System to isolate', { exact: true })).toBeVisible()
    await expect(layerSwitch(page, 'Muscular System')).toBeChecked()
    await expect(layerSwitch(page, 'Skeletal System')).toBeChecked()
    for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).not.toBeChecked()
    await expect(canvas(page)).toHaveAttribute('data-muscular-system-triangles', '3830537')
    release()
    await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
    await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'true')
    for (const name of ['Muscular System', 'Skeletal System']) await expect(layerSwitch(page, name)).not.toBeChecked()
    for (const name of ['Heart', 'Arteries', 'Veins']) {
      await expect(layerSwitch(page, name)).toBeChecked()
      await expect(slider(page, name)).toHaveValue('100')
    }
    await expectFramed(page)
    await shot(page, 'cardiovascular-parent-isolated')
    await button(page, 'Restore view').click()
    await expect(status(page)).toHaveText('2 layers visible')
    const restored = await cameraPose(page)
    for (const key of ['camera', 'target', 'orientation'] as const) {
      restored[key].forEach((value, index) => expect(value).toBeCloseTo(pose[key][index], 7))
    }
    for (const name of ['Muscular System', 'Skeletal System']) await expect(layerSwitch(page, name)).toBeChecked()
    for (const name of ['Heart', 'Arteries', 'Veins']) {
      await expect(layerSwitch(page, name)).not.toBeChecked()
      await expect(slider(page, name)).toHaveCount(0)
    }
    await expect(button(page, 'Isolate Cardiovascular System')).toBeFocused()
    expect(requests).toEqual({
      [muscle]: 1, [skeleton]: 1, [heart]: 1, [vascular]: 1, [cardiovascularGroups]: 1,
    })
  } finally {
    release()
  }
})

test('Cardiovascular parent isolate stays atomic on failure and retries only the failed resource', async ({ page }) => {
  const requests = assetCounts(page)
  const apiRequests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/') || /openai\.com$/i.test(url.hostname)) apiRequests.push(url.href)
  })
  await page.route('**' + heart, route =>
    requests[heart] === 1 ? route.fulfill({ status: 503 }) : route.continue())
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await button(page, 'Isolate Cardiovascular System').click()
  await expect(page.getByText('Could not isolate Cardiovascular System', { exact: true })).toBeVisible()
  await expect(canvas(page)).toHaveAttribute('data-arteries-placements', '283')
  await expect(layerSwitch(page, 'Muscular System')).toBeChecked()
  await expect(layerSwitch(page, 'Skeletal System')).toBeChecked()
  for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).not.toBeChecked()
  await expect(page.getByText('No layer could be displayed')).toHaveCount(0)
  await shot(page, 'cardiovascular-isolation-load-failure')
  await button(page, 'Retry Cardiovascular System').click()
  await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19')
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
  await shot(page, 'cardiovascular-isolation-retry')
  expect(requests).toEqual({
    [muscle]: 1, [skeleton]: 1, [heart]: 2, [vascular]: 1, [cardiovascularGroups]: 1,
  })
  expect(apiRequests).toEqual([])
})

test('Cancelling parent Cardiovascular isolation keeps the scene and reuses completed resources', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const requests = assetCounts(page)
  await page.route('**' + heart, async route => { await gate; await route.continue() })
  try {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/')
    await ready(page)
    await openCardio(page)
    const pose = await cameraPose(page)
    await button(page, 'Isolate Cardiovascular System').click()
    await expect(page.getByText('Loading Cardiovascular System to isolate', { exact: true })).toBeVisible()
    await button(page, 'Cancel isolation').click()
    await expect(status(page)).toContainText('Loading')
    await expect(canvas(page)).toHaveAttribute('data-muscular-system-triangles', '3830537')
    for (const name of ['Heart', 'Arteries', 'Veins']) await expect(layerSwitch(page, name)).not.toBeChecked()
    release()
    await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19')
    await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
    const afterCancel = await cameraPose(page)
    for (const key of ['camera', 'target', 'orientation'] as const) {
      afterCancel[key].forEach((value, index) => expect(value).toBeCloseTo(pose[key][index], 7))
    }
    await button(page, 'Isolate Cardiovascular System').click()
    await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
    await button(page, 'Restore view').click()
    expect(requests).toEqual({
      [muscle]: 1, [skeleton]: 1, [heart]: 1, [vascular]: 1, [cardiovascularGroups]: 1,
    })
  } finally {
    release()
  }
})

test('Mixed parent isolation can switch to a child and back before restoring the original configuration', async ({ page }) => {
  const requests = assetCounts(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await cardioParent(page).click()
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19', { timeout: 60_000 })
  await slider(page, 'Heart').fill('45')
  await slider(page, 'Arteries').fill('30')
  await slider(page, 'Veins').fill('65')
  await layerSwitch(page, 'Veins').click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  const pose = await cameraPose(page)
  await shot(page, 'cardiovascular-parent-mixed')

  await button(page, 'Isolate Cardiovascular System').click()
  await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'true')
  for (const name of ['Heart', 'Arteries', 'Veins']) await expect(slider(page, name)).toHaveValue('100')
  await button(page, 'Isolate Heart').click()
  await expect(page.getByText('Viewing Heart', { exact: true })).toBeVisible()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await shot(page, 'heart-isolated')
  await button(page, 'Isolate Cardiovascular System').click()
  await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
  await shot(page, 'cardiovascular-parent-isolated-mixed')
  await button(page, 'Restore view').click()

  const restored = await cameraPose(page)
  for (const key of ['camera', 'target', 'orientation'] as const) {
    restored[key].forEach((value, index) => expect(value).toBeCloseTo(pose[key][index], 7))
  }
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await expect(slider(page, 'Heart')).toHaveValue('45')
  await expect(slider(page, 'Arteries')).toHaveValue('30')
  await expect(layerSwitch(page, 'Veins')).not.toBeChecked()
  await layerSwitch(page, 'Veins').click()
  await expect(slider(page, 'Veins')).toHaveValue('65')
  expect(requests[heart]).toBe(1)
  expect(requests[vascular]).toBe(1)
  expect(requests[cardiovascularGroups]).toBe(1)
})

test('Mixed Cardiovascular Hide all restores the saved child configuration without stale overwrites', async ({ page }) => {
  const requests = assetCounts(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await cardioParent(page).click()
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131', { timeout: 60_000 })
  await slider(page, 'Heart').fill('100')
  await slider(page, 'Arteries').fill('40')
  await layerSwitch(page, 'Veins').click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await shot(page, 'cardiovascular-hide-all-before')

  await button(page, 'Hide all').click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'false')
  await expect(button(page, 'Hide all')).toHaveCount(0)
  await cardioParent(page).click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await expect(layerSwitch(page, 'Heart')).toBeChecked()
  await expect(slider(page, 'Heart')).toHaveValue('100')
  await expect(layerSwitch(page, 'Arteries')).toBeChecked()
  await expect(slider(page, 'Arteries')).toHaveValue('40')
  await expect(layerSwitch(page, 'Veins')).not.toBeChecked()

  await button(page, 'Hide all').click()
  await layerSwitch(page, 'Veins').click()
  await slider(page, 'Veins').fill('63')
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await cardioParent(page).click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'true')
  await expect(slider(page, 'Heart')).toHaveValue('100')
  await expect(slider(page, 'Arteries')).toHaveValue('40')
  await expect(slider(page, 'Veins')).toHaveValue('63')
  expect(requests[heart]).toBe(1)
  expect(requests[vascular]).toBe(1)
})

test('Mixed Hide all restores zero opacity, last positive opacity and never-requested child groups', async ({ page }) => {
  const requests = assetCounts(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await layerSwitch(page, 'Heart').click()
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19', { timeout: 60_000 })
  await slider(page, 'Heart').fill('38')
  await slider(page, 'Heart').fill('0')
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')
  await button(page, 'Hide all').click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'false')
  await cardioParent(page).click()
  await expect(layerSwitch(page, 'Heart')).toBeChecked()
  await expect(slider(page, 'Heart')).toHaveValue('0')
  await expect(layerSwitch(page, 'Arteries')).not.toBeChecked()
  await expect(layerSwitch(page, 'Veins')).not.toBeChecked()
  await expect(slider(page, 'Arteries')).toHaveCount(0)
  await layerSwitch(page, 'Heart').click()
  await layerSwitch(page, 'Heart').click()
  await expect(slider(page, 'Heart')).toHaveValue('38')
  expect(requests).toEqual({ [muscle]: 1, [skeleton]: 1, [heart]: 1 })
})

test('Cardiovascular combinations render with existing layers without backend or AI requests', async ({ page }) => {
  const requests = assetCounts(page)
  const applicationCalls: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/') || /openai\.com$/i.test(url.hostname)) applicationCalls.push(url.href)
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await layerSwitch(page, 'Muscular System').click()
  await layerSwitch(page, 'Skeletal System').click()
  await layerSwitch(page, 'Heart').click()
  await expect(canvas(page)).toHaveAttribute('data-heart-placements', '19', { timeout: 60_000 })
  await layerSwitch(page, 'Respiratory System').click()
  await expect(canvas(page)).toHaveAttribute('data-respiratory-system-triangles', '100772')
  await shot(page, 'heart-and-respiratory')
  await layerSwitch(page, 'Respiratory System').click()
  await layerSwitch(page, 'Skeletal System').click()
  await shot(page, 'heart-and-skeletal')
  await cardioParent(page).click()
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131')
  await expect(layerSwitch(page, 'Skeletal System')).toBeChecked()
  await shot(page, 'cardiovascular-and-skeletal')
  await slider(page, 'Arteries').fill('30')
  await shot(page, 'arteries-30-veins-100')
  expect(requests).toEqual({
    [muscle]: 1, [skeleton]: 1, [heart]: 1, [respiratory]: 1,
    [vascular]: 1, [cardiovascularGroups]: 1,
  })
  expect(applicationCalls).toEqual([])
})

test('Cardiovascular coverage copy is accessible while Off and collapsed', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  const parentCoverage = button(page, 'Coverage for Cardiovascular System')
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByRole('button', { name: 'Expand Cardiovascular System' })).toHaveAttribute('aria-expanded', 'false')
  await parentCoverage.press('Enter')
  const parentCopy = page.locator('#cardiovascular-coverage')
  await expect(parentCopy).toContainText('Limited coverage')
  await expect(parentCopy).toContainText('This model shows the heart and selected blood vessels.')
  await expect(parentCopy).toContainText('For learning only. Not clinically validated.')
  expect(await parentCopy.innerText()).not.toMatch(/placement|source revision|production approval|unresolved geometry/i)
  await shot(page, 'cardiovascular-coverage')
  await page.keyboard.press('Escape')
  await expect(parentCoverage).toBeFocused()
  await expect(parentCoverage).toHaveAttribute('aria-expanded', 'false')

  await openCardio(page)
  for (const name of ['Heart', 'Arteries', 'Veins']) {
    const disclosure = button(page, `Coverage for ${name}`)
    await disclosure.press('Enter')
    const copy = page.locator(`#${name.toLowerCase()}-coverage`)
    await expect(copy).toContainText('Coverage information')
    expect(await copy.innerText()).not.toMatch(/placement|source revision|production approval|unresolved geometry/i)
    await page.keyboard.press('Escape')
    await expect(disclosure).toBeFocused()
  }
})

test('Cardiovascular isolation and parent controls remain usable on phones', async ({ browser }) => {
  const page = await browser.newPage({
    reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  })
  try {
    await page.goto(url)
    await ready(page)
    await sheet(page).tap()
    await openCardio(page)
    await button(page, 'Isolate Heart').scrollIntoViewIfNeeded()
    await button(page, 'Isolate Heart').tap()
    await expect(page.getByText('Viewing Heart', { exact: true })).toBeVisible()
    await shot(page, 'mobile-heart-isolated')
    await button(page, 'Restore view').tap()
    await button(page, 'Isolate Cardiovascular System').tap()
    await expect(page.getByText('Viewing Cardiovascular System', { exact: true })).toBeVisible()
    await shot(page, 'mobile-cardiovascular-isolated')
  } finally {
    await page.close()
  }
})

test('Cardiovascular parent controls fit target desktop, tablet, phone and landscape sizes', async ({ page }) => {
  const sizes = [
    [1920, 1080], [1366, 768], [1040, 850], [768, 1024],
    [390, 844], [360, 800], [844, 390],
  ] as const
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await ready(page)
  await openCardio(page)
  await cardioParent(page).click()
  await expect(canvas(page)).toHaveAttribute('data-veins-placements', '131', { timeout: 60_000 })
  await layerSwitch(page, 'Heart').click()
  await expect(cardioParent(page)).toHaveAttribute('aria-checked', 'mixed')

  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    if (width <= 799 || height <= 470) {
      if (await sheet(page).getAttribute('aria-expanded') === 'false') await sheet(page).click()
    }
    await button(page, 'Focus Cardiovascular System').scrollIntoViewIfNeeded()
    const controls = [
      cardioParent(page),
      button(page, 'Coverage for Cardiovascular System'),
      button(page, 'Collapse Cardiovascular System'),
      button(page, 'Focus Cardiovascular System'),
      button(page, 'Isolate Cardiovascular System'),
      button(page, 'Hide all'),
    ]
    const boxes = []
    for (const control of controls) {
      await expect(control).toBeVisible()
      const box = await control.boundingBox()
      expect(box).toBeTruthy()
      boxes.push(box!)
    }
    for (let left = 0; left < boxes.length; left++) {
      for (let right = left + 1; right < boxes.length; right++) {
        const a = boxes[left]
        const b = boxes[right]
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x ||
          a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)
      }
    }
    for (const control of controls.slice(1)) {
      const box = (await control.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
    }
    await cardioParent(page).focus()
    await page.keyboard.press('Tab')
    await expect(button(page, 'Coverage for Cardiovascular System')).toBeFocused()
    if (width === 360) await shot(page, 'cardiovascular-parent-actions-360x800')
  }
})
