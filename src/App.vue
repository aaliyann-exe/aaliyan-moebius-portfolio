<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, useTemplateRef } from 'vue'
import PrecisionCursor from './components/chrome/PrecisionCursor.vue'
import PressCompassHud from './components/chrome/PressCompassHud.vue'
import AboutDossier from './components/sections/AboutDossier.vue'
import ContactColophon from './components/sections/ContactColophon.vue'
import HeroBroadsheet from './components/sections/HeroBroadsheet.vue'
import IslamabadOverlook from './components/sections/IslamabadOverlook.vue'
import SeamlessPortalBridge from './components/sections/SeamlessPortalBridge.vue'
import SkillsSpecimenLedger from './components/sections/SkillsSpecimenLedger.vue'
import VolumesLedger from './components/volumes/VolumesLedger.vue'
import PressStageCanvas from './components/webgl/PressStageCanvas.vue'
import { useMasterTicker, type Tick } from './composables/useMasterTicker'
import { chapters, type ChapterId, type Skill } from './data/portfolio'

const ticker = useMasterTicker()
const activeProofs = reactive<Partial<Record<Skill['id'], boolean>>>({})
const focusedVolume = ref<number | null>(null)
const activeChapter = ref<ChapterId>('cover')
const theme = ref<'light' | 'dark'>('light')
const themeMix = ref(0)
const loopProgress = computed(() => ticker.state.loopProgress)

const main = useTemplateRef<HTMLElement>('main')
const fps = useTemplateRef<HTMLElement>('fps')
const frameMs = useTemplateRef<HTMLElement>('frameMs')
const velocity = useTemplateRef<HTMLElement>('velocity')
const loop = useTemplateRef<HTMLElement>('loop')

let sections: { id: ChapterId; el: HTMLElement }[] = []
let off: (() => void) | undefined

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

function onTick(tick: Tick): void {
  const vh = window.innerHeight
  // Lower edge of the press rail: decides which paper the chrome sits on.
  const railProbe = 28
  let chapter: ChapterId = 'cover'
  let dark = false
  let overlookTop = Infinity
  for (const { id, el } of sections) {
    const rect = el.getBoundingClientRect()
    if (rect.top <= vh * 0.4) chapter = id
    if (id === 'overlook') overlookTop = rect.top
    if ((id === 'overlook' || id === 'contact') && rect.top <= railProbe && rect.bottom > railProbe) dark = true
  }
  const clone = main.value?.querySelector('[data-loop-clone]')
  if (clone && clone.getBoundingClientRect().top <= vh * 0.4) chapter = 'cover'
  activeChapter.value = chapter
  theme.value = dark ? 'dark' : 'light'

  // Darkens only once the light sections have nearly left, so their ink never sits on dark plates.
  const rise = smooth(clamp((vh * 0.25 - overlookTop) / (vh * 0.25)))
  const bridge = clone?.parentElement?.previousElementSibling?.getBoundingClientRect()
  const fall = bridge ? smooth(clamp(((vh - bridge.top) / bridge.height - 0.2) / 0.65)) : 0
  themeMix.value = Math.round(rise * (1 - fall) * 100) / 100

  // Keyboard and scrollbar travel can rest on the inert clone; swap it for the real cover.
  if (tick.isInfinite && tick.velocity === 0 && tick.limit > 0 && window.scrollY >= tick.limit - 1) {
    window.scrollTo(0, 0)
  }

  if (!activeProofs.javascript) return
  if (fps.value) fps.value.textContent = tick.fps.toFixed(0)
  if (frameMs.value) frameMs.value.textContent = tick.frameTimeMs.toFixed(1)
  if (velocity.value) velocity.value.textContent = tick.velocity.toFixed(1)
  if (loop.value) loop.value.textContent = tick.loopProgress.toFixed(3)
}

function toggleProof(id: Skill['id']): void {
  activeProofs[id] = !activeProofs[id]
}

function jump(id: ChapterId): void {
  ticker.scrollTo(id === 'cover' ? 0 : `#${id}`)
}

function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Home' || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
  if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return
  event.preventDefault()
  jump('cover')
}

onMounted(() => {
  sections = chapters.flatMap(({ id }) => {
    const el = document.getElementById(id)
    return el ? [{ id, el }] : []
  })
  off = ticker.subscribe(onTick)
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => {
  off?.()
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div :data-proof-vue="activeProofs.vue || undefined" :data-proof-a11y="activeProofs.accessibility || undefined">
    <PressStageCanvas :theme-mix="themeMix" :focused-volume="focusedVolume" :wireframe="Boolean(activeProofs.threejs)" />
    <PressCompassHud
      :active-chapter="activeChapter"
      :loop-progress="loopProgress"
      :is-infinite="ticker.state.isInfinite"
      :theme="theme"
      @jump="jump"
    />

    <main ref="main" class="relative z-10">
      <HeroBroadsheet />
      <VolumesLedger @focus-volume="focusedVolume = $event" />
      <AboutDossier />
      <SkillsSpecimenLedger :active-proofs="activeProofs" @toggle-proof="toggleProof" />
      <IslamabadOverlook />
      <ContactColophon
        :is-infinite="ticker.state.isInfinite"
        :prefers-reduced-motion="ticker.state.prefersReducedMotion"
        @return-to-cover="jump('cover')"
      />
      <SeamlessPortalBridge
        :is-infinite="ticker.state.isInfinite"
        :prefers-reduced-motion="ticker.state.prefersReducedMotion"
      >
        <template #loop-clone><HeroBroadsheet is-loop-clone /></template>
      </SeamlessPortalBridge>
    </main>

    <div v-if="activeProofs['html-css']" class="proof-grid" aria-hidden="true">
      <span v-for="i in 12" :key="i" />
    </div>

    <dl v-if="activeProofs.javascript" class="telemetry data-type" data-theme="light" aria-label="Frame telemetry">
      <div><dt>fps</dt><dd ref="fps" class="min-w-[3ch]">–</dd></div>
      <div><dt>ms</dt><dd ref="frameMs" class="min-w-[4ch]">–</dd></div>
      <div><dt>vel</dt><dd ref="velocity" class="min-w-[6ch]">0.0</dd></div>
      <div><dt>loop</dt><dd ref="loop" class="min-w-[5ch]">0.000</dd></div>
    </dl>

    <PrecisionCursor />
  </div>
</template>

<style>
.proof-grid {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
  padding: 0 1rem;
  pointer-events: none;
  background-image: repeating-linear-gradient(
    to bottom,
    transparent 0 calc(1.5rem - 1px),
    color-mix(in oklab, var(--ds-accent) 30%, transparent) calc(1.5rem - 1px) 1.5rem
  );
}

.proof-grid span {
  border-inline: 1px solid color-mix(in oklab, var(--ds-accent) 55%, transparent);
}

.proof-grid span:nth-child(n + 5) {
  display: none;
}

@media (min-width: 64rem) {
  .proof-grid {
    grid-template-columns: repeat(12, minmax(0, 1fr));
    padding: 0 2rem;
  }

  .proof-grid span:nth-child(n + 5) {
    display: block;
  }
}

.telemetry {
  position: fixed;
  bottom: 1rem;
  left: 1rem;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  max-width: calc(100vw - 2rem);
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--ds-text-muted);
  pointer-events: none;
}

.telemetry div {
  display: flex;
  gap: 0.375rem;
}

.telemetry dt {
  color: var(--ds-text-muted);
}

.telemetry dd {
  margin: 0;
}

[data-proof-vue] main :is(section, footer):not([data-loop-clone]) {
  outline: 2px dashed var(--ds-accent);
  outline-offset: -6px;
}

[data-proof-a11y] main {
  counter-reset: tab-stop;
}

[data-proof-a11y] main :is(a[href], button):not([tabindex='-1']) {
  counter-increment: tab-stop;
  outline: 2px solid var(--ds-focus);
  outline-offset: 2px;
}

[data-proof-a11y] main :is(a[href], button):not([tabindex='-1'])::after {
  content: counter(tab-stop);
  margin-left: 0.25rem;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  vertical-align: super;
}
</style>
