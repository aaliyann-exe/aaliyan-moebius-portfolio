<script lang="ts">
let arrival: Promise<number | null> | undefined
function recordArrival() {
  return arrival ??= fetch('/api/visit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: window.location.pathname }),
  }).then(async response => {
    if (!response.ok) return null
    const data = await response.json()
    return data.configured && Number.isSafeInteger(data.totalVisits) && data.totalVisits >= 0
      ? data.totalVisits as number : null
  }).catch(() => null)
}
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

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
onMounted(async () => { count.value = await recordArrival() })
onUnmounted(() => window.clearTimeout(reset))
</script>

<template>
  <section class="ledger" aria-label="Signal Ledger">
    <div class="signal">
      <span class="serial">Signal №</span>
      <span class="sr-only">{{ count ?? 'unavailable' }}</span>
      <span class="meter" aria-hidden="true">
        <span v-for="(digit, i) in digits" :key="digits.length - i" class="window" :class="{ hiddenReel: count === null }">
          <span class="reel" :style="{ transform: `translateY(-${Number(digit) * 10}%)` }">
            <span v-for="n in 10" :key="n">{{ n - 1 }}</span>
          </span>
        </span>
        <span v-if="count === null" class="fallback">—</span>
      </span>
      <svg v-if="count !== null" width="71" height="24" viewBox="0 0 71 24" aria-hidden="true" shape-rendering="crispEdges">
        <rect v-for="(h, i) in bars" :key="i" :x="i * 3" :y="Math.floor((24 - h) / 2)" width="1" :height="h" />
      </svg>
    </div>
    <p>Every arrival &amp; refresh advances the reel.</p>
    <button type="button" title="Copy console greeting" @click="copyHint">
      <span aria-live="polite">{{ feedback || 'DevTools? console.log("hi") leaves a trace' }}</span>
    </button>
  </section>
</template>

<style scoped>
.ledger { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1.5rem; padding-block: 1rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
.signal, .meter { display: inline-flex; align-items: center; }
.signal { gap: .75rem; }
.serial { font: italic 1.125rem var(--ds-font-display); color: var(--ds-text); }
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
@media (max-width: 48rem) { button { margin-inline-start: 0; } }
@media (prefers-reduced-motion: reduce) { .reel { transition: none; } }
</style>
