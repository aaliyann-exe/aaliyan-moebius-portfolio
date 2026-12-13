<script setup lang="ts">
import { computed, markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import type { ThinkPadT16Scene } from '@/webgl/ThinkPadT16Scene'

const state = useContinuumState()
const portalRef = shallowRef<HTMLElement | null>(null)
const stage = shallowRef<HTMLElement | null>(null)
const canvas = shallowRef<HTMLCanvasElement | null>(null)
const scene = shallowRef<ThinkPadT16Scene | null>(null)
const unavailable = shallowRef(false)
const still = computed(() => state.isReducedMotion || state.isCoarsePointer || unavailable.value)
let visible = false
let loading = false
let mounted = false
let clone: HTMLElement | null = null
let surfaceWithContext: HTMLCanvasElement | null = null
let intersection: IntersectionObserver | undefined
let size: ResizeObserver | undefined
let off: (() => void) | undefined

function clearHandoff() {
  if (!clone) return
  clone.classList.remove('thinkpad-handoff')
  clone.style.removeProperty('--loop-rise')
  clone.style.removeProperty('--loop-blend')
  clone = null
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
  clearHandoff()
  stage.value?.style.removeProperty('--scene-alpha')
  stage.value?.style.removeProperty('--caption-alpha')
  // Remove the loss handler before releasing our own context.
  surfaceWithContext?.removeEventListener('webglcontextlost', loseContext)
  surfaceWithContext = null
  scene.value?.dispose()
  scene.value = null
}

function frame(time: number, dt: number) {
  const host = portalRef.value, view = stage.value
  if (!visible || !scene.value || !host || !view || still.value) return
  const rect = host.getBoundingClientRect()
  const height = view.clientHeight
  const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - height)))
  const t = Math.min(1, Math.max(0, (p - 0.92) / 0.08))
  const blend = t * t * (3 - 2*t)
  // dip through dark: the screen texture and the live hero never overlap, so no double image
  const heroAlpha = Math.max(0, blend * 2 - 1)
  view.style.setProperty('--caption-alpha', String(Math.max(0, Math.min(1, (0.64-p)/0.12))))
  if (blend > 0 && state.isInfiniteEnabled) {
    clone ??= document.querySelector<HTMLElement>('[data-loop-clone]')
    if (clone) {
      clone.classList.add('thinkpad-handoff')
      clone.style.setProperty('--loop-rise', `${-Math.max(0, rect.bottom)}px`)
      clone.style.setProperty('--loop-blend', String(heroAlpha))
    }
  } else clearHandoff()
  view.style.setProperty('--scene-alpha', String(clone ? Math.max(0, 1 - blend * 2) : 1))
  if (clone && blend === 1) return
  const point = state.pointer
  scene.value.render(p, time, dt, point.active ? point.nx : 0, point.active ? point.ny : 0)
}

watch(still, fixed => {
  if (fixed) releaseScene()
  else void activate()
}, { flush: 'post' })

onMounted(() => {
  mounted = true
  intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) void activate()
    else clearHandoff()
  })
  intersection.observe(portalRef.value!)
  size = new ResizeObserver(() => scene.value?.resize())
  size.observe(stage.value!)
  off = registerTickerCallback(frame)
})

onUnmounted(() => {
  mounted = false
  off?.()
  intersection?.disconnect()
  size?.disconnect()
  releaseScene()
})
</script>

<template>
  <div ref="portalRef" class="relative z-10" style="min-height: 220dvh" data-thinkpad-loop>
    <div ref="stage" class="portal-stage">
      <template v-if="!still">
        <div class="studio" aria-hidden="true"><canvas ref="canvas" /></div>
        <p class="caption data-text">ThinkPad T16 · Loop back to the opening</p>
      </template>
      <div v-else class="still-portal">
        <div class="still-panel">
          <p class="data-text">ThinkPad T16 · Loop back to the opening</p>
          <button type="button" class="return" @click="state.scrollToTop()">Return to opening ↑</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.portal-stage { position: sticky; top: 0; height: 100dvh; overflow: hidden; }
.studio, .studio canvas, .still-portal { width: 100%; height: 100%; }
.studio {
  pointer-events: none;
  opacity: var(--scene-alpha, 1);
  background: radial-gradient(ellipse at 48% 55%, #242125df, #08080ad9 76%);
}
.studio canvas { display: block; }
.caption {
  position: absolute;
  inset: max(5rem, 12dvh) 1rem auto;
  text-align: center;
  color: var(--ds-text-muted);
  opacity: var(--caption-alpha, 1);
}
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
:global([data-loop-clone].thinkpad-handoff) { overflow: visible; pointer-events: none; }
:global([data-loop-clone].thinkpad-handoff > :first-child) {
  transform: translateY(var(--loop-rise));
  opacity: var(--loop-blend);
}
</style>
