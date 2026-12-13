<script setup lang="ts">
import type { PersonalWorld } from '@/data/portfolio'
defineProps<{ id: PersonalWorld['id']; active?: boolean }>()
</script>

<template>
  <svg class="emblem" :class="{ 'is-active': active }" viewBox="0 0 200 150" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="id === 'coffee'">
      <path d="M58 40h84l-30 40H88ZM88 80h24M70 92h60v26a22 22 0 0 1-22 22H92a22 22 0 0 1-22-22ZM130 100h6a12 12 0 0 1 0 24h-8" />
      <path class="gold flow" d="M100 80v26" />
      <path class="accent flow" d="M80 32c-8-8 8-14 0-24M100 30c-8-8 8-14 0-24M120 32c-8-8 8-14 0-24" />
    </template>
    <template v-else-if="id === 'minecraft'">
      <path d="m100 20 52 28v56l-52 28-52-28V48Z" /><path d="m48 48 52 28 52-28M100 76v56" />
      <path class="muted" d="m74 34 52 28v56M126 34 74 62v56M48 76l52 28 52-28" />
      <path class="accent" d="m74 34 26-14 26 14-26 14Z" />
    </template>
    <template v-else-if="id === 'blender'">
      <ellipse cx="100" cy="82" rx="70" ry="34" /><ellipse cx="100" cy="76" rx="26" ry="11" />
      <path class="muted" d="M30 82c0 16 18 26 36 20M170 82c0 16-18 26-36 20M74 76c-10 14-12 34-8 39M126 76c10 14 12 34 8 39M100 48v17M100 87v29M100 76 40 128" />
      <path class="accent" d="M100 76h82m-8-5 8 5-8 5" />
      <path class="gold" d="M100 76V10m-5 8 5-8 5 8" />
    </template>
    <template v-else-if="id === 'anime'">
      <path d="M22 28h156v94H22Z" /><path class="muted" d="M34 16h132M34 134h132" />
      <circle class="accent" cx="132" cy="64" r="20" />
      <path d="m22 122 44-46 26 28 22-20 40 38" />
      <path class="gold" d="M36 40h22M36 50h12M150 36l14-8M156 48l18-4" />
    </template>
    <template v-else-if="id === 'perfumes'">
      <path d="M42 62h46v66a8 8 0 0 1-8 8H50a8 8 0 0 1-8-8ZM55 62V48h20v14M50 34h30v14H50Z" />
      <path class="gold" d="M42 96h46" />
      <path class="accent" d="m146 24 40 108h-80Z" /><path class="muted" d="M133 60h26M119 96h54" />
      <path class="gold flow" d="M84 40c10-8 14 6 24-4M86 50c10 2 14 8 22 6" />
    </template>
    <template v-else>
      <g class="disc"><circle cx="78" cy="75" r="58" /><circle class="muted" cx="78" cy="75" r="44" /><circle class="muted" cx="78" cy="75" r="31" /><circle class="accent" cx="78" cy="75" r="16" /><path class="gold" d="M78 27a48 48 0 0 1 48 48M78 66v4" /></g>
      <path d="M150 62v26M160 48v54M170 66v18M180 56v38M190 70v10" />
    </template>
  </svg>
</template>

<style scoped>
.emblem { width: 100%; height: 100%; color: var(--ds-text); }
.accent { stroke: var(--ds-accent); }
.gold { stroke: var(--ds-particle-gold); }
.muted { stroke: var(--ds-text-muted); stroke-opacity: 0.55; }
.disc { transform-origin: 78px 75px; }
.is-active .disc { animation: spin 4s linear infinite; }
.is-active .flow { stroke-dasharray: 14 6; animation: flow 900ms linear infinite; }
@keyframes spin { to { rotate: 360deg; } }
@keyframes flow { to { stroke-dashoffset: 20; } }
@media (prefers-reduced-motion: reduce) {
  .is-active .disc, .is-active .flow { animation: none; }
}
</style>
