<script setup lang="ts">
import { getVisitCount } from '@/composables/useVisitorTelemetry'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { registerTickerCallback, triggerShockwave, useContinuumState } from '@/composables/useMasterTicker'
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
const displayCount = ref(0)
const root = ref<HTMLElement | null>(null)
const inView = ref(false)
const fmt = new Intl.NumberFormat()
const shownCount = computed(() => (count.value === null ? '-' : fmt.format(displayCount.value)))
const COUNT_MS = 1100
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))
let observer: IntersectionObserver | null = null
let stopTicker: (() => void) | null = null
let animated = false

function startCount() {
  if (animated || !inView.value || count.value === null) return
  animated = true
  const target = count.value
  if (state.isReducedMotion || target === 0) { displayCount.value = target; return }
  let elapsed = 0
  displayCount.value = 0
  stopTicker = registerTickerCallback((_time: number, deltaMs: number) => {
    elapsed += deltaMs
    const t = Math.min(1, elapsed / COUNT_MS)
    displayCount.value = Math.round(target * easeOutExpo(t))
    if (t < 1) return
    displayCount.value = target
    stopTicker?.()
    stopTicker = null
  })
}
watch([inView, count], startCount)

onMounted(async () => {
  if (root.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      inView.value = true
      observer?.disconnect()
    })
    observer.observe(root.value)
  } else inView.value = true
  if (!state.isReducedMotion) void replayRecentEchoes((nx, ny) => pulse(nx, ny, 0.35))
  count.value = await getVisitCount()
})
onUnmounted(() => {
  window.clearTimeout(cooldown)
  observer?.disconnect()
  stopTicker?.()
})
</script>

<template>
  <section ref="root" class="ledger" aria-label="Signal Ledger">
    <div class="uv">
      <span class="serial">Unique Visitors</span>
      <span class="sr-only">{{ count === null ? 'unavailable' : fmt.format(count) }}</span>
      <span class="num" aria-hidden="true">{{ shownCount }}</span>
    </div>
    <div class="echoes">
      <p class="tally">
        <template v-if="echoCount">{{ echoCount }} recent {{ echoCount === 1 ? 'signal' : 'signals' }}<template v-if="cities"> · {{ cities }}</template></template>
        <template v-else>{{ available ? 'No recent signals' : 'Recent signals unavailable' }}</template>
      </p>
      <p class="pulse-status" role="status">{{ pulseStatus }}</p>
    </div>
    <button type="button" class="pulse" :aria-disabled="sending" @click="sendPulse">Send Signal Pulse</button>
  </section>
</template>

<style scoped>
.ledger { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem 1.5rem; padding-block: 1rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
.uv { display: inline-flex; align-items: baseline; gap: .75rem; }
.serial { font: italic 1.125rem var(--ds-font-display); color: var(--ds-text); }
.num { font: 600 1.5rem/1 var(--ds-font-mono); font-variant-numeric: tabular-nums; color: var(--ds-accent); }
.echoes { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem 1rem; flex: 1 1 14rem; min-width: 0; }
.echoes p { margin: 0; font: .875rem/1.5 var(--ds-font-body); }
.tally { font-variant-numeric: tabular-nums; }
.pulse-status { color: var(--ds-accent); }
.pulse {
  min-height: 44px; padding-inline: 1.1rem; border: 1px solid var(--ds-border); border-radius: 999px;
  font: .78rem/1.5 var(--ds-font-mono); color: var(--ds-text); cursor: pointer;
  transition: border-color 200ms var(--ease-out-quint), color 200ms var(--ease-out-quint), scale 160ms var(--ease-out-quint);
}
.pulse:is(:hover, :focus-visible) { border-color: var(--ds-accent); color: var(--ds-accent); }
.pulse[aria-disabled='true'] { opacity: .6; cursor: default; }
@media (prefers-reduced-motion: no-preference) { .pulse:active { scale: .97; } }
@media (prefers-reduced-motion: reduce) { .pulse { transition: none; } }
@media (min-width: 64rem) and (max-height: 820px) { .ledger { padding-block: 0.4rem; } .num { font-size: 1.2rem; } }
</style>
