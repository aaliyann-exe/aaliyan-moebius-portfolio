<script setup lang="ts">
import { computed, ref } from 'vue'

// Back to front, as in the site's hero z-order.
const planes = [
  { name: 'Paper plate', note: 'The back sheet.' },
  { name: 'WebGL canvas', note: 'Scene layer that can be taken away without losing any words.' },
  { name: 'Display headline', note: 'Real text: select it, search it, translate it.' },
  { name: 'Portrait cutout', note: 'Sits in front of the headline.' },
  { name: 'Press plinth', note: 'Front plane, covering the cutout’s bottom edge.' },
] as const
const spread = ref(true)
const inspected = ref(2)
const plane = computed(() => planes[inspected.value]!)
</script>

<template>
  <div>
    <div class="sp-row">
      <button type="button" class="sp-btn" :aria-pressed="spread" @click="spread = !spread">Spread layers</button>
    </div>
    <div class="stack" aria-hidden="true">
      <div
        v-for="(p, i) in planes"
        :key="p.name"
        class="plane"
        :class="{ on: inspected === i }"
        :style="{ transform: `translate(${(i - 2) * (spread ? 9 : 1)}%, ${(2 - i) * (spread ? 1.75 : 0.25)}rem)`, zIndex: i }"
        @click="inspected = i"
      >
        <span>Z{{ i + 1 }} · {{ p.name }}</span>
      </div>
    </div>
    <div class="sp-row" role="group" aria-label="Inspect a plane, back to front">
      <button v-for="(p, i) in planes" :key="p.name" type="button" class="sp-btn" :aria-pressed="inspected === i" @click="inspected = i">Z{{ i + 1 }} {{ p.name }}</button>
    </div>
    <p aria-live="polite"><strong>{{ plane.name }}.</strong> {{ plane.note }}</p>
  </div>
</template>

<style scoped>
.stack { position: relative; height: 15rem; overflow: hidden; }
.plane { position: absolute; top: 5.5rem; left: 25%; width: 50%; height: 4rem; padding: 0.25rem 0.5rem; border: 1px solid var(--ds-text-muted); background: var(--ds-surface); font-family: var(--font-mono); font-size: 0.7rem; cursor: pointer; transition: transform 240ms var(--ease-press); }
.plane.on { border: 2px solid var(--ds-accent); }
@media (prefers-reduced-motion: reduce) { .plane { transition: none; } }
</style>
