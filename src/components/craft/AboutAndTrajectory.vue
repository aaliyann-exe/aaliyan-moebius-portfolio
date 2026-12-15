<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { BIO_PARAGRAPHS, CAT_AVATARS, PROFILE } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import GitHubActivityField from './GitHubActivityField.vue'
import TrajectoryLoom from './TrajectoryLoom.vue'
import './craft.css'

const state = useContinuumState()
const BEATS = ['Origin', 'Practice', 'Craft'] as const
const beat = ref(0)
const all = ref(false)
const detent = () => window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'detent' }))
function toggleAll() {
  detent()
  all.value = !all.value
}
function showBeat(i: number) {
  detent()
  beat.value = i
  all.value = false
}

/* Act VI: pinned 3D Z-corridor on wide screens, plain flow otherwise */
const wide = ref(false)
const motion = computed(() => wide.value && state.isInfiniteEnabled && !state.isReducedMotion)

const section = ref<HTMLElement | null>(null)
const paras = ref<HTMLElement | null>(null)
const bracket = ref<HTMLElement | null>(null)
const filament = ref<SVGPathElement | null>(null)
const terminus = ref<HTMLElement | null>(null)
const loom = ref<InstanceType<typeof TrajectoryLoom> | null>(null)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

let visible = false
let last = -1
let beatNow = -1
let live = false
let spans: { top: number; height: number }[] = []
let unregister: (() => void) | null = null
let observer: IntersectionObserver | undefined
let query: MediaQueryList | undefined

function measure() {
  const root = paras.value
  if (!root) return
  spans = Array.from(root.querySelectorAll<HTMLElement>('.beat'), (el) => ({ top: el.offsetTop, height: el.offsetHeight }))
  beatNow = -1
  last = -1
}

function frame() {
  if (!visible || !motion.value || !section.value) return
  const box = section.value.getBoundingClientRect()
  const run = box.height - window.innerHeight
  const p = run > 0 ? clamp01(-box.top / run) : 0
  if (Math.abs(p - last) < 0.0004) return
  last = p

  if (filament.value) filament.value.style.strokeDashoffset = String(1 - clamp01(p * 1.08))
  loom.value?.update(p)

  const t = smooth(0.68, 0.9, p)
  if (terminus.value) {
    terminus.value.style.opacity = t.toFixed(3)
    terminus.value.style.transform = `translate3d(0, ${((1 - t) * 36).toFixed(1)}px, ${((t - 1) * 140).toFixed(1)}px) scale(${(0.95 + 0.05 * t).toFixed(3)})`
    const on = p > 0.74
    if (on !== live) {
      live = on
      terminus.value.classList.toggle('is-live', on)
    }
  }

  const next = p < 0.4 ? 0 : p < 0.72 ? 1 : 2
  if (next !== beatNow && spans[next] && bracket.value) {
    beatNow = next
    bracket.value.style.transform = `translate3d(0, ${spans[next].top}px, 0)`
    bracket.value.style.height = `${spans[next].height}px`
    paras.value?.querySelectorAll('.beat').forEach((el, i) => el.classList.toggle('is-active', i === next))
  }
}

/** keyboard focus inside a station or the terminus scrolls the runway to its beat */
function reveal(target: number) {
  if (!section.value) return
  const box = section.value.getBoundingClientRect()
  const run = box.height - window.innerHeight
  const cur = clamp01(-box.top / run)
  if (run > 0 && Math.abs(target - cur) > 0.05) window.scrollBy({ top: (target - cur) * run, behavior: 'auto' })
}

watch(motion, async () => {
  last = -1
  beatNow = -1
  live = false
  await nextTick()
  measure()
})

onMounted(() => {
  query = window.matchMedia('(min-width: 1024px)')
  wide.value = query.matches
  query.addEventListener('change', onQuery)
  window.addEventListener('resize', measure, { passive: true })
  if (section.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }, { rootMargin: '10% 0px' })
    observer.observe(section.value)
  } else visible = true
  unregister = registerTickerCallback(frame)
  nextTick(measure)
})
function onQuery(e: MediaQueryListEvent) { wide.value = e.matches }
onUnmounted(() => {
  query?.removeEventListener('change', onQuery)
  window.removeEventListener('resize', measure)
  observer?.disconnect()
  unregister?.()
})
</script>

<template>
  <section
    id="about" ref="section" data-act="about" class="relative z-10 overflow-x-clip" :class="{ 'is-motion': motion }"
    :style="{ minHeight: motion ? '280dvh' : '100dvh' }" aria-labelledby="about-title"
  >
    <div v-if="motion" class="pin">
      <div class="rail">
        <div class="identity">
          <span class="cat-avatar">
            <img :src="CAT_AVATARS.pfp" alt="Aaliyan's cat avatar" width="72" height="72" loading="lazy" decoding="async">
            <img class="cat-hover" :src="CAT_AVATARS.github" alt="" aria-hidden="true" width="72" height="72" loading="lazy" decoding="async">
          </span>
          <ul class="data-text m-0 grid min-w-0 list-none gap-1 p-0">
            <li :title="PROFILE.location">Islamabad · PKT</li>
            <li>Air University · BS CS</li>
            <li class="text-accent">Sideline Tech · Software Engineer</li>
          </ul>
        </div>
        <RippleHeading id="about-title" tag="h2" text="About" :radius="180" class="rail-title" />
        <div ref="paras" class="paras">
          <span ref="bracket" class="bracket" aria-hidden="true" />
          <p v-for="(paragraph, i) in BIO_PARAGRAPHS" :key="i" class="beat" :class="{ 'is-active': i === 0 }">{{ paragraph }}</p>
        </div>
      </div>

      <div class="corridor">
        <svg class="filament" viewBox="0 0 600 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path class="f-track" d="M300 70 C90 170 510 250 300 340 S140 500 300 590" />
          <path ref="filament" class="f-live" pathLength="1" d="M300 70 C90 170 510 250 300 340 S140 500 300 590" />
        </svg>
        <div class="world">
          <TrajectoryLoom ref="loom" corridor @reveal="reveal" />
        </div>
        <div ref="terminus" class="terminus" data-lenis-prevent @focusin="reveal(0.92)">
          <GitHubActivityField />
        </div>
      </div>
    </div>

    <div v-else class="cx-shell grid grid-cols-[minmax(0,1fr)] gap-12">
      <RippleHeading id="about-title" tag="h2" text="About" :radius="180" class="cx-title" />

      <div class="dossier">
        <div class="identity cx-obsidian self-start">
          <span class="cat-avatar">
            <img :src="CAT_AVATARS.pfp" alt="Aaliyan's cat avatar" width="72" height="72" loading="lazy" decoding="async">
            <img class="cat-hover" :src="CAT_AVATARS.github" alt="" aria-hidden="true" width="72" height="72" loading="lazy" decoding="async">
          </span>
          <ul class="data-text m-0 grid min-w-0 list-none gap-1 p-0">
            <li :title="PROFILE.location">Islamabad · PKT</li>
            <li>Air University · BS CS</li>
            <li class="text-accent">Sideline Tech · Software Engineer</li>
          </ul>
        </div>

        <div class="grid gap-4">
          <div class="flex flex-wrap gap-2" role="group" aria-label="Story">
            <button
              v-for="(name, i) in BEATS" :key="name" type="button" class="cx-btn interactive-chip btn-pill-kinetic tabular-nums"
              :aria-pressed="!all && beat === i" @click="showBeat(i)"
            >0{{ i + 1 }} / {{ name }}</button>
            <button type="button" class="cx-btn interactive-chip btn-pill-kinetic ml-auto" :aria-pressed="all" @click="toggleAll">Expand all</button>
          </div>
          <div class="story" :class="{ 'story--all': all }">
            <p v-for="(paragraph, i) in BIO_PARAGRAPHS" v-show="all || beat === i" :key="i" class="beat">{{ paragraph }}</p>
          </div>
        </div>
      </div>

      <TrajectoryLoom />

      <GitHubActivityField />
    </div>
  </section>
</template>

<style scoped>
.dossier { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
.identity { display: flex; align-items: center; gap: 1rem; }
.cat-avatar { position: relative; display: block; width: 4.5rem; height: 4.5rem; flex: none; border-radius: 0.5rem; overflow: hidden; border: 1px solid var(--ds-accent); }
.cat-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 0; object-fit: cover; }
.cat-avatar .cat-hover { opacity: 0; scale: 0.92; }
.cat-avatar:hover .cat-hover, .identity:hover .cat-hover { opacity: 1; scale: 1; }

.story { min-height: 9.5rem; }
.beat { margin: 0; max-width: 62ch; font-size: 1.125rem; line-height: 1.65; }
.story--all { display: grid; gap: 1rem; }

@media (min-width: 1024px) {
  .dossier { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
}

/* pinned corridor */
.pin {
  position: sticky; top: 0; height: 100dvh; box-sizing: border-box;
  display: grid; grid-template-columns: minmax(0, 40fr) minmax(0, 60fr); column-gap: clamp(1.5rem, 3vw, 3rem);
  width: min(100% - 3rem, 78rem); margin-inline: auto; padding-block: 4.75rem 1.25rem;
}
.rail { display: flex; flex-direction: column; gap: 0.9rem; min-width: 0; min-height: 0; justify-content: center; }
.rail-title { margin: 0; font-size: clamp(2rem, 5dvh + 0.5rem, 3.25rem); line-height: 1; }
.paras { position: relative; display: grid; gap: 0.7rem; padding-left: 1.1rem; }
.paras .beat { max-width: 60ch; font-size: clamp(0.875rem, 2.05dvh, 1.0625rem); line-height: 1.5; color: var(--ds-text-muted); }
.paras .beat.is-active { color: var(--ds-text); }
.bracket {
  position: absolute; left: 0; top: 0; width: 0.5rem; height: 0; pointer-events: none;
  border: 1px solid var(--ds-accent); border-right: 0; will-change: transform, height;
}

.corridor { position: relative; min-width: 0; min-height: 0; perspective: 1100px; perspective-origin: 50% 42%; }
.world { position: absolute; inset: 0; transform-style: preserve-3d; }
.filament { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.f-track, .f-live { fill: none; vector-effect: non-scaling-stroke; stroke-linecap: round; }
.f-track { stroke: var(--ds-border); stroke-width: 1; }
.f-live { stroke: var(--ds-accent); stroke-width: 1.5; stroke-dasharray: 1; stroke-dashoffset: 1; }
.terminus {
  position: absolute; inset: 0; z-index: 5; opacity: 0; overflow-y: auto; overscroll-behavior: contain; pointer-events: none;
  padding: 0.25rem; background: var(--ds-surface); will-change: transform, opacity; transform-origin: 50% 60%;
}
.terminus.is-live { pointer-events: auto; }

@media (prefers-reduced-motion: no-preference) {
  .beat { animation: unmask 620ms var(--ease-out-expo); }
  .cat-avatar img { transition: opacity 260ms var(--ease-out-quint), scale 260ms var(--ease-out-quint); }
  .bracket { transition: transform 520ms var(--ease-out-expo), height 520ms var(--ease-out-expo); }
  .paras .beat { transition: color 320ms var(--ease-out-quint); animation: none; }
}
@keyframes unmask { from { clip-path: inset(0 0 100% 0); translate: 0 0.75rem; } to { clip-path: inset(0); } }
</style>
