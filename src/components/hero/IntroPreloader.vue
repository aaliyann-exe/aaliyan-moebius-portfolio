<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

type Phase = 'loading' | 'glitching' | 'tearing' | 'done'
const CHARGE_MS = 2820
const REVEAL_MS = 3000
const DONE_MS = 3550
const sliceDelays = [56, 0, 104, 32, 136, 72, 16, 112]

const state = useContinuumState()
const phase = ref<Phase>(state.isReducedMotion ? 'done' : 'loading')
const progress = ref(0)
const percent = computed(() => Math.floor(progress.value * 100))
document.documentElement.dataset.introPhase = phase.value

let startedAt = 0
let unregister: (() => void) | undefined
let ready = false

function announceReady() {
  if (ready) return
  ready = true
  window.dispatchEvent(new CustomEvent('continuum:intro-ready'))
}

function finish() {
  unregister?.()
  phase.value = 'done'
  document.documentElement.dataset.introPhase = 'done'
  announceReady()
}

function step() {
  if (state.isReducedMotion) return finish()
  const elapsed = performance.now() - startedAt
  progress.value = Math.min(1, elapsed / CHARGE_MS)
  if (elapsed >= REVEAL_MS && phase.value !== 'tearing') {
    phase.value = 'tearing'
    document.documentElement.dataset.introPhase = 'entering'
    announceReady()
    state.triggerShockwave(0, 0, 2.4)
  } else if (elapsed >= CHARGE_MS && phase.value === 'loading') {
    phase.value = 'glitching'
  }
  if (elapsed >= DONE_MS) finish()
}

onMounted(() => {
  if (phase.value === 'done') queueMicrotask(announceReady)
  else {
    startedAt = performance.now()
    unregister = registerTickerCallback(step)
  }
})
onUnmounted(finish)
</script>

<template>
  <div v-if="phase !== 'done'" class="intro" :class="phase" data-no-blackhole>
    <div class="slices" aria-hidden="true">
      <div v-for="(delay, i) in sliceDelays" :key="i" class="slice" :style="{ '--delay': delay + 'ms' }" />
    </div>
    <div class="unit" role="progressbar" aria-label="Loading site"
      aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
      <div class="readout">
        <svg class="reticle" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
          <path d="M16 1v5m0 20v5M1 16h5m20 0h5" />
          <path d="m16 5 11 11-11 11L5 16Z" />
          <circle cx="16" cy="16" r="3" />
        </svg>
        <span class="mark" aria-hidden="true">AA</span>
        <span class="ticks" aria-hidden="true" />
        <span class="count">{{ String(percent).padStart(2, '0') }}%</span>
      </div>
      <div class="track" aria-hidden="true">
        <div class="fill" :style="{ transform: 'scaleX(' + progress + ')' }" />
        <div class="carriage" :style="{ transform: 'translateX(' + progress * 100 + '%)' }"><i /></div>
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
  place-items: center;
  background: var(--ds-surface, #08080A);
}
.intro.tearing { pointer-events: none; background: transparent; }
.slices { position: absolute; inset: 0; }
.slice {
  --direction: -1;
  height: 12.5%;
  background-color: var(--ds-surface, #08080A);
  background-image:
    repeating-linear-gradient(90deg, #ffffff06 0 1px, transparent 1px 80px),
    repeating-linear-gradient(0deg, #ffffff03 0 1px, transparent 1px 6px);
}
.slice:nth-child(even) { --direction: 1; }
@media (prefers-reduced-motion: no-preference) {
  .tearing .slice { animation: tear 400ms linear var(--delay) both; }
}
@keyframes tear {
  0% { transform: none; animation-timing-function: steps(1, end); }
  10% { transform: translate(calc(var(--direction) * 14px), -1px); animation-timing-function: steps(1, end); }
  22% { transform: translate(calc(var(--direction) * -6px), 1px); box-shadow: inset 0 1px #f3f1ec80; }
  34% { transform: translateX(calc(var(--direction) * 14px)); animation-timing-function: cubic-bezier(.55,.03,.85,.35); }
  100% { transform: translate(calc(var(--direction) * 110%), -2px); opacity: 0; }
}
.unit {
  position: relative;
  width: min(15rem, 70vw);
  color: var(--ds-text);
  font: 500 .78rem/1 var(--ds-font-mono);
}
.readout { display: flex; gap: .65rem; align-items: center; margin-bottom: .85rem; }
.reticle { fill: none; stroke: var(--ds-accent); stroke-width: 1.25; animation: orbit 3s linear infinite; }
.mark { letter-spacing: .12em; }
.ticks {
  width: 22px;
  height: 5px;
  background: repeating-linear-gradient(90deg, var(--ds-text-muted) 0 1px, transparent 1px 5px);
}
.count { margin-left: auto; font-variant-numeric: tabular-nums; }
.track { position: relative; height: 2px; background: var(--ds-border); }
.fill, .carriage { position: absolute; inset: 0; }
.fill { transform-origin: left; background: var(--ds-accent); }
.carriage i { position: absolute; inset: -1px auto -1px -2px; width: 4px; background: var(--ds-particle-gold); }
.glitching .unit {
  animation: charge 90ms steps(1, end) 2;
  text-shadow: -1px 0 var(--ds-accent), 1px 0 var(--ds-text);
}
.glitching .unit::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(0deg, transparent 0 3px, #08080a77 3px 4px);
  animation: scan 60ms steps(2) 3;
}
.tearing .unit { visibility: hidden; }
@keyframes orbit { to { transform: rotate(360deg); } }
@keyframes charge {
  20% { transform: translateX(-3px); }
  50% { transform: translateX(2px); }
  75% { transform: translateX(-1px); }
}
@keyframes scan { to { transform: translateY(3px); opacity: .25; } }
</style>
