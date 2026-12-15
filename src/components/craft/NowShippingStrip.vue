<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { useLivePresence } from '@/composables/useLivePresence'

interface Now {
  push: { repo: string, url: string, message: string, pushedAt: string } | null
  status: { text: string } | null
}

const { time, label } = useLivePresence()
const data = shallowRef<Now | null>(null)
const loaded = ref(false)
const ago = ref('')
const controller = new AbortController()

function relative(iso: string) {
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60000)
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (Math.abs(minutes) < 60) return rtf.format(minutes, 'minute')
  if (Math.abs(minutes) < 1440) return rtf.format(Math.round(minutes / 60), 'hour')
  return rtf.format(Math.round(minutes / 1440), 'day')
}

onMounted(async () => {
  try {
    const res = await fetch('/api/now', { signal: controller.signal })
    if (!res.ok) throw new Error('unavailable')
    data.value = await res.json()
    if (data.value?.push) ago.value = relative(data.value.push.pushedAt)
  } catch {
    data.value = null
  }
  loaded.value = true
})
onUnmounted(() => controller.abort())
</script>

<template>
  <section class="now" aria-label="Right now">
    <h3>Right now</h3>
    <dl>
      <div tabindex="0">
        <dt>Schedule</dt>
        <dd>{{ label }} <span class="meta">{{ time.slice(0, 5) }} PKT</span></dd>
      </div>
      <div>
        <dt>Latest push</dt>
        <dd v-if="data?.push">
          <a :href="data.push.url" target="_blank" rel="noopener noreferrer">{{ data.push.repo }}</a>
          <span v-if="data.push.message"> / {{ data.push.message }}</span>
          <span class="meta"> {{ ago }}</span>
        </dd>
        <dd v-else>
          <span v-if="!loaded">Checking GitHub...</span>
          <a v-else href="https://github.com/aaliyann-exe" target="_blank" rel="noopener noreferrer">Feed unavailable. See GitHub</a>
        </dd>
      </div>
      <div v-if="data?.status?.text" tabindex="0">
        <dt>Status</dt>
        <dd>{{ data.status.text }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.now { border-top: 1px solid var(--ds-border); padding-top: 1rem; }
h3 { margin: 0 0 0.75rem; font: italic 1.25rem var(--ds-font-display); }
dl { display: grid; gap: 0.5rem; margin: 0; }
dl > div { display: grid; gap: 0.15rem 1rem; }
dt { color: var(--ds-text-muted); font: 0.8rem/1.8 var(--ds-font-mono); }
dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.meta { color: var(--ds-text-muted); font: 0.8rem var(--ds-font-mono); font-variant-numeric: tabular-nums; }
a { color: var(--ds-text); text-underline-offset: 0.25em; }
a:hover { color: var(--ds-accent); }
a:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
@media (min-width: 48rem) { dl > div { grid-template-columns: 8rem minmax(0, 1fr); } }
@media (min-width: 64rem) and (max-height: 820px) {
  .now { padding-top: 0.5rem; }
  h3 { margin-bottom: 0.25rem; font-size: 1.05rem; }
  dl { gap: 0.1rem; }
  dt { line-height: 1.5; }
  dd { font-size: 0.9rem; line-height: 1.35; }
}
dl > div:is(:hover, :focus-within) { box-shadow: -.45rem 0 0 -.32rem var(--ds-accent); background: var(--ds-surface-interactive); }
dl > div:is(:hover, :focus-within) :is(dt, .meta), a:focus-visible { color: var(--ds-particle-gold); }
a { display: inline-block; }
@media (prefers-reduced-motion: no-preference) { a:active { scale: .97; } }
</style>
