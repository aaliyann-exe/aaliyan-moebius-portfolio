import type { Theme } from '@/composables/useTheme'
import { clamp01 } from '@/lib/math'
import type { Body, Pressure, Stage } from './orbit'

interface Point { x: number; y: number }
type FieldBody = Body & Pressure & { id: string; phase: number }

const SEGMENTS = 44
const RING_POINTS = 72
const REPEL_RADIUS = 110
/** canvas inks as `r, g, b`; Fire keeps the original gold/vermilion/paper, Ice swaps to cyan/sky/navy */
const INKS = {
  dark: { gold: '229, 192, 123', vermilion: '255, 106, 69', paper: '243, 241, 236' },
  light: { gold: '14, 116, 144', vermilion: '2, 132, 199', paper: '11, 22, 38' },
} as const
/** a sprung polyline: rest pose (rx, ry), displacement (dx, dy) and velocity (vx, vy) */
interface Line { n: number; closed: boolean; rx: Float32Array; ry: Float32Array; dx: Float32Array; dy: Float32Array; vx: Float32Array; vy: Float32Array }
const line = (n: number, closed: boolean): Line => ({
  n, closed,
  rx: new Float32Array(n), ry: new Float32Array(n),
  dx: new Float32Array(n), dy: new Float32Array(n),
  vx: new Float32Array(n), vy: new Float32Array(n),
})

/** damped springs + neighbour coupling (the ripple) + radial cursor repulsion */
function simulate(l: Line, dt: number, cursor: Point | null, tension = 0) {
  const damp = Math.pow(0.9, dt)
  for (let i = 0; i < l.n; i++) {
    if (!l.closed && (i === 0 || i === l.n - 1)) continue
    const a = (i - 1 + l.n) % l.n
    const b = (i + 1) % l.n
    const k = 0.035 + tension * 0.07
    let ax = -k * l.dx[i] + 0.22 * (l.dx[a] + l.dx[b] - 2 * l.dx[i])
    let ay = -k * l.dy[i] + 0.22 * (l.dy[a] + l.dy[b] - 2 * l.dy[i])
    if (cursor) {
      const x = l.rx[i] + l.dx[i] - cursor.x
      const y = l.ry[i] + l.dy[i] - cursor.y
      const d = Math.hypot(x, y)
      if (d < REPEL_RADIUS && d > 0.01) {
        const push = (1 - d / REPEL_RADIUS) ** 2 * 3.4
        ax += (x / d) * push
        ay += (y / d) * push
      }
    }
    l.vx[i] = (l.vx[i] + ax * dt) * damp
    l.vy[i] = (l.vy[i] + ay * dt) * damp
  }
  for (let i = 0; i < l.n; i++) {
    l.dx[i] += l.vx[i] * dt
    l.dy[i] += l.vy[i] * dt
  }
}

function trace(ctx: CanvasRenderingContext2D, l: Line, move = true, reverse = false) {
  for (let k = 0; k < l.n; k++) {
    const i = reverse ? l.n - 1 - k : k
    const x = l.rx[i] + l.dx[i]
    const y = l.ry[i] + l.dy[i]
    if (k === 0 && move) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  if (l.closed) ctx.closePath()
}

const blend = (from: string, to: string, t: number) => {
  const a = from.split(',').map(Number)
  const b = to.split(',').map(Number)
  return a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(', ')
}

/** the strands and rings drawn between the portrait and everything orbiting it */
export function createMagneticField(ids: readonly string[], theme: Theme) {
  let lastPointer: Point | null = null
  let GOLD: string = INKS.dark.gold
  let VERMILION: string = INKS.dark.vermilion
  let PAPER: string = INKS.dark.paper
  const STRANDS = [
    { bow: -20, color: GOLD, alpha: 0.6, width: 1.2 },
    { bow: 4, color: PAPER, alpha: 0.22, width: 0.8 },
    { bow: 22, color: VERMILION, alpha: 0.55, width: 1.2 },
  ]
  function applyInk(next: Theme) {
    ;({ gold: GOLD, vermilion: VERMILION, paper: PAPER } = INKS[next])
    STRANDS[0]!.color = GOLD
    STRANDS[1]!.color = PAPER
    STRANDS[2]!.color = VERMILION
  }
  applyInk(theme)

  const beams = ids.map((id) => ({ id, strands: STRANDS.map(() => line(SEGMENTS, false)) }))
  const rings = [1.22, 1.55, 1.95].map((scale) => ({ scale, line: line(RING_POINTS, true) }))
  const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = []

  /** lays every strand and ring out at its rest pose for this moment */
  function shape({ centre }: Stage, slots: readonly FieldBody[], time: number, still: boolean) {
    for (const beam of beams) {
      const slot = slots.find((s) => s.id === beam.id)
      if (!slot) continue
      const ex = slot.lx
      const ey = slot.ly
      const angle = Math.atan2(ey - centre.y, ex - centre.x)
      const sx = centre.x + Math.cos(angle) * centre.r * 1.04
      const sy = centre.y + Math.sin(angle) * centre.r * 1.04
      const len = Math.hypot(ex - sx, ey - sy) || 1
      const px = -(ey - sy) / len
      const py = (ex - sx) / len
      const { squeeze, stretch } = slot
      // inner repulsion: strands buckle out, ripple faster and shimmer; outer attraction: they pull straight and tremble finely
      const freq = 9 * (1 + squeeze * 1.1 + stretch * 1.6)
      const amp = (5 + squeeze * 8) * (1 - stretch * 0.88)
      const bow = (1 + squeeze * 1.4) * (1 - stretch * 0.92)
      const rate = 1.6 + squeeze * 4 + stretch * 2
      beam.strands.forEach((strand, k) => {
        for (let i = 0; i < strand.n; i++) {
          const t = i / (strand.n - 1)
          const env = Math.sin(Math.PI * t)
          const wave = still ? 0 : Math.sin(t * freq - time * rate + slot.phase + k * 2) * amp + Math.sin(time * 44 + i * 1.7 + k) * (squeeze * 1.6 + stretch * 0.9)
          const off = env * (STRANDS[k].bow * bow + wave)
          strand.rx[i] = sx + (ex - sx) * t + px * off
          strand.ry[i] = sy + (ey - sy) * t + py * off
        }
      })
    }
    const squeezed = slots.reduce((m, s) => Math.max(m, s.squeeze), 0)
    for (const ring of rings) {
      const l = ring.line
      const pulse = (still ? 0 : Math.sin(time * 1.4 - ring.scale * 4) * (4 + squeezed * 6)) - squeezed * centre.r * 0.05 * ring.scale
      for (let i = 0; i < l.n; i++) {
        const a = (i / l.n) * Math.PI * 2
        l.rx[i] = centre.x + Math.cos(a) * (centre.r * ring.scale + pulse)
        l.ry[i] = centre.y + Math.sin(a) * (centre.r * ring.scale + pulse)
      }
    }
  }

  function spark(l: Line, cursor: Point, speed: number) {
    if (speed < 3 || sparks.length > 80) return
    for (let i = 2; i < l.n - 2; i += 2) {
      const x = l.rx[i] + l.dx[i]
      const y = l.ry[i] + l.dy[i]
      if (Math.hypot(x - cursor.x, y - cursor.y) > 24) continue
      for (let s = 0; s < 3; s++) {
        const a = Math.random() * Math.PI * 2
        sparks.push({ x, y, vx: Math.cos(a) * (1 + Math.random() * 2), vy: Math.sin(a) * (1 + Math.random() * 2), life: 1, color: s ? GOLD : VERMILION })
      }
      return
    }
  }

  function draw(c: CanvasRenderingContext2D, { width, height }: Stage, slots: readonly FieldBody[], time: number, dt: number, still: boolean, hovered: string | null) {
    c.clearRect(0, 0, width, height)
    rings.forEach((ring, i) => {
      c.beginPath()
      trace(c, ring.line)
      c.strokeStyle = `rgba(${i === 1 ? GOLD : PAPER}, ${0.2 - i * 0.05})`
      c.lineWidth = 1
      c.stroke()
    })
    beams.forEach((beam, b) => {
      const [first, , last] = beam.strands
      c.beginPath()
      trace(c, first)
      trace(c, last, false, true)
      const hot = beam.id === hovered
      const slot = slots.find((s) => s.id === beam.id)
      const squeeze = slot?.squeeze ?? 0
      const stretch = slot?.stretch ?? 0
      c.fillStyle = `rgba(${blend(b % 2 ? VERMILION : GOLD, stretch > 0 ? VERMILION : PAPER, Math.max(stretch, squeeze * 0.5))}, ${(hot ? 0.12 : 0.04) + squeeze * 0.08 + stretch * 0.12})`
      c.fill()
      beam.strands.forEach((strand, k) => {
        const s = STRANDS[k]
        // repelled strands flare cold and shimmer; stretched ones run taut in warm gold to vermilion with a glow
        const shimmer = time ? Math.sin(time * 22 + k * 2 + b) * squeeze * 0.22 : 0
        const rgb = blend(blend(s.color, PAPER, squeeze * 0.6), k === 1 ? GOLD : VERMILION, stretch * 0.9)
        c.beginPath()
        trace(c, strand)
        c.strokeStyle = `rgba(${rgb}, ${clamp01((hot ? Math.min(1, s.alpha + 0.35) : s.alpha) + shimmer + stretch * 0.4)})`
        c.lineWidth = (hot ? s.width + 0.6 : s.width) + squeeze * 0.7 + stretch * 0.9
        if (stretch > 0.05) { c.shadowColor = `rgba(${VERMILION}, ${(stretch * 0.9).toFixed(3)})`; c.shadowBlur = 5 + stretch * 12 }
        c.stroke()
        c.shadowBlur = 0
      })
      if (still || !dt) return
      // travelling signal pulses, centre outwards
      beam.strands.forEach((strand, k) => {
        const t = (time * 0.22 + b * 0.17 + k * 0.33) % 1
        const i = Math.floor(t * (strand.n - 1))
        c.fillStyle = `rgba(${STRANDS[k].color}, ${Math.sin(Math.PI * t).toFixed(3)})`
        c.beginPath()
        c.arc(strand.rx[i] + strand.dx[i], strand.ry[i] + strand.dy[i], 2.4, 0, Math.PI * 2)
        c.fill()
      })
    })
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.life -= 0.045 * dt
      if (s.life <= 0) { sparks.splice(i, 1); continue }
      s.x += s.vx * dt
      s.y += s.vy * dt
      c.strokeStyle = `rgba(${s.color}, ${s.life.toFixed(3)})`
      c.lineWidth = 1.6
      c.beginPath()
      c.moveTo(s.x, s.y)
      c.lineTo(s.x - s.vx * 3, s.y - s.vy * 3)
      c.stroke()
    }
  }

  /** one frame of springs, cursor repulsion and sparks */
  function step(slots: readonly FieldBody[], dt: number, cursor: Point | null) {
    const speed = cursor && lastPointer ? Math.hypot(cursor.x - lastPointer.x, cursor.y - lastPointer.y) : 0
    lastPointer = cursor
    for (const ring of rings) simulate(ring.line, dt, cursor)
    for (const beam of beams) {
      const slot = slots.find((s) => s.id === beam.id)
      const tension = slot ? Math.max(slot.squeeze, slot.stretch) : 0
      for (const strand of beam.strands) {
        simulate(strand, dt, cursor, tension)
        if (cursor) spark(strand, cursor, speed)
      }
    }
  }

  /** drops all motion, leaving the rest pose */
  function settle() {
    for (const l of [...rings.map((r) => r.line), ...beams.flatMap((b) => b.strands)]) {
      l.dx.fill(0); l.dy.fill(0); l.vx.fill(0); l.vy.fill(0)
    }
    sparks.length = 0
  }

  return { applyInk, shape, step, draw, settle }
}
