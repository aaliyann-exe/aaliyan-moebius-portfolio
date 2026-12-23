<script setup lang="ts">
import { markRaw, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { PERSONAL_WORLDS, type PersonalWorld } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { currentTheme, onThemeChange, type Theme } from '@/composables/useTheme'
import WorldEmblem from './WorldEmblem.vue'
import VoxelEasterEgg from './VoxelEasterEgg.vue'
import SpotifyWorldCard from './SpotifyWorldCard.vue'
import type { PersonalWorldsScene } from '@/webgl/worlds/PersonalWorldsScene'
import type { World3DId } from '@/webgl/worlds/types'
import './craft.css'

type WorldId = PersonalWorld['id']
/** blowing up the TNT block opens the sandbox */
const GAME_ID: WorldId = 'minecraft'
/** worlds rendered as 3D toys, with what poking each one does */
const TOYS: Record<World3DId, string> = {
  perfumes: 'Spray the perfume bottle',
  coffee: 'Hold to tilt and pour the coffee',
  blender: 'Take a bite of the donut',
  minecraft: 'Light the TNT and open the block sandbox',
  anime: 'Transform anime plushie',
}
const isToy = (id: WorldId): id is World3DId => id in TOYS
const game = PERSONAL_WORLDS.find((w) => w.id === GAME_ID)!

const state = useContinuumState()

/** sticker centres as % of the stage: [desktop x, y, narrow x, y, float phase] */
const SPOTS: Record<WorldId, readonly [number, number, number, number, number]> = {
  coffee: [21, 19, 25, 8, 0],
  minecraft: [77, 15, 75, 10, 1.3],
  blender: [87, 52, 85, 40, 2.6],
  anime: [73, 83, 50, 58, 3.7],
  perfumes: [32, 80, 16, 40, 4.6],
  music: [14, 46, 50, 77, 5.5],
}
const spotStyle = (id: WorldId) => {
  const [x, y, nx, ny] = SPOTS[id]
  return { '--x': `${x}%`, '--y': `${y}%`, '--nx': `${nx}%`, '--ny': `${ny}%` }
}

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const medallion = ref<HTMLElement | null>(null)
const webglCanvas = ref<HTMLCanvasElement | null>(null)
const scene = shallowRef<PersonalWorldsScene | null>(null)
const portraitReady = ref(false)
/** bumped on release: a force-lost context cannot be reused, so the canvas is replaced */
const canvasKey = ref(0)
const hovered = ref<WorldId | null>(null)
const gameOpen = ref(false)

const stickerButton = (id: WorldId) => stage.value?.querySelector<HTMLButtonElement>(`[data-world="${id}"]`)

function hoverPortrait(event: PointerEvent) {
  if (state.isReducedMotion || event.pointerType === 'touch') return
  const r = (event.currentTarget as HTMLElement).getBoundingClientRect()
  scene.value?.setHovered('portrait', ((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1)
}

/* ---------- 3D toys ---------- */
let boomTimer: number | undefined

function onExplode() {
  const r = stickerButton(GAME_ID)?.closest('.slot')?.getBoundingClientRect()
  if (r) {
    state.triggerShockwave(
      ((r.left + r.width / 2) / window.innerWidth) * 2 - 1,
      1 - ((r.top + r.height / 2) / window.innerHeight) * 2,
      2,
    )
  }
  // let the debris read before the sandbox covers it
  boomTimer = window.setTimeout(() => {
    gameOpen.value = true
  }, state.isReducedMotion ? 0 : 650)
}

function poke(id: World3DId) {
  if (id !== 'coffee') scene.value?.triggerClick(id)
  // the two toys that keep their state, remembered across a scene release
  if (scene.value && id === 'anime') machinePlush = !machinePlush
  if (scene.value && id === 'blender') donutBites = (donutBites + 1) % 4
  // without WebGL there is no block to blow up
  if (id === GAME_ID && !scene.value) gameOpen.value = true
}

function hold(id: World3DId, holding: boolean) {
  if (id === 'coffee') scene.value?.setHold(id, holding)
}

function holdKey(id: World3DId, event: KeyboardEvent) {
  if (id !== 'coffee' || (event.key !== ' ' && event.key !== 'Enter')) return
  event.preventDefault()
  hold(id, event.type === 'keydown')
}

function hoverToy(id: World3DId, event: PointerEvent) {
  hovered.value = id
  if (event.pointerType === 'touch') return
  const r = (event.currentTarget as HTMLElement).getBoundingClientRect()
  scene.value?.setHovered(id, ((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1)
}

function leaveToy(id: World3DId) {
  // a drag keeps the hold (coffee keeps spilling) until pointerup
  if (drag?.id !== id) hold(id, false)
  hovered.value = null
  scene.value?.setHovered(null)
}

/* ---------- orbit + drag ---------- */
/** rad/s */
const ORBIT_SPEED = 0.045
const DRAG_THRESHOLD = 6

/** elliptical polar coords: radius is a fraction of the stage half-extents, so it survives resizes */
interface Orbit {
  radius: number
  angle: number
  spring?: { target: number; velocity: number }
}
const orbits = new Map<WorldId, Orbit>()
let narrow: boolean | null = null
let drag: { id: WorldId; pointerId: number; target: Element; px: number; py: number; x: number; y: number; moved: boolean; dx: number; dy: number; dirty: boolean } | null = null
let suppressClick = false

const axes = () => ({ ax: width / 2 || 1, ay: Math.min(centre.y, height - centre.y) || 1 })

function toOrbit(x: number, y: number): Orbit {
  const { ax, ay } = axes()
  const u = (x - centre.x) / ax
  const v = (y - centre.y) / ay
  return { radius: Math.hypot(u, v), angle: Math.atan2(v, u) }
}

/* ---------- dual-zone magnet ---------- */
/** orbit radius (fraction of the stage half-extents) where the outer pull starts; the ring the models rest inside */
const OUTER_START = 0.96
/** extra radius over which the pull saturates */
const OUTER_SPAN = 0.3
const MAX_DRAG_STRETCH = 0.14
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Toys stop outside the monolith, with a repelling field beyond it. */
function innerBand(slot: Slot) {
  const hard = centre.r + slot.hw * 0.8
  return { hard, soft: hard + Math.max(64, slot.hw * 1.28) }
}

function innerOrbit(slot: Slot, angle: number) {
  if (!isToy(slot.id)) return 0
  const { ax, ay } = axes()
  const extent = Math.hypot(Math.cos(angle) * ax, Math.sin(angle) * ay)
  return Math.min(OUTER_START, innerBand(slot).soft / extent)
}

/** 0..1 how hard a (raw, unresisted) position pushes into the inner band / out past the outer threshold */
function pressure(slot: Slot, x: number, y: number) {
  let squeeze = 0
  if (isToy(slot.id)) {
    const { hard, soft } = innerBand(slot)
    squeeze = clamp01((soft - Math.hypot(x - centre.x, y - centre.y)) / (soft - hard))
  }
  return { squeeze, stretch: clamp01((toOrbit(x, y).radius - OUTER_START) / OUTER_SPAN) }
}

/** Bend the pointer target through the two magnetic fields. */
function resist(slot: Slot, x: number, y: number) {
  if (isToy(slot.id)) {
    const { hard, soft } = innerBand(slot)
    const dx = x - centre.x
    const dy = y - centre.y
    const d = Math.hypot(dx, dy)
    if (d < soft) {
      const angle = d > 1 ? Math.atan2(dy, dx) : Math.atan2(slot.ly - centre.y, slot.lx - centre.x)
      const reach = (soft - hard) * 0.55
      const eff = soft - reach * (1 - Math.exp(-(soft - d) / reach))
      x = centre.x + Math.cos(angle) * eff
      y = centre.y + Math.sin(angle) * eff
    }
  }
  const o = toOrbit(x, y)
  if (o.radius > OUTER_START) {
    const r = OUTER_START + MAX_DRAG_STRETCH * (1 - Math.exp(-(o.radius - OUTER_START) / MAX_DRAG_STRETCH))
    const { ax, ay } = axes()
    x = centre.x + Math.cos(o.angle) * r * ax
    y = centre.y + Math.sin(o.angle) * r * ay
  }
  return { x, y }
}

/** Keep slots and labels inside the stage and clear of the monolith. */
function contain(slot: Slot, x: number, y: number) {
  if (isToy(slot.id)) {
    const dx = x - centre.x
    const dy = y - centre.y
    const d = Math.hypot(dx, dy)
    const min = centre.r + slot.hw * 0.8
    if (d < min) {
      x = centre.x + (d ? dx / d : 0) * min
      y = centre.y + (d ? dy / d : 1) * min
    }
  }
  const label = slot.id === 'music' ? 8 : 32
  const clampX = (v: number) => Math.min(Math.max(v, slot.hw + 4), width - slot.hw - 4)
  const clampY = (v: number) => Math.min(Math.max(v, slot.hh + 8), height - slot.hh - label)
  let cx = clampX(x)
  let cy = clampY(y)
  // bottom-left stays clear for the fixed audio dock
  const dockW = narrow ? 180 : 300
  const dockH = narrow ? 88 : 112
  if (cx - slot.hw < dockW && cy + slot.hh + label > height - dockH) cy = clampY(height - dockH - slot.hh - label)
  // toys slide off the player card instead of covering it
  const player = isToy(slot.id) ? slots.find((s) => s.id === 'music') : undefined
  if (player && Math.abs(cx - player.lx) < slot.hw + player.hw && Math.abs(cy - player.ly) < slot.hh + player.hh) {
    if (narrow) cy = clampY(player.ly - player.hh - slot.hh - label)
    else cx = clampX(player.lx + (cx < player.lx ? -1 : 1) * (player.hw + slot.hw))
  }
  return { x: cx, y: cy }
}

function advanceOrbit(slot: Slot, orbit: Orbit, dt: number, still: boolean) {
  const inner = innerOrbit(slot, orbit.angle)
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

/** advances each orbit and moves slot + 3D model to the same live centre */
function place(time: number, dt: number) {
  const still = state.isReducedMotion
  tensionLive = false
  const { ax, ay } = axes()
  for (const slot of slots) {
    const orbit = orbits.get(slot.id)!
    const dragged = drag?.moved && drag.id === slot.id
    if (!dragged) {
      advanceOrbit(slot, orbit, dt, still)
      if (!still && slot.id !== 'music' && slot.id !== hovered.value && drag?.id !== slot.id) orbit.angle += ORBIT_SPEED * dt
      slot.x = centre.x + Math.cos(orbit.angle) * orbit.radius * ax
      slot.y = centre.y + Math.sin(orbit.angle) * orbit.radius * ay
    }
    const fx = still ? 0 : Math.cos(time * 0.7 + slot.phase) * 4
    const fy = still ? 0 : Math.sin(time * 0.9 + slot.phase) * 7
    const live = contain(slot, slot.x + fx, slot.y + fy)
    slot.lx = live.x
    slot.ly = live.y
    slot.el.style.translate = `${(live.x - slot.bx).toFixed(2)}px ${(live.y - slot.by).toFixed(2)}px`
    // tension follows the raw pointer while dragging, the live position afterwards
    const want = dragged ? slot.press : pressure(slot, slot.x, slot.y)
    const k = dt ? 1 - Math.exp(-dt * 12) : 1
    const squeeze = slot.squeeze + (want.squeeze - slot.squeeze) * k
    const stretch = slot.stretch + (want.stretch - slot.stretch) * k
    if (Math.abs(squeeze - slot.squeeze) > 1e-4 || Math.abs(stretch - slot.stretch) > 1e-4 || squeeze > 0.001 || stretch > 0.001) tensionLive = true
    slot.squeeze = squeeze
    slot.stretch = stretch
    if (isToy(slot.id)) scene.value?.setSlotRect(slot.id, live.x, live.y, slot.hw * 2)
  }
}

function onSlotDown(id: WorldId, event: PointerEvent) {
  suppressClick = false
  const target = event.target as Element
  const slot = slots.find((s) => s.id === id)
  if (drag || !slot || event.button !== 0 || target.closest('a, .sp-btn')) return
  drag = { id, pointerId: event.pointerId, target, px: event.clientX, py: event.clientY, x: slot.lx, y: slot.ly, moved: false, dx: 0, dy: 0, dirty: false }
  window.addEventListener('pointermove', onDragMove, { passive: true })
  window.addEventListener('pointerup', onDragEnd)
  window.addEventListener('pointercancel', onDragEnd)
}

function onDragMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const dx = event.clientX - drag.px
  const dy = event.clientY - drag.py
  const slot = slots.find((s) => s.id === drag!.id)
  if (!slot || (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD)) return
  if (!drag.moved) {
    drag.moved = true
    // capture on the pressed node, not the slot, so the toy button gets no pointerleave
    drag.target.setPointerCapture(event.pointerId)
    slot.el.classList.add('is-dragging')
  }
  drag.dx = dx
  drag.dy = dy
  drag.dirty = true
}

/** applies the latest pointer position once per frame */
function flushDrag() {
  if (!drag?.dirty) return
  drag.dirty = false
  const slot = slots.find((s) => s.id === drag!.id)
  if (!slot) return
  const want = { x: drag.x + drag.dx, y: drag.y + drag.dy }
  slot.press = pressure(slot, want.x, want.y)
  const bent = resist(slot, want.x, want.y)
  Object.assign(slot, contain(slot, bent.x, bent.y))
  place(lastTime, 0)
  if (state.isReducedMotion) { shape(0); draw(0, 0) }
}

function stopDragListeners() {
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragEnd)
  window.removeEventListener('pointercancel', onDragEnd)
}

function onDragEnd(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const { id, moved } = drag
  flushDrag()
  drag = null
  stopDragListeners()
  if (isToy(id)) hold(id, false)
  const slot = slots.find((s) => s.id === id)
  if (!moved || !slot) return
  slot.el.classList.remove('is-dragging')
  const orbit = toOrbit(slot.x, slot.y)
  const { squeeze, stretch } = slot.press
  const inner = innerOrbit(slot, orbit.angle)
  if (event.type !== 'pointercancel' && squeeze > 0.04) {
    orbit.spring = {
      target: inner + (OUTER_START - inner) * (0.45 + squeeze * 0.55),
      velocity: 1.8 + squeeze * 5.2,
    }
  } else if (event.type !== 'pointercancel' && stretch > 0.04) {
    orbit.spring = {
      target: Math.max(inner, Math.min(orbit.radius, OUTER_START) - (0.10 + stretch * 0.25)),
      velocity: -(1.4 + stretch * 4.8),
    }
  }
  orbits.set(id, orbit)
  // the click, if any, is dispatched before this timeout
  suppressClick = true
  window.setTimeout(() => { suppressClick = false })
}

function onSlotClick(event: MouseEvent) {
  if (!suppressClick) return
  event.preventDefault()
  event.stopPropagation()
}

/* ---------- magnetic field ---------- */
const SEGMENTS = 44
const RING_POINTS = 72
const REPEL_RADIUS = 110
/** canvas inks as `r, g, b`; Fire keeps the original gold/vermilion/paper, Ice swaps to cyan/sky/navy */
const INKS = {
  dark: { gold: '229, 192, 123', vermilion: '255, 106, 69', paper: '243, 241, 236' },
  light: { gold: '14, 116, 144', vermilion: '2, 132, 199', paper: '11, 22, 38' },
} as const
let GOLD: string = INKS.dark.gold
let VERMILION: string = INKS.dark.vermilion
let PAPER: string = INKS.dark.paper
const STRANDS = [
  { bow: -20, color: GOLD, alpha: 0.6, width: 1.2 },
  { bow: 4, color: PAPER, alpha: 0.22, width: 0.8 },
  { bow: 22, color: VERMILION, alpha: 0.55, width: 1.2 },
]
function applyInk(theme: Theme) {
  ;({ gold: GOLD, vermilion: VERMILION, paper: PAPER } = INKS[theme])
  STRANDS[0]!.color = GOLD
  STRANDS[1]!.color = PAPER
  STRANDS[2]!.color = VERMILION
}
applyInk(currentTheme())

/** a sprung polyline: rest pose (rx, ry), displacement (dx, dy) and velocity (vx, vy) */
interface Line { n: number; closed: boolean; rx: Float32Array; ry: Float32Array; dx: Float32Array; dy: Float32Array; vx: Float32Array; vy: Float32Array }
const line = (n: number, closed: boolean): Line => ({
  n, closed,
  rx: new Float32Array(n), ry: new Float32Array(n),
  dx: new Float32Array(n), dy: new Float32Array(n),
  vx: new Float32Array(n), vy: new Float32Array(n),
})
const beams = PERSONAL_WORLDS.map((w) => ({ id: w.id, strands: STRANDS.map(() => line(SEGMENTS, false)) }))
const rings = [1.22, 1.55, 1.95].map((scale) => ({ scale, line: line(RING_POINTS, true) }))
const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = []

/** (bx, by) CSS centre, (x, y) orbit anchor, (lx, ly) live centre after float and clamping */
interface Pressure { squeeze: number; stretch: number }
interface Slot { id: WorldId; el: HTMLElement; bx: number; by: number; x: number; y: number; lx: number; ly: number; hw: number; hh: number; phase: number; press: Pressure; squeeze: number; stretch: number }
let slots: Slot[] = []
let lastTime = 0
/** a slot's squeeze/stretch is non-zero or still changing; keeps the static field redrawing under reduced motion */
let tensionLive = false
let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let centre = { x: 0, y: 0, r: 100 }
let lastPointer: { x: number; y: number } | null = null
/** within the observer margin; the scene only exists while this holds */
let near = false
/** actually in the viewport; frames are skipped otherwise */
let onScreen = false
let fieldBox: DOMRect | null = null
let unregister: (() => void) | null = null
let unregisterRead: (() => void) | null = null
let resizer: ResizeObserver | null = null

/** layout reads happen here, never per frame */
function measure() {
  const host = stage.value
  const el = canvas.value
  const mid = medallion.value
  if (!host || !el || !mid) return
  width = host.clientWidth
  height = host.clientHeight
  const dpr = Math.min(1.5, window.devicePixelRatio || 1)
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
  ctx = el.getContext('2d')
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  centre = { x: mid.offsetLeft, y: mid.offsetTop, r: mid.offsetWidth / 2 }
  slots = Array.from(host.querySelectorAll<HTMLElement>('.slot'), (slot) => {
    const id = slot.dataset.slot as WorldId
    const hw = slot.offsetWidth / 2
    const hh = slot.offsetHeight / 2
    // offsets ignore translate/transform: the music slot is centred by transform, the rest by margin
    const bx = slot.offsetLeft + (id === 'music' ? 0 : hw)
    const by = slot.offsetTop + (id === 'music' ? 0 : hh)
    return { id, el: slot, bx, by, x: bx, y: by, lx: bx, ly: by, hw, hh, phase: SPOTS[id][4], press: { squeeze: 0, stretch: 0 }, squeeze: 0, stretch: 0 }
  })
  // user placements survive resizes, but not a switch between the wide and narrow layouts
  const isNarrow = window.matchMedia('(max-width: 640px)').matches
  if (narrow !== isNarrow) orbits.clear()
  narrow = isNarrow
  for (const slot of slots) {
    if (!orbits.has(slot.id)) orbits.set(slot.id, toOrbit(slot.bx, slot.by))
  }
  scene.value?.resize(width, height)
  scene.value?.setSlotRect('portrait', centre.x, centre.y, mid.offsetHeight)
  place(lastTime, 0)
  draw(0, 0)
}

function shape(time: number) {
  const still = state.isReducedMotion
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

/** damped springs + neighbour coupling (the ripple) + radial cursor repulsion */
function simulate(l: Line, dt: number, cursor: { x: number; y: number } | null, tension = 0) {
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

function spark(l: Line, cursor: { x: number; y: number }, speed: number) {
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

function trace(l: Line, move = true, reverse = false) {
  if (!ctx) return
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

function draw(time: number, dt: number) {
  const c = ctx
  if (!c) return
  c.clearRect(0, 0, width, height)
  rings.forEach((ring, i) => {
    c.beginPath()
    trace(ring.line)
    c.strokeStyle = `rgba(${i === 1 ? GOLD : PAPER}, ${0.2 - i * 0.05})`
    c.lineWidth = 1
    c.stroke()
  })
  beams.forEach((beam, b) => {
    const [first, , last] = beam.strands
    c.beginPath()
    trace(first)
    trace(last, false, true)
    const hot = beam.id === hovered.value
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
      trace(strand)
      c.strokeStyle = `rgba(${rgb}, ${clamp01((hot ? Math.min(1, s.alpha + 0.35) : s.alpha) + shimmer + stretch * 0.4)})`
      c.lineWidth = (hot ? s.width + 0.6 : s.width) + squeeze * 0.7 + stretch * 0.9
      if (stretch > 0.05) { c.shadowColor = `rgba(${VERMILION}, ${(stretch * 0.9).toFixed(3)})`; c.shadowBlur = 5 + stretch * 12 }
      c.stroke()
      c.shadowBlur = 0
    })
    if (state.isReducedMotion || !dt) return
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

/** runs in the ticker's read phase, before any component writes styles this frame */
function readField() {
  fieldBox = onScreen && state.pointer.active && !state.isReducedMotion ? canvas.value?.getBoundingClientRect() ?? null : null
}

function frame(time: number, deltaMs: number) {
  const el = canvas.value
  if (!near || !onScreen || gameOpen.value) return
  flushDrag()
  // toys keep rendering under reduced motion so poking them still responds
  lastTime = time
  place(time, Math.min(deltaMs, 100) / 1000)
  scene.value?.render(time, deltaMs / 1000, state.isReducedMotion)
  if (state.isReducedMotion) {
    // static field: redraw only while a magnet is bending it
    if (tensionLive && ctx) { shape(0); draw(0, 0) }
    return
  }
  if (!el || !ctx) return
  const dt = Math.min(deltaMs, 32) / 16.67
  let cursor: { x: number; y: number } | null = null
  if (state.pointer.active && fieldBox) {
    const x = state.pointer.x - fieldBox.left
    const y = state.pointer.y - fieldBox.top
    if (x >= 0 && y >= 0 && x <= width && y <= height) cursor = { x, y }
  }
  const speed = cursor && lastPointer ? Math.hypot(cursor.x - lastPointer.x, cursor.y - lastPointer.y) : 0
  lastPointer = cursor
  shape(time)
  for (const ring of rings) simulate(ring.line, dt, cursor)
  for (const beam of beams) {
    const slot = slots.find((s) => s.id === beam.id)
    const tension = slot ? Math.max(slot.squeeze, slot.stretch) : 0
    for (const strand of beam.strands) {
      simulate(strand, dt, cursor, tension)
      if (cursor) spark(strand, cursor, speed)
    }
  }
  draw(time, dt)
}

/** static field: rest pose only, no springs or sparks */
function settle() {
  for (const l of [...rings.map((r) => r.line), ...beams.flatMap((b) => b.strands)]) {
    l.dx.fill(0); l.dy.fill(0); l.vx.fill(0); l.vy.fill(0)
  }
  sparks.length = 0
  shape(0)
  draw(0, 0)
}

function refresh() {
  measure()
  settle()
}

watch(() => state.isReducedMotion, settle)
watch(hovered, () => { if (state.isReducedMotion) draw(0, 0) })

let sceneObserver: IntersectionObserver | null = null
let screenObserver: IntersectionObserver | null = null

function onContextLost() {
  scene.value?.dispose()
  scene.value = null
  portraitReady.value = false
}

const RELEASE_DELAY_MS = 2000
let releaseTimer: number | undefined
let sceneLoading = false
let sceneFailed = false
let canvasUsed = false
let unmounted = false
let machinePlush = false
let donutBites = 0

async function createScene() {
  if (scene.value || sceneLoading || sceneFailed) return
  sceneLoading = true
  try {
    const { PersonalWorldsScene } = await import('@/webgl/worlds/PersonalWorldsScene')
    const el = webglCanvas.value
    if (unmounted || !near || !el) return
    const lite = window.matchMedia('(pointer: coarse)').matches
    el.addEventListener('webglcontextlost', onContextLost, { once: true })
    canvasUsed = true
    const next = markRaw(new PersonalWorldsScene(el, onExplode, lite, () => { portraitReady.value = true }))
    try {
      await next.load()
    } catch (error) {
      next.dispose()
      throw error
    }
    // the section may have been left, or the context lost, while the toys were loading
    if (unmounted || !canvasUsed || el !== webglCanvas.value || next.isLost) {
      el.removeEventListener('webglcontextlost', onContextLost)
      next.dispose()
      portraitReady.value = false
      return
    }
    scene.value = next
    measure()
    restoreToys(next)
  } catch (error) {
    sceneFailed = true
    console.warn('3D toys unavailable, showing stickers', error)
  } finally {
    sceneLoading = false
    if (near && !unmounted && !canvasUsed) void createScene()
  }
}

/** replays kept toy state with motion reduced, so it lands settled instead of animating */
function restoreToys(next: PersonalWorldsScene) {
  if (!machinePlush && !donutBites) return
  next.render(lastTime, 0, true)
  if (machinePlush) next.triggerClick('anime')
  for (let i = 0; i < donutBites; i++) next.triggerClick('blender')
  next.render(lastTime, 0, true)
}

function releaseScene() {
  if (!canvasUsed) return
  canvasUsed = false
  // dispose() forces a context loss; the listener must not outlive this scene
  webglCanvas.value?.removeEventListener('webglcontextlost', onContextLost)
  scene.value?.dispose()
  scene.value = null
  portraitReady.value = false
  canvasKey.value++
}

const worldTheme = ref(currentTheme())
let stopTheme: (() => void) | null = null
onMounted(() => {
  sceneObserver = new IntersectionObserver((entries) => {
    near = entries[entries.length - 1].isIntersecting
    window.clearTimeout(releaseTimer)
    if (near) void createScene()
    else releaseTimer = window.setTimeout(releaseScene, RELEASE_DELAY_MS)
  }, { rootMargin: `${Math.max(320, Math.round(window.innerHeight * 1.5))}px 0px` })
  screenObserver = new IntersectionObserver((entries) => { onScreen = entries[entries.length - 1].isIntersecting })
  if (root.value) {
    sceneObserver.observe(root.value)
    screenObserver.observe(root.value)
  }
  refresh()
  resizer = new ResizeObserver(refresh)
  if (stage.value) resizer.observe(stage.value)
  // the player grows when track data arrives
  const player = stage.value?.querySelector('.slot--music')
  if (player) resizer.observe(player)
  unregisterRead = registerTickerCallback(readField, 'read')
  unregister = registerTickerCallback(frame)
  stopTheme = onThemeChange((theme) => {
    worldTheme.value = theme
    applyInk(theme)
    if (ctx) draw(0, 0)
  })
})

onUnmounted(() => {
  unmounted = true
  unregister?.()
  unregisterRead?.()
  stopTheme?.()
  window.clearTimeout(releaseTimer)
  resizer?.disconnect()
  window.clearTimeout(boomTimer)
  stopDragListeners()
  sceneObserver?.disconnect()
  screenObserver?.disconnect()
  webglCanvas.value?.removeEventListener('webglcontextlost', onContextLost)
  scene.value?.dispose()
  scene.value = null
})
</script>

<template>
  <section id="worlds" ref="root" data-act="worlds" class="worlds relative z-10" aria-labelledby="worlds-title">
    <header class="intro">
      <RippleHeading id="worlds-title" tag="h2" text="Off-screen, what fuels the craft." :radius="180" class="cx-title" />
    </header>

    <div ref="stage" class="stage" data-no-blackhole>
      <canvas ref="canvas" class="field" aria-hidden="true" />
      <canvas :key="canvasKey" ref="webglCanvas" class="worlds-3d" aria-hidden="true" />

      <figure ref="medallion" class="medallion" :class="{ 'medallion--rendered': portraitReady }"
        @pointermove="hoverPortrait" @pointerleave="scene?.setHovered(null)">
        <div class="portrait-fallback">
          <img src="/portraits/childhood-cutout.webp" alt="Childhood portrait of Aaliyan" width="430" height="707" loading="lazy" decoding="async">
        </div>
      </figure>

      <ul class="stickers" aria-label="Off-screen worlds">
        <li
          v-for="w in PERSONAL_WORLDS" :key="w.id" class="slot" :class="{ 'slot--music': w.id === 'music' }"
          :data-slot="w.id" :style="spotStyle(w.id)"
          @pointerdown="onSlotDown(w.id, $event)" @click.capture="onSlotClick" @dragstart.prevent
        >
          <template v-if="isToy(w.id)">
            <button
              type="button" class="chip toy" :aria-label="`${w.name}: ${TOYS[w.id]}`" :data-world="w.id"
             
              @click="poke(w.id)"
              @pointerdown="hold(w.id, true)" @pointerup="hold(w.id, false)" @pointercancel="leaveToy(w.id)"
              @pointerenter="hoverToy(w.id, $event)" @pointermove="hoverToy(w.id, $event)" @pointerleave="leaveToy(w.id)"
              @keydown="holdKey(w.id, $event)" @keyup="holdKey(w.id, $event)" @focus="hovered = w.id" @blur="leaveToy(w.id)"
              @contextmenu.prevent
            >
            <span v-if="!scene" class="die"><WorldEmblem :id="w.id" :active="hovered === w.id" :ice="worldTheme === 'light'" /></span>
              <span class="name name--toy">{{ w.name }}</span>
            </button>
          </template>
          <template v-else>
            <div class="player" @pointerenter="hovered = w.id" @pointerleave="hovered = null" @focusin="hovered = w.id" @focusout="hovered = null">
              <SpotifyWorldCard />
            </div>
            <span class="name name--label">{{ w.name }}</span>
          </template>
        </li>
      </ul>
    </div>

    <VoxelEasterEgg v-model:open="gameOpen" :line="game.line" :detail="game.detail" />
  </section>
</template>

<style scoped>
.worlds { display: flex; flex-direction: column; min-height: 100dvh; padding-block: 6.5rem 2rem; scroll-margin-top: 5rem; overflow-x: clip; overflow-y: visible; }
.intro { display: grid; gap: 0.75rem; justify-items: center; width: min(100% - 2rem, 64rem); margin-inline: auto; text-align: center; }
.stage { position: relative; flex: 1; min-height: 40rem; perspective: 900px; }
.field, .worlds-3d { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

.medallion {
  position: absolute; left: 50%; top: 50%; width: clamp(8.75rem, 18vw, 13.5rem); aspect-ratio: 2 / 3; margin: 0; translate: -50% -50%;
}
.portrait-fallback {
  display: grid; place-items: center; height: 100%;
  clip-path: polygon(8% 8%, 68% 0, 95% 13%, 100% 67%, 88% 94%, 24% 100%, 0 85%);
  background: linear-gradient(126deg, #513247, #241728 24%, #443044 68%, #190e1d 70%, #382131);
}
.portrait-fallback::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(114deg, rgb(255 198 220 / 0.22), transparent 24%, rgb(120 31 73 / 0.22) 77%, transparent);
}
.portrait-fallback img { width: 70%; height: 86%; min-height: 0; object-fit: contain; }
.medallion--rendered .portrait-fallback { opacity: 0; }
:root[data-theme='light'] .portrait-fallback { background: linear-gradient(126deg, #e2faff, #8bbed2 25%, #b7dbe8 68%, #73aebe 70%, #cbecf5); }
:root[data-theme='light'] .portrait-fallback::after { background: linear-gradient(114deg, rgb(241 253 255 / 0.6), transparent 25%, rgb(177 229 243 / 0.34) 78%, transparent); }
.intro { position: relative; }
.intro::after { content: ''; width: min(12rem, 40%); height: 1px; margin-inline: auto; background: linear-gradient(90deg, transparent, var(--ds-accent), var(--ds-particle-gold), transparent); scale: 0 1; opacity: 0.8; }
.intro:hover::after, .intro:focus-within::after { scale: 1 1; }

.stickers { margin: 0; padding: 0; list-style: none; }
.slot { will-change: translate; --size: clamp(5.75rem, 14vw, 11rem); position: absolute; left: var(--x); top: var(--y); width: var(--size); height: var(--size); margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2); touch-action: none; user-select: none; cursor: grab; }
.slot.is-dragging { z-index: 2; cursor: grabbing; }
.slot.is-dragging * { cursor: grabbing; }
.chip { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; background: none; color: var(--ds-text); cursor: pointer; border-radius: 1rem; perspective: 600px; }
.die { display: block; width: 100%; height: 100%; transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint), translate 260ms var(--ease-out-quint); }
.chip:hover .die, .chip:focus-visible .die { scale: 1.12; translate: 0 -0.4rem; }
.chip:active .die { scale: 1.03; }
.chip { transition: scale 160ms var(--ease-out-quint); }
.chip:active { scale: 0.97; }
.toy::before { transition: opacity 220ms var(--ease-out-quint), scale 260ms var(--ease-out-quint); opacity: 0.8; }
.toy:is(:hover, :focus-visible)::before { opacity: 1; scale: 1.12; }
.chip:focus-visible .name { border-color: var(--ds-accent); }
.chip:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 4px; }
.name {
  position: absolute; left: 50%; top: 100%; translate: -50% 0.1rem; white-space: nowrap; pointer-events: none;
  padding: 0.15rem 0.55rem; border-radius: 0.25rem; background: var(--ds-surface-elevated); font-family: var(--ds-font-mono); font-size: 0.75rem;
}

.toy { -webkit-tap-highlight-color: transparent; }
/* soft radial sheen that seats each model on the obsidian */
.toy::before { content: ''; position: absolute; inset: -18%; border-radius: 50%; pointer-events: none; background: radial-gradient(circle at 42% 38%, rgb(229 192 123 / 0.13), rgb(255 106 69 / 0.06) 42%, transparent 68%); }
.name { transition: border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), box-shadow 180ms var(--ease-out-quint), background-color 180ms; }
.name--label { border: 1px solid var(--ds-border); color: var(--ds-text); line-height: 1.5rem; }
.name--toy { pointer-events: auto; border: 1px solid var(--ds-border); line-height: 1.5rem; }
.toy:is(:hover, :focus-visible) .name--toy { border-color: var(--ds-accent); color: var(--ds-particle-gold); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), 0 6px 14px rgb(0 0 0 / 0.4); }
.player { transition: scale 200ms var(--ease-out-quint), filter 200ms var(--ease-out-quint); }
.player:hover :deep(.sp-card), .player:focus-within :deep(.sp-card) { border-color: color-mix(in srgb, var(--ds-accent) 65%, var(--ds-border)); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-particle-gold) 35%, transparent), 0 14px 28px rgb(0 0 0 / 0.45); }
/* the player is wider than a sticker: its own box, kept inside the left edge */
.slot--music {
  width: clamp(14.5rem, 22vw, 17.5rem); height: auto; margin: 0; transform: translate(-50%, -50%);
  display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
}
.slot--music .name { position: static; translate: none; }
.player { width: 100%; }
.player :deep(.sp) { width: 100%; }
.player :deep(.sp-card) { gap: 0.75rem; padding: 0.875rem; }
.player :deep(.sp-art) { width: 4rem; height: 4rem; }



@media (max-width: 640px) {
  .worlds { min-height: 100dvh; padding-bottom: 6rem; }
  .stage { min-height: 58rem; }
  .medallion { top: 40%; }
  .slot { left: var(--nx); top: var(--ny); }
}
@media (min-width: 641px) and (max-height: 820px) {
  .worlds { min-height: 100dvh; padding-block: 6.5rem 2rem; }
  .stage { min-height: 36rem; }
}
@media (prefers-reduced-motion: reduce) {
  .pulse { animation: none; }
  .die { transition: none; }
  .chip:active { scale: 1; }
  .toy:is(:hover, :focus-visible)::before { scale: 1; translate: 0 0; }
  .intro::after { transition: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .intro::after { transition: scale 380ms var(--ease-out-expo); }
  .frame::after { transition: translate 800ms var(--ease-out-expo), opacity 200ms; }
  .player:active { scale: 0.99; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .paper { filter: drop-shadow(0 2px 2px rgb(11 22 38 / 0.16)) drop-shadow(0 12px 14px rgb(11 22 38 / 0.14)) drop-shadow(0 26px 34px rgb(11 22 38 / 0.16)); }
:root[data-theme='light'] .toy::before { background: radial-gradient(circle at 42% 38%, color-mix(in srgb, var(--ds-frost-glint) 22%, transparent), color-mix(in srgb, var(--ds-accent) 8%, transparent) 42%, transparent 68%); }
:root[data-theme='light'] .toy:is(:hover, :focus-visible) .name--toy { color: var(--ds-accent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), var(--ds-shadow-soft); }
:root[data-theme='light'] .player:hover :deep(.sp-card),
:root[data-theme='light'] .player:focus-within :deep(.sp-card) { box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-frost-glint) 40%, transparent), var(--ds-shadow-lift); }
:root[data-theme='light'] .name { box-shadow: var(--ds-shadow-soft); }

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .name {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .name:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .name--toy:is(:hover, :focus-visible),
:root:not([data-theme='light']) .chip .name:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
</style>
