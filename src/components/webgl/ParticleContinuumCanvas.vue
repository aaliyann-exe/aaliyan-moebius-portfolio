<script setup lang="ts">
import { markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { ParticleContinuumEngine } from '@/webgl/ParticleContinuumEngine'
import { ACTS } from '@/data/portfolio'

const props = withDefaults(defineProps<{ formationOverride?: number | null; warmthBias?: number }>(), {
  formationOverride: null,
  warmthBias: 0,
})

const state = useContinuumState()
const canvas = shallowRef<HTMLCanvasElement | null>(null)
const engine = shallowRef<ParticleContinuumEngine | null>(null)
const visible = shallowRef(false)
let surface: HTMLCanvasElement | null = null
let untick: (() => void) | undefined
let observer: ResizeObserver | undefined
let bodyObserver: ResizeObserver | undefined
let stopsRaf = 0

const portalStart = shallowRef(0.9)
const ACT_STRENGTH = [1, 0.78, 0.32, 0.34, 0.88, 0.32, 0.36]
/** false while the canvas has no layout box */
let sized = true
const strength = shallowRef(ACT_STRENGTH[state.activeActIndex] ?? 0.4)
function syncStrength() {
  const next = state.scrollProgress >= portalStart.value ? 1 : (ACT_STRENGTH[state.activeActIndex] ?? 0.4)
  if (next !== strength.value) strength.value = next
}

const setFormationOverride = (index: number | null) => engine.value?.setFormationOverride(index)
const setWarmthBias = (bias: number) => engine.value?.setWarmthBias(bias)
defineExpose({ setFormationOverride, setWarmthBias })
watch(() => props.formationOverride, setFormationOverride)
watch(() => props.warmthBias, setWarmthBias)

function setAvailable(active: boolean) {
  visible.value = state.particleControls.webglActive = active
  if (!active) {
    state.particleControls.particleCount = 0
    state.particleControls.fps = 0
  }
}

function onLost(event: Event) {
  event.preventDefault()
  setAvailable(false)
}

function onRestored() {
  if (!engine.value) return
  engine.value.resize()
  engine.value.tick(state, 0)
  setAvailable(true)
}

function updateActStops() {
  const portal = document.querySelector('[data-thinkpad-loop]')
  if (!engine.value || !portal) return
  const rect = portal.getBoundingClientRect()
  const length = rect.bottom + window.scrollY
  if (length <= 0) return
  portalStart.value = (rect.top + window.scrollY - innerHeight / 2) / length
  const stops = ACTS.slice(1).map(act => {
    const section = document.querySelector(`[data-act="${act.id}"]`)
    return section ? (section.getBoundingClientRect().top + window.scrollY - innerHeight / 2) / length : act.scrollStart
  })
  stops.push(1 - innerHeight * 1.4 / length)
  if (stops.every((stop, i) => stop > (stops[i - 1] ?? 0))) engine.value.actStops = stops
}

function resize() {
  sized = !!surface && surface.clientWidth > 0 && surface.clientHeight > 0
  if (visible.value) engine.value?.resize()
  updateActStops()
}

function syncTicker() {
  untick?.()
  untick = undefined
  if (document.hidden) return
  let skipped = 0
  untick = registerTickerCallback((_, deltaMs) => {
    syncStrength()
    if (!visible.value || !sized) return
    // dimmed behind reading sections: half rate is indistinguishable and leaves the GPU to the content
    if (strength.value < 0.5 && skipped === 0) { skipped = deltaMs; return }
    engine.value?.tick(state, deltaMs + skipped, deltaMs)
    skipped = 0
  })
}

onMounted(() => {
  surface = canvas.value
  if (!surface) return
  try {
    const gl = surface.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
    if (!gl) return
    engine.value = markRaw(new ParticleContinuumEngine(surface, gl, state))
    setFormationOverride(props.formationOverride)
    setWarmthBias(props.warmthBias)
    engine.value.tick(state, 0)
    setAvailable(true)
  } catch {
    engine.value?.dispose()
    engine.value = null
    setAvailable(false)
    return
  }
  // Three restores its internal state first. Then redraw even when the ticker is paused.
  surface.addEventListener('webglcontextlost', onLost)
  surface.addEventListener('webglcontextrestored', onRestored)
  observer = new ResizeObserver(resize)
  observer.observe(surface)
  bodyObserver = new ResizeObserver(() => {
    if (stopsRaf) return
    stopsRaf = requestAnimationFrame(() => {
      stopsRaf = 0
      updateActStops()
    })
  })
  bodyObserver.observe(document.body)
  window.addEventListener('resize', resize, { passive: true })
  document.addEventListener('visibilitychange', syncTicker)
  syncTicker()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', syncTicker)
  untick?.()
  if (stopsRaf) cancelAnimationFrame(stopsRaf)
  observer?.disconnect()
  bodyObserver?.disconnect()
  window.removeEventListener('resize', resize)
  surface?.removeEventListener('webglcontextlost', onLost)
  surface?.removeEventListener('webglcontextrestored', onRestored)
  engine.value?.dispose()
  engine.value = null
  surface = null
  setAvailable(false)
})
</script>

<template>
  <div class="continuum-layer fixed inset-0 z-0 pointer-events-none" aria-hidden="true" :style="{ opacity: strength }">
    <div v-if="!visible" class="nebula-fallback"></div>
    <canvas ref="canvas" class="continuum-surface" :class="{ ready: visible }"></canvas>
  </div>
</template>

<style scoped>
.continuum-layer { transition: opacity 420ms ease; }
@media (prefers-reduced-motion: reduce) {
  .continuum-layer { transition: none; }
}
.continuum-surface, .nebula-fallback {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.continuum-surface { display: block; visibility: hidden; }
.continuum-surface.ready { visibility: visible; }
.nebula-fallback {
  background:
    radial-gradient(1.4px 2.8px at 23% 61%, #ff5b3d91, transparent),
    radial-gradient(1.6px 2.5px at 77% 34%, #ffc66f86, transparent),
    radial-gradient(ellipse at 64% 85%, #42191378, transparent 55%),
    #08080a;
  background-size: 109px 149px, 151px 127px, auto, auto;
}
.nebula-fallback::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 460ms ease;
  background:
    radial-gradient(2px 2px at 47% 61%, #8dbbd780, transparent),
    radial-gradient(1.6px 1.6px at 31% 25%, #64a7ca7a, transparent),
    radial-gradient(ellipse at 66% 81%, #daebf8, transparent 58%),
    #f4f8fc;
  background-size: 109px 137px, 173px 153px, auto, auto;
}
html[data-theme='light'] .nebula-fallback::after { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .nebula-fallback::after { transition: none; }
}
</style>
