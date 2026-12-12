<script setup lang="ts">
import type { Component } from 'vue'
import { motion } from 'motion-v'
import type { Volume } from '../../data/portfolio'
import RoadmapSpecimen from './specimens/RoadmapSpecimen.vue'
import CrochetSpecimen from './specimens/CrochetSpecimen.vue'
import ThisSiteSpecimen from './specimens/ThisSiteSpecimen.vue'
import RuggedyannSpecimen from './specimens/RuggedyannSpecimen.vue'
import AlluringRugsSpecimen from './specimens/AlluringRugsSpecimen.vue'
import WorldLifeSpecimen from './specimens/WorldLifeSpecimen.vue'

defineProps<{ volume: Volume }>()

const specimens: Record<Volume['number'], Component> = {
  '01': RoadmapSpecimen,
  '02': CrochetSpecimen,
  '03': ThisSiteSpecimen,
  '04': RuggedyannSpecimen,
  '05': AlluringRugsSpecimen,
  '06': WorldLifeSpecimen,
}
</script>

<template>
  <div class="lens" role="region" :aria-label="`Interactive specimen for ${volume.title}`">
    <p class="caption">Interactive Specimen · VOL. {{ volume.number }}</p>
    <KeepAlive>
      <motion.div
        :key="volume.number"
        :initial="{ opacity: 0, y: 8 }"
        :animate="{ opacity: 1, y: 0 }"
        :transition="{ type: 'spring', stiffness: 320, damping: 32 }"
      >
        <component :is="specimens[volume.number]" />
      </motion.div>
    </KeepAlive>
  </div>
</template>

<style scoped>
.lens { padding: 1rem; border: 1px solid var(--ds-text-muted); background: var(--ds-surface-raised); color: var(--ds-text); }
.caption { margin-bottom: 0.75rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--ds-border); font-family: var(--font-mono); font-size: 0.78rem; font-variant-numeric: tabular-nums; color: var(--ds-text-muted); }

/* Shared specimen controls */
.lens :deep(.sp-row) { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.75rem 0; }
.lens :deep(.sp-btn) { min-height: 2.75rem; padding: 0.375rem 0.75rem; border: 1px solid var(--ds-text-muted); border-radius: var(--radius-control, 2px); background: var(--ds-surface-raised); color: var(--ds-text); text-align: left; cursor: pointer; transition: transform 160ms var(--ease-press), background-color 160ms var(--ease-press); }
.lens :deep(.sp-btn:active) { transform: scale(0.97); }
.lens :deep(.sp-btn[aria-pressed="true"]), .lens :deep(.sp-btn[data-state="active"]) { background: var(--ds-text); border-color: var(--ds-text); color: var(--ds-surface); }
.lens :deep(.sp-btn:disabled) { opacity: 0.45; cursor: default; }
.lens :deep(.sp-note) { font-size: 0.875rem; line-height: 1.5; color: var(--ds-text-muted); }
.lens :deep(.sp-field) { display: grid; gap: 0.25rem; min-width: 0; font-weight: 600; }
.lens :deep(.sp-input) { width: 100%; min-width: 0; min-height: 2.75rem; padding: 0.5rem 0.75rem; border: 1px solid var(--ds-text-muted); border-radius: var(--radius-control, 2px); background: var(--ds-surface); color: var(--ds-text); font-weight: 400; }
@media (prefers-reduced-motion: reduce) {
  .lens :deep(.sp-btn) { transition: none; }
}
</style>
