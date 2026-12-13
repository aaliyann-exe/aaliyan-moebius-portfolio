<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import AboutAndTrajectory from '@/components/craft/AboutAndTrajectory.vue'
import EmployerContactPortal from '@/components/craft/EmployerContactPortal.vue'
import InteractiveCraftLab from '@/components/craft/InteractiveCraftLab.vue'
import SeamlessWarpBridge from '@/components/craft/SeamlessWarpBridge.vue'
import HeroStage from '@/components/hero/HeroStage.vue'
import LoopProgressRing from '@/components/hero/LoopProgressRing.vue'
import MagneticCursor from '@/components/hero/MagneticCursor.vue'
import NavigationBar from '@/components/hero/NavigationBar.vue'
import PhilosophyStatement from '@/components/hero/PhilosophyStatement.vue'
import SignalSpine from '@/components/hero/SignalSpine.vue'
import ParticleContinuumCanvas from '@/components/webgl/ParticleContinuumCanvas.vue'
import ClientArchitectureTrack from '@/components/work/ClientArchitectureTrack.vue'
import FlagshipShowcasePinned from '@/components/work/FlagshipShowcasePinned.vue'
import { destroyMasterTicker, initMasterTicker, useContinuumState } from '@/composables/useMasterTicker'

const state = useContinuumState()
const main = ref<HTMLElement | null>(null)

// focus without a hash jump, which would fight the looping scroll
function skipToContent() {
  main.value?.focus()
}

onMounted(initMasterTicker)
onUnmounted(destroyMasterTicker)
</script>

<template>
  <ParticleContinuumCanvas />
  <SignalSpine />
  <a href="#main-content" class="skip-link" @click.prevent="skipToContent">Skip to content</a>
  <NavigationBar />
  <LoopProgressRing />
  <MagneticCursor />
  <main id="main-content" ref="main" tabindex="-1" class="relative z-10">
    <HeroStage />
    <PhilosophyStatement />
    <FlagshipShowcasePinned />
    <ClientArchitectureTrack />
    <InteractiveCraftLab />
    <AboutAndTrajectory />
    <EmployerContactPortal />
    <SeamlessWarpBridge />
  </main>
  <div v-if="state.isInfiniteEnabled" data-loop-clone aria-hidden="true" inert class="relative z-10 h-dvh overflow-hidden">
    <HeroStage is-loop-clone />
  </div>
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
