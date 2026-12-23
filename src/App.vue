<script setup lang="ts">
import { initConsoleBridge } from './composables/useConsoleBridge'
import { defineAsyncComponent, defineComponent, h, onMounted, onUnmounted, ref, type Component, type Ref } from 'vue'
import { initVisitorTelemetry } from '@/composables/useVisitorTelemetry'
import { useVaultTrigger } from '@/composables/useVaultTrigger'
import CraftTelemetryHud from '@/components/chrome/CraftTelemetryHud.vue'
import ScreenDistortionFilter from '@/components/chrome/ScreenDistortionFilter.vue'
import HeroStage from '@/components/hero/HeroStage.vue'
import IntroPreloader from '@/components/hero/IntroPreloader.vue'
import LoopProgressRing from '@/components/hero/LoopProgressRing.vue'
import MagneticCursor from '@/components/hero/MagneticCursor.vue'
import NavigationBar from '@/components/hero/NavigationBar.vue'
import PhilosophyStatement from '@/components/hero/PhilosophyStatement.vue'
import SignalSpine from '@/components/hero/SignalSpine.vue'
import { destroyMasterTicker, initMasterTicker, measure, useContinuumState } from '@/composables/useMasterTicker'
import { useLivePresence } from '@/composables/useLivePresence'
import { destroyProximityTilt, initProximityTilt } from '@/composables/useProximityTilt'

const ParticleContinuumCanvas = defineAsyncComponent(() => import('@/components/webgl/ParticleContinuumCanvas.vue'))
const particlesReady = ref(false)
const state = useContinuumState()
const { warmthBias } = useLivePresence()

interface LazySlot { load: () => Promise<unknown>; wanted: Ref<boolean> }
const slots: LazySlot[] = []
const slotByEl = new WeakMap<Element, LazySlot>()
let lazyObserver: IntersectionObserver | null = null
let refreshTimer = 0

/** collapses a burst of section mounts into one measure() */
function scheduleRefresh() {
  window.clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(() => { if (!disposed) measure() }, 150)
}

function wake(slot: LazySlot): Promise<unknown> {
  slot.wanted.value = true
  return slot.load().then(scheduleRefresh, scheduleRefresh)
}

function wakeAll(): Promise<unknown> {
  return Promise.allSettled(slots.map((slot) => wake(slot)))
}

/** Lazy section; a placeholder holds its height (loop length stays close) until it nears the viewport or idle time arrives. */
function lazy<T extends Component>(loader: () => Promise<{ default: T }>, minHeight?: string) {
  let request: Promise<{ default: T }> | undefined
  const load = () => (request ??= loader())
  const wanted = ref(false)
  const slot: LazySlot = { load, wanted }
  slots.push(slot)
  const Inner = defineAsyncComponent({
    loader: load,
    delay: 0,
    loadingComponent: minHeight ? () => h('div', { style: { minHeight }, 'aria-hidden': 'true' }) : undefined,
  })
  return defineComponent({
    setup() {
      const el = ref<HTMLElement | null>(null)
      onMounted(() => {
        if (!el.value || wanted.value) return
        slotByEl.set(el.value, slot)
        lazyObserver?.observe(el.value)
      })
      return () => wanted.value
        ? h(Inner)
        : h('div', { ref: el, style: minHeight ? { minHeight } : { height: '0' }, 'aria-hidden': 'true' })
    },
  })
}

const MusicDeck3D = lazy(() => import('@/components/chrome/MusicDeck3D.vue'))
const WorkCarousel = lazy(() => import('@/components/work/WorkCarousel.vue'), '420dvh')
const TechStackGrid = lazy(() => import('@/components/craft/TechStackGrid.vue'), '100dvh')
const PersonalWorlds = lazy(() => import('@/components/craft/PersonalWorlds.vue'), '120dvh')
const AboutAndTrajectory = lazy(() => import('@/components/craft/AboutAndTrajectory.vue'), '100dvh')
const EmployerContactPortal = lazy(() => import('@/components/craft/EmployerContactPortal.vue'), '260dvh')
const ThinkPadLoopPortal = lazy(() => import('@/components/webgl/ThinkPadLoopPortal.vue'), '220dvh')

const AdminVaultModal = defineAsyncComponent(() => import('@/components/admin/AdminVaultModal.vue'))
const vaultOpen = ref(false)
useVaultTrigger(() => { vaultOpen.value = true })
const openVault = () => { vaultOpen.value = true }
let stopTelemetry: (() => void) | undefined
let disposed = false
let idleStart: (() => void) | undefined
const main = ref<HTMLElement | null>(null)

// focus without a hash jump, which would fight the looping scroll
function skipToContent() {
  main.value?.focus()
}

let particleTimer = 0
let idleHandle = 0
let telemetryTimer = 0

onMounted(() => {
  initConsoleBridge()
  initMasterTicker()
  initProximityTilt()
  // Defer WebGL particle initialization slightly so hero FCP/LCP paints immediately without a startup long task.
  particleTimer = window.setTimeout(() => {
    if (!disposed) particlesReady.value = true
  }, 180)
  window.addEventListener('aaliyan:open-vault', openVault)
  window.addEventListener('continuum:wake-all', wakeAll)
  // Load sections on approach (900px ahead of viewport); prefetch JS chunks during idle without mounting DOM eagerly.
  lazyObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      lazyObserver?.unobserve(entry.target)
      const slot = slotByEl.get(entry.target)
      if (slot) void wake(slot)
    }
  }, { rootMargin: '900px 0px' })
  const idle = (fn: () => void) => {
    const w: Window = window
    if (typeof w.requestIdleCallback === 'function') idleHandle = w.requestIdleCallback(fn, { timeout: 3000 })
    else idleHandle = w.setTimeout(fn, 1500)
  }
  const start = () => {
    telemetryTimer = window.setTimeout(() => {
      if (!disposed) stopTelemetry = initVisitorTelemetry()
    }, 600)
    idle(() => {
      if (disposed) return
      // Prefetch lazy chunks into browser cache without mounting heavy offscreen DOM/WebGL trees.
      for (const slot of slots) void slot.load()
      // Mount the fixed MusicDeck3D dock toggle after initial paint settles.
      if (slots[0] && !slots[0].wanted.value) void wake(slots[0])
    })
  }
  idleStart = start
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
})
onUnmounted(() => {
  disposed = true
  window.clearTimeout(refreshTimer)
  window.clearTimeout(particleTimer)
  window.clearTimeout(telemetryTimer)
  if (idleHandle) {
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleHandle)
    else window.clearTimeout(idleHandle)
  }
  lazyObserver?.disconnect()
  lazyObserver = null
  if (idleStart) window.removeEventListener('load', idleStart)
  window.removeEventListener('aaliyan:open-vault', openVault)
  window.removeEventListener('continuum:wake-all', wakeAll)
  stopTelemetry?.()
  destroyProximityTilt()
  destroyMasterTicker()
})
</script>

<template>
  <ParticleContinuumCanvas v-if="particlesReady" :warmth-bias="warmthBias" />
  <IntroPreloader />
  <SignalSpine />
  <a href="#main-content" class="skip-link" @click.prevent="skipToContent">Skip to content</a>
  <NavigationBar />
  <LoopProgressRing />
  <MagneticCursor />
  <MusicDeck3D />
  <CraftTelemetryHud />
  <ScreenDistortionFilter />
  <main id="main-content" ref="main" tabindex="-1" class="relative z-10">
    <HeroStage />
    <PhilosophyStatement />
    <WorkCarousel />
    <TechStackGrid />
    <PersonalWorlds />
    <AboutAndTrajectory />
    <EmployerContactPortal />
    <ThinkPadLoopPortal />
  </main>
  <div v-if="state.isInfiniteEnabled" data-loop-clone aria-hidden="true" inert class="relative z-10 h-dvh overflow-hidden">
    <HeroStage is-loop-clone />
  </div>
  <AdminVaultModal v-if="vaultOpen" @close="vaultOpen = false" />
</template>

<style scoped>
.skip-link {
  position: fixed;
  top: 0.75rem;
  left: 0.75rem;
  z-index: 70;
  padding: 0.6rem 1rem;
  border-radius: 2px;
  background: var(--ds-accent);
  color: var(--ds-on-accent);
  font-weight: 600;
  translate: 0 -200%;
}
.skip-link:focus-visible { translate: 0 0; }
main:focus-visible { outline-offset: -2px; }
</style>
