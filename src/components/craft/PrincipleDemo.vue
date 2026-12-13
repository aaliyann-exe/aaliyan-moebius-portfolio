<script setup lang="ts">
import { computed, ref } from 'vue'
import { ALL_PROJECTS, BIO_PARAGRAPHS, CLIENT_PROJECTS } from '@/data/portfolio'

/** one live demo per PRINCIPLES entry, by index */
defineProps<{ index: number }>()

// 1: draft vs rewrite
const reveal = ref(0)
const draft = CLIENT_PROJECTS.map((p) => `<div class="card">\n  <h3>${p.title}</h3>\n</div>`).join('\n')
const rewrite = '<article v-for="p in projects"\n  :key="p.slug">\n  <h3>{{ p.title }}</h3>\n</article>'

// 2: optical ruler
const weight = ref(400)
const measure = ref(34)
const sample = `${BIO_PARAGRAPHS[2].split('. ')[0]}.`
const specimen = ALL_PROJECTS[1].title

// 3: contrast and tab order
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// hex values of the tokens, checked against --ds-surface
const SWATCHES = [
  { label: 'Text', hex: '#f3f1ec' },
  { label: 'Muted', hex: '#9a989e' },
  { label: 'Accent', hex: '#ff6a45' },
  { label: 'Border', hex: '#26262e' },
] as const
const swatch = ref(0)
const contrast = computed(() => {
  const value = (luminance(SWATCHES[swatch.value].hex) + 0.05) / (luminance('#08080a') + 0.05)
  return { value: `${value.toFixed(2)}:1`, grade: value >= 7 ? 'AAA' : value >= 4.5 ? 'AA' : 'fails for text' }
})
const reversed = ref(false)
const visited = ref<number[]>([])
function visit(n: number) {
  visited.value = [...visited.value, n].slice(-3)
}
function flipOrder() {
  reversed.value = !reversed.value
  visited.value = []
}

// 4: labels before layout
const labelled = ref(false)
const FIELDS = ['What do you want made?', 'Where should the reply go?'] as const
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
    <template v-if="index === 0">
      <div class="compare">
        <pre class="data-text" tabindex="0" aria-label="First draft">{{ draft }}</pre>
        <pre class="data-text after" :style="{ clipPath: `inset(0 ${100 - reveal}% 0 0)` }" tabindex="0" aria-label="Rewrite">{{ rewrite }}</pre>
      </div>
      <label class="control data-text">
        <span>V1 → V2</span>
        <input v-model.number="reveal" type="range" min="0" max="100" class="cx-range" :aria-valuetext="`${reveal}% rewritten`">
      </label>
    </template>

    <template v-else-if="index === 1">
      <div class="ruler-stage">
        <p class="m-0 font-display text-xl" :style="{ fontWeight: weight }">{{ specimen }}</p>
        <div :style="{ width: `min(100%, ${measure}ch)` }" class="measure">
          <p class="m-0 font-display text-sm leading-relaxed" :style="{ fontWeight: weight }">{{ sample }}</p>
          <span class="ruler" aria-hidden="true" />
        </div>
      </div>
      <label class="control data-text">
        <span class="tabular-nums">Weight {{ weight }}</span>
        <input v-model.number="weight" type="range" min="300" max="800" step="10" class="cx-range">
      </label>
      <label class="control data-text">
        <span class="tabular-nums">Measure {{ measure }}ch</span>
        <input v-model.number="measure" type="range" min="18" max="60" class="cx-range">
      </label>
    </template>

    <template v-else-if="index === 2">
      <div class="flex flex-wrap gap-1.5" role="group" aria-label="Foreground colour to check">
        <button v-for="(s, i) in SWATCHES" :key="s.label" type="button" class="mini tactile" :aria-pressed="swatch === i" @click="swatch = i">
          <span class="dot" :style="{ background: s.hex }" aria-hidden="true" />{{ s.label }}
        </button>
      </div>
      <p class="data-text m-0 flex justify-between gap-3 tabular-nums" role="status">
        <span>{{ SWATCHES[swatch].label }} on surface</span><span class="text-gold">{{ contrast.value }} {{ contrast.grade }}</span>
      </p>
      <p class="m-0 text-sm text-muted">Tab through the three stops:</p>
      <div class="flex gap-1.5" :class="{ 'flex-row-reverse justify-end': reversed }">
        <button v-for="n in 3" :key="n" type="button" class="mini tabstop" @focus="visit(n)">Stop {{ n }}</button>
      </div>
      <p class="data-text m-0 text-muted">Focus order: {{ visited.length ? visited.join(' → ') : 'none yet' }}</p>
      <button type="button" class="mini tactile justify-self-start" :aria-pressed="reversed" @click="flipOrder">Reverse visually with CSS</button>
      <p class="data-text m-0" :class="reversed ? 'text-accent' : 'text-gold'">
        {{ reversed ? 'Mismatch: screen order is not focus order' : 'Screen order matches focus order' }}
      </p>
    </template>

    <template v-else>
      <button type="button" class="mini tactile justify-self-start" :aria-pressed="labelled" @click="labelled = !labelled">Labels first</button>
      <label v-for="(label, i) in FIELDS" :key="label" class="grid gap-1">
        <span v-if="labelled" class="text-sm">{{ label }}</span>
        <input class="field" type="text" autocomplete="off" :aria-label="labelled ? undefined : `Unlabeled field ${i + 1}`">
      </label>
      <p class="data-text m-0 text-muted">{{ labelled ? 'Each box says what it wants.' : 'Two boxes. Guess what goes where.' }}</p>
    </template>
  </div>
</template>

<style scoped>
.compare { display: grid; height: 9rem; overflow: hidden; border-radius: 0.375rem; border: 1px solid var(--ds-border); }
.compare pre { grid-area: 1 / 1; min-width: 0; min-height: 0; margin: 0; padding: 0.5rem; overflow: auto; font-size: 0.68rem; color: var(--ds-text-muted); background: var(--ds-surface-elevated); }
.compare pre.after { color: var(--ds-text); background: var(--ds-surface-interactive); }
.control { display: grid; gap: 0.15rem; font-size: 0.75rem; }
.ruler-stage { display: grid; align-content: start; gap: 0.5rem; min-height: 9rem; }
.measure { display: grid; gap: 0.35rem; }
.ruler { height: 0.5rem; border-inline: 1px solid var(--ds-accent); background: repeating-linear-gradient(90deg, var(--ds-text-muted) 0 1px, transparent 1px 1ch) bottom / 100% 50% no-repeat; }
.mini {
  display: inline-flex; align-items: center; gap: 0.35rem; min-height: 2.25rem; padding: 0.25rem 0.6rem;
  border: 1px solid var(--ds-text-muted); border-radius: 0.375rem;
  background: var(--ds-surface-interactive); color: var(--ds-text); font: inherit; font-size: 0.8rem; cursor: pointer;
}
.mini[aria-pressed='true'] { border-color: var(--ds-accent); background: var(--ds-accent); color: var(--ds-on-accent); }
.tabstop:focus { border-color: var(--ds-accent); }
.dot { width: 0.65rem; height: 0.65rem; border-radius: 50%; border: 1px solid var(--ds-text-muted); }
.field { min-height: 2.75rem; width: 100%; padding-inline: 0.75rem; border: 1px solid var(--ds-text-muted); border-radius: 0.375rem; background: var(--ds-surface); color: var(--ds-text); font: inherit; }
</style>
