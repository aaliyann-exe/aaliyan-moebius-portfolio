<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { PERSONAL_WORLDS, type PersonalWorld } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import WorldEmblem from './WorldEmblem.vue'
import VoxelEasterEgg from './VoxelEasterEgg.vue'
import './craft.css'

type WorldId = PersonalWorld['id']
/** the block-building hobby opens the sandbox instead of a card */
const GAME_ID: WorldId = 'minecraft'
const game = PERSONAL_WORLDS.find((w) => w.id === GAME_ID)!

const state = useContinuumState()

/** sticker centres as % of the stage: [desktop x, y, narrow x, y, float phase] */
const SPOTS: Record<WorldId, readonly [number, number, number, number, number]> = {
  coffee: [21, 19, 25, 12, 0],
  minecraft: [77, 15, 75, 15, 1.3],
  blender: [87, 52, 85, 50, 2.6],
  anime: [73, 83, 73, 85, 3.7],
  perfumes: [26, 85, 27, 88, 4.6],
  music: [13, 53, 15, 50, 5.5],
}
const spotStyle = (id: WorldId) => {
  const [x, y, nx, ny] = SPOTS[id]
  return { '--x': `${x}%`, '--y': `${y}%`, '--nx': `${nx}%`, '--ny': `${ny}%` }
}

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const medallion = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const selected = ref<WorldId | null>(null)
const hovered = ref<WorldId | null>(null)
const gameOpen = ref(false)
const cardPos = ref<Record<string, string>>({})
const world = computed(() => PERSONAL_WORLDS.find((w) => w.id === selected.value) ?? null)

/* ---------- popover ---------- */
const stickerButton = (id: WorldId) => stage.value?.querySelector<HTMLButtonElement>(`[data-world="${id}"]`)

function placeCard() {
  const host = stage.value
  const id = selected.value
  const slot = id && stickerButton(id)?.parentElement
  if (!host || !slot) return
  const width = Math.min(320, host.clientWidth - 24)
  const centreX = slot.offsetLeft + slot.offsetWidth / 2
  const centreY = slot.offsetTop + slot.offsetHeight / 2
  const left = Math.min(Math.max(12, centreX - width / 2), host.clientWidth - width - 12)
  const reach = slot.offsetHeight / 2 + 8
  const labelRoom = 26
  const below = centreY < host.clientHeight / 2
  cardPos.value = {
    width: `${width}px`,
    left: `${left}px`,
    ...(below ? { top: `${centreY + reach + labelRoom}px` } : { bottom: `${host.clientHeight - centreY + reach}px` }),
  }
}

async function pick(id: WorldId) {
  if (id === GAME_ID) {
    selected.value = null
    gameOpen.value = true
    return
  }
  if (selected.value === id) return closeCard()
  selected.value = id
  placeCard()
  await nextTick()
  card.value?.focus({ preventScroll: true })
}

function closeCard(restoreFocus = true) {
  const id = selected.value
  if (!id) return
  selected.value = null
  if (restoreFocus) stickerButton(id)?.focus({ preventScroll: true })
}

function onOutside(event: PointerEvent) {
  const target = event.target as Element
  if (!selected.value || card.value?.contains(target) || target.closest('[data-world]')) return
  closeCard(false)
}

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

/* ---------- magnetic field ---------- */
const SEGMENTS = 44
const RING_POINTS = 72
const REPEL_RADIUS = 110
const GOLD = '229, 192, 123'
const VERMILION = '255, 106, 69'
const PAPER = '243, 241, 236'
const STRANDS = [
  { bow: -20, color: GOLD, alpha: 0.6, width: 1.2 },
  { bow: 4, color: PAPER, alpha: 0.22, width: 0.8 },
  { bow: 22, color: VERMILION, alpha: 0.55, width: 1.2 },
]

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

let slots: { id: WorldId; el: HTMLElement; x: number; y: number; phase: number }[] = []
let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let centre = { x: 0, y: 0, r: 100 }
let lastPointer: { x: number; y: number } | null = null
let visible = false
let unregister: (() => void) | null = null
let observer: IntersectionObserver | null = null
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
    // offsets are the margin-pulled corner, so add half the box for the centre
    return { id, el: slot, x: slot.offsetLeft + slot.offsetWidth / 2, y: slot.offsetTop + slot.offsetHeight / 2, phase: SPOTS[id][4] }
  })
  placeCard()
  draw(0, 0)
}

function shape(time: number) {
  const still = state.isReducedMotion
  for (const beam of beams) {
    const slot = slots.find((s) => s.id === beam.id)
    if (!slot) continue
    const fx = still ? 0 : Math.cos(time * 0.7 + slot.phase) * 4
    const fy = still ? 0 : Math.sin(time * 0.9 + slot.phase) * 7
    slot.el.style.translate = `${fx.toFixed(2)}px ${fy.toFixed(2)}px`
    const ex = slot.x + fx
    const ey = slot.y + fy
    const angle = Math.atan2(ey - centre.y, ex - centre.x)
    const sx = centre.x + Math.cos(angle) * centre.r * 1.04
    const sy = centre.y + Math.sin(angle) * centre.r * 1.04
    const len = Math.hypot(ex - sx, ey - sy) || 1
    const px = -(ey - sy) / len
    const py = (ex - sx) / len
    beam.strands.forEach((strand, k) => {
      for (let i = 0; i < strand.n; i++) {
        const t = i / (strand.n - 1)
        const env = Math.sin(Math.PI * t)
        const wave = still ? 0 : Math.sin(t * 9 - time * 1.6 + slot.phase + k * 2) * 5
        const off = env * (STRANDS[k].bow + wave)
        strand.rx[i] = sx + (ex - sx) * t + px * off
        strand.ry[i] = sy + (ey - sy) * t + py * off
      }
    })
  }
  for (const ring of rings) {
    const l = ring.line
    const pulse = still ? 0 : Math.sin(time * 1.4 - ring.scale * 4) * 4
    for (let i = 0; i < l.n; i++) {
      const a = (i / l.n) * Math.PI * 2
      l.rx[i] = centre.x + Math.cos(a) * (centre.r * ring.scale + pulse)
      l.ry[i] = centre.y + Math.sin(a) * (centre.r * ring.scale + pulse)
    }
  }
}

/** damped springs + neighbour coupling (the ripple) + radial cursor repulsion */
function simulate(l: Line, dt: number, cursor: { x: number; y: number } | null) {
  const damp = Math.pow(0.9, dt)
  for (let i = 0; i < l.n; i++) {
    if (!l.closed && (i === 0 || i === l.n - 1)) continue
    const a = (i - 1 + l.n) % l.n
    const b = (i + 1) % l.n
    let ax = -0.035 * l.dx[i] + 0.22 * (l.dx[a] + l.dx[b] - 2 * l.dx[i])
    let ay = -0.035 * l.dy[i] + 0.22 * (l.dy[a] + l.dy[b] - 2 * l.dy[i])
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
    const hot = beam.id === hovered.value || beam.id === selected.value
    const [first, , last] = beam.strands
    c.beginPath()
    trace(first)
    trace(last, false, true)
    c.fillStyle = `rgba(${b % 2 ? VERMILION : GOLD}, ${hot ? 0.12 : 0.04})`
    c.fill()
    beam.strands.forEach((strand, k) => {
      const s = STRANDS[k]
      c.beginPath()
      trace(strand)
      c.strokeStyle = `rgba(${s.color}, ${hot ? Math.min(1, s.alpha + 0.35) : s.alpha})`
      c.lineWidth = hot ? s.width + 0.6 : s.width
      c.stroke()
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
  if (!visible || !el || !ctx || state.isReducedMotion || gameOpen.value) return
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
    for (const strand of beam.strands) {
      simulate(strand, dt, cursor)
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
watch([hovered, selected], () => { if (state.isReducedMotion) draw(0, 0) })

onMounted(() => {
  refresh()
  resizer = new ResizeObserver(refresh)
  if (stage.value) resizer.observe(stage.value)
  observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  if (root.value) observer.observe(root.value)
  unregister = registerTickerCallback(frame)
  document.addEventListener('pointerdown', onOutside)
})

onUnmounted(() => {
  unregister?.()
  observer?.disconnect()
  resizer?.disconnect()
  document.removeEventListener('pointerdown', onOutside)
})
</script>

<template>
  <section id="worlds" ref="root" data-act="worlds" class="worlds relative z-10" aria-labelledby="worlds-title">
    <header class="intro">
      <RippleHeading id="worlds-title" tag="h2" text="Off-screen, what fuels the craft." :radius="180" class="cx-title" />
      <p class="m-0 text-muted">Six things away from the editor. Pick a sticker.</p>
    </header>

    <div ref="stage" class="stage" data-no-blackhole @keydown.esc="closeCard()">
      <canvas ref="canvas" class="field" aria-hidden="true" />

      <figure ref="medallion" class="medallion" @pointermove="tilt" @pointerleave="untilt">
        <span class="pulse" aria-hidden="true" /><span class="pulse pulse--late" aria-hidden="true" />
        <div class="frame">
          <img src="/portraits/childhood-placeholder.jpeg" alt="Childhood photo: a young boy in a striped polo, standing among arcade rides" width="768" height="1024" loading="lazy" decoding="async">
        </div>
        <figcaption>Where it started</figcaption>
      </figure>

      <ul class="stickers" aria-label="Off-screen worlds">
        <li v-for="w in PERSONAL_WORLDS" :key="w.id" class="slot" :data-slot="w.id" :style="spotStyle(w.id)">
          <button
            type="button" class="chip" :class="{ 'is-selected': selected === w.id }" :data-world="w.id"
            :aria-haspopup="'dialog'" :aria-expanded="w.id === GAME_ID ? gameOpen : selected === w.id"
            :aria-label="w.id === GAME_ID ? `${w.name}: open the block sandbox` : `About ${w.name}`"
            @click="pick(w.id)" @pointerenter="hovered = w.id" @pointermove="tilt" @pointerleave="untilt"
            @focus="hovered = w.id" @blur="hovered = null"
          >
            <span class="die">
              <WorldEmblem :id="w.id" :active="w.id === 'music' ? state.audio.playing : hovered === w.id || selected === w.id" />
            </span>
            <span class="name">{{ w.name }}</span>
          </button>
        </li>
      </ul>

      <Transition name="card">
        <div
          v-if="world" :key="world.id" ref="card" class="card" :style="cardPos"
          role="dialog" tabindex="-1" aria-labelledby="world-card-title"
        >
          <div class="card-head">
            <h3 id="world-card-title" class="m-0 font-display text-3xl">{{ world.name }}</h3>
            <button type="button" class="cx-btn close" aria-label="Close" @click="closeCard()">✕</button>
          </div>
          <p class="m-0 text-lg text-gold">{{ world.line }}</p>
          <p class="m-0 text-muted">{{ world.detail }}</p>
          <div v-if="world.id === 'music'" class="deck-row">
            <button type="button" class="cx-btn interactive-chip deck" :aria-pressed="state.audio.playing" @click="state.audio.togglePlay()">
              {{ state.audio.playing ? 'Pause Lo-Fi Deck' : 'Play Lo-Fi Deck' }}
            </button>
            <span class="bars" :class="{ 'is-playing': state.audio.playing }" aria-hidden="true"><i v-for="n in 7" :key="n" :style="{ '--n': n }" /></span>
          </div>
        </div>
      </Transition>
    </div>

    <VoxelEasterEgg v-model:open="gameOpen" :line="game.line" :detail="game.detail" />
  </section>
</template>

<style scoped>
.worlds { display: flex; flex-direction: column; min-height: 120dvh; padding-block: 5rem 3rem; overflow: clip; }
.intro { display: grid; gap: 0.75rem; justify-items: center; width: min(100% - 2rem, 64rem); margin-inline: auto; text-align: center; }
.stage { position: relative; flex: 1; min-height: 40rem; perspective: 900px; }
.field { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }

.medallion {
  --size: clamp(9.5rem, 24vw, 18rem);
  position: absolute; left: 50%; top: 50%; width: var(--size); height: var(--size); margin: 0; translate: -50% -50%;
  transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transform-style: preserve-3d;
  transition: transform 240ms var(--ease-out-quint);
}
.frame {
  position: relative; width: 100%; height: 100%; overflow: hidden; border-radius: 50%;
  border: 0.5rem solid var(--ds-text); background: var(--ds-surface-elevated);
  box-shadow: 0 0 0 2px var(--ds-surface), 0 0 0 4px var(--ds-particle-gold), 0 24px 48px rgb(0 0 0 / 0.55);
}
.frame::after { content: ''; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 28px rgb(70 40 10 / 0.55); pointer-events: none; }
.frame img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; scale: 1.3; transform-origin: 50% 30%; filter: sepia(0.18) saturate(0.95); }
.pulse { position: absolute; inset: -0.75rem; border-radius: 50%; border: 1px solid var(--ds-particle-gold); opacity: 0.25; animation: pulse 3.6s var(--ease-out-quint) infinite; }
.pulse--late { border-color: var(--ds-accent); animation-delay: 1.8s; }
figcaption {
  position: absolute; left: 50%; bottom: -0.9rem; translate: -50% 0; white-space: nowrap;
  padding: 0.3rem 0.8rem; border-radius: 0.25rem; background: var(--ds-text); color: var(--ds-surface);
  font-family: var(--ds-font-mono); font-size: 0.78rem; box-shadow: 0 6px 14px rgb(0 0 0 / 0.5);
}

.stickers { margin: 0; padding: 0; list-style: none; }
.slot { --size: clamp(5.75rem, 14vw, 11rem); position: absolute; left: var(--x); top: var(--y); width: var(--size); height: var(--size); margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2); }
.chip { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; background: none; color: var(--ds-text); cursor: pointer; border-radius: 1rem; perspective: 600px; }
.die { display: block; width: 100%; height: 100%; transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transition: transform 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint), translate 260ms var(--ease-out-quint); }
.chip:hover .die, .chip:focus-visible .die, .chip.is-selected .die { scale: 1.12; translate: 0 -0.4rem; }
.chip:active .die { scale: 1.03; }
.chip:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 4px; }
.name {
  position: absolute; left: 50%; top: 100%; translate: -50% 0.1rem; white-space: nowrap; pointer-events: none;
  padding: 0.15rem 0.55rem; border-radius: 0.25rem; background: var(--ds-surface-elevated); font-family: var(--ds-font-mono); font-size: 0.75rem;
}

.card {
  position: absolute; z-index: 3; display: grid; gap: 0.6rem; padding: 1.1rem 1.25rem 1.25rem;
  border: 1px solid var(--ds-border); border-top: 3px solid var(--ds-accent); border-radius: 0.5rem;
  background: var(--ds-surface-elevated); box-shadow: 0 24px 48px rgb(0 0 0 / 0.6);
}
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.close { min-width: 2.75rem; padding: 0; }
.deck-row { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
.deck { border-color: var(--ds-accent); }
.bars { display: flex; align-items: flex-end; gap: 3px; height: 1.75rem; }
.bars i { width: 4px; height: 100%; background: var(--ds-particle-gold); transform: scaleY(0.2); transform-origin: bottom; }
.bars.is-playing i { animation: bar calc(420ms + var(--n) * 70ms) ease-in-out infinite alternate; }
.card-enter-active, .card-leave-active { transition: opacity 180ms var(--ease-out-quint), scale 180ms var(--ease-out-quint); }
.card-enter-from, .card-leave-to { opacity: 0; scale: 0.96; }

@keyframes pulse { from { scale: 0.98; opacity: 0.55; } to { scale: 1.3; opacity: 0; } }
@keyframes bar { to { transform: scaleY(1); } }

@media (max-width: 640px) {
  .worlds { min-height: 100dvh; }
  .slot { left: var(--nx); top: var(--ny); }
}
@media (prefers-reduced-motion: reduce) {
  .pulse, .bars.is-playing i { animation: none; }
  .bars.is-playing i { transform: scaleY(0.7); }
  .die, .medallion { transition: none; }
}
</style>
