<script setup lang="ts">
import { computed } from 'vue'
import { scrollToAct, scrollToTop, setCursor, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
const act = computed(() => ACTS[state.activeActIndex] ?? ACTS[0])
const next = computed(() => ACTS[state.activeActIndex + 1])
const percent = computed(() => String(Math.min(99, Math.floor(state.scrollProgress * 100))).padStart(2, '0'))
const label = computed(() =>
  `${act.value?.label}, ${percent.value}% scrolled. ${next.value ? `Go to ${next.value.label}` : 'Return to start'}`,
)

function advance() {
  if (next.value) scrollToAct(next.value.id)
  else scrollToTop()
}
</script>

<template>
  <button
    type="button"
    class="ring tactile fixed right-3 bottom-3 z-40 flex max-sm:hidden items-center gap-3 p-1.5 lg:right-6 lg:bottom-6"
    :aria-label="label"
    @pointerenter="setCursor('pointer')"
    @pointerleave="setCursor('default')"
    @click="advance"
  >
    <span class="hidden pl-2 text-right leading-tight sm:block">
      <span class="data-text block text-muted">{{ act?.roman }}</span>
      <span class="block text-sm text-ink">{{ act?.label }}</span>
    </span>
    <span class="relative grid size-14 place-items-center">
      <svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="25" fill="none" stroke="var(--ds-border)" stroke-width="1.5" />
        <circle
          cx="28" cy="28" r="25" fill="none" stroke="var(--ds-accent)" stroke-width="1.5"
          pathLength="100" stroke-dasharray="100" :stroke-dashoffset="100 - state.scrollProgress * 100"
        />
        <!-- seam where the loop closes -->
        <circle
          v-if="state.isInfiniteEnabled"
          cx="53" cy="28" r="2.5"
          :fill="state.scrollProgress > 0.9 ? 'var(--ds-accent)' : 'var(--ds-text-muted)'"
        />
      </svg>
      <span class="data-text text-ink" aria-hidden="true">{{ percent }}%</span>
    </span>
  </button>
</template>

<style scoped>
.ring {
  background: color-mix(in srgb, var(--ds-surface) 78%, transparent);
  border: 1px solid var(--ds-border);
  border-radius: 2px;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
</style>
