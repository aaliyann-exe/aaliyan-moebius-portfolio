<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { scrollToAct, useContinuumState } from '@/composables/useMasterTicker'
import { computed } from 'vue'
import { ACTS } from '@/data/portfolio'

const state = useContinuumState()
const SUBTICKS = [0.25, 0.5, 0.75]

const actProgress = (i: number) => {
  const a = ACTS[i]
  return Math.min(1, Math.max(0, (state.scrollProgress - a.scrollStart) / (a.scrollEnd - a.scrollStart)))
}
const active = computed(() => ACTS[state.activeActIndex] ?? ACTS[0])
const readout = computed(() => Math.round(actProgress(state.activeActIndex) * 100).toString().padStart(3, '0'))
</script>

<template>
  <!-- pointer shortcut only; the navigation bar is the accessible route -->
  <!-- small screens get a top hairline so the rail never crosses body text -->
  <div class="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 md:hidden" aria-hidden="true">
    <div class="bar h-full" :style="{ transform: `scaleX(${state.scrollProgress})` }" />
  </div>
  <div class="pointer-events-none fixed inset-y-0 left-5 z-20 hidden w-px md:block lg:left-8" aria-hidden="true">
    <div class="absolute inset-0 bg-line" />
    <div class="trail absolute inset-0" :style="{ transform: `scaleY(${state.scrollProgress})` }" />
    <div class="absolute inset-0" :style="{ transform: `translateY(${state.scrollProgress * 100}%)` }">
      <span class="pulse" />
      <span class="head" />
    </div>
    <div
      v-for="(act, i) in ACTS"
      :key="`fill-${act.id}`"
      class="act-fill absolute left-0 w-px"
      :style="{ top: `${act.scrollStart * 100}%`, height: `${(act.scrollEnd - act.scrollStart) * 100}%`, transform: `scaleY(${actProgress(i)})` }"
    />
    <template v-for="act in ACTS" :key="`sub-${act.id}`">
      <span
        v-for="f in SUBTICKS"
        :key="f"
        class="subtick"
        :class="{ 'is-lit': state.scrollProgress >= act.scrollStart + (act.scrollEnd - act.scrollStart) * f }"
        :style="{ top: `${(act.scrollStart + (act.scrollEnd - act.scrollStart) * f) * 100}%` }"
      />
    </template>
    <span class="readout" :style="{ top: `${state.scrollProgress * 100}%` }">{{ active.roman }} {{ readout }}</span>
    <span class="converge" :class="{ 'is-on': state.scrollProgress > 0.88 }"><i /><i /></span>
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
.bar { background: var(--ds-accent); transform-origin: left; }

/* rings collapse into the foot of the rail, toward the singularity */
.converge { position: absolute; bottom: 14px; left: 0.5px; opacity: 0; transition: opacity 400ms var(--ease-out-quint); }
.converge.is-on { opacity: 1; }
.converge i {
  position: absolute;
  top: -9px;
  left: -9px;
  width: 18px;
  height: 18px;
  border: 1px solid var(--ds-accent);
  border-radius: 50%;
  scale: 0.45;
  box-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent);
}
.converge.is-on i { animation: converge 1.6s cubic-bezier(0.16, 1, 0.3, 1) infinite; }
.converge.is-on i + i { animation-delay: 0.8s; }
@keyframes converge {
  from { scale: 1.3; opacity: 0; }
  40% { opacity: 1; }
  to { scale: 0.15; opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .converge.is-on i { animation: none; }
}

.act-fill { background: var(--ds-accent); transform-origin: top; will-change: transform; }
.subtick {
  position: absolute;
  left: 0;
  width: 5px;
  height: 1px;
  background: var(--ds-text-muted);
  opacity: 0.35;
}
.subtick.is-lit { background: var(--ds-accent); opacity: 0.9; }
.readout {
  position: absolute;
  left: 14px;
  margin-top: 10px;
  font-size: 0.65rem;
  line-height: 1;
  letter-spacing: 0.08em;
  color: var(--ds-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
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
