<script setup lang="ts">
import { initConsoleBridge } from './composables/useConsoleBridge'
import { defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue'
import { initVisitorTelemetry } from '@/composables/useVisitorTelemetry'
import { useVaultTrigger } from '@/composables/useVaultTrigger'
import CraftTelemetryHud from '@/components/chrome/CraftTelemetryHud.vue'
import MusicDeck3D from '@/components/chrome/MusicDeck3D.vue'
import AboutAndTrajectory from '@/components/craft/AboutAndTrajectory.vue'
import EmployerContactPortal from '@/components/craft/EmployerContactPortal.vue'
import PersonalWorlds from '@/components/craft/PersonalWorlds.vue'
import TechStackGrid from '@/components/craft/TechStackGrid.vue'
import HeroStage from '@/components/hero/HeroStage.vue'
import IntroPreloader from '@/components/hero/IntroPreloader.vue'
import LoopProgressRing from '@/components/hero/LoopProgressRing.vue'
import MagneticCursor from '@/components/hero/MagneticCursor.vue'
import NavigationBar from '@/components/hero/NavigationBar.vue'
import PhilosophyStatement from '@/components/hero/PhilosophyStatement.vue'
import SignalSpine from '@/components/hero/SignalSpine.vue'
import ParticleContinuumCanvas from '@/components/webgl/ParticleContinuumCanvas.vue'
import ThinkPadLoopPortal from '@/components/webgl/ThinkPadLoopPortal.vue'
import WorkCarousel from '@/components/work/WorkCarousel.vue'
import { destroyMasterTicker, initMasterTicker, useContinuumState } from '@/composables/useMasterTicker'
import { destroyProximityTilt, initProximityTilt } from '@/composables/useProximityTilt'

const state = useContinuumState()
const AdminVaultModal = defineAsyncComponent(() => import('@/components/admin/AdminVaultModal.vue'))
const vaultOpen = ref(false)
useVaultTrigger(() => { vaultOpen.value = true })
let stopTelemetry: (() => void) | undefined
const main = ref<HTMLElement | null>(null)

// focus without a hash jump, which would fight the looping scroll
function skipToContent() {
  main.value?.focus()
}

onMounted(() => {
  stopTelemetry = initVisitorTelemetry()
  initConsoleBridge()
  initMasterTicker()
  initProximityTilt()
})
onUnmounted(() => {
  stopTelemetry?.()
  destroyProximityTilt()
  destroyMasterTicker()
})
</script>

<template>
  <ParticleContinuumCanvas />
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
