<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import type { RewriteEntry } from '@/data/rewrites'

const props = defineProps<{ entry: RewriteEntry }>()

/** 0 = all first draft, 100 = all rewrite */
const split = ref(50)
const dragging = ref(false)
const id = useId()

const draftShare = computed(() => 100 - split.value)
const valueText = computed(() => `${draftShare.value}% first draft, ${split.value}% rewrite`)
const statusLabel = computed(() => (props.entry.status === 'shipped' ? 'Shipped' : 'Planned'))

function onKey(event: KeyboardEvent) {
  // native range covers arrows; add the bigger jumps people expect
  if (event.key === 'PageUp' || event.key === 'PageDown') {
    event.preventDefault()
    split.value = Math.min(100, Math.max(0, split.value + (event.key === 'PageUp' ? 10 : -10)))
  }
}
</script>

<template>
  <section class="scrubber" :class="{ dragging }" :aria-labelledby="`${id}-title`" :style="{ '--split': `${split}%` }">
    <header class="head">
      <h3 :id="`${id}-title`" class="title">First draft and rewrite</h3>
      <span class="meta data-text">{{ entry.aspect }} / {{ statusLabel }}</span>
    </header>

    <div class="stage">
      <div class="panel draft" :aria-hidden="split >= 100 ? 'true' : undefined">
        <span class="label data-text">{{ entry.draft.label }}</span>
        <p>{{ entry.draft.body }}</p>
      </div>
      <div class="panel rewrite" :aria-hidden="split <= 0 ? 'true' : undefined">
        <span class="label data-text">{{ entry.rewrite.label }}<template v-if="entry.status === 'planned'"> (planned)</template></span>
        <p>{{ entry.rewrite.body }}</p>
      </div>
      <span class="divider" aria-hidden="true"><i /></span>
      <input
        v-model.number="split"
        class="range"
        type="range"
        min="0"
        max="100"
        step="1"
        :aria-label="`Compare first draft and rewrite: ${entry.aspect}`"
        :aria-valuetext="valueText"
        @keydown="onKey"
        @pointerdown="dragging = true"
        @pointerup="dragging = false"
        @pointercancel="dragging = false"
        @blur="dragging = false"
      >
    </div>

    <div class="readout data-text" aria-hidden="true">
      <span>Draft <b>{{ draftShare }}%</b></span>
      <span>Rewrite <b>{{ split }}%</b></span>
    </div>
  </section>
</template>

<style scoped>
.scrubber { display: grid; gap: 0.75rem; padding: 1.25rem; border: 1px solid var(--ds-border, #18181E); border-radius: 6px; background: var(--ds-surface, #111115); color: var(--ds-text, #F3F1EC); }
.head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem 1rem; }
.title { margin: 0; font-size: 1.05rem; font-weight: 600; letter-spacing: -0.01em; }
.arrow { color: var(--ds-accent, #FF6A45); }
.meta, .label, .readout { font-size: 0.75rem; color: var(--ds-text-muted, #9A989E); font-variant-numeric: tabular-nums; }

.stage { position: relative; display: grid; min-height: 9rem; overflow: hidden; border-radius: 4px; background: var(--ds-surface, #08080A); touch-action: pan-y; }
.panel { grid-area: 1 / 1; display: grid; align-content: start; gap: 0.5rem; padding: 1rem 1.25rem; }
.panel p { margin: 0; max-width: 60ch; line-height: 1.55; text-wrap: pretty; }
.draft { color: var(--ds-text-muted, #9A989E); clip-path: inset(0 calc(100% - var(--split)) 0 0); }
.draft p { text-decoration: line-through; text-decoration-color: color-mix(in oklab, var(--ds-text-muted, #9A989E) 45%, transparent); }
.rewrite { background: var(--ds-surface-elevated, #18181E); clip-path: inset(0 0 0 var(--split)); }
.rewrite .label { color: var(--ds-particle-gold, #E5C07B); }

.divider { position: absolute; inset-block: 0; left: var(--split); width: 0; pointer-events: none; }
.divider::before { content: ''; position: absolute; inset-block: 0; left: -0.5px; width: 1px; background: var(--ds-accent, #FF6A45); }
.divider i { position: absolute; top: 50%; left: 0; width: 0.75rem; height: 1.75rem; translate: -50% -50%; border: 1px solid var(--ds-accent, #FF6A45); border-radius: 3px; background: var(--ds-surface, #08080A); transition: scale 160ms cubic-bezier(0.16, 1, 0.3, 1), background-color 160ms ease-out; }
.dragging .divider i, .stage:hover .divider i { scale: 1.12; }
.dragging .divider i { background: var(--ds-accent, #FF6A45); }

.range { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; }
.stage:has(.range:focus-visible) { outline: 2px solid var(--ds-accent, #FF6A45); outline-offset: 2px; }

.readout { display: flex; justify-content: space-between; }
.readout b { font-weight: 500; color: var(--ds-text, #F3F1EC); }

@media (prefers-reduced-motion: reduce) {
  .divider i { transition: none; }
  .dragging .divider i, .stage:hover .divider i { scale: 1; }
}
.scrubber:is(:hover, :focus-within) { border-color: var(--ds-accent); }
.stage:is(:hover, :focus-within) .panel { box-shadow: inset 0 2px var(--ds-accent); }
.stage:is(:hover, :focus-within) .rewrite { box-shadow: inset 0 2px var(--ds-particle-gold); }
.stage:is(:hover, :focus-within) .divider i { background: var(--ds-particle-gold); }
.readout span:hover b, .scrubber:focus-within .readout b, .head:hover .meta { color: var(--ds-particle-gold); }
@media (prefers-reduced-motion: no-preference) {
  .stage:has(.range:active) .divider i { scale: 0.97; }
}
</style>
