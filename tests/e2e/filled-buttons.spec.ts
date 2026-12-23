import { expect, test, type Locator } from '@playwright/test'

/** contrast of a label against its own filled background; a glass fill (translucent or a gradient) counts as 1 */
const contrast = (button: Locator) => button.evaluate((el) => {
  const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!
  const rgba = (colour: string) => {
    g.clearRect(0, 0, 1, 1)
    g.fillStyle = colour
    g.fillRect(0, 0, 1, 1)
    return [...g.getImageData(0, 0, 1, 1).data]
  }
  const lum = (c: number[]) => c.slice(0, 3)
    .map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)
  const style = getComputedStyle(el)
  const fill = rgba(style.backgroundColor)
  if (fill[3]! < 250) return 1
  const [hi, lo] = [lum(fill), lum(rgba(style.color))].sort((a, b) => b - a) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
})

for (const theme of ['dark', 'light'] as const) {
  test(`selected and filled buttons keep a readable label, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('aaliyan:theme', t), theme)
    // motion stays on: with reduced motion the projects are a grid without numbers
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const readable = (button: Locator) => expect.poll(() => contrast(button)).toBeGreaterThanOrEqual(4.5)

    // phones get a single button that opens the deck instead
    if (test.info().project.name === 'desktop') await readable(page.getByRole('button', { name: 'Play Music Deck' }))
    await page.evaluate(() => window.dispatchEvent(new Event('continuum:wake-all')))
    await readable(page.locator('[data-act="work"] .dot[aria-current="true"]').first())
    await page.getByRole('button', { name: /open the block sandbox/ }).first().evaluate((el: HTMLElement) => el.click())
    await readable(page.getByRole('dialog').getByRole('button', { name: 'Break' }))
  })
}
