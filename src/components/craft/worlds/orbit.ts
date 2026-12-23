import { clamp, clamp01 } from '@/lib/math'

/** the measured section: canvas size plus the portrait everything orbits */
export interface Stage {
  width: number
  height: number
  centre: { x: number; y: number; r: number }
  narrow: boolean
}

/** what the geometry needs to know about an orbiting item; `lx`/`ly` is its live centre */
export interface Body {
  /** 3D toys are repelled by the portrait and slide off the player card; the player itself is not */
  toy: boolean
  lx: number
  ly: number
  hw: number
  hh: number
}

/** elliptical polar coords: radius is a fraction of the stage half-extents, so it survives resizes */
export interface Orbit {
  radius: number
  angle: number
  spring?: { target: number; velocity: number }
}

export interface Pressure { squeeze: number; stretch: number }

/** rad/s */
export const ORBIT_SPEED = 0.045
/** orbit radius where the outer pull starts; the ring the models rest inside */
export const OUTER_START = 0.96
/** extra radius over which the pull saturates */
const OUTER_SPAN = 0.3
export const MAX_DRAG_STRETCH = 0.14

const axes = ({ width, height, centre }: Stage) => ({
  ax: width / 2 || 1,
  ay: Math.min(centre.y, height - centre.y) || 1,
})

export function toOrbit(stage: Stage, x: number, y: number): Orbit {
  const { ax, ay } = axes(stage)
  const u = (x - stage.centre.x) / ax
  const v = (y - stage.centre.y) / ay
  return { radius: Math.hypot(u, v), angle: Math.atan2(v, u) }
}

export function fromOrbit(stage: Stage, radius: number, angle: number) {
  const { ax, ay } = axes(stage)
  return { x: stage.centre.x + Math.cos(angle) * radius * ax, y: stage.centre.y + Math.sin(angle) * radius * ay }
}

/** Toys stop outside the portrait, with a repelling field beyond it. */
function innerBand({ centre }: Stage, body: Body) {
  const hard = centre.r + body.hw * 0.8
  return { hard, soft: hard + Math.max(64, body.hw * 1.28) }
}

/** the closest orbit an item may rest on at this angle */
export function innerOrbit(stage: Stage, body: Body, angle: number) {
  if (!body.toy) return 0
  const { ax, ay } = axes(stage)
  const extent = Math.hypot(Math.cos(angle) * ax, Math.sin(angle) * ay)
  return Math.min(OUTER_START, innerBand(stage, body).soft / extent)
}

/** 0..1 how hard a (raw, unresisted) position pushes into the inner band / out past the outer threshold */
export function pressure(stage: Stage, body: Body, x: number, y: number): Pressure {
  let squeeze = 0
  if (body.toy) {
    const { hard, soft } = innerBand(stage, body)
    squeeze = clamp01((soft - Math.hypot(x - stage.centre.x, y - stage.centre.y)) / (soft - hard))
  }
  return { squeeze, stretch: clamp01((toOrbit(stage, x, y).radius - OUTER_START) / OUTER_SPAN) }
}

/** Bend the pointer target through the two magnetic fields. */
export function resist(stage: Stage, body: Body, x: number, y: number) {
  const { centre } = stage
  if (body.toy) {
    const { hard, soft } = innerBand(stage, body)
    const dx = x - centre.x
    const dy = y - centre.y
    const d = Math.hypot(dx, dy)
    if (d < soft) {
      const angle = d > 1 ? Math.atan2(dy, dx) : Math.atan2(body.ly - centre.y, body.lx - centre.x)
      const reach = (soft - hard) * 0.55
      const eff = soft - reach * (1 - Math.exp(-(soft - d) / reach))
      x = centre.x + Math.cos(angle) * eff
      y = centre.y + Math.sin(angle) * eff
    }
  }
  const o = toOrbit(stage, x, y)
  if (o.radius <= OUTER_START) return { x, y }
  const r = OUTER_START + MAX_DRAG_STRETCH * (1 - Math.exp(-(o.radius - OUTER_START) / MAX_DRAG_STRETCH))
  return fromOrbit(stage, r, o.angle)
}

/** Keep items and labels inside the stage, clear of the portrait and, for toys, clear of the player card. */
export function contain(stage: Stage, body: Body, x: number, y: number, player?: Body) {
  const { width, height, centre, narrow } = stage
  if (body.toy) {
    const dx = x - centre.x
    const dy = y - centre.y
    const d = Math.hypot(dx, dy)
    const min = centre.r + body.hw * 0.8
    if (d < min) {
      x = centre.x + (d ? dx / d : 0) * min
      y = centre.y + (d ? dy / d : 1) * min
    }
  }
  const label = body.toy ? 32 : 8
  const clampX = (v: number) => clamp(v, body.hw + 4, width - body.hw - 4)
  const clampY = (v: number) => clamp(v, body.hh + 8, height - body.hh - label)
  let cx = clampX(x)
  let cy = clampY(y)
  // bottom-left stays clear for the fixed audio dock
  const dockW = narrow ? 180 : 300
  const dockH = narrow ? 88 : 112
  if (cx - body.hw < dockW && cy + body.hh + label > height - dockH) cy = clampY(height - dockH - body.hh - label)
  if (body.toy && player && Math.abs(cx - player.lx) < body.hw + player.hw && Math.abs(cy - player.ly) < body.hh + player.hh) {
    if (narrow) cy = clampY(player.ly - player.hh - body.hh - label)
    else cx = clampX(player.lx + (cx < player.lx ? -1 : 1) * (player.hw + body.hw))
  }
  return { x: cx, y: cy }
}

/** moves an orbit's radius towards rest: eased normally, sprung after a throw */
export function advanceOrbit(orbit: Orbit, inner: number, dt: number, still: boolean) {
  const spring = orbit.spring
  if (!spring) {
    const target = Math.max(inner, Math.min(orbit.radius, OUTER_START))
    orbit.radius += (target - orbit.radius) * (1 - Math.exp(-dt * 5))
    return
  }
  if (!dt) return
  const target = Math.max(inner, spring.target)
  // Integrate the damped spring in closed form so the throw is consistent across frame rates.
  const damping = 13
  const frequency = 19
  const decay = Math.exp(-damping * dt)
  const cos = Math.cos(frequency * dt)
  const sin = Math.sin(frequency * dt)
  const offset = orbit.radius - target
  const drift = (spring.velocity + damping * offset) / frequency
  const displacement = decay * (offset * cos + drift * sin)
  spring.velocity = decay * frequency * (drift * cos - offset * sin) - damping * displacement
  orbit.radius = target + displacement
  if (still || (Math.abs(displacement) < 0.002 && Math.abs(spring.velocity) < 0.05)) {
    orbit.radius = target
    orbit.spring = undefined
  }
}

/** the spring a release sets off, if the item was let go inside either magnetic zone */
export function throwSpring(orbit: Orbit, inner: number, { squeeze, stretch }: Pressure): Orbit['spring'] {
  if (squeeze > 0.04) {
    return { target: inner + (OUTER_START - inner) * (0.45 + squeeze * 0.55), velocity: 1.8 + squeeze * 5.2 }
  }
  if (stretch > 0.04) {
    return { target: Math.max(inner, Math.min(orbit.radius, OUTER_START) - (0.1 + stretch * 0.25)), velocity: -(1.4 + stretch * 4.8) }
  }
  return undefined
}
