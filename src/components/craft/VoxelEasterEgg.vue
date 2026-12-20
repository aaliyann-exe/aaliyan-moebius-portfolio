<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

/** Pocket Strata: an original side-view block sandbox, plus a whole-site "voxel grid" skin. */
const props = defineProps<{ line: string; detail: string }>()
const open = defineModel<boolean>('open', { required: true })
const state = useContinuumState()

const TILE = 16
const ROWS = 12
const ATTR = 'data-voxel-mode'
const HIT_REPEAT_MS = 150

const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, PLANKS = 4, DIAMOND = 5, TNT = 6, LOG = 7, LEAVES = 8, COAL = 9, BEDROCK = 10
const NAMES = ['Air', 'Grass', 'Dirt', 'Stone', 'Oak Planks', 'Diamond Ore', 'TNT', 'Oak Log', 'Leaves', 'Coal Ore', 'Bedrock']
const HARDNESS = [0, 2, 2, 3, 2, 4, 1, 3, 1, 3, Infinity]
const HOTBAR = [GRASS, DIRT, STONE, PLANKS, DIAMOND, TNT]

const panel = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const selected = ref(GRASS)
const placing = ref(false)
const broken = ref(0)
const gridMode = ref(false)
const status = ref('')
const cols = ref(22)
const icons = ref<string[]>([])

/* ---------- textures: seeded 8x8 speckle, drawn at 2x ---------- */
let tiles: HTMLCanvasElement[] = []
function makeTiles() {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const paint = (base: string[], extra?: (px: (x: number, y: number, c: string) => void) => void) => {
    const c = document.createElement('canvas')
    c.width = c.height = TILE
    const g = c.getContext('2d')!
    const px = (x: number, y: number, color: string) => { g.fillStyle = color; g.fillRect(x * 2, y * 2, 2, 2) }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px(x, y, base[Math.floor(rnd() * base.length)])
    extra?.(px)
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, 0, TILE, 1); g.fillRect(0, 0, 1, TILE)
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, TILE - 1, TILE, 1); g.fillRect(TILE - 1, 0, 1, TILE)
    return c
  }
  const soil = ['#8a5640', '#7a4a38', '#96614a']
  const rock = ['#77727c', '#6b6671', '#827d86']
  const gems = (colors: [string, string]) => (px: (x: number, y: number, c: string) => void) => {
    for (const [x, y] of [[1, 2], [5, 1], [3, 5], [6, 5]]) { px(x, y, colors[0]); px(x + 1, y, colors[1]); px(x, y + 1, colors[1]) }
  }
  tiles = [
    document.createElement('canvas'),
    paint(soil, (px) => { for (let x = 0; x < 8; x++) { px(x, 0, '#c8d070'); px(x, 1, '#9aa84a'); if (x % 3 !== 1) px(x, 2, '#7f8f3a') } }),
    paint(soil),
    paint(rock, (px) => { for (let x = 1; x < 5; x++) px(x, 3, '#58535e'); for (let x = 4; x < 7; x++) px(x, 6, '#58535e') }),
    paint(['#c9935a', '#bd8750'], (px) => { for (let x = 0; x < 8; x++) { px(x, 2, '#7d5430'); px(x, 5, '#7d5430') } px(2, 1, '#7d5430'); px(5, 4, '#7d5430'); px(1, 6, '#7d5430') }),
    paint(rock, gems(['#e4f6ff', '#7bb8d9'])),
    paint(['#c2462b', '#b23d25'], (px) => { for (let x = 0; x < 8; x++) { px(x, 3, '#e5c07b'); px(x, 4, '#e5c07b'); px(x, 0, '#5a241a') } for (const x of [1, 3, 5]) px(x, 3, '#2a1a12'); px(4, 1, '#f3f1ec') }),
    paint(['#6d4a2f', '#5d3e27'], (px) => { for (let y = 0; y < 8; y++) { px(2, y, '#43291a'); px(5, y, '#8a6140') } }),
    paint(['#5f7d3a', '#527033', '#71903f'], (px) => { px(2, 2, '#2f4420'); px(5, 4, '#2f4420'); px(3, 6, '#a9bd5c') }),
    paint(rock, gems(['#2b2830', '#141217'])),
    paint(['#2c2a31', '#1b1a1f', '#46434d']),
  ]
  icons.value = tiles.map((t, i) => (i ? t.toDataURL() : ''))
}

/* ---------- world ---------- */
let world = new Uint8Array(0)
let damage = new Uint8Array(0)
const at = (x: number, y: number) => y * cols.value + x
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cols.value && y < ROWS

function set(x: number, y: number, block: number) {
  if (!inside(x, y)) return
  world[at(x, y)] = block
  damage[at(x, y)] = 0
}

function generate() {
  const w = cols.value
  world = new Uint8Array(w * ROWS)
  damage = new Uint8Array(w * ROWS)
  for (let x = 0; x < w; x++) {
    const top = 7 + Math.round(Math.sin(x * 0.55) * 0.7)
    for (let y = top; y < ROWS; y++) set(x, y, y === top ? GRASS : y < top + 2 ? DIRT : y === ROWS - 1 ? BEDROCK : STONE)
  }
  for (const [fx, y, ore] of [[0.12, 10, COAL], [0.3, 9, COAL], [0.55, 10, DIAMOND], [0.78, 9, COAL], [0.9, 10, DIAMOND]]) {
    set(Math.floor(w * fx), y, ore)
  }
  const tx = Math.floor(w * 0.7)
  const ground = 7 + Math.round(Math.sin(tx * 0.55) * 0.7)
  for (let y = ground - 3; y < ground; y++) set(tx, y, LOG)
  for (let dx = -2; dx <= 2; dx++) for (let dy = 4; dy <= 5; dy++) if (!(Math.abs(dx) === 2 && dy === 5)) set(tx + dx, ground - dy, LEAVES)
  for (let dx = -1; dx <= 1; dx++) set(tx + dx, ground - 6, LEAVES)
  parts = []
}

/* ---------- sound (synthesised, created on first gesture) ---------- */
let audio: AudioContext | null = null
let noise: AudioBuffer | null = null
function context() {
  if (!audio) {
    audio = new AudioContext()
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (audio.state === 'suspended') void audio.resume()
  return audio
}
function burst(duration: number, cutoff: number, level: number) {
  const ac = context()
  const source = ac.createBufferSource()
  const filter = ac.createBiquadFilter()
  const gain = ac.createGain()
  source.buffer = noise
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(cutoff, ac.currentTime)
  filter.frequency.exponentialRampToValueAtTime(60, ac.currentTime + duration)
  gain.gain.setValueAtTime(level * state.audio.volume, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration)
  source.connect(filter).connect(gain).connect(ac.destination)
  source.start()
  source.stop(ac.currentTime + duration)
}
function tone(from: number, to: number, duration: number, level: number) {
  const ac = context()
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'square'
  osc.frequency.setValueAtTime(from, ac.currentTime)
  osc.frequency.exponentialRampToValueAtTime(to, ac.currentTime + duration)
  gain.gain.setValueAtTime(level * state.audio.volume, ac.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration)
  osc.connect(gain).connect(ac.destination)
  osc.start()
  osc.stop(ac.currentTime + duration)
}

/* ---------- actions ---------- */
let parts: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = []
let shake = 0
const COLORS = ['', '#9aa84a', '#8a5640', '#77727c', '#c9935a', '#7bb8d9', '#c2462b', '#6d4a2f', '#5f7d3a', '#2b2830', '#46434d']

function debris(x: number, y: number, color: string, count: number, force = 1) {
  if (state.isReducedMotion) return
  for (let i = 0; i < count && parts.length < 260; i++) {
    parts.push({ x: (x + Math.random()) * TILE, y: (y + Math.random()) * TILE, vx: (Math.random() - 0.5) * 2.4 * force, vy: (-Math.random() * 2.2 - 0.4) * force, life: 1, color })
  }
}

function destroy(x: number, y: number) {
  const block = world[at(x, y)]
  if (block === AIR || block === BEDROCK) return
  set(x, y, AIR)
  broken.value++
  debris(x, y, COLORS[block], 10)
}

/** 3x3 crater; charges caught inside chain */
function detonate(x: number, y: number) {
  const queue = [[x, y]]
  set(x, y, AIR)
  broken.value++
  while (queue.length) {
    const [cx, cy] = queue.pop()!
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx
        const ny = cy + dy
        if (!inside(nx, ny)) continue
        if (world[at(nx, ny)] === TNT) { set(nx, ny, AIR); broken.value++; queue.push([nx, ny]) }
        else destroy(nx, ny)
      }
    }
    debris(cx, cy, '#e5c07b', 14, 2)
    debris(cx, cy, '#ff6a45', 14, 2)
  }
  if (!state.isReducedMotion) shake = 1
  burst(0.7, 900, 0.7)
  tone(120, 30, 0.45, 0.18)
  status.value = 'TNT detonated'
}

function hit(x: number, y: number) {
  if (!inside(x, y)) return
  const i = at(x, y)
  const block = world[i]
  if (block === AIR) return
  if (block === TNT) return detonate(x, y)
  if (block === BEDROCK) {
    tone(70, 50, 0.08, 0.1)
    status.value = 'Bedrock will not break'
    return
  }
  damage[i]++
  if (damage[i] >= HARDNESS[block]) {
    destroy(x, y)
    burst(0.16, 2600, 0.45)
    tone(420, 110, 0.09, 0.07)
    status.value = `${NAMES[block]} broken`
  } else {
    burst(0.05, 1400, 0.25)
    debris(x, y, COLORS[block], 3, 0.6)
  }
}

function place(x: number, y: number) {
  if (!inside(x, y) || world[at(x, y)] !== AIR) return
  set(x, y, selected.value)
  tone(180, 340, 0.07, 0.08)
  status.value = `${NAMES[selected.value]} placed`
}

function reset() {
  generate()
  broken.value = 0
  status.value = 'World reset'
}

/* ---------- input ---------- */
const hover = { x: -1, y: -1, show: false }
let holding: 'break' | 'place' | null = null
let heldFor = 0

function cellOf(event: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  return { x: Math.floor(((event.clientX - r.left) / r.width) * cols.value), y: Math.floor(((event.clientY - r.top) / r.height) * ROWS) }
}
const act = () => (holding === 'place' ? place(hover.x, hover.y) : hit(hover.x, hover.y))

function onDown(event: PointerEvent) {
  if (event.button !== 0 && event.button !== 2) return
  canvas.value?.setPointerCapture(event.pointerId)
  Object.assign(hover, cellOf(event), { show: true })
  holding = event.button === 2 || placing.value ? 'place' : 'break'
  heldFor = 0
  act()
}
function onMove(event: PointerEvent) {
  const next = cellOf(event)
  const moved = next.x !== hover.x || next.y !== hover.y
  Object.assign(hover, next, { show: true })
  if (holding && moved) { heldFor = 0; act() }
}
const onUp = () => { holding = null }
const onLeave = () => { if (!holding) hover.show = false }

function onCanvasKey(event: KeyboardEvent) {
  const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const move = step[event.key]
  if (move) {
    hover.x = Math.min(cols.value - 1, Math.max(0, hover.x + move[0]))
    hover.y = Math.min(ROWS - 1, Math.max(0, hover.y + move[1]))
    hover.show = true
    status.value = `Column ${hover.x + 1}, row ${hover.y + 1}: ${NAMES[world[at(hover.x, hover.y)]]}`
  } else if (event.key === 'Enter' || event.key === ' ') {
    if (event.shiftKey || placing.value) place(hover.x, hover.y)
    else hit(hover.x, hover.y)
  } else return
  event.preventDefault()
}

/* ---------- render ---------- */
let clock = 0
function draw() {
  const el = canvas.value
  const g = el?.getContext('2d')
  if (!el || !g) return
  const w = el.width
  const h = el.height
  g.imageSmoothingEnabled = false
  g.save()
  if (shake > 0.05) g.translate(Math.round((Math.random() - 0.5) * 8 * shake), Math.round((Math.random() - 0.5) * 8 * shake))
  // banded dusk sky
  ;['#1d2340', '#32304f', '#56405a', '#8a5560', '#c47a62', '#e5a873'].forEach((c, i) => {
    g.fillStyle = c
    g.fillRect(-8, Math.floor((i * h) / 8), w + 16, h)
  })
  g.fillStyle = '#ffe2a6'
  g.fillRect(34, 24, 20, 20)
  g.fillStyle = 'rgba(243,241,236,0.75)'
  for (const [x, y, s] of [[20, 18, 1], [150, 42, 0.7], [270, 10, 0.85]]) {
    const cx = Math.round(((x + clock * 5 * s) % (w + 60)) - 50)
    g.fillRect(cx, y, 40 * s, 8)
    g.fillRect(cx + 8, y - 5, 20 * s, 5)
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < cols.value; x++) {
      const i = at(x, y)
      const block = world[i]
      if (!block) continue
      g.drawImage(tiles[block], x * TILE, y * TILE)
      if (!damage[i]) continue
      g.fillStyle = 'rgba(8,8,10,0.75)'
      const cracks = [[7, 7, 2, 2], [9, 5, 2, 2], [5, 9, 2, 2], [11, 3, 2, 2], [3, 11, 2, 3], [9, 10, 2, 4], [2, 4, 4, 2]]
      const shown = Math.ceil((damage[i] / HARDNESS[block]) * cracks.length)
      for (const [cx, cy, cw, ch] of cracks.slice(0, shown)) g.fillRect(x * TILE + cx, y * TILE + cy, cw, ch)
    }
  }
  if (hover.show && inside(hover.x, hover.y)) {
    g.strokeStyle = '#f3f1ec'
    g.lineWidth = 1
    g.strokeRect(hover.x * TILE + 0.5, hover.y * TILE + 0.5, TILE - 1, TILE - 1)
  }
  for (const p of parts) {
    g.globalAlpha = Math.max(0, p.life)
    g.fillStyle = p.color
    g.fillRect(Math.round(p.x), Math.round(p.y), 3, 3)
  }
  g.restore()
}

function frame(_: number, deltaMs: number) {
  const dt = Math.min(deltaMs, 32) / 16.67
  if (!state.isReducedMotion) clock += deltaMs / 1000
  if (holding) {
    heldFor += deltaMs
    if (heldFor >= HIT_REPEAT_MS) { heldFor = 0; act() }
  }
  shake *= Math.pow(0.86, dt)
  parts = parts.filter((p) => {
    p.vy += 0.14 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.life -= 0.022 * dt
    return p.life > 0
  })
  draw()
}

/* ---------- modal + site skin ---------- */
let unregister: (() => void) | null = null
let opener: HTMLElement | null = null
const scrollLock = (locked: boolean) => window.dispatchEvent(new CustomEvent('continuum:scroll-lock', { detail: { locked, source: 'voxel' } }))

function stop() {
  unregister?.()
  unregister = null
  holding = null
}

watch(open, async (on) => {
  if (on) {
    opener = document.activeElement as HTMLElement | null
    scrollLock(true)
    const wanted = window.innerWidth < 640 ? 14 : 22
    const fresh = !world.length || wanted !== cols.value
    cols.value = wanted
    if (!tiles.length) makeTiles()
    if (fresh) { generate(); broken.value = 0 }
    Object.assign(hover, { x: Math.floor(wanted / 2), y: 6, show: false })
    await nextTick()
    if (!open.value) return
    stop()
    unregister = registerTickerCallback(frame)
    draw()
    panel.value?.focus({ preventScroll: true })
  } else {
    stop()
    scrollLock(false)
    await nextTick()
    opener?.focus({ preventScroll: true })
  }
})

function setGridMode(on: boolean) {
  gridMode.value = on
  if (on) document.documentElement.setAttribute(ATTR, 'true')
  else document.documentElement.removeAttribute(ATTR)
}
function toggleGridMode() {
  setGridMode(!gridMode.value)
  if (gridMode.value) open.value = false
}

function trapTab(event: KeyboardEvent) {
  const items = Array.from(panel.value?.querySelectorAll<HTMLElement>('button, canvas') ?? [])
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (!panel.value?.contains(active)) { event.preventDefault(); (event.shiftKey ? last : first)?.focus() }
  else if (event.shiftKey && (active === first || active === panel.value)) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && active === last) { event.preventDefault(); first?.focus() }
}

function onKey(event: KeyboardEvent) {
  if (open.value) {
    if (event.key === 'Escape') { event.preventDefault(); open.value = false }
    else if (event.key === 'Tab') trapTab(event)
    else if (/^[1-6]$/.test(event.key)) selected.value = HOTBAR[Number(event.key) - 1]
    else if (event.key.toLowerCase() === 'b') placing.value = !placing.value
    return
  }
  // another dialog owns Escape first
  if (event.key === 'Escape' && gridMode.value && !event.defaultPrevented && !document.querySelector('[aria-modal="true"], [role="dialog"]')) setGridMode(false)
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  stop()
  if (open.value) scrollLock(false)
  setGridMode(false)
  void audio?.close()
  audio = null
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="strata" data-lenis-prevent data-no-blackhole @click.self="open = false">
      <div ref="panel" class="panel" role="dialog" aria-modal="true" aria-labelledby="strata-title" tabindex="-1">
        <header class="head">
          <div>
            <h2 id="strata-title">Pocket Strata</h2>
            <p class="quote">{{ props.line }}</p>
            <p class="about">{{ props.detail }}</p>
          </div>
          <button type="button" class="key" aria-label="Close sandbox" @click="open = false">✕</button>
        </header>

        <canvas
          ref="canvas" class="world" :width="cols * TILE" :height="ROWS * TILE" tabindex="0" role="application"
          aria-label="Block world. Arrow keys move, Enter breaks, Shift and Enter places."
          @pointerdown.prevent="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"
          @pointerleave="onLeave" @lostpointercapture="onUp" @contextmenu.prevent @keydown="onCanvasKey"
        />

        <div class="row" role="group" aria-label="Hotbar">
          <button
            v-for="(block, i) in HOTBAR" :key="block" type="button" class="key slot" :aria-pressed="selected === block"
            :aria-label="`${i + 1}: ${NAMES[block]}`" :title="NAMES[block]" @click="selected = block"
          >
            <img :src="icons[block]" alt="" width="32" height="32" loading="lazy" decoding="async">
            <span aria-hidden="true">{{ i + 1 }}</span>
          </button>
        </div>

        <div class="row">
          <button type="button" class="key" :aria-pressed="!placing" @click="placing = false">Break</button>
          <button type="button" class="key" :aria-pressed="placing" @click="placing = true">Place</button>
          <button type="button" class="key" @click="reset">Reset World</button>
          <p class="count">Blocks Broken <b>{{ broken }}</b></p>
        </div>

        <p class="hint">Click breaks, right-click places. TNT clears a 3×3 crater. Keys 1–6, B, Esc.</p>
        <p class="sr-only" role="status">{{ status }}</p>

        <button type="button" class="key skin" @click="toggleGridMode">
          {{ gridMode ? 'Restore Normal Site' : 'Transform Whole Site -> Voxel Grid' }}
        </button>
      </div>
    </div>

    <div v-if="gridMode && !open" class="hud" role="region" aria-label="Voxel grid mode" data-no-blackhole>
      <strong>VOXEL GRID ACTIVE</strong>
      <button type="button" class="key" @click="open = true">Open Mini-World</button>
      <button type="button" class="key" @click="setGridMode(false)">Exit</button>
    </div>
  </Teleport>
</template>

<style scoped>
.strata { position: fixed; inset: 0; z-index: 55; display: flex; overflow-y: auto; overscroll-behavior: contain; padding: 0.75rem; background: rgb(8 8 10 / 0.86); }
.panel {
  display: grid; gap: 0.75rem; width: min(100%, 52rem, max(22rem, 100dvh)); margin: auto; padding: clamp(0.75rem, 2vw, 1.25rem);
  background: var(--ds-surface-elevated); color: var(--ds-text);
  border: 3px solid; border-color: #6b6671 #2c2a31 #2c2a31 #6b6671;
}
.head { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
h2 { margin: 0; font-family: var(--ds-font-mono); font-size: 1.25rem; }
.quote { margin: 0.25rem 0 0; color: var(--ds-particle-gold); }
.about { margin: 0; color: var(--ds-text-muted); font-size: 0.9rem; }
.world { display: block; width: 100%; height: auto; image-rendering: pixelated; touch-action: none; cursor: crosshair; border: 2px solid var(--ds-text-muted); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
.key {
  display: inline-flex; align-items: center; justify-content: center; min-width: 2.75rem; min-height: 2.75rem; padding: 0.35rem 0.8rem;
  background: var(--ds-surface-interactive); color: var(--ds-text); font: 0.85rem var(--ds-font-mono); cursor: pointer;
  border: 2px solid; border-color: #9a989e #3a3942 #3a3942 #9a989e;
}
.key:active { translate: 0 1px; }
.key[aria-pressed='true'] { background: var(--ds-particle-gold); color: var(--ds-surface); }
.slot { position: relative; padding: 0.3rem; }
.slot img { image-rendering: pixelated; }
.slot span { position: absolute; right: 2px; bottom: 0; font-size: 0.65rem; }
.count { margin: 0 0 0 auto; font-family: var(--ds-font-mono); font-size: 0.85rem; }
.count b { display: inline-block; min-width: 3ch; text-align: right; font-variant-numeric: tabular-nums; color: var(--ds-particle-gold); }
.hint { margin: 0; color: var(--ds-text-muted); font-size: 0.8rem; }
.skin { border-color: var(--ds-accent); }

/* ---- hover vocabulary: gold rim, left-rail, press, focus ---- */
.key { transition: background-color 140ms, color 140ms, border-color 140ms, box-shadow 180ms var(--ease-out-quint), translate 160ms var(--ease-out-quint), scale 140ms var(--ease-out-quint); }
.key:hover { background-color: var(--ds-surface); border-color: var(--ds-particle-gold); box-shadow: inset 2px 0 0 var(--ds-accent), 0 6px 14px -8px rgb(229 192 123 / 0.6); }
.key[aria-pressed='true']:hover { background-color: color-mix(in srgb, var(--ds-particle-gold) 85%, #fff); }
.key:active { scale: 0.97; translate: 0 1px; }
.key:focus-visible, .world:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
.slot:hover img { scale: 1.12; }
.slot img { transition: scale 160ms var(--ease-out-quint); }
.world { transition: border-color 160ms, box-shadow 200ms var(--ease-out-quint); }
.world:hover { border-color: var(--ds-particle-gold); box-shadow: 0 0 0 1px var(--ds-accent), 0 0 22px -6px rgb(255 106 69 / 0.5); }
.panel { --rail: transparent; }
:is(.head > div, .hint, .count) { padding-left: 0.5rem; margin-left: -0.5rem; box-shadow: inset 2px 0 0 transparent; transition: box-shadow 180ms var(--ease-out-quint), color 160ms; }
:is(.head > div, .hint, .count):hover { box-shadow: inset 2px 0 0 var(--ds-accent); }
.hint:hover, .about:hover { color: var(--ds-text); }
.quote:hover, .count:hover b { text-shadow: 0 0 10px rgb(229 192 123 / 0.45); }
h2 { transition: color 160ms; }
h2:hover { color: var(--ds-particle-gold); }
.hud strong { transition: color 160ms, text-shadow 160ms; }
.hud strong:hover { color: var(--ds-particle-gold); text-shadow: 0 0 10px rgb(229 192 123 / 0.45); }
.hud { transition: border-color 160ms, box-shadow 200ms var(--ease-out-quint); }
.hud:hover { box-shadow: 0 8px 22px -10px rgb(168 197 82 / 0.6); }
@media (prefers-reduced-motion: reduce) {
  .key, .slot img, .world, .hud, h2, :is(.head > div, .hint, .count) { transition: none; }
  .key:active, .slot:hover img { scale: 1; translate: none; }
}
.hud {
  position: fixed; z-index: 48; left: 50%; bottom: 1rem; translate: -50% 0;
  display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.5rem; width: max-content; max-width: calc(100% - 1.5rem); padding: 0.5rem 0.75rem;
  background: var(--ds-surface-elevated); color: var(--ds-text); font: 0.8rem var(--ds-font-mono);
  border: 3px solid; border-color: #b9c95a #46531f #46531f #b9c95a;
}
@media (max-width: 640px) { .hud { bottom: 4.75rem; } }

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .panel {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .panel:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }
:root[data-theme='light'] .key,
:root[data-theme='light'] .world {
  isolation: isolate; background: var(--ds-ice-glass-control, linear-gradient(145deg, rgb(255 255 255 / 0.62), rgb(200 228 243 / 0.38)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .key:is(:hover, :focus-visible),
:root[data-theme='light'] .world:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .key:is(:hover, :focus-visible),
:root:not([data-theme='light']) .world:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
</style>

<!-- global on purpose: reskins the whole document while the attribute is set -->
<style>
:root[data-voxel-mode='true'] {
  --ds-accent: #a8c552;
  --ds-focus: #a8c552;
  --ds-particle-gold: #8cc6e0;
  --ds-border: #4a4752;
}
:root[data-voxel-mode='true'] *:not(.strata *),
:root[data-voxel-mode='true'] *::before,
:root[data-voxel-mode='true'] *::after { border-radius: 0 !important; }
:root[data-voxel-mode='true'] :is(h1, h2, h3):not(.strata *) { text-shadow: 3px 3px 0 rgb(0 0 0 / 0.6); }
:root[data-voxel-mode='true'] :is(button, .cx-btn, .cx-panel, .proximity-card, .card):not(.chip, .strata *) {
  box-shadow: inset 2px 2px 0 rgb(255 255 255 / 0.2), inset -3px -3px 0 rgb(0 0 0 / 0.5) !important;
}
:root[data-voxel-mode='true'] img { image-rendering: pixelated; }
:root[data-voxel-mode='true'] body::after {
  content: ''; position: fixed; inset: 0; z-index: 45; pointer-events: none;
  background-image:
    linear-gradient(rgb(243 241 236 / 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgb(243 241 236 / 0.07) 1px, transparent 1px);
  background-size: 16px 16px;
}

/* ── Ice (light) theme ── */
/* global block: Ice reskin of voxel mode; the strata game canvas keeps its own pixel-art sky */
:root[data-theme='light'][data-voxel-mode='true'] {
  --ds-accent: #4d7c0f;
  --ds-focus: #4d7c0f;
  --ds-particle-gold: #0e7490;
  --ds-border: #9fb3c8;
}
:root[data-theme='light'][data-voxel-mode='true'] :is(h1, h2, h3):not(.strata *) { text-shadow: 3px 3px 0 rgb(11 22 38 / 0.14); }
:root[data-theme='light'][data-voxel-mode='true'] :is(button, .cx-btn, .cx-panel, .proximity-card, .card):not(.chip, .strata *) {
  box-shadow: inset 0 1px 0 var(--ds-sheen), inset -2px -2px 0 var(--ds-ice-border) !important;
}
:root[data-theme='light'][data-voxel-mode='true'] body::after {
  background-image:
    linear-gradient(rgb(11 22 38 / 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgb(11 22 38 / 0.05) 1px, transparent 1px);
}
:root[data-theme='light'] .strata { background: var(--ds-scrim); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }

/* Ice glass pass */
:root[data-theme='light'] .hud,
:root[data-theme='light'] .panel,
:root[data-theme='light'] .strata {
  background: var(--ds-ice-glass-bg, linear-gradient(135deg, rgb(255 255 255 / 0.50) 0%, rgb(216 240 255 / 0.20) 52%, rgb(186 226 252 / 0.30) 100%));
  -webkit-backdrop-filter: blur(14px) saturate(175%);
  backdrop-filter: blur(14px) saturate(175%);
  border-color: var(--ds-ice-border, rgb(255 255 255 / 0.72));
  box-shadow: var(--ds-ice-glass-shadow, 0 12px 32px -12px rgb(11 32 58 / 0.18), inset 0 1px 0 rgb(255 255 255 / 0.92));
}
:root[data-theme='light'] .key:not([aria-pressed='true']) {
  background: var(--ds-glass, linear-gradient(135deg, rgb(255 255 255 / 0.50) 0%, rgb(216 240 255 / 0.20) 52%, rgb(186 226 252 / 0.30) 100%));
  -webkit-backdrop-filter: blur(14px) saturate(175%);
  backdrop-filter: blur(14px) saturate(175%);
  border-color: var(--ds-ice-border, rgb(255 255 255 / 0.72));
  box-shadow: var(--ds-ice-glass-shadow, 0 12px 32px -12px rgb(11 32 58 / 0.18), inset 0 1px 0 rgb(255 255 255 / 0.92));
}
</style>
