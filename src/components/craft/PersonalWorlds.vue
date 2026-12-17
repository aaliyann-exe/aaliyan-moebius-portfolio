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
  coffee: 'Hold to tip the iced coffee',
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
/** bumped on release: a force-lost context cannot be reused, so the canvas is replaced */
const canvasKey = ref(0)
const hovered = ref<WorldId | null>(null)
const gameOpen = ref(false)

const stickerButton = (id: WorldId) => stage.value?.querySelector<HTMLButtonElement>(`[data-world="${id}"]`)

/* ---------- 3D tilt ---------- */
function tilt(event: PointerEvent) {
  if (state.isReducedMotion || event.pointerType === 'touch') return
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--ry', `${(((event.clientX - r.left) / r.width - 0.5) * 24).toFixed(1)}deg`)
  el.style.setProperty('--rx', `${((0.5 - (event.clientY - r.top) / r.height) * 24).toFixed(1)}deg`)
}
function untilt(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  el.style.removeProperty('--rx')
  el.style.removeProperty('--ry')
  hovered.value = null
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
const orbits = new Map<WorldId, { radius: number; angle: number }>()
let narrow: boolean | null = null
let drag: { id: WorldId; pointerId: number; target: Element; px: number; py: number; x: number; y: number; moved: boolean; dx: number; dy: number; dirty: boolean } | null = null
let suppressClick = false

const axes = () => ({ ax: width / 2 || 1, ay: Math.min(centre.y, height - centre.y) || 1 })

function toOrbit(x: number, y: number) {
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
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** toys: hard stop just off the photo, plus a repelling band beyond it */
function innerBand(slot: Slot) {
  const hard = centre.r + slot.hw * 0.8
  return { hard, soft: hard + Math.max(48, slot.hw * 1.1) }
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

/** the pointer's target, bent by the two fields: progressive resistance near the photo, rubber-band pull far out */
function resist(slot: Slot, x: number, y: number) {
  if (isToy(slot.id)) {
    const { hard, soft } = innerBand(slot)
    const dx = x - centre.x
    const dy = y - centre.y
    const d = Math.hypot(dx, dy) || 0.001
    if (d < soft) {
      // penetration saturates below the hard stop: each extra px costs more pointer travel
      const reach = (soft - hard) * 0.92
      const eff = soft - reach * (1 - Math.exp(-(soft - d) / reach))
      x = centre.x + (dx / d) * eff
      y = centre.y + (dy / d) * eff
    }
  }
  const o = toOrbit(x, y)
  if (o.radius > OUTER_START) {
    const r = OUTER_START + OUTER_SPAN * (1 - Math.exp(-(o.radius - OUTER_START) / OUTER_SPAN))
    const { ax, ay } = axes()
    x = centre.x + Math.cos(o.angle) * r * ax
    y = centre.y + Math.sin(o.angle) * r * ay
  }
  return { x, y }
}

/** inside the stage (label included); toys also stay off the photo, which would hide their canvas */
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

/** advances each orbit and moves slot + 3D model to the same live centre */
function place(time: number, dt: number) {
  const still = state.isReducedMotion
  tensionLive = false
  const { ax, ay } = axes()
  for (const slot of slots) {
    const orbit = orbits.get(slot.id)!
    const dragged = drag?.moved && drag.id === slot.id
    if (!dragged) {
      // released inside a field: the magnets ease it back to the ring (inner push-out, outer pull-in)
      let target = orbit.radius
      const e = Math.hypot(Math.cos(orbit.angle) * ax, Math.sin(orbit.angle) * ay) || 1
      target = Math.min(target, OUTER_START)
      if (isToy(slot.id)) target = Math.max(target, innerBand(slot).soft / e)
      if (dt && Math.abs(target - orbit.radius) > 0.0005) orbit.radius += (target - orbit.radius) * (1 - Math.exp(-dt * 5))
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
  orbits.set(id, toOrbit(slot.x, slot.y))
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
let unregister: (() => void) | null = null
let resizer: ResizeObserver | null = null

/** layout reads happen here, never per frame */
function measure() {
  const host = stage.value
  const el = canvas.value
  const mid = medallion.value
  if (!host || !el || !mid) return
  width = host.clientWidth
  height = host.clientHeight
  const dpr = Math.min(2, window.devicePixelRatio || 1)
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

function frame(time: number, deltaMs: number) {
  const el = canvas.value
  if (!near || gameOpen.value || !root.value) return
  // exact viewport test: the observer margin is much wider than the screen
  const box = root.value.getBoundingClientRect()
  if (box.bottom <= 0 || box.top >= window.innerHeight) return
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
  if (state.pointer.active) {
    const r = el.getBoundingClientRect()
    const x = state.pointer.x - r.left
    const y = state.pointer.y - r.top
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

function onContextLost() {
  scene.value?.dispose()
  scene.value = null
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
    const next = markRaw(new PersonalWorldsScene(el, onExplode, lite))
    scene.value = next
    measure()
    restoreToys(next)
  } catch (error) {
    sceneFailed = true
    console.warn('3D toys unavailable, showing stickers', error)
  } finally {
    sceneLoading = false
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
  canvasKey.value++
}

let stopTheme: (() => void) | null = null
onMounted(() => {
  sceneObserver = new IntersectionObserver((entries) => {
    near = entries[entries.length - 1].isIntersecting
    window.clearTimeout(releaseTimer)
    if (near) void createScene()
    else releaseTimer = window.setTimeout(releaseScene, RELEASE_DELAY_MS)
  }, { rootMargin: `${Math.max(320, Math.round(window.innerHeight * 1.5))}px 0px` })
  if (root.value) sceneObserver.observe(root.value)
  refresh()
  resizer = new ResizeObserver(refresh)
  if (stage.value) resizer.observe(stage.value)
  // the player grows when track data arrives
  const player = stage.value?.querySelector('.slot--music')
  if (player) resizer.observe(player)
  unregister = registerTickerCallback(frame)
  stopTheme = onThemeChange((theme) => { applyInk(theme); if (ctx) draw(0, 0) })
})

onUnmounted(() => {
  unmounted = true
  unregister?.()
  stopTheme?.()
  window.clearTimeout(releaseTimer)
  resizer?.disconnect()
  window.clearTimeout(boomTimer)
  stopDragListeners()
  sceneObserver?.disconnect()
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

      <figure ref="medallion" class="medallion" @pointermove="tilt" @pointerleave="untilt">
        <span class="pulse" aria-hidden="true" /><span class="pulse pulse--late" aria-hidden="true" />
        <span class="paper" aria-hidden="true"><span class="sheet" /></span>
        <p class="masthead" aria-hidden="true"><span>Est. 2007</span></p>
        <div class="frame">
          <img src="/portraits/childhood-cutout.png" alt="Childhood photo of Aaliyan wearing a white 2007 Spain soccer t-shirt" width="430" height="707" loading="lazy" decoding="async">
        </div>
        <figcaption>Where it started</figcaption>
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
              <span v-if="!scene" class="die"><WorldEmblem :id="w.id" :active="hovered === w.id" /></span>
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
.worlds { display: flex; flex-direction: column; min-height: 120dvh; padding-block: 7rem 3rem; scroll-margin-top: 5rem; overflow: clip; }
.intro { display: grid; gap: 0.75rem; justify-items: center; width: min(100% - 2rem, 64rem); margin-inline: auto; text-align: center; }
.stage { position: relative; flex: 1; min-height: 40rem; perspective: 900px; }
.field, .worlds-3d { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

.medallion {
  --ink: #231f1a; --news-hi: #e8dec8; --news-lo: #d2c19e;
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .3 0 0 0 0 .21 0 0 0 0 .1 0 0 0 .6 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  --fibre: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .5' numOctaves='3' seed='7' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .24 0 0 0 0 .1 0 0 0 .42 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E");
  --halftone: radial-gradient(circle at 50% 50%, rgb(35 31 26 / 0.34) 0 0.85px, transparent 1.35px);
  position: absolute; left: 50%; top: 50%; width: clamp(8.75rem, 18vw, 13.5rem); aspect-ratio: 2 / 3; margin: 0; translate: -50% -50%;
  display: flex; flex-direction: column; padding: 0.7rem 0.65rem 0.6rem; color: var(--ink);
  transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) rotateZ(-1.5deg); transform-style: preserve-3d;
  transition: transform 240ms var(--ease-out-quint);
}
/* the clipping: shadow lives on the unclipped wrapper, the torn outline on the sheet inside it */
.paper { position: absolute; inset: 0; pointer-events: none; filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.4)) drop-shadow(0 12px 14px rgb(0 0 0 / 0.38)) drop-shadow(0 26px 34px rgb(0 0 0 / 0.42)); }
.sheet {
  position: absolute; inset: 0; display: block;
  background:
    radial-gradient(ellipse at 12% 8%, rgb(120 80 30 / 0.22), transparent 38%),
    radial-gradient(ellipse at 92% 94%, rgb(110 72 26 / 0.28), transparent 42%),
    radial-gradient(circle at 78% 22%, rgb(150 104 44 / 0.14) 0 6%, transparent 7%),
    var(--halftone) 0 0 / 4px 4px,
    var(--halftone) 2px 2px / 4px 4px,
    var(--grain),
    var(--fibre),
    linear-gradient(162deg, var(--news-hi) 0%, #ddd0b3 52%, var(--news-lo) 100%);
  background-blend-mode: normal, normal, normal, soft-light, soft-light, multiply, multiply, normal;
  box-shadow: inset 0 0 0 1px rgb(35 31 26 / 0.22), inset 0 0 16px rgb(96 62 22 / 0.5), inset 0 0 3px rgb(60 38 14 / 0.6);
  clip-path: polygon(0% 3px, 5% 0, 9% 2px, 15% 0, 21% 3px, 26% 1px, 33% 0, 38% 3px, 46% 1px, 53% 0, 58% 2px, 66% 0, 72% 3px, 79% 1px, 86% 0, 92% 3px, 97% 1px, 100% 4px, calc(100% - 2px) 11%, 100% 17%, calc(100% - 3px) 25%, calc(100% - 1px) 34%, 100% 43%, calc(100% - 2px) 52%, 100% 61%, calc(100% - 3px) 70%, calc(100% - 1px) 80%, 100% 88%, calc(100% - 2px) 94%, 100% calc(100% - 3px), 94% calc(100% - 1px), 88% 100%, 81% calc(100% - 3px), 74% calc(100% - 1px), 67% 100%, 60% calc(100% - 2px), 52% calc(100% - 4px), 45% calc(100% - 1px), 37% 100%, 30% calc(100% - 3px), 22% calc(100% - 1px), 14% 100%, 8% calc(100% - 2px), 0% calc(100% - 1px), 3px 91%, 0% 83%, 2px 74%, 0% 64%, 3px 55%, 1px 46%, 0% 36%, 2px 27%, 0% 17%, 3px 9%);
}
/* faint centre fold: a dark valley with a pale lip */
.medallion::after {
  content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; mix-blend-mode: multiply;
  background:
    linear-gradient(180deg, transparent 49.2%, rgb(35 31 26 / 0.22) 49.8%, rgb(255 250 235 / 0.55) 50.3%, transparent 51%),
    linear-gradient(90deg, transparent 49.6%, rgb(35 31 26 / 0.1) 50%, transparent 50.5%);
}
.masthead {
  position: relative; z-index: 1; display: flex; align-items: center; gap: 0.35rem; margin: 0 0 0.35rem; padding: 0.12rem 0;
  border-block: 1px solid var(--ink); box-shadow: 0 2px 0 -1px rgb(35 31 26 / 0.7); color: var(--ink);
  font-family: var(--ds-font-mono); font-size: 0.5625rem; letter-spacing: 0.22em; text-transform: uppercase; line-height: 1;
}
.masthead::before, .masthead::after { content: ''; flex: 1; height: 1px; background: var(--ink); opacity: 0.7; }
.masthead span { text-indent: 0.22em; font-variant-numeric: tabular-nums; }
.frame {
  position: relative; z-index: 1; flex: 1; min-height: 0; overflow: hidden; border: 3px double var(--ink);
  background: radial-gradient(ellipse at 50% 38%, #eee3cb 0%, #e0d2b2 62%, #cfbd96 100%);
}
.frame::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: var(--halftone) 0 0 / 3px 3px, var(--grain); mix-blend-mode: multiply; opacity: 0.5; }
.frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: bottom center; mix-blend-mode: multiply; filter: grayscale(0.55) sepia(0.6) contrast(1.12) brightness(0.96) drop-shadow(0 2px 3px rgb(35 31 26 / 0.35)); }
/* hover vocabulary: hairline draws, rim light, sheen, press */
.intro { position: relative; }
.intro::after { content: ''; width: min(12rem, 40%); height: 1px; margin-inline: auto; background: linear-gradient(90deg, transparent, var(--ds-accent), var(--ds-particle-gold), transparent); scale: 0 1; opacity: 0.8; }
.intro:hover::after, .intro:focus-within::after { scale: 1 1; }
.medallion { transition: transform 240ms var(--ease-out-quint), scale 220ms var(--ease-out-quint); }
.paper { transition: filter 240ms var(--ease-out-quint); }
.medallion:hover .paper { filter: drop-shadow(0 0 1px color-mix(in srgb, var(--ds-particle-gold) 80%, transparent)) drop-shadow(0 12px 14px rgb(0 0 0 / 0.38)) drop-shadow(0 26px 40px rgb(255 106 69 / 0.26)); }
.medallion:active { scale: 0.97; }
.frame { transition: border-color 200ms var(--ease-out-quint); }
.frame::after { content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0; translate: -100% 0; background: linear-gradient(105deg, transparent 38%, rgb(255 246 220 / 0.32) 50%, transparent 62%); }
.medallion:hover .frame { border-color: #7a4a1c; }
.medallion:hover .frame::after { opacity: 1; translate: 100% 0; }
figcaption { position: relative; z-index: 1; transition: color 180ms var(--ease-out-quint); }
figcaption::before { content: ''; position: absolute; left: 0; right: 0; top: -1px; height: 1px; background: var(--ds-accent); scale: 0 1; transform-origin: left; }
.medallion:hover figcaption { color: #8a2f14; }
.medallion:hover figcaption::before { scale: 1 1; }
.pulse { position: absolute; inset: -0.75rem; border-radius: 0.35rem; border: 1px solid var(--ds-particle-gold); opacity: 0.25; animation: pulse 3.6s var(--ease-out-quint) infinite; pointer-events: none; }
.pulse--late { border-color: var(--ds-accent); animation-delay: 1.8s; }
figcaption {
  display: grid; justify-items: center; gap: 0.1rem; padding: 0.4rem 0.1rem 0; border-top: 2px solid var(--ink); margin-top: 0.4rem;
  color: var(--ink); font-family: var(--ds-font-display); font-size: clamp(0.85rem, 1.4vw, 1.1rem); line-height: 1.1; text-align: center; text-wrap: balance;
}
figcaption::after { content: '2007' / ''; font-family: var(--ds-font-mono); font-size: 0.625rem; letter-spacing: 0.3em; text-indent: 0.3em; font-variant-numeric: tabular-nums; }

.stickers { margin: 0; padding: 0; list-style: none; }
.slot { --size: clamp(5.75rem, 14vw, 11rem); position: absolute; left: var(--x); top: var(--y); width: var(--size); height: var(--size); margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2); touch-action: none; user-select: none; cursor: grab; }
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


@keyframes pulse { from { scale: 0.98; opacity: 0.55; } to { scale: 1.3; opacity: 0; } }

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
  .die, .medallion, .paper { transition: none; }
  .chip:active, .medallion:active { scale: 1; }
  .toy:is(:hover, :focus-visible)::before, .medallion:hover .frame::after { scale: 1; translate: 0 0; }
  .medallion:hover .frame::after { opacity: 0; }
  .intro::after, figcaption::before { transition: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .intro::after, figcaption::before { transition: scale 380ms var(--ease-out-expo); }
  .frame::after { transition: translate 800ms var(--ease-out-expo), opacity 200ms; }
  .player:active { scale: 0.99; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .paper { filter: drop-shadow(0 2px 2px rgb(11 22 38 / 0.16)) drop-shadow(0 12px 14px rgb(11 22 38 / 0.14)) drop-shadow(0 26px 34px rgb(11 22 38 / 0.16)); }
:root[data-theme='light'] .medallion:hover .paper { filter: drop-shadow(0 0 1px color-mix(in srgb, var(--ds-accent) 80%, transparent)) drop-shadow(0 12px 14px rgb(11 22 38 / 0.16)) drop-shadow(0 26px 40px color-mix(in srgb, var(--ds-frost-glint) 30%, transparent)); }
:root[data-theme='light'] .toy::before { background: radial-gradient(circle at 42% 38%, color-mix(in srgb, var(--ds-frost-glint) 22%, transparent), color-mix(in srgb, var(--ds-accent) 8%, transparent) 42%, transparent 68%); }
:root[data-theme='light'] .toy:is(:hover, :focus-visible) .name--toy { color: var(--ds-accent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), var(--ds-shadow-soft); }
:root[data-theme='light'] .player:hover :deep(.sp-card),
:root[data-theme='light'] .player:focus-within :deep(.sp-card) { box-shadow: 0 0 0 1px color-mix(in srgb, var(--ds-frost-glint) 40%, transparent), var(--ds-shadow-lift); }
:root[data-theme='light'] .name { box-shadow: var(--ds-shadow-soft); }
</style>
