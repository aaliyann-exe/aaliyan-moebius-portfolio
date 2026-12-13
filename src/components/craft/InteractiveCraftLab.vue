<script setup lang="ts">
import { computed, onUnmounted, reactive, ref } from 'vue'
import { CLIENT_PROJECTS, FLAGSHIP_PROJECTS, PROFILE, SKILLS, TOOL_CATEGORIES } from '@/data/portfolio'
import { useContinuumState, type FormationName } from '@/composables/useMasterTicker'
import { spotlight } from './spotlight'
import './craft.css'

const state = useContinuumState()
const controls = state.particleControls

const listed = TOOL_CATEGORIES.flatMap((c) => c.tools)
const projectTools = [...new Set([...FLAGSHIP_PROJECTS, ...CLIENT_PROJECTS].flatMap((p) => p.tech))]
  .filter((t) => !listed.includes(t) && !listed.some((l) => l.startsWith(`${t} `)))

/* Fraunces axes */
const AXES = [
  { key: 'opsz', label: 'Optical size', min: 9, max: 144 },
  { key: 'wght', label: 'Weight', min: 300, max: 800 },
  { key: 'SOFT', label: 'Softness', min: 0, max: 100 },
  { key: 'WONK', label: 'Wonk', min: 0, max: 1 },
] as const
const PRESETS = [
  { name: 'Editorial Display', values: { opsz: 144, wght: 420, SOFT: 0, WONK: 0 } },
  { name: 'Ink Cut', values: { opsz: 72, wght: 760, SOFT: 100, WONK: 1 } },
  { name: 'Optical Text', values: { opsz: 9, wght: 400, SOFT: 50, WONK: 0 } },
]
const axes = reactive({ ...PRESETS[0].values })
const settings = computed(() => AXES.map((a) => `'${a.key}' ${axes[a.key]}`).join(', '))
const css = computed(() => `font-variation-settings: ${settings.value};`)
const isPreset = (values: typeof axes) => AXES.every((a) => axes[a.key] === values[a.key])

const copyStatus = ref('')
let copyTimer = 0
async function copyCss() {
  try {
    await navigator.clipboard.writeText(css.value)
    copyStatus.value = 'Copied to clipboard'
  } catch {
    copyStatus.value = 'Copy failed. Select the CSS line and copy it.'
  }
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => (copyStatus.value = ''), 4000)
}
onUnmounted(() => window.clearTimeout(copyTimer))

/* Contrast */
const FOREGROUNDS = [
  { name: 'Text', hex: '#F3F1EC' },
  { name: 'Muted', hex: '#9A989E' },
  { name: 'Accent', hex: '#FF6A45' },
  { name: 'Gold', hex: '#E5C07B' },
]
const BACKGROUNDS = [
  { name: 'Surface', hex: '#08080A' },
  { name: 'Elevated', hex: '#111115' },
  { name: 'Interactive', hex: '#18181E' },
]
const fg = ref(FOREGROUNDS[0].hex)
const bg = ref(BACKGROUNDS[0].hex)
const showGrid = ref(false)

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = computed(() => {
  const [hi, lo] = [luminance(fg.value), luminance(bg.value)].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
})
const grades = computed(() => [
  { label: 'AA body text', min: 4.5 },
  { label: 'AA large text', min: 3 },
  { label: 'AAA body text', min: 7 },
  { label: 'AAA large text', min: 4.5 },
].map((g) => ({ ...g, pass: ratio.value >= g.min })))

/* Particle field */
const SLIDERS = [
  { key: 'vortexStrength', label: 'Vortex strength', min: 0, max: 1 },
  { key: 'repulsionRadius', label: 'Repulsion radius', min: 0.4, max: 2.2 },
  { key: 'turbulence', label: 'Turbulence', min: 0, max: 2 },
] as const
const FORMATIONS: { label: string; value: FormationName | null }[] = [
  { label: 'Auto Scroll', value: null },
  { label: 'Nebula', value: 'nebula' },
  { label: 'Filaments', value: 'filaments' },
  { label: 'Constellations', value: 'constellations' },
  { label: 'Frequency', value: 'frequency' },
  { label: 'Timeline', value: 'timeline' },
  { label: 'Aperture', value: 'aperture' },
]
function resetField() {
  Object.assign(controls, { vortexStrength: 0, repulsionRadius: 1, turbulence: 1, formationOverride: null, paused: false })
}
</script>

<template>
  <section id="craft" data-act="craft" class="relative z-10" style="min-height: 210dvh" aria-labelledby="craft-title">
    <div class="cx-shell grid gap-20">
      <header>
        <h2 id="craft-title" class="cx-title">Craft lab</h2>
        <p class="text-muted">Self-rated skills, then three instruments you can operate.</p>
      </header>

      <div>
        <table class="w-full border-collapse text-left">
          <caption class="sr-only">Self-rated skills</caption>
          <thead class="sr-only">
            <tr><th scope="col">Skill</th><th scope="col">Level</th><th scope="col">Note</th></tr>
          </thead>
          <tbody>
            <tr v-for="skill in SKILLS" :key="skill.name" class="grid gap-x-6 gap-y-1 border-t border-line py-4 md:grid-cols-[14rem_10rem_1fr] md:items-baseline">
              <th scope="row" class="font-display text-xl font-medium">{{ skill.name }}</th>
              <td class="data-text" :class="skill.level === 'comfortable' ? 'text-accent' : skill.level === 'learning' ? 'text-gold' : 'text-ink'">{{ skill.level }}</td>
              <td class="max-w-[62ch] text-muted">{{ skill.note }}</td>
            </tr>
          </tbody>
        </table>
        <dl class="m-0 border-y border-line py-4">
          <div v-for="cat in TOOL_CATEGORIES" :key="cat.name" class="grid gap-x-6 py-1.5 md:grid-cols-[14rem_10rem_1fr]">
            <dt>{{ cat.name }}</dt>
            <dd class="data-text m-0 text-muted">{{ cat.detail }}</dd>
            <dd class="m-0">{{ cat.tools.join(', ') }}</dd>
          </div>
          <div class="grid gap-x-6 py-1.5 md:grid-cols-[14rem_10rem_1fr]">
            <dt>Also on projects</dt>
            <dd class="data-text m-0 text-muted">project-specific</dd>
            <dd class="m-0">{{ projectTools.join(', ') }}</dd>
          </div>
        </dl>
      </div>

      <!-- Type axes -->
      <div class="spotlight-surface cx-panel" @pointermove="spotlight">
        <h3 class="cx-sub">Fraunces axis scrubber</h3>
        <p class="my-6 font-display text-[clamp(2.25rem,7vw,5.5rem)] leading-[1.05]" :style="{ fontVariationSettings: settings }">{{ PROFILE.headline }}</p>
        <div class="grid gap-x-10 gap-y-4 md:grid-cols-2">
          <label v-for="a in AXES" :key="a.key" class="cx-field">
            <span>{{ a.label }} <span class="data-text text-muted">{{ a.key }}</span></span>
            <span class="data-text" aria-hidden="true">{{ axes[a.key] }}</span>
            <input v-model.number="axes[a.key]" class="cx-range" type="range" :min="a.min" :max="a.max" step="1">
          </label>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <button v-for="p in PRESETS" :key="p.name" type="button" class="cx-btn" :aria-pressed="isPreset(p.values)" @click="Object.assign(axes, p.values)">{{ p.name }}</button>
        </div>
        <div class="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4">
          <code class="data-text min-w-0 flex-1 basis-64 select-all break-words">{{ css }}</code>
          <button type="button" class="cx-btn" @click="copyCss">Copy CSS</button>
          <span class="data-text text-accent" role="status">{{ copyStatus }}</span>
        </div>
      </div>

      <div class="grid items-start gap-8 lg:grid-cols-[7fr_5fr]">
        <!-- Contrast -->
        <div class="spotlight-surface cx-panel" @pointermove="spotlight">
          <h3 class="cx-sub">Contrast inspector</h3>
          <fieldset v-for="group in [{ label: 'Foreground', list: FOREGROUNDS, key: 'fg' }, { label: 'Background', list: BACKGROUNDS, key: 'bg' }]" :key="group.key" class="m-0 mb-3 border-0 p-0">
            <legend class="data-text mb-2 text-muted">{{ group.label }}</legend>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="t in group.list" :key="t.hex" type="button" class="cx-btn"
                :aria-pressed="(group.key === 'fg' ? fg : bg) === t.hex"
                @click="group.key === 'fg' ? (fg = t.hex) : (bg = t.hex)"
              >
                <span class="size-3 rounded-full border border-muted" :style="{ background: t.hex }" aria-hidden="true" />
                {{ t.name }} <span class="data-text">{{ t.hex }}</span>
              </button>
            </div>
          </fieldset>
          <div class="relative mt-5 border border-muted p-5" :style="{ color: fg, background: bg }">
            <p class="m-0 font-display text-3xl">{{ PROFILE.headline }}</p>
            <p class="mb-0 mt-3 text-base">{{ SKILLS[3].note }}</p>
            <div v-if="showGrid" class="pointer-events-none absolute inset-0 grid grid-cols-12 gap-2 px-5" aria-hidden="true">
              <span v-for="n in 12" :key="n" class="border-x border-accent/60 bg-accent/10" />
            </div>
          </div>
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p class="m-0 font-mono text-3xl tabular-nums" role="status">{{ ratio.toFixed(2) }}:1</p>
            <button type="button" class="cx-btn" :aria-pressed="showGrid" @click="showGrid = !showGrid">12-column grid</button>
          </div>
          <ul class="m-0 mt-3 grid list-none gap-x-6 p-0 sm:grid-cols-2">
            <li v-for="g in grades" :key="g.label" class="data-text flex justify-between border-t border-line py-2">
              <span>{{ g.label }} ({{ g.min }}:1)</span>
              <span :class="g.pass ? 'text-gold' : 'text-accent'">{{ g.pass ? 'Pass' : 'Fail' }}</span>
            </li>
          </ul>
        </div>

        <!-- Particle field -->
        <div class="spotlight-surface cx-panel" @pointermove="spotlight">
          <h3 class="cx-sub">Particle field controller</h3>
          <p class="data-text m-0 mb-4 flex gap-6 tabular-nums">
            <span>{{ controls.fps >= 1 ? `${Math.round(controls.fps)} fps` : 'static pose' }}</span>
            <span>{{ controls.particleCount.toLocaleString('en-US') }} particles</span>
          </p>
          <p v-if="!controls.webglActive" class="text-sm text-gold">The particle field is not running on this device, so these settings have nothing to move.</p>
          <label v-for="s in SLIDERS" :key="s.key" class="cx-field mb-2">
            <span>{{ s.label }}</span>
            <span class="data-text" aria-hidden="true">{{ controls[s.key].toFixed(2) }}</span>
            <input v-model.number="controls[s.key]" class="cx-range" type="range" :min="s.min" :max="s.max" step="0.05">
          </label>
          <div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="Formation">
            <button v-for="f in FORMATIONS" :key="f.label" type="button" class="cx-btn" :aria-pressed="controls.formationOverride === f.value" @click="controls.formationOverride = f.value">{{ f.label }}</button>
          </div>
          <div class="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <button type="button" class="cx-btn" @click="controls.paused = !controls.paused">{{ controls.paused ? 'Resume' : 'Pause' }}</button>
            <button type="button" class="cx-btn" @click="resetField">Reset</button>
            <button type="button" class="cx-btn" @click="state.triggerShockwave(0, 0)">Trigger Shockwave</button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
