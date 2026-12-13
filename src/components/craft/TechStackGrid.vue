<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { SKILLS, TECH_STACK, type TechCategory, type TechItem } from '@/data/portfolio'
import TechIcon from './TechIcon.vue'
import './craft.css'

const FILTERS: readonly ('All' | TechCategory)[] = ['All', 'Writing', 'Building', '3D & Motion', 'Client & QA', 'Shipping']
const filter = ref<(typeof FILTERS)[number]>('All')
const shown = computed(() => TECH_STACK.filter((t) => filter.value === 'All' || t.category === filter.value))

const selected = ref<TechItem>(TECH_STACK[0])
function choose(next: (typeof FILTERS)[number]) {
  filter.value = next
  if (!shown.value.includes(selected.value)) selected.value = shown.value[0]
}

const warm = (category: TechCategory) => category === '3D & Motion' || category === 'Client & QA'

const grid = ref<HTMLElement | null>(null)
const entered = ref(false)
let observer: IntersectionObserver | null = null
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    entered.value = true
    observer?.disconnect()
  }, { rootMargin: '0px 0px -10% 0px' })
  if (grid.value) observer.observe(grid.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <section id="stack" data-act="stack" class="relative z-10" style="min-height: 150dvh" aria-labelledby="stack-title">
    <div class="cx-shell grid gap-8">
      <header class="grid gap-6">
        <RippleHeading id="stack-title" tag="h2" text="Tools & Stack" :radius="180" class="cx-title" />
        <div class="flex flex-wrap gap-2" role="group" aria-label="Filter tools by category">
          <button
            v-for="f in FILTERS" :key="f" type="button" class="cx-btn interactive-chip" data-proximity
            :aria-pressed="filter === f" @click="choose(f)"
          >{{ f }}</button>
        </div>
      </header>

      <ul ref="grid" class="tiles m-0 list-none p-0" :class="{ 'is-in': entered }">
        <li v-for="(t, i) in shown" :key="t.id" class="slot" :style="{ '--i': i }">
          <button
            type="button" class="tile proximity-card" :class="{ 'tile--warm': warm(t.category) }"
            data-proximity data-tilt="10" :aria-pressed="selected.id === t.id" aria-controls="stack-detail"
            @click="selected = t"
          >
            <TechIcon :name="t.icon" />
            <span class="font-display text-lg leading-tight">{{ t.name }}</span>
            <span class="data-text text-muted">{{ t.skillLevel ?? t.category }}</span>
          </button>
        </li>
      </ul>

      <div id="stack-detail" class="ribbon" aria-live="polite">
        <div>
          <h3 class="m-0 font-display text-2xl">{{ selected.name }}</h3>
          <p class="data-text m-0 text-muted">{{ selected.category }}</p>
        </div>
        <p class="data-text m-0" :class="selected.skillLevel ? 'text-accent' : 'text-muted'">{{ selected.skillLevel ?? 'not self-rated' }}</p>
        <p class="m-0">{{ selected.skillNote ?? 'In the stack, with no self-rating or note listed for it.' }}</p>
      </div>

      <details>
        <summary class="cx-btn tactile">All six skill notes, in my words</summary>
        <dl class="m-0 mt-4">
          <div v-for="s in SKILLS" :key="s.name" class="note">
            <dt class="font-display text-xl">{{ s.name }}</dt>
            <dd class="data-text m-0 text-accent">{{ s.level }}</dd>
            <dd class="m-0 max-w-[62ch]">{{ s.note }}</dd>
          </div>
        </dl>
      </details>
    </div>
  </section>
</template>

<style scoped>
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: 0.75rem; }
.slot { display: grid; }
.tile {
  display: grid; justify-items: start; align-content: space-between; gap: 0.6rem;
  min-height: 9rem; padding: 1rem; border-radius: 0.5rem;
  background: var(--ds-surface-elevated); color: var(--ds-text); font: inherit; text-align: left; cursor: pointer;
}
.tile :deep(svg) { transition: color 200ms var(--ease-out-quint), translate 200ms var(--ease-out-quint); }
.tile:hover :deep(svg), .tile:focus-visible :deep(svg), .tile[aria-pressed='true'] :deep(svg) { color: var(--ds-accent); translate: 0 -2px; }
.tile--warm:hover :deep(svg), .tile--warm:focus-visible :deep(svg), .tile--warm[aria-pressed='true'] :deep(svg) { color: var(--ds-particle-gold); }
.tile[aria-pressed='true'] { background: var(--ds-surface-interactive); border-color: var(--ds-accent); }
.ribbon { display: grid; gap: 0.75rem 2rem; align-items: start; padding-block: 1.25rem; border-block: 1px solid var(--ds-border); }
.note { display: grid; gap: 0.25rem 1.5rem; padding-block: 0.9rem; border-top: 1px solid var(--ds-border); }
@media (min-width: 768px) {
  .ribbon { grid-template-columns: 12rem 9rem 1fr; }
  .note { grid-template-columns: 12rem 9rem 1fr; align-items: baseline; }
}
summary { list-style: none; }
summary::-webkit-details-marker { display: none; }

@media (prefers-reduced-motion: no-preference) {
  .slot {
    opacity: 0; translate: 0 2.5rem; rotate: x -18deg;
    transition:
      opacity 500ms var(--ease-out-quint) calc(var(--i) * 40ms),
      translate 700ms var(--ease-out-expo) calc(var(--i) * 40ms),
      rotate 700ms var(--ease-out-expo) calc(var(--i) * 40ms);
  }
  .is-in .slot { opacity: 1; translate: 0 0; rotate: x 0deg; }
}
</style>
