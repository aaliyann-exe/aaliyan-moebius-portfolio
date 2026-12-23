import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACTS, ALL_PROJECTS, projectShot } from '@/data/portfolio'
import { attractor, generateFormations, pose } from '@/webgl/formations'
import { plainHome, sitemap, workPage } from '../../scripts/static-pages'

describe('acts', () => {
  it('puts work straight after the hero', () => {
    expect(ACTS.map((a) => a.id)).toEqual(['hero', 'work', 'philosophy', 'stack', 'worlds', 'about', 'contact'])
  })
  it('covers the whole loop without gaps', () => {
    expect(ACTS[0].scrollStart).toBe(0)
    expect(ACTS.at(-1)!.scrollEnd).toBeCloseTo(1, 10)
    ACTS.slice(1).forEach((act, i) => expect(act.scrollStart).toBeCloseTo(ACTS[i].scrollEnd, 10))
  })
})

describe('projects', () => {
  it('has unique slugs and an existing shot for both themes', () => {
    expect(new Set(ALL_PROJECTS.map((p) => p.slug)).size).toBe(ALL_PROJECTS.length)
    for (const p of ALL_PROJECTS) {
      for (const theme of ['dark', 'light'] as const) expect(existsSync('public' + projectShot(p.slug, theme)), p.slug).toBe(true)
    }
  })
  it('says what my part was on every one', () => {
    for (const p of ALL_PROJECTS) expect(p.caseStudy?.part ?? p.hisPart, p.slug).toBeTruthy()
  })
})

describe('particle formations', () => {
  it('ends the loop where it starts', () => {
    expect([...attractor(1)]).toEqual([...attractor(0)])
    expect(pose(1)).toBe(pose(0))
  })
  it('always blends to a total weight of one', () => {
    for (let p = 0; p <= 1; p += 0.002) {
      expect([...attractor(p)].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5)
    }
  })
  it('produces only finite coordinates', () => {
    const arrays = Object.values(generateFormations(512)).flat().filter((v) => ArrayBuffer.isView(v))
    expect(arrays.length).toBeGreaterThan(0)
    for (const a of arrays) expect([...(a as Float32Array)].every(Number.isFinite)).toBe(true)
  })
})

describe('static pages', () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8')
  it('escapes text and names the project', () => {
    const html = workPage({ ...ALL_PROJECTS[0], title: '<b>x</b>' }, tokens)
    expect(html).not.toContain('<b>x</b>')
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;')
  })
  it('lists every project in the sitemap and in the no-JavaScript page', () => {
    for (const p of ALL_PROJECTS) {
      expect(sitemap()).toContain(`/work/${p.slug}</loc>`)
      expect(plainHome()).toContain(`href="/work/${p.slug}"`)
    }
  })
})
