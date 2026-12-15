<script setup lang="ts">
import { initConsoleBridge } from './composables/useConsoleBridge'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { defineAsyncComponent, h, onMounted, onUnmounted, ref, type Component } from 'vue'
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

const pending: (() => Promise<unknown>)[] = []
/** Lazy section; the placeholder holds its height so the loop length stays close while the chunk loads. */
function lazy<T extends Component>(loader: () => Promise<{ default: T }>, minHeight?: string) {
  let request: Promise<{ default: T }> | undefined
  const load = () => (request ??= loader())
  pending.push(load)
  return defineAsyncComponent({
    loader: load,
    delay: 0,
    loadingComponent: minHeight ? () => h('div', { style: { minHeight }, 'aria-hidden': 'true' }) : undefined,
  })
}

const MusicDeck3D = lazy(() => import('@/components/chrome/MusicDeck3D.vue'))
const WorkCarousel = lazy(() => import('@/components/work/WorkCarousel.vue'), '420dvh')
const TechStackGrid = lazy(() => import('@/components/craft/TechStackGrid.vue'), '100dvh')
const PersonalWorlds = lazy(() => import('@/components/craft/PersonalWorlds.vue'), '120dvh')
const AboutAndTrajectory = lazy(() => import('@/components/craft/AboutAndTrajectory.vue'), '100dvh')
const EmployerContactPortal = lazy(() => import('@/components/craft/EmployerContactPortal.vue'), '100dvh')
const ThinkPadLoopPortal = lazy(() => import('@/components/webgl/ThinkPadLoopPortal.vue'), '220dvh')

const AdminVaultModal = defineAsyncComponent(() => import('@/components/admin/AdminVaultModal.vue'))
const vaultOpen = ref(false)
useVaultTrigger(() => { vaultOpen.value = true })
const openVault = () => { vaultOpen.value = true }
let stopTelemetry: (() => void) | undefined
let disposed = false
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
  // telemetry observes [data-act] once, so it starts after the lazy sections are in the DOM
  void Promise.allSettled(pending.map((load) => load())).then(() => {
    window.setTimeout(() => {
      if (disposed) return
      stopTelemetry = initVisitorTelemetry()
      ScrollTrigger.refresh()
    })
  })
})
onUnmounted(() => {
  disposed = true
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
