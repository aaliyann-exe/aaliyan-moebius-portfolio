<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, ref } from 'vue'
import { useContinuumState } from '@/composables/useMasterTicker'

const state = useContinuumState()
const selectable = ref('')

const rows = computed(() => {
  const p = state.particleControls
  return [
    ['scrollProgress', state.scrollProgress.toFixed(3)],
    ['particleCount', p.particleCount.toLocaleString('en-US')],
    ['fps', !p.webglActive ? 'n/a' : p.fps >= 1 ? String(Math.round(p.fps)) : 'static pose'],
    ['webglActive', String(p.webglActive)],
    ['isInfiniteEnabled', String(state.isInfiniteEnabled)],
    ['shockwavesFired', String(p.shockwaveSeq)],
  ]
})

function checkSelectable(event: Event) {
  const root = (event.currentTarget as HTMLElement).closest('[role="dialog"]')
  if (!root) return
  const headings = Array.from(root.querySelectorAll('h2, h3, p'))
  const ok = headings.filter((el) => getComputedStyle(el).userSelect !== 'none').length
  selectable.value = `${ok} of ${headings.length} headings and paragraphs in this view are selectable.`
}
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Read this page live" :radius="120" class="box-title" />
    <dl class="proximity-card" data-proximity>
      <div v-for="[k, v] in rows" :key="k">
        <dt class="data-text">{{ k }}</dt>
        <dd class="data-text">{{ v }}</dd>
      </div>
    </dl>
    <div class="chips">
      <button type="button" class="action primary interactive-chip" data-proximity @click="state.triggerShockwave(0, 0)">Fire WebGL Shockwave</button>
      <button type="button" class="action interactive-chip" data-proximity @click="checkSelectable">Check selectable text</button>
    </div>
    <p class="note" aria-live="polite">
      {{ selectable || (state.particleControls.webglActive ? 'Values are read from this page as it runs.' : 'WebGL is not running here, so a shockwave has nothing to draw on.') }}
    </p>
  </div>
</template>

<style scoped>
.box { display: grid; gap: 0.9rem; }
dl { margin: 0; padding: 0.25rem 0.75rem; }
dl div { display: flex; justify-content: space-between; gap: 1rem; padding: 0.45rem 0; border-bottom: 1px solid var(--ds-border); }
dt { color: var(--ds-text-muted); }
dd { margin: 0; }
dl > div:hover dt { color: var(--ds-text); }
</style>
