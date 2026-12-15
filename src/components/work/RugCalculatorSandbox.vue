<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, reactive, ref, useId } from 'vue'

type Shape = 'Rectangle' | 'Runner' | 'Round' | 'Square'
type Side = 'width' | 'length'

const shapes: Shape[] = ['Rectangle', 'Runner', 'Round', 'Square']
/** illustrative demo rates, not the client's */
const RATE: Record<Shape, number> = { Rectangle: 9, Runner: 10, Round: 11, Square: 9.5 }
const EDGE_RATE = 1.5
const MIN = 12
const MAX = 240

const id = useId()
const shape = ref<Shape>('Rectangle')
const inches = reactive<Record<Side, number>>({ width: 60, length: 96 })

const single = computed(() => shape.value === 'Round' || shape.value === 'Square')
const fields = computed<{ key: Side; label: string }[]>(() =>
  single.value
    ? [{ key: 'width', label: shape.value === 'Round' ? 'Diameter' : 'Side' }]
    : [{ key: 'width', label: 'Width' }, { key: 'length', label: 'Length' }],
)

const clamp = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n)))
// while typing, accept only in-range values so partial input is not overwritten
function type(key: Side, event: Event) {
  const n = Number((event.target as HTMLInputElement).value)
  if (n >= MIN && n <= MAX) inches[key] = Math.round(n)
}
function commit(key: Side, event: Event) {
  const input = event.target as HTMLInputElement
  const n = Number(input.value)
  if (input.value !== '' && Number.isFinite(n)) inches[key] = clamp(n)
  input.value = String(inches[key])
}

const dims = computed(() => {
  const w = inches.width
  const l = single.value ? w : inches.length
  const round = shape.value === 'Round'
  const area = (round ? Math.PI * (w / 2) ** 2 : w * l) / 144
  const perimeter = (round ? Math.PI * w : 2 * (w + l)) / 12
  return { w, l, area, perimeter, price: area * RATE[shape.value] + perimeter * EDGE_RATE }
})

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const feet = (n: number) => `${Math.floor(n / 12)} ft ${n % 12} in`
const preview = computed(() => ({
  width: `${(dims.value.w / MAX) * 100}%`,
  height: `${(dims.value.l / MAX) * 100}%`,
  borderRadius: shape.value === 'Round' ? '50%' : '0',
}))
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Size a rug to the inch" :radius="120" class="box-title full" />
    <div class="controls">
      <fieldset>
        <legend>Shape</legend>
        <div class="chips">
          <button v-for="s in shapes" :key="s" type="button" class="chip interactive-chip" data-proximity :aria-pressed="s === shape" @click="shape = s">{{ s }}</button>
        </div>
      </fieldset>
      <div v-for="f in fields" :key="f.key" class="dim">
        <label class="label" :for="`${id}-${f.key}`">{{ f.label }} in inches ({{ feet(inches[f.key]) }})</label>
        <input :id="`${id}-${f.key}`" class="field tabular-nums" data-proximity type="number" inputmode="numeric" :min="MIN" :max="MAX" step="1" :value="inches[f.key]" @input="type(f.key, $event)" @change="commit(f.key, $event)" />
        <input type="range" :min="MIN" :max="MAX" step="1" :value="inches[f.key]" :aria-label="`${f.label} slider, inches`" @input="type(f.key, $event)" />
      </div>
    </div>
    <div class="result proximity-card" data-proximity>
      <div class="floor" aria-hidden="true"><div class="rug" :style="preview" /></div>
      <dl class="tabular-nums">
        <div><dt>Area</dt><dd>{{ dims.area.toFixed(2) }} sq ft</dd></div>
        <div><dt>Perimeter</dt><dd>{{ dims.perimeter.toFixed(2) }} ft</dd></div>
        <div class="total"><dt>Estimated total</dt><dd>{{ money.format(dims.price) }}</dd></div>
      </dl>
      <p class="note">Enter dimensions in inches to try the Alluring Rugs calculator. This demo uses sample rates.</p>
    </div>
  </div>
</template>

<style scoped>
.box { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 1.5rem; }
.full { grid-column: 1 / -1; }
.result { padding: 0.75rem; }
.controls, .result { display: grid; gap: 1rem; align-content: start; min-width: 0; }
.dim input[type='range'] { width: 100%; margin-top: 0.6rem; accent-color: var(--ds-accent); }
.floor { display: grid; place-items: center; aspect-ratio: 1; max-height: 14rem; width: 14rem; max-width: 100%; justify-self: center; border: 1px solid var(--ds-border); background: var(--ds-surface); }
.rug { border: 2px solid var(--ds-accent); background: repeating-linear-gradient(45deg, var(--ds-surface-interactive) 0 6px, var(--ds-surface-elevated) 6px 12px); }
dl { margin: 0; }
dl div { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0.5rem; padding: 0.4rem 0; border-bottom: 1px solid var(--ds-border); }
dt { color: var(--ds-text-muted); }
dd { margin: 0; font-family: var(--ds-font-mono); }
.total dd { color: var(--ds-accent); font-size: 1.6rem; }
.floor:hover .rug { outline: 1px solid var(--ds-particle-gold); outline-offset: 2px; }
.dim input[type='range']:is(:hover, :focus-visible) { accent-color: var(--ds-particle-gold); }
</style>
