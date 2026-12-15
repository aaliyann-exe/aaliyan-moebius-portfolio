<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, reactive } from 'vue'

const groups = [
  { key: 'brand', label: 'Brand', options: ['Calvin Klein', 'DKNY', 'Nourison'] },
  { key: 'size', label: 'Size', options: ['5 x 8 ft', '8 x 10 ft', '9 x 12 ft', 'Runner'] },
  { key: 'weave', label: 'Material / weave', options: ['Wool, hand-tufted', 'Polypropylene, power-loomed', 'Viscose blend, loomed'] },
] as const

type Key = (typeof groups)[number]['key']
const picked = reactive<Record<Key, string>>({ brand: '', size: '', weave: '' })

const axis = (key: Key) => {
  const group = groups.find((g) => g.key === key)!
  return picked[key] ? [picked[key]] : [...group.options]
}
const total = computed(() => axis('brand').length * axis('size').length * axis('weave').length)
const code = (s: string) => s.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase()
const row = computed(() => {
  const [brand, size, weave] = [axis('brand')[0], axis('size')[0], axis('weave')[0]]
  return [
    ['sku', `DEMO-${code(brand)}-${code(size)}-${code(weave)}`],
    ['type', 'variation'],
    ['brand', brand],
    ['size', size],
    ['material', weave],
  ]
})
const toggle = (key: Key, value: string) => { picked[key] = picked[key] === value ? '' : value }
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Filter the variations" :radius="120" class="box-title" />
    <fieldset v-for="g in groups" :key="g.key">
      <legend>{{ g.label }}</legend>
      <div class="chips">
        <button v-for="o in g.options" :key="o" type="button" class="chip interactive-chip" data-proximity :aria-pressed="picked[g.key] === o" @click="toggle(g.key, o)">{{ o }}</button>
      </div>
    </fieldset>
    <p class="count" aria-live="polite"><strong class="tabular-nums">{{ total }}</strong> {{ total === 1 ? 'variation' : 'variations' }} in this filter</p>
    <div class="scroll proximity-card" data-proximity tabindex="0" role="region" aria-label="Sample export row">
      <table class="data-text">
        <thead><tr><th v-for="[k] in row" :key="k" scope="col">{{ k }}</th></tr></thead>
        <tbody><tr><td v-for="[k, v] in row" :key="k">{{ v }}</td></tr></tbody>
      </table>
    </div>
    <p class="note">Interactive UI demo of the variable-product and export work. Demo values, not the live catalogue.</p>
  </div>
</template>

<style scoped>
.box { display: grid; gap: 1rem; min-width: 0; }
.count { margin: 0; }
.count strong { color: var(--ds-accent); font-family: var(--ds-font-display); font-size: 2.5rem; }
.scroll { overflow-x: auto; min-width: 0; }
table { width: 100%; border-collapse: collapse; white-space: nowrap; text-align: left; }
th, td { padding: 0.5rem 0.75rem; }
th { color: var(--ds-text-muted); font-weight: 400; border-bottom: 1px solid var(--ds-border); }
.count:hover strong { color: var(--ds-particle-gold); }
tr:hover, .scroll:focus-visible tr { background-color: var(--ds-surface-interactive); }
:is(th, td):hover { color: var(--ds-particle-gold); box-shadow: inset 0 -2px var(--ds-accent); }
</style>
