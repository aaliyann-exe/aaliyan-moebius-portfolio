<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, ref, useId } from 'vue'

/** block = [label, column span of 6, height in rem] */
type Block = [string, number, number]
const pages: { name: string; path: string; blocks: Block[] }[] = [
  { name: 'Home', path: '/', blocks: [['Header', 6, 2], ['Introduction', 4, 7], ['Admissions link', 2, 7], ['Programs overview', 6, 4], ['Community', 6, 3]] },
  { name: 'Open House', path: '/open-house', blocks: [['Header', 6, 2], ['Event details', 3, 7], ['Visit form', 3, 7], ['What to expect', 6, 4]] },
  { name: 'Programs', path: '/programs', blocks: [['Header', 6, 2], ['Program index', 2, 11], ['Program detail', 4, 11], ['Admissions link', 6, 3]] },
  { name: 'Contact', path: '/contact', blocks: [['Header', 6, 2], ['Enquiry form', 4, 10], ['Address and hours', 2, 10], ['Map', 6, 4]] },
  { name: 'Extracurricular Activities', path: '/extracurricular', blocks: [['Header', 6, 2], ['Introduction', 6, 3], ['Activity', 4, 5], ['Activity', 2, 5], ['Activity', 2, 5], ['Activity', 4, 5]] },
]

const id = useId()
const active = ref(0)
const page = computed(() => pages[active.value])
const tabs = ref<HTMLButtonElement[]>([])

function onKey(event: KeyboardEvent) {
  const last = pages.length - 1
  const next = ({
    ArrowRight: active.value === last ? 0 : active.value + 1,
    ArrowLeft: active.value === 0 ? last : active.value - 1,
    Home: 0,
    End: last,
  } as Record<string, number>)[event.key]
  if (next === undefined) return
  event.preventDefault()
  active.value = next
  tabs.value[active.value]?.focus()
}
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Walk the pages I built" :radius="120" class="box-title" />
    <div class="chips" role="tablist" aria-label="Pages built" @keydown="onKey">
      <button
        v-for="(p, i) in pages"
        :id="`${id}-tab-${i}`"
        :key="p.path"
        ref="tabs"
        type="button"
        role="tab"
        class="chip interactive-chip"
        data-proximity
        :aria-selected="i === active"
        :aria-controls="`${id}-panel`"
        :tabindex="i === active ? 0 : -1"
        @click="active = i"
      >{{ p.name }}</button>
    </div>
    <div :id="`${id}-panel`" role="tabpanel" :aria-labelledby="`${id}-tab-${active}`" class="frame proximity-card" data-proximity>
      <p class="data-text route">{{ page.path }}</p>
      <div :key="page.path" class="blueprint">
        <div v-for="([label, span, rows], i) in page.blocks" :key="i" class="block data-text interactive-chip" :style="{ gridColumn: `span ${span}`, minHeight: `${rows}rem`, '--i': i }">{{ label }}</div>
      </div>
    </div>
    <p class="note">Simplified layout sketches and route names, not copies of the live pages.</p>
  </div>
</template>

<style scoped>
.box { display: grid; gap: 0.9rem; min-width: 0; }
.frame { background: var(--ds-surface); padding: 0.75rem; }
.route { margin: 0 0 0.75rem; color: var(--ds-text-muted); }
.blueprint { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.5rem; min-height: 22rem; align-content: start; }
.block { border: 1px dashed var(--ds-text-muted); padding: 0.4rem 0.5rem; overflow-wrap: anywhere; animation: rise 420ms var(--ease-out-quint) calc(var(--i) * 45ms) both; }
@media (prefers-reduced-motion: reduce) { .block { animation: none; } }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } }
.block:hover { border-color: var(--ds-accent); background-color: var(--ds-surface-interactive); color: var(--ds-particle-gold); }
.frame:hover .route { color: var(--ds-particle-gold); }
</style>
