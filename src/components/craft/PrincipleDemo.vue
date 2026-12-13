<script setup lang="ts">
import { ref } from 'vue'
import { ALL_PROJECTS, CLIENT_PROJECTS } from '@/data/portfolio'

/** one live demo per PRINCIPLES entry, by index */
defineProps<{ index: number }>()

const better = ref(false)

const draft = CLIENT_PROJECTS.map((p) => `<div class="card">\n  <h3>${p.title}</h3>\n</div>`).join('\n')
const rewrite = '<article v-for="p in projects" :key="p.slug">\n  <h3>{{ p.title }}</h3>\n</article>'
const specimen = ALL_PROJECTS[1]

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
// hex values of --ds-text, --ds-text-muted and --ds-surface
const pairs = ([['Body text', '#f3f1ec'], ['Muted text', '#9a989e']] as const).map(([label, fg]) => {
  const value = ratio(fg, '#08080a')
  return { label, value: `${value.toFixed(2)}:1`, grade: value >= 7 ? 'AAA' : value >= 4.5 ? 'AA' : 'fails' }
})

const MODES = [['First draft', 'Rewrite'], ['Wireframe', 'Typeset'], null, ['Raw inputs', 'Clear labels']] as const
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    <div class="flex flex-wrap gap-2">
      <template v-if="MODES[index]">
        <button v-for="(label, i) in MODES[index]" :key="label" type="button" class="cx-btn interactive-chip" :aria-pressed="better === (i === 1)" @click="better = i === 1">{{ label }}</button>
      </template>
      <button v-else type="button" class="cx-btn interactive-chip" :aria-pressed="better" @click="better = !better">Check contrast &amp; focus</button>
    </div>

    <div class="stage">
      <pre v-if="index === 0" class="data-text m-0 overflow-auto" :class="better ? 'text-ink' : 'text-muted'" tabindex="0">{{ better ? rewrite : draft }}</pre>

      <div v-else-if="index === 1" class="grid justify-items-start gap-2" :class="better ? 'typeset' : 'wire'">
        <p class="spec-title m-0">{{ specimen.title }}</p>
        <p class="spec-body m-0">{{ specimen.tagline }}</p>
        <p class="spec-tag m-0">{{ specimen.accentTag }}</p>
      </div>

      <div v-else-if="index === 2" class="grid gap-2" aria-live="polite">
        <p v-if="!better" class="m-0 text-muted">Not checked yet.</p>
        <template v-else>
          <p v-for="pair in pairs" :key="pair.label" class="data-text m-0 flex justify-between gap-3">
            <span>{{ pair.label }}</span><span class="text-gold">{{ pair.value }} {{ pair.grade }}</span>
          </p>
          <p class="ring data-text m-0">Keyboard focus looks like this</p>
        </template>
      </div>

      <div v-else class="grid gap-2">
        <label class="grid gap-1">
          <span v-if="better" class="text-sm">What do you want made?</span>
          <input class="field" type="text" autocomplete="off" :aria-label="better ? undefined : 'Unlabeled field 1'">
        </label>
        <label class="grid gap-1">
          <span v-if="better" class="text-sm">Where should the reply go?</span>
          <input class="field" type="text" autocomplete="off" :aria-label="better ? undefined : 'Unlabeled field 2'">
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage { min-width: 0; min-height: 11.5rem; padding-top: 0.75rem; border-top: 1px solid var(--ds-border); }
pre { font-size: 0.7rem; max-height: 11rem; }
.wire > p { border: 1px dashed var(--ds-text-muted); padding: 0.25rem 0.5rem; font: 0.8rem/1.4 var(--ds-font-mono); color: var(--ds-text-muted); width: 100%; }
.typeset .spec-title { font: 600 2rem/1.1 var(--ds-font-display); }
.typeset .spec-body { font: 1.0625rem/1.6 var(--ds-font-body); }
.typeset .spec-tag { color: var(--ds-particle-gold); border-top: 1px solid var(--ds-accent); padding-top: 0.25rem; font-size: 0.9rem; }
.ring { justify-self: start; padding: 0.35rem 0.6rem; outline: 2px solid var(--ds-focus); outline-offset: 3px; }
.field { min-height: 2.75rem; width: 100%; padding-inline: 0.75rem; border: 1px solid var(--ds-text-muted); border-radius: 0.375rem; background: var(--ds-surface); color: var(--ds-text); font: inherit; }
</style>
