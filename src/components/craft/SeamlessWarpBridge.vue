<script setup lang="ts">
import { useContinuumState } from '@/composables/useMasterTicker'
import './craft.css'

const state = useContinuumState()
</script>

<template>
  <div class="relative z-10 flex flex-col items-center justify-center" style="min-height: 100dvh">
    <span class="spine spine--top" aria-hidden="true" />
    <div class="grid justify-items-center gap-4 px-4 py-8 text-center">
      <template v-if="state.isInfiniteEnabled">
        <p class="data-text m-0 text-muted">SCROLL 0.96 -&gt; 0.00 · LOOP CONTINUUM</p>
        <p class="m-0 max-w-[28ch] font-display text-2xl">Keep scrolling — the continuum loops seamlessly back to the opening stage.</p>
      </template>
      <button type="button" class="cx-btn" @click="state.scrollToTop()">Jump to opening ↑</button>
    </div>
    <span class="spine spine--bottom" aria-hidden="true" />
  </div>
</template>

<style scoped>
.spine { width: 1px; height: 30dvh; }
.spine--top { background: linear-gradient(to bottom, transparent, var(--ds-accent)); }
.spine--bottom { background: linear-gradient(to bottom, var(--ds-accent), transparent); }
</style>
