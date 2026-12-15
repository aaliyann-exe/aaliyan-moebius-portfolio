<script setup lang="ts">
import { initConsoleBridge } from './composables/useConsoleBridge'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { defineAsyncComponent, defineComponent, h, onMounted, onUnmounted, ref, type Component, type Ref } from 'vue'
import { initVisitorTelemetry } from '@/composables/useVisitorTelemetry'
import { useVaultTrigger } from '@/composables/useVaultTrigger'
import CraftTelemetryHud from '@/components/chrome/CraftTelemetryHud.vue'
import HeroStage from '@/components/hero/HeroStage.vue'
import IntroPreloader from '@/components/hero/IntroPreloader.vue'
import LoopProgressRing from '@/components/hero/LoopProgressRing.vue'
import MagneticCursor from '@/components/hero/MagneticCursor.vue'
import NavigationBar from '@/components/hero/NavigationBar.vue'
import PhilosophyStatement from '@/components/hero/PhilosophyStatement.vue'
import SignalSpine from '@/components/hero/SignalSpine.vue'
import ParticleContinuumCanvas from '@/components/webgl/ParticleContinuumCanvas.vue'
import { destroyMasterTicker, initMasterTicker, triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
import { useLivePresence } from '@/composables/useLivePresence'
import { useSignalEchoes } from '@/composables/useSignalEchoes'
import { destroyProximityTilt, initProximityTilt } from '@/composables/useProximityTilt'

const state = useContinuumState()
const { warmthBias } = useLivePresence()
const { replayRecentEchoes } = useSignalEchoes()

interface LazySlot { load: () => Promise<unknown>; wanted: Ref<boolean> }
const slots: LazySlot[] = []
const slotByEl = new WeakMap<Element, LazySlot>()
let lazyObserver: IntersectionObserver | null = null
let refreshTimer = 0

/** collapses a burst of section mounts into one ScrollTrigger.refresh() */
function scheduleRefresh() {
  window.clearTimeout(refreshTimer)
  refreshTimer = window.setTimeout(() => { if (!disposed) ScrollTrigger.refresh() }, 150)
}

function wake(slot: LazySlot): Promise<unknown> {
  slot.wanted.value = true
  return slot.load().then(scheduleRefresh, scheduleRefresh)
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
const TechStackGrid = lazy(() => import('@/components/craft/TechStackGrid.vue'), '260dvh')
const PersonalWorlds = lazy(() => import('@/components/craft/PersonalWorlds.vue'), '320dvh')
const AboutAndTrajectory = lazy(() => import('@/components/craft/AboutAndTrajectory.vue'), '280dvh')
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

onMounted(() => {
  initConsoleBridge()
  initMasterTicker()
  initProximityTilt()
  window.addEventListener('aaliyan:open-vault', openVault)
  if (!state.isReducedMotion) void replayRecentEchoes(triggerShockwave)
  // placeholders load on approach; the rest trickle in during idle time after the hero paints
  lazyObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      lazyObserver?.unobserve(entry.target)
      const slot = slotByEl.get(entry.target)
      if (slot) void wake(slot)
    }
  }, { rootMargin: '600px' })
  const idle = (fn: () => void) => {
    const w: Window = window
    if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(fn, { timeout: 2500 })
    else w.setTimeout(fn, 200)
  }
  const drain = () => {
    if (disposed) return
    const next = slots.find((slot) => !slot.wanted.value)
    if (next) {
      void wake(next).then(() => idle(drain))
      return
    }
    // telemetry observes [data-act] once, so it starts after every lazy section is in the DOM
    void Promise.allSettled(slots.map((slot) => slot.load())).then(() => {
      window.setTimeout(() => {
        if (disposed) return
        stopTelemetry = initVisitorTelemetry()
        ScrollTrigger.refresh()
      })
    })
  }
  const start = () => window.setTimeout(() => idle(drain), 1200)
  idleStart = start
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
})
onUnmounted(() => {
  disposed = true
  window.clearTimeout(refreshTimer)
  lazyObserver?.disconnect()
  lazyObserver = null
  if (idleStart) window.removeEventListener('load', idleStart)
  window.removeEventListener('aaliyan:open-vault', openVault)
  stopTelemetry?.()
  destroyProximityTilt()
  destroyMasterTicker()
})
</script>

<template>
  <ParticleContinuumCanvas :warmth-bias="warmthBias" />
  <IntroPreloader />
  <SignalSpine />
  <a href="#main-content" class="skip-link" @click.prevent="skipToContent">Skip to content</a>
  <NavigationBar />
  <LoopProgressRing />
  <MagneticCursor />
  <MusicDeck3D />
  <CraftTelemetryHud />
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
