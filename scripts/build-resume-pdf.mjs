// Prints public/resume.html to public/resume.pdf with the locally installed Chrome.
// Run `npm run resume` after editing the résumé.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const chrome = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))
if (!chrome) throw new Error('Chrome not found. Set CHROME_PATH.')

const out = resolve('public/resume.pdf')
const profile = mkdtempSync(join(tmpdir(), 'resume-'))
const run = spawnSync(chrome, [
  '--headless', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`,
  '--no-pdf-header-footer', '--virtual-time-budget=8000',
  `--print-to-pdf=${out}`, pathToFileURL(resolve('public/resume.html')).href,
], { timeout: 60_000 })
rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
if (run.status !== 0) throw new Error(`Chrome exited with ${run.status}: ${run.stderr}`)
console.log(`${out} ${statSync(out).size} bytes`)
