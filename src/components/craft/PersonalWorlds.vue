<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { PERSONAL_WORLDS, type PersonalWorld } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import WorldEmblem from './WorldEmblem.vue'
import './craft.css'

const state = useContinuumState()
const ROOMY = '(min-width: 768px) and (min-height: 620px)'
const roomy = ref(window.matchMedia(ROOMY).matches)
const pinned = computed(() => roomy.value && !state.isReducedMotion && !state.isCoarsePointer)

const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
const open = reactive(new Set<PersonalWorld['id']>())
const hovered = ref<PersonalWorld['id'] | null>(null)
const toggle = (id: PersonalWorld['id']) => (open.has(id) ? open.delete(id) : open.add(id))

interface Plate { center: number; numeral: HTMLElement; art: HTMLElement }
let plates: Plate[] = []
let travelX = 0
let viewWidth = 0
let last = -1
let visible = false
let unregister: (() => void) | null = null
let observer: IntersectionObserver | null = null
let resizer: ResizeObserver | null = null
let media: MediaQueryList | null = null

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const setBar = (p: number) => { if (bar.value) bar.value.style.transform = `scaleX(${p.toFixed(4)})` }

/** layout reads happen here, never per frame */
function measure() {
  const el = track.value
  if (!el) return
  viewWidth = el.parentElement!.clientWidth
  travelX = Math.max(0, el.scrollWidth - viewWidth)
  plates = Array.from(el.querySelectorAll<HTMLElement>('[data-plate]'), (li) => ({
    center: li.offsetLeft + li.offsetWidth / 2,
    numeral: li.querySelector<HTMLElement>('.numeral')!,
    art: li.querySelector<HTMLElement>('.art')!,
  }))
  last = -1
}

function reset() {
  if (track.value) { track.value.style.transform = ''; track.value.scrollLeft = 0 }
  for (const p of plates) { p.numeral.style.translate = ''; p.art.style.translate = '' }
  setBar(0)
}

function frame() {
  const host = root.value
  if (!host || !visible || !pinned.value || !track.value) return
  const rect = host.getBoundingClientRect()
  const p = clamp01(-rect.top / Math.max(1, rect.height - window.innerHeight))
  if (p === last) return
  last = p
  const x = p * travelX
  track.value.style.transform = `translate3d(${(-x).toFixed(1)}px, 0, 0)`
  setBar(p)
  for (const plate of plates) {
    const offset = Math.max(-1, Math.min(1, (plate.center - x - viewWidth / 2) / viewWidth))
    plate.numeral.style.translate = `${(offset * -110).toFixed(1)}px 0`
    plate.art.style.translate = `${(offset * 36).toFixed(1)}px 0`
  }
}

function onNativeScroll() {
  const el = track.value
  if (el && !pinned.value) setBar(clamp01(el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)))
}

function step(direction: 1 | -1) {
  const el = track.value
  const plate = el?.querySelector<HTMLElement>('[data-plate]')
  if (el && plate) el.scrollBy({ left: direction * (plate.offsetWidth + 24), behavior: state.isReducedMotion ? 'auto' : 'smooth' })
}

/** keyboard focus on an off-screen plate scrolls the page to the matching spot */
function onFocusin(event: FocusEvent) {
  const target = event.target as HTMLElement
  const host = root.value
  const li = target.closest<HTMLElement>('li')
  if (!pinned.value || !host || !li || !travelX || !target.matches(':focus-visible')) return
  const p = clamp01((li.offsetLeft + li.offsetWidth / 2 - viewWidth / 2) / travelX)
  const rect = host.getBoundingClientRect()
  window.scrollTo({ top: window.scrollY + rect.top + p * (rect.height - window.innerHeight), behavior: 'instant' })
}

const onMedia = () => { roomy.value = media!.matches }

watch(pinned, async () => {
  reset()
  await nextTick()
  measure()
})

onMounted(() => {
  media = window.matchMedia(ROOMY)
  media.addEventListener('change', onMedia)
  measure()
  resizer = new ResizeObserver(measure)
  if (track.value) resizer.observe(track.value)
  observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  if (root.value) observer.observe(root.value)
  unregister = registerTickerCallback(frame)
  void document.fonts?.ready.then(measure)
})

onUnmounted(() => {
  unregister?.()
  observer?.disconnect()
  resizer?.disconnect()
  media?.removeEventListener('change', onMedia)
})
</script>

<template>
  <section id="worlds" ref="root" data-act="worlds" class="relative z-10" :style="{ minHeight: pinned ? '240dvh' : '100dvh' }" aria-labelledby="worlds-title">
    <div class="viewport" :class="{ 'viewport--pinned': pinned }">
      <ul ref="track" class="track" data-no-blackhole :tabindex="pinned ? undefined : 0" aria-label="Off-screen worlds" @scroll.passive="onNativeScroll" @focusin="onFocusin">
        <li class="intro">
          <RippleHeading id="worlds-title" tag="h2" text="Off-screen, what fuels the craft." :radius="180" class="cx-title" />
          <p class="m-0 text-muted">Six things away from the editor.</p>
        </li>

        <li v-for="(w, i) in PERSONAL_WORLDS" :key="w.id" data-plate class="slot" :class="{ 'slot--low': i % 2 }">
          <span class="numeral font-display tabular-nums" aria-hidden="true">{{ i + 1 }}</span>
          <article
            class="plate proximity-card" :class="{ 'is-open': open.has(w.id) }" data-proximity data-tilt="10"
            @pointerenter="hovered = w.id" @pointerleave="hovered = null"
          >
            <div class="art"><WorldEmblem :id="w.id" :active="w.id === 'music' ? state.audio.playing : hovered === w.id" /></div>
            <RippleHeading tag="h3" :text="w.name" :radius="140" class="m-0 text-4xl" />
            <p class="m-0 text-lg text-gold">{{ w.line }}</p>
            <p :id="`world-${w.id}`" class="detail m-0">{{ w.detail }}</p>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="cx-btn interactive-chip" :aria-expanded="open.has(w.id)" :aria-controls="`world-${w.id}`" :aria-label="`${open.has(w.id) ? 'Less' : 'More'} about ${w.name}`" @click="toggle(w.id)">{{ open.has(w.id) ? 'Less' : 'More' }}</button>
              <button v-if="w.id === 'music'" type="button" class="cx-btn interactive-chip deck" @click="state.audio.togglePlay()">{{ state.audio.playing ? 'Pause Lo-Fi Deck' : 'Play Lo-Fi Deck' }}</button>
            </div>
          </article>
        </li>
      </ul>

      <div class="foot">
        <div class="rail" aria-hidden="true"><div ref="bar" class="rail-fill" /></div>
        <div v-if="!pinned" class="flex gap-2">
          <button type="button" class="cx-btn tactile" aria-label="Previous world" @click="step(-1)">←</button>
          <button type="button" class="cx-btn tactile" aria-label="Next world" @click="step(1)">→</button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.viewport { display: flex; flex-direction: column; justify-content: center; gap: 1.5rem; min-height: 100dvh; padding-block: 5rem 2rem; }
.viewport--pinned { position: sticky; top: 0; height: 100dvh; overflow: clip; }
.track {
  position: relative; display: flex; align-items: center; gap: 1.5rem;
  margin: 0; padding: 4rem max(2.5rem, 6vw) 2.5rem; list-style: none;
  scroll-padding-inline: max(2.5rem, 6vw); /* snapping would otherwise eat the gutter */
  overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory;
}
.viewport--pinned .track { width: max-content; min-width: 100%; overflow: visible; scroll-snap-type: none; will-change: transform; }
.intro { flex: 0 0 min(30rem, 82vw); display: grid; gap: 1.25rem; scroll-snap-align: start; }
.slot { position: relative; isolation: isolate; flex: 0 0 min(25rem, 82vw); display: grid; scroll-snap-align: center; align-self: stretch; }
.viewport--pinned .slot { align-self: center; }
.viewport--pinned .slot--low { translate: 0 1.25rem; }
.numeral { position: absolute; z-index: -1; top: -5.5rem; right: -1rem; font-size: 11rem; line-height: 1; color: var(--ds-border); }
.plate { display: grid; align-content: start; gap: 0.75rem; padding: 1.5rem; border-radius: 0.5rem; background: var(--ds-surface-elevated); }
.art { height: clamp(7rem, 20dvh, 12rem); }
.detail { min-height: 5rem; opacity: 0; translate: 0 0.5rem; transition: opacity 220ms var(--ease-out-quint), translate 220ms var(--ease-out-quint); }
.plate:hover .detail, .plate.is-open .detail, .plate:focus-within .detail { opacity: 1; translate: 0 0; }
.deck { border-color: var(--ds-accent); }
.foot { display: flex; align-items: center; gap: 1.5rem; width: min(100% - 2rem, 76rem); margin-inline: auto; }
.rail { flex: 1; height: 2px; background: var(--ds-border); }
.rail-fill { height: 100%; background: var(--ds-accent); transform: scaleX(0); transform-origin: left; }
</style>
