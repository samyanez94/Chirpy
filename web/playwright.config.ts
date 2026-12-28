import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'

// On Macs without a Firefox profile, Nightly needs a writable home to start.
const firefoxHome = resolve('node_modules/.cache/playwright-firefox')
if (process.platform === 'darwin') mkdirSync(firefoxHome, { recursive: true })

export default defineConfig({
  workers: 4,
  testDir: 'e2e',
  use: { baseURL },
  webServer: [
    { command: 'node e2e/upstream.ts', url: 'http://127.0.0.1:4174' },
    {
      command: 'node server/start.ts',
      env: {
        HOST: '127.0.0.1',
        PORT: '4173',
        CHIRPY_API_BASE_URL: 'http://127.0.0.1:4174',
        CHIRPY_API_KEY: 'web-test-sentinel',
        CHIRPY_WEB_ORIGIN: baseURL,
        CHIRPY_READ_ONLY: 'false',
      },
      url: baseURL,
    },
  ],
  projects: (['chromium', 'firefox', 'webkit'] as const).flatMap((browserName) => {
    const launchOptions =
      browserName === 'firefox' && process.platform === 'darwin'
        ? { env: { ...process.env, CFFIXED_USER_HOME: firefoxHome } }
        : {}
    return [
      {
        name: browserName + '-desktop',
        use: { browserName, launchOptions, viewport: { width: 1280, height: 800 } },
      },
      {
        name: browserName + '-phone',
        use: { browserName, launchOptions, viewport: { width: 375, height: 667 } },
      },
    ]
  }),
})
