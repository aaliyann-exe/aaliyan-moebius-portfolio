<script setup lang="ts">
import { useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
</script>

<template>
  <div class="pointer-events-none fixed inset-y-0 left-5 z-20 w-px lg:left-8" aria-hidden="true">
    <div class="absolute inset-0 bg-line" />
    <div class="trail absolute inset-0" :style="{ transform: `scaleY(${state.scrollProgress})` }" />
    <span
      v-for="act in ACTS"
      :key="act.id"
      class="tick"
      :class="{ 'is-lit': state.scrollProgress >= act.scrollStart - 0.001 }"
      :style="{ top: `calc(${act.scrollStart * 100}% + ${act.scrollStart ? 0 : 8}px)` }"
    />
    <div class="absolute inset-0" :style="{ transform: `translateY(${state.scrollProgress * 100}%)` }">
      <span class="pulse" />
      <span class="head" />
    </div>
  </div>
</template>

<style scoped>
.trail { background: color-mix(in srgb, var(--ds-accent) 45%, transparent); transform-origin: top; }

.tick {
  position: absolute;
  left: -4px;
  width: 9px;
  height: 1px;
  background: var(--ds-text-muted);
  opacity: 0.45;
  transition: opacity 240ms var(--ease-out-quint), transform 240ms var(--ease-out-quint);
}
.tick.is-lit { background: var(--ds-accent); opacity: 1; transform: scaleX(1.6); }

.pulse {
  position: absolute;
  top: -96px;
  left: 0;
  width: 1px;
  height: 96px;
  background: linear-gradient(transparent, var(--ds-accent));
}
.head {
  position: absolute;
  top: -3px;
  left: -2.5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ds-accent);
  box-shadow: 0 0 12px 3px color-mix(in srgb, var(--ds-accent) 55%, transparent);
}
</style>
