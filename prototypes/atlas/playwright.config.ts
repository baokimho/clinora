import { defineConfig } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const evidence = fileURLToPath(new URL('../../Clinora-Assets/working/atlas-15-3c-camera-refinement/', import.meta.url))
mkdirSync(evidence, { recursive: true })
export const url = 'http://127.0.0.1:4183'

export default defineConfig({
  testDir: './tests',
  outputDir: join(evidence, 'test-results'),
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: url,
    reducedMotion: 'reduce',
    channel: process.env.ATLAS_TEST_CHANNEL || 'chrome',
    launchOptions: {
      args: [
        '--disable-extensions', '--no-proxy-server',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
        ...(process.env.ATLAS_TEST_SOFTWARE === '1' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []),
      ],
    },
  },
  webServer: { command: 'npm run dev', url, reuseExistingServer: true },
})
