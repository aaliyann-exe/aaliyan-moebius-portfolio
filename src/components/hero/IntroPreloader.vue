<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

type Phase = 'loading' | 'tearing' | 'done'
const CHARGE_MS = 1100
const REVEAL_MS = 1300
const DONE_MS = 1750
/** repeat visit in the same tab session: whole timeline compressed into this */
const REPEAT_MS = 320
/** a click or Escape plays only the reveal, this fast */
const SKIP_TEAR_MS = 180
const SEEN_KEY = 'continuum:intro-seen'

const state = useContinuumState()
const phase = ref<Phase>(state.isReducedMotion ? 'done' : 'loading')
const rootEl = ref<HTMLElement | null>(null)
const unitEl = ref<HTMLElement | null>(null)
const pctEl = ref<HTMLElement | null>(null)
document.documentElement.dataset.introPhase = phase.value
let lastPct = -1

let elapsed = 0
let lastAt = 0
/** timeline ms per real ms */
let speed = 1
let skipped = false
let unregister: (() => void) | undefined
let ready = false

function seenThisSession() {
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}
function markSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* storage blocked: full intro next time */ }
}

/** jump to the reveal and play it quickly; the overlay never changes size, so nothing shifts */
function skip() {
  if (skipped || phase.value === 'done') return
  skipped = true
  if (elapsed < REVEAL_MS) elapsed = REVEAL_MS
  rootEl.value?.style.setProperty('--p', '1.0000')
  if (pctEl.value) pctEl.value.textContent = '100'
  unitEl.value?.setAttribute('aria-valuenow', '100')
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

function announceReady() {
  if (ready) return
  ready = true
  markSeen()
  window.dispatchEvent(new CustomEvent('continuum:intro-ready'))
}

function finish() {
  unregister?.()
  unregister = undefined
  removeSkipListeners()
  phase.value = 'done'
  document.documentElement.dataset.introPhase = 'done'
  announceReady()
}

function step() {
  if (state.isReducedMotion) return finish()
  const now = performance.now()
  elapsed += (now - lastAt) * speed
  lastAt = now
  const p = Math.min(1, elapsed / CHARGE_MS)
  const t = Math.min(1, Math.max(0, (elapsed - REVEAL_MS) / (DONE_MS - REVEAL_MS)))
  rootEl.value?.style.setProperty('--p', p.toFixed(4))
  rootEl.value?.style.setProperty('--t', t.toFixed(4))
  const pct = Math.floor(p * 100)
  if (pct !== lastPct) {
    lastPct = pct
    if (pctEl.value) pctEl.value.textContent = String(pct).padStart(2, '0')
    unitEl.value?.setAttribute('aria-valuenow', String(pct))
  }
  if (elapsed >= REVEAL_MS && phase.value === 'loading') {
    phase.value = 'tearing'
    document.documentElement.dataset.introPhase = 'entering'
    announceReady()
    state.triggerShockwave(0, 0, 2.4)
  }
  if (elapsed >= DONE_MS) finish()
}

onMounted(() => {
  if (phase.value === 'done') queueMicrotask(announceReady)
  else {
    if (seenThisSession()) speed = DONE_MS / REPEAT_MS
    lastAt = performance.now()
    addSkipListeners()
    unregister = registerTickerCallback(step)
  }
})
onUnmounted(finish)
</script>

<template>
  <div v-if="phase !== 'done'" ref="rootEl" class="intro" :class="phase" data-no-blackhole>
    <div class="glow" aria-hidden="true" />
    <div ref="unitEl" class="unit" role="progressbar" aria-label="Loading site"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
      <svg class="emblem" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <rect class="frame" x="4" y="4" width="112" height="112" pathLength="1" />
        <path class="stroke s1" d="M14 92 L44 28 L74 92" pathLength="1" />
        <path class="stroke s2" d="M46 92 L76 28 L106 92" pathLength="1" />
        <path class="stroke s3" d="M26 68 H62 M58 68 H94" pathLength="1" />
        <path class="tick" d="M4 20 V4 H20 M100 4 H116 V20 M116 100 V116 H100 M20 116 H4 V100" />
      </svg>
      <div class="readout" aria-hidden="true">
        <span class="bar"><i /></span>
        <span ref="pctEl" class="pct">00</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.intro {
  --p: 0;
  --t: 0;
  position: fixed;
  inset: 0;
  z-index: 60;
  height: 100dvh;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--ds-surface, #08080A);
  opacity: calc(1 - var(--t));
}
.intro.tearing { pointer-events: none; }
.glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%,
    color-mix(in oklab, var(--ds-accent, #FF6A45) 18%, transparent) 0,
    color-mix(in oklab, var(--ds-text-muted, #9A989E) 6%, transparent) 28%,
    transparent 55%);
  opacity: calc(0.25 + 0.75 * var(--p));
}
.unit {
  position: relative;
  display: grid;
  gap: 1rem;
  justify-items: center;
  width: min(9.5rem, 50vw);
  color: var(--ds-text, #F3F1EC);
  font: 500 .75rem/1 var(--ds-font-mono, ui-monospace, monospace);
  font-variant-numeric: tabular-nums;
  transform: scale(calc(1 + 0.6 * var(--t) * var(--t) * var(--t)));
}
.emblem { width: 100%; height: auto; overflow: visible; }
.emblem * { vector-effect: non-scaling-stroke; }
.frame, .stroke {
  stroke-dasharray: 1;
  stroke-linecap: square;
  stroke-linejoin: miter;
  stroke-width: 1.25;
}
.frame {
  stroke: var(--ds-border, #26262E);
  stroke-dashoffset: calc(1 - min(1, var(--p) * 1.6));
}
.stroke { stroke: var(--ds-text, #F3F1EC); stroke-width: 2; }
.s1 { stroke-dashoffset: calc(1 - min(1, max(0, var(--p) * 2.2 - 0.1))); }
.s2 { stroke-dashoffset: calc(1 - min(1, max(0, var(--p) * 2.2 - 0.45))); }
.s3 {
  stroke: var(--ds-accent, #FF6A45);
  stroke-dashoffset: calc(1 - min(1, max(0, var(--p) * 2.2 - 0.9)));
}
.tick {
  stroke: var(--ds-text-muted, #9A989E);
  stroke-width: 1;
  opacity: calc(0.3 + 0.7 * var(--p));
}
.readout { display: flex; align-items: center; gap: .6rem; width: 100%; color: var(--ds-text-muted, #9A989E); }
.bar { flex: 1; height: 1px; background: var(--ds-border, #26262E); overflow: hidden; }
.bar i {
  display: block;
  height: 100%;
  background: var(--ds-accent, #FF6A45);
  transform-origin: left;
  transform: scaleX(var(--p));
}
.pct { min-width: 2ch; text-align: right; }

/* ── Fire (dark) theme: flowing molten lava bar ── */
:root:not([data-theme='light']) .bar { overflow: visible; }
:root:not([data-theme='light']) .bar i {
  background: linear-gradient(90deg, #86152b, #f06019, #ffc355, #ffe5a4, #b92920, #86152b);
  background-size: 300% 100%;
  box-shadow: 0 0 8px rgb(255 105 33 / 0.8), 0 0 14px rgb(232 63 18 / 0.45);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-theme='light']) .bar i { animation: preloader-lava 3.6s linear infinite; }
}
@keyframes preloader-lava { to { background-position: -300% 0; } }

/* ── Ice (light) theme ── */
:root[data-theme='light'] .stroke:not(.s3) { stroke: var(--ds-text); }
</style>
