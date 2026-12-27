import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'

export default defineConfig({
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
      },
      url: baseURL,
    },
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 375, height: 667 } } },
  ],
})
