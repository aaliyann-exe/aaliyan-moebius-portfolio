<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
</script>

<template>
  <!-- pointer shortcut only; the navigation bar is the accessible route -->
  <div class="pointer-events-none fixed inset-y-0 left-2.5 z-20 w-px md:left-5 lg:left-8" aria-hidden="true">
    <div class="absolute inset-0 bg-line" />
    <div class="trail absolute inset-0" :style="{ transform: `scaleY(${state.scrollProgress})` }" />
    <div class="absolute inset-0" :style="{ transform: `translateY(${state.scrollProgress * 100}%)` }">
      <span class="pulse" />
      <span class="head" />
    </div>
    <button
      v-for="(act, i) in ACTS"
      :key="act.id"
      type="button"
      tabindex="-1"
      class="stop"
      :class="{ 'is-lit': state.scrollProgress >= act.scrollStart - 0.001, 'is-active': state.activeActIndex === i }"
      :style="{ top: `calc(${act.scrollStart * 100}% + ${act.scrollStart ? 0 : 8}px)` }"
      @click="scrollToAct(act.id)"
    >
      <span class="tick" />
      <span class="tip proximity-card" data-proximity>
        <RippleHeading tag="span" :text="act.label" :radius="80" />
      </span>
    </button>
  </div>
</template>

<style scoped>
.trail { background: color-mix(in srgb, var(--ds-accent) 45%, transparent); transform-origin: top; }

.stop {
  position: absolute;
  left: -10px;
  width: 21px;
  height: 20px;
  margin-top: -10px;
  pointer-events: auto;
}
.tick {
  position: absolute;
  top: 10px;
  left: 6px;
  width: 9px;
  height: 1px;
  background: var(--ds-text-muted);
  opacity: 0.45;
  transition: opacity 240ms var(--ease-out-quint), scale 240ms var(--ease-out-quint);
}
.is-lit .tick { background: var(--ds-accent); opacity: 1; scale: 1.6 1; }
.is-active .tick { height: 2px; }
.stop:hover .tick { opacity: 1; scale: 2.4 2; }

.tip {
  position: absolute;
  top: -5px;
  left: 26px;
  padding: 0.25rem 0.6rem;
  white-space: nowrap;
  border-radius: 2px;
  background: var(--ds-surface-elevated);
  font-size: 0.85rem;
  color: var(--ds-text);
  opacity: 0;
  translate: -6px 0;
  pointer-events: none;
  transition: opacity 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint);
}
.stop:hover .tip { opacity: 1; translate: 0 0; }
/* .proximity-card sets position: relative */
.tip.proximity-card { position: absolute; }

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
