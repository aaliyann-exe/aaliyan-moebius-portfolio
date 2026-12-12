<script setup lang="ts">
import { computed, ref } from 'vue'

const shapes = ['Rectangle', 'Round', 'Runner'] as const
type Shape = (typeof shapes)[number]
// Demo limits and rate: not Alluring Rugs pricing.
const RATE = 0.05
const MIN = 12
const MAX = 240

const shape = ref<Shape>('Rectangle')
const width = ref<number | string>(60)
const length = ref<number | string>(96)

const valid = (v: number | string): v is number => typeof v === 'number' && v >= MIN && v <= MAX
const round = computed(() => shape.value === 'Round')
const area = computed(() => {
  const w = width.value
  const l = length.value
  if (!valid(w)) return null
  if (round.value) return Math.PI * (w / 2) ** 2
  return valid(l) ? w * l : null
})

function pick(next: Shape): void {
  shape.value = next
  if (next === 'Runner') [width.value, length.value] = [30, 120]
  else if (next === 'Rectangle') [width.value, length.value] = [60, 96]
  else width.value = 72
}

const preview = computed(() => {
  const w = valid(width.value) ? width.value : MIN
  const l = round.value ? w : valid(length.value) ? length.value : MIN
  const scale = 100 / Math.max(w, l)
  return { width: `${w * scale}%`, height: `${l * scale}%`, borderRadius: round.value ? '50%' : '0' }
})
</script>

<template>
  <div>
    <div class="sp-row" role="group" aria-label="Rug shape">
      <button v-for="s in shapes" :key="s" type="button" class="sp-btn" :aria-pressed="shape === s" @click="pick(s)">{{ s }}</button>
    </div>
    <div class="fields">
      <label class="sp-field">
        {{ round ? 'Diameter' : 'Width' }} (inches)
        <input v-model.number="width" class="sp-input" type="number" inputmode="numeric" :min="MIN" :max="MAX" step="1">
        <input v-model.number="width" class="range" type="range" :min="MIN" :max="MAX" :aria-label="`${round ? 'Diameter' : 'Width'} slider, inches`">
      </label>
      <label v-if="!round" class="sp-field">
        Length (inches)
        <input v-model.number="length" class="sp-input" type="number" inputmode="numeric" :min="MIN" :max="MAX" step="1">
        <input v-model.number="length" class="range" type="range" :min="MIN" :max="MAX" aria-label="Length slider, inches">
      </label>
    </div>
    <div class="floor" aria-hidden="true"><div class="rug" :style="preview" /></div>
    <output class="price" aria-live="polite">
      <template v-if="area !== null">Illustrative estimate: {{ (area * RATE).toFixed(2) }} demo units</template>
      <template v-else>Enter a size from {{ MIN }} to {{ MAX }} inches.</template>
    </output>
    <p class="sp-note">Interactive Specimen: a made-up rate of {{ RATE }} per square inch, not the store's price.</p>
  </div>
</template>

<style scoped>
.fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 1rem; font-variant-numeric: tabular-nums; }
.range { width: 100%; min-height: 2rem; accent-color: var(--ds-accent); }
.floor { display: grid; place-items: center; width: 10rem; height: 10rem; margin: 0.75rem auto; }
.rug { border: 4px double var(--ds-on-accent); outline: 1px solid var(--ds-text-muted); background: var(--ds-accent); }
.price { display: block; font-family: var(--font-mono); font-size: 1.125rem; font-variant-numeric: tabular-nums; margin-bottom: 0.25rem; }
</style>
