<script setup lang="ts">
import { getVisitCount } from '@/composables/useVisitorTelemetry'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
import { useSignalEchoes } from '@/composables/useSignalEchoes'

const state = useContinuumState()
const { echoes, echoCount, available, sendSignalEcho, replayRecentEchoes } = useSignalEchoes()
const cities = computed(() => [...new Set(echoes.value.map(e => e.city).filter(Boolean))].slice(0, 3).join(', '))
const pulse = (nx: number, ny: number, power: number) => triggerShockwave(nx * 2 - 1, 1 - ny * 2, power)
const sending = ref(false)
const pulseStatus = ref('')
let cooldown: number | undefined

async function sendPulse(event: MouseEvent) {
  if (sending.value) return
  sending.value = true
  // keyboard activation reports no coordinates
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const clampUnit = (v: number) => Math.min(1, Math.max(0, v))
  const nx = clampUnit((event.detail ? event.clientX : box.left + box.width / 2) / window.innerWidth)
  const ny = clampUnit((event.detail ? event.clientY : box.top + box.height / 2) / window.innerHeight)
  pulse(nx, ny, 1)
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'chime' }))
  pulseStatus.value = (await sendSignalEcho(nx, ny)) ? 'Pulse saved.' : 'Pulse shown here, but not saved.'
  cooldown = window.setTimeout(() => { sending.value = false; pulseStatus.value = '' }, 4000)
}

const count = ref<number | null>(null)
const digits = computed(() => String(count.value ?? 0).padStart(4, '0').split(''))
const bars = computed(() => {
  let seed = count.value ?? 0
  return Array.from({ length: 24 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return 3 + ((seed >>> 16) % 20)
  })
})
const feedback = ref('')
let reset: number | undefined
async function copyHint() {
  try {
    await navigator.clipboard.writeText('console.log("hi aaliyan!")')
    feedback.value = 'Copied to clipboard'
    window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'tick' }))
  } catch {
    feedback.value = 'Type console.log("hi aaliyan!") in DevTools'
  }
  window.clearTimeout(reset)
  reset = window.setTimeout(() => { feedback.value = '' }, 3500)
}
onMounted(async () => {
  if (!state.isReducedMotion) void replayRecentEchoes((nx, ny) => pulse(nx, ny, 0.35))
  count.value = await getVisitCount()
})
onUnmounted(() => { window.clearTimeout(reset); window.clearTimeout(cooldown) })
</script>

<template>
  <section class="ledger" aria-label="Signal Ledger">
    <div class="signal" tabindex="0">
      <span class="label-group">
        <span class="serial">Site Visits</span>
        <span class="hint">Total visits · Send a pulse to ripple the starfield</span>
      </span>
      <span class="sr-only">{{ count ?? 'unavailable' }}</span>
      <span class="meter" aria-hidden="true">
        <span v-for="(digit, i) in digits" :key="digits.length - i" class="window" :class="{ hiddenReel: count === null }">
          <span class="reel" :style="{ transform: `translateY(-${Number(digit) * 10}%)` }">
            <span v-for="n in 10" :key="n">{{ n - 1 }}</span>
          </span>
        </span>
        <span v-if="count === null" class="fallback">-</span>
      </span>
      <svg v-if="count !== null" width="71" height="24" viewBox="0 0 71 24" aria-hidden="true" shape-rendering="crispEdges">
        <rect v-for="(h, i) in bars" :key="i" :x="i * 3" :y="Math.floor((24 - h) / 2)" width="1" :height="h" />
      </svg>
    </div>
    <p>The counter includes page refreshes.</p>
    <button type="button" title="Copy console greeting" @click="copyHint">
      <span aria-live="polite">{{ feedback || 'DevTools? console.log("hi") leaves a trace' }}</span>
    </button>
    <div class="echoes">
      <p class="tally">
        <template v-if="echoCount">{{ echoCount }} recent {{ echoCount === 1 ? 'signal' : 'signals' }}<template v-if="cities"> / {{ cities }}</template></template>
        <template v-else>{{ available ? 'No recent signals.' : 'Recent signals unavailable.' }}</template>
      </p>
      <p role="status">{{ pulseStatus }}</p>
      <button type="button" class="pulse" :aria-disabled="sending" @click="sendPulse">Send Signal Pulse</button>
    </div>
  </section>
</template>

<style scoped>
.ledger { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1.5rem; padding-block: 1rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
.signal, .meter { display: inline-flex; align-items: center; }
.signal { gap: .75rem; }
.serial { font: italic 1.125rem var(--ds-font-display); color: var(--ds-text); }
.label-group { display: inline-flex; flex-direction: column; gap: .125rem; }
.hint { font-size: .75rem; line-height: 1.3; color: var(--ds-text-muted); max-width: 22ch; }
.signal:is(:hover, :focus-visible) .hint { color: var(--ds-particle-gold); }
.meter { position: relative; font: 500 1.5rem/1 var(--ds-font-mono); font-variant-numeric: tabular-nums; color: var(--ds-text); }
.window { display: block; overflow: hidden; height: 1em; }
.window:last-of-type { color: var(--ds-accent); }
.hiddenReel { visibility: hidden; }
.fallback { position: absolute; inset-inline-start: 0; }
.reel, .reel > span { display: block; }
.reel { transition: transform 900ms var(--ease-out-expo); }
.reel > span { height: 1em; }
rect { fill: var(--ds-text-muted); }
rect:nth-child(4n) { fill: var(--ds-particle-gold); }
rect:last-child { fill: var(--ds-accent); }
.ledger p { margin: 0; font: .875rem/1.5 var(--ds-font-body); }
button { margin-inline-start: auto; min-height: 44px; text-align: start; font: .78rem/1.5 var(--ds-font-mono); color: inherit; cursor: pointer; text-decoration: underline; text-underline-offset: .25em; }
button:hover, button:focus-visible { color: var(--ds-accent); }
.echoes { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1.5rem; width: 100%; }
.tally { font-variant-numeric: tabular-nums; }
.pulse { padding-inline: 1rem; border: 1px solid var(--ds-border); border-radius: 999px; color: var(--ds-text); text-decoration: none; }
.pulse[aria-disabled='true'] { opacity: .6; cursor: default; }
@media (min-width: 64rem) and (max-height: 820px) {
  .ledger { padding-block: 0.4rem; gap: 0.25rem 1.25rem; }
  .meter { font-size: 1.2rem; }
  button { min-height: 2rem; }
}
@media (max-width: 48rem) { button { margin-inline-start: 0; } }
@media (prefers-reduced-motion: reduce) { .reel { transition: none; } }
.signal:is(:hover, :focus-visible) :is(.serial, .meter), .ledger p:hover { color: var(--ds-particle-gold); }
.ledger button:is(:hover, :focus-visible) { box-shadow: 0 1px var(--ds-accent); }
.signal:is(:hover, :focus-visible) rect { fill: var(--ds-particle-gold); }
@media (prefers-reduced-motion: no-preference) { button:active { scale: .97; } }
</style>
