import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ACTS = ['work', 'philosophy', 'stack', 'worlds', 'about', 'contact']

/** the act's distance from the top of the viewport; the loop repeats the hero, so skip the copy */
const actTop = (page: Page, id: string) => page.evaluate((act) => {
  const el = [...document.querySelectorAll(`[data-act="${act}"]`)].find((e) => !e.closest('[data-loop-clone]'))
  return el ? Math.abs(el.getBoundingClientRect().top) : Infinity
}, id)

/** the page has no API behind it here, so failed /api/ calls are expected */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()) })
  return errors
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: { error: 'test' } }))
})

// each one starts from the top, so the sections in between have not mounted yet
for (const id of ACTS) {
  test(`the ${id} link lands on its section`, async ({ page, isMobile }) => {
    const errors = watchErrors(page)
    await page.goto('/')
    const name = id === 'worlds' ? 'Off-screen' : id[0].toUpperCase() + id.slice(1)
    if (isMobile) {
      // phones have no section row, so go through the command menu
      await page.locator('header button.trigger').click()
      await page.getByRole('dialog').getByRole('option').filter({ hasText: name }).first().click()
    } else {
      await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name, exact: true }).click()
    }
    await expect.poll(() => actTop(page, id)).toBeLessThan(8)
    // and stays there while late sections finish loading
    await page.waitForTimeout(1500)
    expect(await actTop(page, id)).toBeLessThan(8)
    expect(errors).toEqual([])
  })
}

test('a project opens, traps focus, and closes back to the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('[data-act="work"]').first().scrollIntoViewIfNeeded()
  await page.locator('[data-act="work"] button.card, [data-act="work"] .card button').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { level: 2 })).toBeVisible()
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab')
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('the block game traps focus and hands it back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const toy = page.locator('[data-act="worlds"] .toy[data-world="minecraft"]')
  await expect(async () => {
    await page.evaluate(() => window.scrollBy(0, 800))
    expect(await toy.count()).toBe(1)
  }).toPass({ intervals: [100], timeout: 30_000 })
  await toy.scrollIntoViewIfNeeded()
  const dialog = page.getByRole('dialog', { name: 'Pocket Strata' })
  await expect(async () => {
    await toy.focus()
    await page.keyboard.press('Enter')
    await expect(dialog).toBeVisible({ timeout: 2500 })
  }).toPass({ timeout: 20_000 })
  await expect(dialog).toBeFocused()
  for (let i = 0; i < 20; i++) await page.keyboard.press('Tab')
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(toy).toBeFocused()
})

test('a project links to its own page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('[data-act="work"]').first().scrollIntoViewIfNeeded()
  await page.locator('[data-act="work"] button.card, [data-act="work"] .card button').first().click()
  await page.getByRole('dialog').getByRole('link', { name: 'Shareable page' }).click()
  await expect(page).toHaveURL(/\/work\/[a-z-]+$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

for (const theme of ['dark', 'light'] as const) {
  test(`no serious accessibility problems, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('aaliyan:theme', t), theme)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    // sections mount within 900px of the screen, so walk the page in steps that cannot jump over one
    await expect(async () => {
      await page.evaluate(() => window.scrollBy(0, 800))
      for (const id of ACTS) expect(await page.locator(`[data-act="${id}"]`).count()).toBeGreaterThan(0)
    }).toPass({ intervals: [100], timeout: 30_000 })
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 8).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })
}

for (const path of ['/', '/resume', '/work/zeen-crochet', '/work/alluring-rugs']) {
  test(`${path} fits the screen and has a heading`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeAttached()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    if (path === '/') return
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
  })
}

test('the home page still says everything without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Aaliyan Amjad' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Zeen Crochet' })).toBeVisible()
  await context.close()
})
