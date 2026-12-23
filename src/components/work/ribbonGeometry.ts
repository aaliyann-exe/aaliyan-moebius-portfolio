import { clamp } from '@/lib/math'

/** must match the CSS perspective on the ribbon viewport */
const PERSPECTIVE = 2000
/** radians of orbit between neighbouring cards */
const TURN = 1.08
const Z_FRONT = 120
const Z_BACK = -950

export interface RibbonSize { w: number; h: number }

/** where a card sits on the helix, `d` cards away from the front one */
export function helix({ w, h }: RibbonSize, d: number) {
  const angle = d * TURN
  const sin = Math.sin(angle)
  const depth = (1 - Math.cos(clamp(angle, -Math.PI, Math.PI))) / 2
  return {
    x: sin * Math.min(w * 0.4, 680),
    y: d * Math.min(h * 0.17, 108),
    z: Z_FRONT + (Z_BACK - Z_FRONT) * depth,
    ry: -34 * sin,
    rz: 5 * sin,
    depth,
  }
}

/** an SVG path along the helix, `rise` px off the cards' centres, projected the way CSS projects them */
export function railPath(size: RibbonSize, rise: number) {
  let path = ''
  for (let d = -3; d <= 3.001; d += 0.1) {
    const p = helix(size, d)
    const f = PERSPECTIVE / (PERSPECTIVE - p.z)
    path += `${path ? 'L' : 'M'}${(size.w / 2 + p.x * f).toFixed(1)} ${(size.h / 2 + (p.y + rise) * f).toFixed(1)}`
  }
  return path
}
