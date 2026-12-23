import { describe, expect, it } from 'vitest'
import { clamp, lerp, mod, smoothstep } from '@/lib/math'
import { advanceOrbit, contain, fromOrbit, innerOrbit, OUTER_START, pressure, resist, throwSpring, toOrbit, type Body, type Orbit, type Stage } from '@/components/craft/worlds/orbit'
import { AIR, BEDROCK, generateWorld, GRASS, HARDNESS, ROWS } from '@/components/craft/strata/blocks'
import { helix, railPath } from '@/components/work/ribbonGeometry'
import { entries, monthAt, monthIndex, xOf } from '@/components/craft/loomTimeline'

describe('maths', () => {
  it('clamps, wraps and eases', () => {
    expect(clamp(9, 0, 5)).toBe(5)
    expect(mod(-1, 6)).toBe(5)
    expect(lerp(10, 20, 0.5)).toBe(15)
    expect([smoothstep(-1), smoothstep(0.5), smoothstep(2)]).toEqual([0, 0.5, 1])
  })
})

describe('Off-screen orbits', () => {
  const stage: Stage = { width: 1400, height: 800, centre: { x: 700, y: 400, r: 120 }, narrow: false }
  const toy = (over: Partial<Body> = {}): Body => ({ toy: true, lx: 1100, ly: 400, hw: 60, hh: 60, ...over })

  it('converts to orbit coordinates and back', () => {
    const o = toOrbit(stage, 1000, 250)
    const p = fromOrbit(stage, o.radius, o.angle)
    expect(p.x).toBeCloseTo(1000)
    expect(p.y).toBeCloseTo(250)
  })
  it('keeps a toy off the portrait and inside the stage', () => {
    const inside = contain(stage, toy(), 705, 400)
    expect(Math.hypot(inside.x - 700, inside.y - 400)).toBeGreaterThanOrEqual(120 + 60 * 0.8 - 0.01)
    const outside = contain(stage, toy(), 5000, -5000)
    expect(outside).toEqual({ x: 1336, y: 68 })
  })
  it('presses only near the portrait or past the outer ring', () => {
    expect(pressure(stage, toy(), 1100, 400)).toEqual({ squeeze: 0, stretch: 0 })
    expect(pressure(stage, toy(), 760, 400).squeeze).toBe(1)
    expect(pressure(stage, toy(), 1600, 400).stretch).toBeGreaterThan(0)
  })
  it('resists a drag past the outer ring', () => {
    const p = resist(stage, toy(), 3000, 400)
    expect(toOrbit(stage, p.x, p.y).radius).toBeLessThan(1.11)
  })
  it('settles a throw at the same place whatever the frame rate', () => {
    const run = (fps: number) => {
      const orbit: Orbit = { radius: 0.4, angle: 0 }
      const inner = innerOrbit(stage, toy(), 0)
      orbit.spring = throwSpring(orbit, inner, { squeeze: 0.8, stretch: 0 })
      for (let i = 0; i < fps * 3; i++) advanceOrbit(orbit, inner, 1 / fps, false)
      expect(orbit.spring).toBeUndefined()
      return orbit.radius
    }
    expect(run(30)).toBeCloseTo(run(120), 5)
    expect(run(60)).toBeLessThanOrEqual(OUTER_START)
  })
})

describe('block world', () => {
  it('has grass under open sky and an unbreakable floor', () => {
    const cols = 22
    const world = generateWorld(cols)
    expect(world).toHaveLength(cols * ROWS)
    expect(world.slice(0, cols).every((b) => b === AIR)).toBe(true)
    expect(world.slice(-cols).every((b) => b === BEDROCK)).toBe(true)
    expect(world.includes(GRASS)).toBe(true)
    expect(HARDNESS[BEDROCK]).toBe(Infinity)
  })
})

describe('work ribbon', () => {
  it('puts the current card in front, centred', () => {
    const front = helix({ w: 1400, h: 800 }, 0)
    expect(front).toMatchObject({ x: 0, y: 0, z: 120, depth: 0 })
    expect(helix({ w: 1400, h: 800 }, 1).z).toBeLessThan(front.z)
  })
  it('draws a rail with no broken numbers', () => {
    expect(railPath({ w: 1400, h: 800 }, 0)).toMatch(/^M[-\d.]+ [-\d.]+(L[-\d.]+ [-\d.]+)+$/)
  })
})

describe('experience timeline', () => {
  it('maps months to the stage and back', () => {
    for (const ym of ['2022-09', '2025-12', '2026-08']) expect(monthAt(xOf(monthIndex(ym)))).toBe(monthIndex(ym))
  })
  it('gives every milestone a place on the stage', () => {
    for (const e of entries) {
      expect(e.x).toBeGreaterThanOrEqual(4)
      expect(e.x).toBeLessThanOrEqual(96)
    }
  })
})
