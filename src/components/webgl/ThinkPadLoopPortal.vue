<script setup lang="ts">
import { computed, markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { registerTickerCallback, setCursor, triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
import type { ThinkPadT16Scene } from '@/webgl/ThinkPadT16Scene'

const state = useContinuumState()
const portalRef = shallowRef<HTMLElement | null>(null)
const stage = shallowRef<HTMLElement | null>(null)
const canvas = shallowRef<HTMLCanvasElement | null>(null)
const scene = shallowRef<ThinkPadT16Scene | null>(null)
const unavailable = shallowRef(false)
const still = computed(() => state.isReducedMotion || state.isCoarsePointer || unavailable.value)
const overlapActive = computed(() => state.isInfiniteEnabled && !still.value)
let visible = false
let loading = false
let mounted = false
let clone: HTMLElement | null = null
let surfaceWithContext: HTMLCanvasElement | null = null
let intersection: IntersectionObserver | undefined
let size: ResizeObserver | undefined
let off: (() => void) | undefined

function clearHandoff() {
  stage.value?.style.removeProperty('--scene-alpha')
  if (!clone) return
  clone.classList.remove('thinkpad-overlap')
  clone.style.removeProperty('--loop-rise')
  clone.style.removeProperty('--loop-blend')
  clone = null
}

// Returns the portal progress and screen blend; drives the clone while it overlaps the last 100dvh.
function handoff() {
  const host = portalRef.value, view = stage.value
  if (!host || !view) return null
  const rect = host.getBoundingClientRect()
  const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - view.clientHeight)))
  const t = Math.min(1, Math.max(0, (p - 0.92) / 0.08))
  const blend = t * t * (3 - 2*t)
  if (!overlapActive.value) return { p, blend }
  if (!clone?.isConnected) clone = document.querySelector<HTMLElement>('[data-loop-clone]')
  if (clone) {
    clone.classList.add('thinkpad-overlap')
    clone.style.setProperty('--loop-rise', `${-Math.max(0, clone.getBoundingClientRect().top)}px`)
    // dip through dark: the screen texture and the live hero never overlap, so no double image
    clone.style.setProperty('--loop-blend', String(Math.max(0, blend * 2 - 1)))
    view.style.setProperty('--scene-alpha', String(Math.max(0, 1 - blend * 2)))
  }
  return { p, blend }
}

let hovered: number | null = null
let audio: AudioContext | null = null

function setHover(key: number | null) {
  if (key === hovered && key === null) return
  const label = scene.value?.hover(key) ?? ''
  hovered = key
  // keeps the particle field's hold gesture off the keycaps
  portalRef.value?.toggleAttribute('data-no-blackhole', key !== null)
  setCursor(key === null ? 'default' : 'pointer', label)
}

function keyUnder(event: PointerEvent): number | null {
  const surface = canvas.value
  if (!visible || still.value || !scene.value || !surface) return null
  // the header and other overlays sit above the deck
  if (!(event.target instanceof Node) || !portalRef.value?.contains(event.target)) return null
  const box = surface.getBoundingClientRect()
  return scene.value.pick(
    ((event.clientX - box.left) / box.width) * 2 - 1,
    1 - ((event.clientY - box.top) / box.height) * 2,
  )
}

// Synthesised tactile click: a filtered noise snap with a short body underneath.
function click() {
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(() => {})
    const at = audio.currentTime
    const samples = Math.ceil(audio.sampleRate * 0.018)
    const buffer = audio.createBuffer(1, samples, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < samples; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / samples) ** 3
    const snap = audio.createBufferSource()
    snap.buffer = buffer
    const filter = audio.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2600 + Math.random() * 500
    const gain = audio.createGain()
    gain.gain.value = 0.16
    snap.connect(filter).connect(gain).connect(audio.destination)
    snap.start(at)
    const body = audio.createOscillator()
    const thock = audio.createGain()
    body.frequency.setValueAtTime(190, at)
    body.frequency.exponentialRampToValueAtTime(90, at + 0.04)
    thock.gain.setValueAtTime(0.07, at)
    thock.gain.exponentialRampToValueAtTime(0.001, at + 0.045)
    body.connect(thock).connect(audio.destination)
    body.start(at)
    body.stop(at + 0.05)
  } catch {
    // audio unavailable or blocked: the key still travels
  }
}

function pointerMove(event: PointerEvent) {
  if (event.pointerType !== 'touch') setHover(keyUnder(event))
}

function pointerDown(event: PointerEvent) {
  if (event.button !== 0 || !event.isPrimary) return
  const key = keyUnder(event)
  if (key === null || !scene.value) return
  setHover(key)
  const label = scene.value.press(key)
  click()
  if (label === 'Space') {
    triggerShockwave((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2)
  }
}

function loseContext(event: Event) {
  event.preventDefault()
  unavailable.value = true
}

async function activate() {
  if (loading || scene.value || !visible || still.value) return
  loading = true
  try {
    const { ThinkPadT16Scene } = await import('@/webgl/ThinkPadT16Scene')
    const surface = canvas.value
    if (!mounted || !visible || still.value || !surface) return
    const gl = surface.getContext('webgl2', { alpha: true, antialias: true, stencil: false })
    if (!gl) { unavailable.value = true; return }
    surfaceWithContext = surface
    surface.addEventListener('webglcontextlost', loseContext)
    scene.value = markRaw(new ThinkPadT16Scene(surface, gl))
  } catch {
    unavailable.value = true
  } finally {
    loading = false
  }
}

function releaseScene() {
  setHover(null)
  clearHandoff()
  // Remove the loss handler before releasing our own context.
  surfaceWithContext?.removeEventListener('webglcontextlost', loseContext)
  surfaceWithContext = null
  scene.value?.dispose()
  scene.value = null
}

function frame(time: number, dt: number) {
  // runs before the scene guard: a backward wrap must show the hero on the same tick
  const progress = handoff()
  if (!progress || !visible || !scene.value || still.value) return
  const { p, blend } = progress
  if (clone && blend === 1) return
  const point = state.pointer
  scene.value.render(p, time, dt, point.active ? point.nx : 0, point.active ? point.ny : 0)
  if (hovered !== null && !scene.value.interactive) setHover(null)
}

watch(still, fixed => {
  if (fixed) releaseScene()
  else void activate()
}, { flush: 'post' })

watch(overlapActive, active => {
  if (active) handoff()
  else clearHandoff()
  // loop length changes with the overlap margin
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
}, { immediate: true, flush: 'post' })

onMounted(() => {
  mounted = true
  intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) void activate()
    else setHover(null)
  })
  intersection.observe(portalRef.value!)
  size = new ResizeObserver(() => scene.value?.resize())
  size.observe(stage.value!)
  off = registerTickerCallback(frame)
  // passive window listeners: the stage never captures wheel or scroll
  window.addEventListener('pointermove', pointerMove, { passive: true })
  window.addEventListener('pointerdown', pointerDown, { passive: true })
})

onUnmounted(() => {
  mounted = false
  off?.()
  intersection?.disconnect()
  size?.disconnect()
  window.removeEventListener('pointermove', pointerMove)
  window.removeEventListener('pointerdown', pointerDown)
  void audio?.close().catch(() => {})
  releaseScene()
})
</script>

<template>
  <div ref="portalRef" class="relative z-10" :class="{ 'infinite-overlap': overlapActive }" style="min-height: 220dvh" data-thinkpad-loop>
    <div ref="stage" class="portal-stage">
      <template v-if="!still">
        <div class="studio" aria-hidden="true"><canvas ref="canvas" /></div>
      </template>
      <div v-else class="still-portal">
        <div class="still-panel">
          <button type="button" class="return" @click="state.scrollToTop()">Return to opening ↑</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.infinite-overlap { margin-bottom: -100dvh; }
.portal-stage { position: sticky; top: 0; height: 100dvh; overflow: hidden; }
.studio, .studio canvas, .still-portal { width: 100%; height: 100%; }
.studio {
  pointer-events: none;
  opacity: var(--scene-alpha, 1);
  background: radial-gradient(ellipse at 48% 55%, #242125df, #08080ad9 76%);
}
.studio canvas { display: block; }
.still-portal { display: grid; place-items: center; padding: 1.25rem; }
.still-panel {
  width: min(100%, 38rem);
  aspect-ratio: 16 / 10;
  display: grid;
  align-content: end;
  justify-items: start;
  gap: 1.5rem;
  padding: clamp(1.5rem, 5vw, 3.25rem);
  border: 1px solid var(--ds-line);
  border-top-color: var(--ds-text-muted);
  background: var(--ds-surface);
}
.return { min-height: 44px; color: var(--ds-text); border-bottom: 1px solid var(--ds-accent); }
:global([data-loop-clone].thinkpad-overlap) { overflow: visible; pointer-events: none; }
:global([data-loop-clone].thinkpad-overlap > :first-child) {
  transform: translateY(var(--loop-rise, 0px));
  opacity: var(--loop-blend, 0);
}
</style>
