import { defineConfig, devices } from '@playwright/test'

/** set E2E_PORT to run two projects side by side */
const PORT = Number(process.env.E2E_PORT ?? 4899)
/** headless Chrome draws WebGL on the CPU unless told otherwise; CI machines have no GPU */
const GPU = process.platform === 'win32' && !process.env.CI ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] : []

// Runs against the production build: `npm run build` first.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 2, // every page runs several WebGL scenes
  timeout: process.env.CI ? 120_000 : 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['dot'], ...(process.env.CI ? [['html', { open: 'never' }] as ['html', object]] : [])],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry', launchOptions: { args: GPU } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false },
})
