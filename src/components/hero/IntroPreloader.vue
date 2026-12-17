<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

type Phase = 'loading' | 'glitching' | 'tearing' | 'done'
const CHARGE_MS = 2820
const REVEAL_MS = 3000
const DONE_MS = 3550
const CELLS = 24
/** repeat visit in the same tab session: whole timeline compressed into this */
const REPEAT_MS = 320
/** a click or Escape plays only the tear, this fast */
const SKIP_TEAR_MS = 180
const SEEN_KEY = 'continuum:intro-seen'
const TAU = Math.PI * 2
const RINGS = 18
const MERIDIANS = 32
const SAMPLES = 24
// golden-ratio scatter keeps the sparks deterministic
const sparks = Array.from({ length: 72 }, (_, i) => ({
  theta: i * 2.39996,
  z: (i * 0.618034) % 1,
  speed: 1.2 + ((i * 0.414214) % 1) * 1.4,
}))

const state = useContinuumState()
const phase = ref<Phase>(state.isReducedMotion ? 'done' : 'loading')
const progress = ref(0)
const percent = computed(() => Math.floor(progress.value * 100))
const lead = computed(() => Math.min(CELLS - 1, Math.floor(progress.value * CELLS)))
const warp = computed(() => (1 + progress.value * progress.value * 8).toFixed(1))
const canvas = ref<HTMLCanvasElement>()
document.documentElement.dataset.introPhase = phase.value

let elapsed = 0
let lastAt = 0
/** timeline ms per real ms */
let speed = 1
let skipped = false

function seenThisSession() {
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}
function markSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* storage blocked: full intro next time */ }
}

/** jump to the tear and play it quickly; the overlay never changes size, so nothing shifts */
function skip() {
  if (skipped || phase.value === 'done') return
  skipped = true
  if (elapsed < REVEAL_MS) elapsed = REVEAL_MS
  progress.value = 1
  speed = (DONE_MS - REVEAL_MS) / SKIP_TEAR_MS
}
function onSkipKey(event: KeyboardEvent) {
  if (event.key === 'Escape') skip()
}
function addSkipListeners() {
  window.addEventListener('pointerdown', skip)
  window.addEventListener('keydown', onSkipKey)
}
function removeSkipListeners() {
  window.removeEventListener('pointerdown', skip)
  window.removeEventListener('keydown', onSkipKey)
}
let unregister: (() => void) | undefined
let ready = false
let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let dpr = 1
let travel = 0
const ink = { surface: '#08080A', text: '#F3F1EC', muted: '#9A989E', accent: '#FF6A45', gold: '#E5C07B' }

function readTokens() {
  const css = getComputedStyle(document.documentElement)
  const token = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  ink.surface = token('--ds-surface', ink.surface)
  ink.text = token('--ds-text', ink.text)
  ink.muted = token('--ds-text-muted', ink.muted)
  ink.accent = token('--ds-accent', ink.accent)
  ink.gold = token('--ds-particle-gold', ink.gold)
}

function resize() {
  const el = canvas.value
  if (!el) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  width = el.clientWidth
  height = el.clientHeight
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
}

/** z: 0 = event horizon, 1 = mouth of the tunnel. Square at the mouth, circular and twisted at the throat. */
function point(theta: number, z: number, aperture: number, reach: number): [number, number] {
  const radius = aperture + (reach - aperture) * z ** 2.4
  const exponent = 2 / (2 + 6 * z)
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  const x = Math.sign(c) * Math.abs(c) ** exponent * radius
  const y = Math.sign(s) * Math.abs(s) ** exponent * radius
  const twist = (1 - z) ** 3 * 1.1
  const tc = Math.cos(twist)
  const ts = Math.sin(twist)
  return [width / 2 + x * tc - y * ts, height / 2 + x * ts + y * tc]
}

function trace(g: CanvasRenderingContext2D, points: [number, number][]) {
  g.beginPath()
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}

function draw(elapsed: number) {
  const g = ctx
  const el = canvas.value
  if (!g || !el) return
  const p = progress.value
  const tear = Math.min(1, Math.max(0, (elapsed - REVEAL_MS) / (DONE_MS - REVEAL_MS)))
  const jump = tear ** 3
  const aperture = Math.min(width, height) * (0.11 + 0.03 * p)
  const reach = Math.max(width, height) * 0.66
  const cx = width / 2
  const cy = height / 2

  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  g.fillStyle = ink.surface
  g.fillRect(0, 0, width, height)

  // hyper-jump: the whole tunnel rushes past the viewer
  g.translate(cx, cy)
  g.scale(1 + jump * 2.6, 1 + jump * 2.6)
  g.translate(-cx, -cy)
  g.lineWidth = 1

  g.strokeStyle = ink.muted
  g.globalAlpha = 0.16
  for (let m = 0; m < MERIDIANS; m++) {
    const theta = (m / MERIDIANS) * TAU
    trace(g, Array.from({ length: SAMPLES + 1 }, (_, i) => point(theta, i / SAMPLES, aperture, reach)))
  }
  for (let r = 0; r < RINGS; r++) {
    const z = (((r / RINGS - travel) % 1) + 1) % 1
    g.globalAlpha = 0.07 + 0.3 * Math.sin(Math.PI * Math.min(1, z * 1.15))
    trace(g, Array.from({ length: MERIDIANS * 3 + 1 }, (_, i) => point((i / (MERIDIANS * 3)) * TAU, z, aperture, reach)))
  }

  g.strokeStyle = g.fillStyle = ink.gold
  sparks.forEach((spark, i) => {
    const z = (((spark.z - travel * spark.speed) % 1) + 1) % 1
    g.globalAlpha = Math.min(1, z * 5) * (0.35 + 0.5 * p) * (1 - z * 0.5)
    const [x, y] = point(spark.theta, z, aperture, reach)
    if (i % 6 === 0) {
      // coordinate tick
      g.fillRect(x - 3, y, 7, 1)
      g.fillRect(x, y - 3, 1, 7)
    } else trace(g, [[x, y], point(spark.theta, Math.min(1, z + 0.02 + 0.06 * p), aperture, reach)])
  })

  g.strokeStyle = ink.accent
  for (let i = 0; i < 6; i++) {
    const start = i * 1.9 + travel * (i % 2 ? -5 : 7) * (1 + i * 0.12)
    g.lineWidth = i < 2 ? 2.5 : 1
    g.globalAlpha = (0.4 + 0.6 * p) * (i < 2 ? 1 : 0.55)
    g.beginPath()
    g.arc(cx, cy, aperture * (0.92 + i * 0.075), start, start + 0.5 + p * 1.1)
    g.stroke()
  }
  g.globalAlpha = 1
  g.fillStyle = ink.surface
  g.beginPath()
  g.arc(cx, cy, aperture * 0.84, 0, TAU)
  g.fill()
  g.setTransform(dpr, 0, 0, dpr, 0, 0)

  if (phase.value === 'glitching') {
    const frame = Math.floor(elapsed / 45)
    g.setTransform(1, 0, 0, 1, 0, 0)
    for (let i = 0; i < 6; i++) {
      const y = Math.floor(((frame * 0.37 + i * 0.618) % 1) * el.height)
      const band = Math.ceil((4 + ((frame + i * 7) % 5) * 5) * dpr)
      const shift = ((frame + i) % 2 ? 1 : -1) * (6 + ((i * 11 + frame * 3) % 18)) * dpr
      g.drawImage(el, 0, y, el.width, band, shift, y, el.width, band)
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = ink.surface
    g.globalAlpha = 0.45
    for (let y = frame % 4; y < height; y += 4) g.fillRect(0, y, width, 1)
    g.globalAlpha = 0.6
    g.fillStyle = ink.text
    g.fillRect(0, ((elapsed - CHARGE_MS) / (REVEAL_MS - CHARGE_MS)) * height, width, 1)
  }

  if (tear > 0) {
    const hole = (Math.hypot(width, height) / 2) * 1.05 * jump
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 1
    g.beginPath()
    g.arc(cx, cy, hole, 0, TAU)
    g.fill()
    g.globalCompositeOperation = 'source-over'
    g.strokeStyle = ink.accent
    g.lineWidth = 2 + 6 * tear
    g.beginPath()
    g.arc(cx, cy, hole, 0, TAU)
    g.stroke()
  }
  el.style.opacity = String(1 - Math.max(0, (tear - 0.55) / 0.45))
}

function announceReady() {
  if (ready) return
  ready = true
  markSeen()
  window.dispatchEvent(new CustomEvent('continuum:intro-ready'))
}

function finish() {
  unregister?.()
  removeSkipListeners()
  phase.value = 'done'
  document.documentElement.dataset.introPhase = 'done'
  announceReady()
}

function step(_time: number, deltaMs: number) {
  if (state.isReducedMotion) return finish()
  const now = performance.now()
  elapsed += (now - lastAt) * speed
  lastAt = now
  progress.value = Math.min(1, elapsed / CHARGE_MS)
  travel += (Math.min(deltaMs, 50) / 1000) * speed * (0.08 + 0.7 * progress.value ** 2)
  if (elapsed >= REVEAL_MS && phase.value !== 'tearing') {
    phase.value = 'tearing'
    document.documentElement.dataset.introPhase = 'entering'
    announceReady()
    state.triggerShockwave(0, 0, 2.4)
  } else if (elapsed >= CHARGE_MS && phase.value === 'loading') {
    phase.value = 'glitching'
  }
  if (elapsed >= DONE_MS) return finish()
  draw(elapsed)
}

onMounted(() => {
  if (phase.value === 'done') queueMicrotask(announceReady)
  else {
    ctx = canvas.value?.getContext('2d') ?? null
    readTokens()
    resize()
    window.addEventListener('resize', resize)
    draw(0)
    if (seenThisSession()) speed = DONE_MS / REPEAT_MS
    lastAt = performance.now()
    addSkipListeners()
    unregister = registerTickerCallback(step)
  }
})
onUnmounted(() => {
  window.removeEventListener('resize', resize)
  finish()
})
</script>

<template>
  <div v-if="phase !== 'done'" class="intro" :class="phase" data-no-blackhole>
    <canvas ref="canvas" class="tunnel" aria-hidden="true" />
    <div class="unit" role="progressbar" aria-label="Loading site"
      aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
      <i v-for="corner in 4" :key="corner" class="corner" aria-hidden="true" />
      <div class="readout">
        <span class="mark" aria-hidden="true">AA</span>
        <span>{{ String(percent).padStart(2, '0') }}%</span>
      </div>
      <div class="track" aria-hidden="true">
        <span v-for="n in CELLS" :key="n" class="cell"
          :class="{ filled: n - 1 < lead, lead: n - 1 === lead }" />
      </div>
      <div class="readout meta" aria-hidden="true">
        <span>Grid {{ String(lead + 1).padStart(2, '0') }}/{{ CELLS }}</span>
        <span>Warp {{ warp }}x</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.intro {
  position: fixed;
  inset: 0;
  z-index: 60;
  height: 100dvh;
  overflow: hidden;
  display: grid;
  place-items: end center;
  padding-bottom: max(2rem, 9dvh);
  background: var(--ds-surface, #08080A);
}
.intro.tearing { pointer-events: none; background: transparent; }
.tunnel { position: absolute; inset: 0; width: 100%; height: 100%; }
.unit {
  position: relative;
  width: min(21rem, calc(100vw - 2rem));
  padding: .9rem 1rem;
  border: 1px solid var(--ds-border, #26262E);
  background: var(--ds-surface, #08080A);
  color: var(--ds-text, #F3F1EC);
  font: 500 .78rem/1 var(--ds-font-mono);
  letter-spacing: .02em;
  font-variant-numeric: tabular-nums;
}
.corner {
  position: absolute;
  width: 7px;
  height: 7px;
  border: 0 solid var(--ds-text-muted, #9A989E);
}
.corner:nth-of-type(1) { top: -3px; left: -3px; border-width: 1px 0 0 1px; }
.corner:nth-of-type(2) { top: -3px; right: -3px; border-width: 1px 1px 0 0; }
.corner:nth-of-type(3) { bottom: -3px; left: -3px; border-width: 0 0 1px 1px; }
.corner:nth-of-type(4) { bottom: -3px; right: -3px; border-width: 0 1px 1px 0; }
.readout { display: flex; justify-content: space-between; align-items: center; }
.mark { letter-spacing: .12em; }
.meta { color: var(--ds-text-muted, #9A989E); }
.track {
  display: grid;
  grid-template-columns: repeat(24, 1fr);
  gap: 2px;
  margin-block: .75rem;
}
.cell { height: .75rem; background: var(--ds-border, #26262E); }
.cell.filled { background: var(--ds-accent, #FF6A45); }
.cell.lead { background: var(--ds-particle-gold, #E5C07B); }
.glitching .unit {
  animation: charge 90ms steps(1, end) 2;
  text-shadow: -1px 0 var(--ds-accent, #FF6A45), 1px 0 var(--ds-text, #F3F1EC);
}
.tearing .unit { visibility: hidden; }
@keyframes charge {
  20% { transform: translateX(-3px); }
  50% { transform: translateX(2px); }
  75% { transform: translateX(-1px); }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .unit {
  background: var(--ds-glass-strong);
  -webkit-backdrop-filter: blur(12px) saturate(160%);
  backdrop-filter: blur(12px) saturate(160%);
  box-shadow: var(--ds-shadow-soft);
}
:root[data-theme='light'] .cell.lead { background: var(--ds-frost-glint); }
</style>
