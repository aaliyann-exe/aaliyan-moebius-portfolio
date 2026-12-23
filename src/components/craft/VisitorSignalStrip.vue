<script setup lang="ts">
import { clamp01 } from '@/lib/math'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getVisitCount } from '@/composables/useVisitorTelemetry'
import { triggerShockwave } from '@/composables/useMasterTicker'
import { useSignalEchoes, type SendResult } from '@/composables/useSignalEchoes'

const { echoes, available, sendSignalEcho } = useSignalEchoes()
const fmt = new Intl.NumberFormat()
const count = ref<number | null>(null)
const band = ref<HTMLElement | null>(null)
/** height of the visitor's own point: 0 at the bottom, 100 at the top */
const level = ref(50)
const sending = ref(false)
const status = ref('')
let cooldown: number | undefined

const PAD = 12
const toY = (ny: number) => PAD + ny * (100 - PAD * 2)
/** the visitor's point always sits at the right-hand end */
const LAST = 97

const points = computed(() => {
  const line = [...echoes.value].reverse()
  return line.map((echo, i) => ({ x: 2 + (i / line.length) * (LAST - 2), y: toY(echo.ny) }))
})
const mine = computed(() => ({ x: LAST, y: toY(1 - level.value / 100) }))

type Point = { x: number, y: number }
const curve = (a: Point, b: Point) => {
  const mid = (a.x + b.x) / 2
  return `C ${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`
}
const linePath = computed(() => points.value.map((p, i, all) => (i ? curve(all[i - 1]!, p) : `M ${p.x} ${p.y}`)).join(' '))
const nextPath = computed(() => {
  const from = points.value.at(-1) ?? { x: 2, y: 50 }
  return `M ${from.x} ${from.y} ${curve(from, mine.value)}`
})

const cities = computed(() => [...new Set(echoes.value.map((e) => e.city).filter(Boolean))].slice(0, 3).join(', '))
const summary = computed(() => {
  if (!available.value) return 'The saved points are not loading right now.'
  const n = echoes.value.length
  if (!n) return 'No points yet. Yours would be the first.'
  return `The ${n === 1 ? 'latest point' : `last ${n} points`}${cities.value ? `, from ${cities.value}` : ''}.`
})

const RESULT: Record<SendResult, string> = {
  saved: 'Your point is on the line.',
  limited: 'You have added three points this hour. Try again later.',
  failed: 'Your point could not be saved. Try again in a moment.',
}

function follow(event: PointerEvent | MouseEvent) {
  const box = band.value?.getBoundingClientRect()
  if (!box) return
  const ratio = (event.clientY - box.top) / box.height
  level.value = Math.round((1 - clamp01(ratio)) * 100)
}

async function add() {
  const box = band.value?.getBoundingClientRect()
  if (sending.value || !box) return
  sending.value = true
  const ny = 1 - level.value / 100
  triggerShockwave(((box.left + box.width * LAST / 100) / innerWidth) * 2 - 1, 1 - ((box.top + box.height * mine.value.y / 100) / innerHeight) * 2, 1)
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'chime' }))
  status.value = RESULT[await sendSignalEcho(LAST / 100, ny)]
  cooldown = window.setTimeout(() => { sending.value = false; status.value = '' }, 4000)
}

function addHere(event: MouseEvent) {
  if (sending.value) return
  follow(event)
  void add()
}

onMounted(async () => { count.value = await getVisitCount() })
onUnmounted(() => window.clearTimeout(cooldown))
</script>

<template>
  <section class="visitors" aria-labelledby="visitors-title">
    <header class="top">
      <h3 id="visitors-title" class="name">Add to the visitors’ line</h3>
      <p v-if="count !== null" class="count">{{ fmt.format(count) }} unique {{ count === 1 ? 'visitor' : 'visitors' }}</p>
    </header>

    <!-- pointer shortcut; the slider and button below do the same job -->
    <div ref="band" class="band-line" aria-hidden="true" @pointermove="follow" @click="addHere">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path v-if="points.length > 1" class="drawn" :d="linePath" />
        <path class="next" :d="nextPath" />
      </svg>
      <i v-for="(p, i) in points" :key="i" class="dot" :style="{ left: `${p.x}%`, top: `${p.y}%` }" />
      <i class="dot mine" :style="{ left: `${mine.x}%`, top: `${mine.y}%` }" />
    </div>

    <div class="controls">
      <p class="summary">{{ status || summary }}</p>
      <p class="sr-only" role="status">{{ status }}</p>
      <label class="level">Height <input v-model.number="level" type="range" min="0" max="100" step="5"></label>
      <button type="button" class="add" :aria-disabled="sending" @click="add">Add your point</button>
    </div>
  </section>
</template>

<style scoped>
.visitors { display: grid; gap: .5rem; padding-block: 1rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
.top, .controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .25rem 1.5rem; }
.top { align-items: baseline; }
.name { margin: 0; font: italic 1.125rem var(--ds-font-display); color: var(--ds-text); }
.count, .summary { margin: 0; font: .875rem/1.5 var(--ds-font-body); font-variant-numeric: tabular-nums; }
.summary { flex: 1 1 16rem; min-width: 0; }
.band-line { position: relative; height: 5rem; cursor: crosshair; }
.band-line svg { display: block; width: 100%; height: 100%; }
.band-line path { fill: none; stroke: var(--ds-accent); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.band-line .next { stroke: var(--ds-text-muted); stroke-dasharray: 3 5; }
.dot { position: absolute; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: var(--ds-accent); pointer-events: none; }
.dot.mine { width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; border: 2px solid var(--ds-accent); background: var(--ds-surface); }
.level { display: inline-flex; align-items: center; gap: .6rem; min-height: 44px; font-size: .875rem; }
.level input { width: 7rem; min-height: 44px; accent-color: var(--ds-accent); }
.add {
  min-height: 44px; padding-inline: 1.1rem; border: 1px solid var(--ds-border); border-radius: 999px;
  font: .875rem/1.5 var(--ds-font-body); color: var(--ds-text); cursor: pointer;
  transition: border-color 200ms var(--ease-out-quint), color 200ms var(--ease-out-quint), scale 160ms var(--ease-out-quint);
}
.add:is(:hover, :focus-visible) { border-color: var(--ds-accent); color: var(--ds-accent); }
.add[aria-disabled='true'] { opacity: .6; cursor: default; }
@media (prefers-reduced-motion: no-preference) { .add:active { scale: .97; } }
@media (prefers-reduced-motion: reduce) { .add { transition: none; } }
@media (min-width: 64rem) and (max-height: 820px) { .visitors { gap: .25rem; padding-block: .4rem; } .band-line { height: 3.25rem; } }
</style>
