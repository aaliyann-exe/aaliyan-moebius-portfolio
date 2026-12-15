<script setup lang="ts">
import { computed, markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { ParticleContinuumEngine } from '@/webgl/ParticleContinuumEngine'
import { playShockwaveThump } from '@/components/chrome/uiFoley'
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

const portalStart = shallowRef(0.9)
const ACT_STRENGTH = [1, 0.32, 0.78, 0.34, 0.88, 0.32, 0.36]
/** false while the canvas has no layout box */
let sized = true
const strength = computed(() => {
  if (state.scrollProgress >= portalStart.value) return 1
  return ACT_STRENGTH[state.activeActIndex] ?? 0.4
})

const setFormationOverride = (index: number | null) => engine.value?.setFormationOverride(index)
const setWarmthBias = (bias: number) => engine.value?.setWarmthBias(bias)
defineExpose({ setFormationOverride, setWarmthBias })
watch(() => props.formationOverride, setFormationOverride)
watch(() => props.warmthBias, setWarmthBias)
watch(() => state.particleControls.shockwaveSeq, () => playShockwaveThump(state.particleControls.shockwavePower))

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

function resize() {
  sized = !!surface && surface.clientWidth > 0 && surface.clientHeight > 0
  if (visible.value) engine.value?.resize()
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

function syncTicker() {
  untick?.()
  untick = undefined
  if (document.hidden) return
  untick = registerTickerCallback((_, deltaMs) => {
    if (visible.value && sized) engine.value?.tick(state, deltaMs)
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
  observer.observe(document.body)
  window.addEventListener('resize', resize, { passive: true })
  document.addEventListener('visibilitychange', syncTicker)
  syncTicker()
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', syncTicker)
  untick?.()
  observer?.disconnect()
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
    radial-gradient(ellipse at 65% 48%, transparent 13%, #e5c07b0c 22%, #ff6a4510 26%, transparent 44%),
    radial-gradient(ellipse at 37% 80%, #ff6a450b, transparent 38%),
    #08080a;
}
.nebula-fallback::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(1.2px 1.2px at 23% 61%, #f3f1ec99, transparent),
    radial-gradient(1.5px 1.5px at 77% 34%, #ff6a45aa, transparent),
    radial-gradient(1.7px 1.7px at 37% 81%, #e5c07b99, transparent);
  background-size: 83px 117px, 139px 101px, 173px 157px;
  mask-image: radial-gradient(ellipse at 65% 48%, #08080a26 9%, #08080a 36%, #08080a66 81%);
}
</style>
