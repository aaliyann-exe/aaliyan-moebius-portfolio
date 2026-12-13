<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'

type Phase = 'loading' | 'bursting' | 'entering' | 'done'

const BURST_MS = 1850
const ENTER_MS = 2000
const DONE_MS = 2600
const OUTRO_MS = 2050
/** a stalled first frame (shader compile) must not swallow the choreography */
const MAX_STEP_MS = 100

const state = useContinuumState()
const skipped = state.isReducedMotion
const phase = ref<Phase>(skipped ? 'done' : 'loading')
const progress = ref(0)
const percent = computed(() => Math.floor(progress.value * 100))
const leaving = computed(() => phase.value === 'entering')

let elapsed = 0
let ready = false
let galaxyHeld = false
let unregister: (() => void) | null = null

function setPhase(next: Phase): void {
  phase.value = next
  document.documentElement.dataset.introPhase = next
}

function announceReady(): void {
  if (ready) return
  ready = true
  window.dispatchEvent(new CustomEvent('continuum:intro-ready'))
}

function releaseGalaxy(): void {
  if (!galaxyHeld) return
  galaxyHeld = false
  const controls = state.particleControls
  controls.blackholeActive = false
  controls.blackholeStrength = 0
  controls.vortexStrength = 0
  controls.formationOverride = null
}

function driveGalaxy(t: number): void {
  galaxyHeld = true
  const eased = t * t * (3 - 2 * t)
  const controls = state.particleControls
  controls.formationOverride = 'aperture'
  controls.blackholeActive = true
  controls.blackholeOrigin = { x: 0, y: 0 }
  controls.blackholeStrength = 0.18 + (0.92 - 0.18) * eased
  controls.vortexStrength = 0.35 + (1 - 0.35) * eased
}

function finish(): void {
  releaseGalaxy()
  unregister?.()
  unregister = null
  setPhase('done')
  announceReady()
}

function step(_time: number, deltaMs: number): void {
  if (state.isReducedMotion) return finish()
  elapsed += Math.min(deltaMs, MAX_STEP_MS)
  progress.value = Math.min(1, elapsed / BURST_MS)

  if (phase.value === 'loading') {
    if (elapsed < BURST_MS) return driveGalaxy(progress.value)
    releaseGalaxy()
    state.triggerShockwave(0, 0, 2.5)
    setPhase('bursting')
  }
  if (phase.value === 'bursting' && elapsed >= ENTER_MS) {
    setPhase('entering')
    announceReady()
  }
  if (elapsed >= DONE_MS) finish()
}

if (!skipped) setPhase('loading')
else document.documentElement.dataset.introPhase = 'done'

onMounted(() => {
  // deferred so siblings mounting in the same pass can still hear it
  if (skipped) queueMicrotask(announceReady)
  else unregister = registerTickerCallback(step)
})

onUnmounted(() => {
  unregister?.()
  releaseGalaxy()
  if (phase.value !== 'done') document.documentElement.dataset.introPhase = 'done'
})
</script>

<template>
  <div
    v-if="phase !== 'done'"
    class="intro"
    :class="{ leaving }"
    :style="{ '--outro': `${DONE_MS - ENTER_MS}ms`, '--collapse': `${OUTRO_MS - 1600}ms` }"
    data-no-blackhole
  >
    <div class="vignette" aria-hidden="true" />
    <div
      class="pill"
      role="progressbar"
      aria-label="Loading site"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="percent"
    >
      <svg class="reticle" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-28 12 12)" />
        <path d="M12 7.5 13.2 10.8 16.5 12 13.2 13.2 12 16.5 10.8 13.2 7.5 12 10.8 10.8Z" />
        <path d="M12 1.5v3M12 19.5v3" />
      </svg>
      <div class="track" aria-hidden="true">
        <div class="fill" :style="{ transform: `scaleX(${progress})` }" />
        <div class="carriage" :style="{ transform: `translateX(${progress * 100}%)` }">
          <span class="spark" />
        </div>
      </div>
      <span class="count" aria-hidden="true">{{ String(percent).padStart(2, '0') }}%</span>
    </div>
  </div>
</template>

<style scoped>
.intro {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  height: 100dvh;
}
.intro.leaving { pointer-events: none; }
.vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, rgba(8, 8, 10, 0.42), rgba(8, 8, 10, 0.82));
  transition: opacity var(--outro) cubic-bezier(0.16, 1, 0.3, 1);
}
.leaving .vignette { opacity: 0; }
.pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: min(240px, 76vw);
  padding: 0.65rem 0.9rem;
  border: 1px solid var(--ds-border);
  border-radius: 999px;
  background: rgba(17, 17, 21, 0.78);
  backdrop-filter: blur(10px);
  transition:
    opacity var(--collapse) cubic-bezier(0.16, 1, 0.3, 1),
    transform var(--collapse) cubic-bezier(0.16, 1, 0.3, 1);
}
.leaving .pill {
  opacity: 0;
  transform: scaleX(0.86) translateY(-6px);
}
.reticle {
  flex: none;
  fill: none;
  stroke: var(--ds-accent);
  stroke-width: 1.25;
  animation: orbit 3.2s linear infinite;
}
.track {
  position: relative;
  flex: 1;
  height: 2px;
  background: var(--ds-border);
}
.fill,
.carriage {
  position: absolute;
  inset: 0;
}
.fill {
  background: var(--ds-accent);
  transform-origin: left;
}
.spark {
  position: absolute;
  top: -1px;
  left: -2px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--ds-particle-gold);
  box-shadow: 0 0 8px var(--ds-particle-gold);
}
.count {
  min-width: 4ch;
  font-family: var(--ds-font-mono);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  text-align: right;
  color: var(--ds-text-muted);
}
@keyframes orbit { to { rotate: 360deg; } }
</style>
