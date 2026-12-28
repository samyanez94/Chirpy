import react from '@vitejs/plugin-react'
import express from 'express'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { api } from './server/api.ts'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'chirpy-api',
      configureServer(server) {
        const app = express()
        app.use('/api', api(loadEnv(server.config.mode, process.cwd(), 'CHIRPY_')))
        server.middlewares.use(app)
      },
    },
  ],
  server: { fs: { allow: ['.', '../supabase/assets'] } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'] },
})
