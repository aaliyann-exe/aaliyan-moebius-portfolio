<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { ALL_PROJECTS } from '@/data/portfolio'
import ProjectDetailView from './ProjectDetailView.vue'

const STEP = 360 / ALL_PROJECTS.length
const SPAN = STEP * (ALL_PROJECTS.length - 1)
const DRAG_DEG_PER_PX = 0.25
const DRAG_SLOP = 6

const state = useContinuumState()
const narrow = ref(false)
const flat = computed(() => state.isReducedMotion || narrow.value)

const root = ref<HTMLElement | null>(null)
const aperture = ref<HTMLElement | null>(null)
const ring = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)
const slots = ref<HTMLElement[]>([])
const front = ref(0)
/** front card once the ring has come to rest; remounts its title so glyphs measure flat */
const settled = ref(-1)
const dragging = ref(false)

// degrees; none of these drive rendering, so they stay out of Vue reactivity
let current = 0
let scrollAngle = 0
let offset = 0
let drag: { id: number; x: number; from: number; moved: boolean } | null = null
let swallowClick = false
let query: MediaQueryList | null = null
let unregister: (() => void) | null = null

const mod = (n: number, m: number) => ((n % m) + m) % m
const shortest = (deg: number) => mod(deg + 180, 360) - 180
const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

function frame(_time: number, deltaMs: number) {
  const el = root.value
  if (!el || flat.value || !ring.value || !aperture.value) return
  const r = el.getBoundingClientRect()
  const vh = window.innerHeight
  if (r.bottom < 0 || r.top > vh) return

  const travel = r.height - vh
  // short holds at both ends so 01 and 06 rest square to the viewer
  const progress = travel > 0 ? clamp01((-r.top / travel - 0.05) / 0.9) : 0
  const next = progress * SPAN
  if (!drag) offset *= Math.exp(-Math.abs(next - scrollAngle) / STEP)
  scrollAngle = next

  // the ring repeats every 360, so keep the manual offset on the short way round
  const turns = offset - shortest(offset)
  offset -= turns
  current -= turns
  current += (scrollAngle + offset - current) * (1 - Math.pow(0.86, deltaMs / (1000 / 60)))

  const enter = clamp01(1 - r.top / vh)
  const eased = enter * enter * (3 - 2 * enter)
  aperture.value.style.transform = `scale(${(0.78 + 0.22 * eased).toFixed(4)})`
  aperture.value.style.opacity = (0.25 + 0.75 * eased).toFixed(3)
  ring.value.style.transform = `translateZ(calc(var(--radius) * -1 - ${((1 - eased) * 520).toFixed(1)}px)) rotateY(${(-current).toFixed(3)}deg)`

  slots.value.forEach((slot, i) => {
    const facing = Math.cos(((i * STEP - current) * Math.PI) / 180)
    slot.style.setProperty('--lum', (0.4 + 0.6 * clamp01(facing) ** 2).toFixed(3))
  })

  front.value = mod(Math.round(current / STEP), ALL_PROJECTS.length)
  settled.value = !drag?.moved && Math.abs(scrollAngle + offset - current) < 0.2 && Math.abs(shortest(front.value * STEP - current)) < 1 ? front.value : -1
}

function goTo(index: number) {
  const i = mod(index, ALL_PROJECTS.length)
  if (flat.value) {
    const list = strip.value
    const item = slots.value[i]
    if (list && item) {
      list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: state.isReducedMotion ? 'auto' : 'smooth' })
    }
    front.value = i
    return
  }
  offset = current + shortest(i * STEP - current) - scrollAngle
}

function onStripScroll() {
  const list = strip.value
  if (!flat.value || !list) return
  const centre = list.scrollLeft + list.clientWidth / 2
  const distance = slots.value.map((el) => Math.abs(el.offsetLeft + el.offsetWidth / 2 - centre))
  front.value = distance.indexOf(Math.min(...distance))
}

function onDown(event: PointerEvent) {
  if (flat.value || !event.isPrimary || event.button !== 0) return
  swallowClick = false
  drag = { id: event.pointerId, x: event.clientX, from: scrollAngle + offset, moved: false }
}

function onMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  if (!(event.buttons & 1)) return onUp(event)
  const dx = event.clientX - drag.x
  if (!drag.moved) {
    if (Math.abs(dx) < DRAG_SLOP) return
    drag.moved = true
    dragging.value = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(drag.id)
  }
  offset = drag.from - dx * DRAG_DEG_PER_PX - scrollAngle
}

function onUp(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  if (drag.moved) {
    swallowClick = true
    offset = Math.round((scrollAngle + offset) / STEP) * STEP - scrollAngle
  }
  drag = null
  dragging.value = false
}

// the click that ends a drag must not open a project
function onClickCapture(event: MouseEvent) {
  if (!swallowClick) return
  swallowClick = false
  event.stopPropagation()
  event.preventDefault()
}

function open(index: number) {
  state.setCursor('default')
  goTo(index)
  state.selectProject(ALL_PROJECTS[index].slug)
}

function onFocus(index: number, event: FocusEvent) {
  if ((event.target as HTMLElement).matches(':focus-visible')) goTo(index)
}

// follow prev/next inside the detail view, then hand focus back to that card
watch(() => state.selectedProjectSlug, async (slug, previous) => {
  const index = ALL_PROJECTS.findIndex((p) => p.slug === (slug ?? previous))
  if (index < 0) return
  goTo(index)
  if (slug) return
  await nextTick()
  slots.value[index]?.querySelector<HTMLButtonElement>('.cue')?.focus({ preventScroll: true })
})

// flat and ring layouts share the DOM, so clear what the ticker wrote
watch(flat, (isFlat) => {
  if (!isFlat) return
  aperture.value?.removeAttribute('style')
  ring.value?.removeAttribute('style')
  slots.value.forEach((slot) => slot.style.removeProperty('--lum'))
  settled.value = -1
})

const onQuery = () => { narrow.value = !!query?.matches }

onMounted(() => {
  query = window.matchMedia('(max-width: 767px)')
  onQuery()
  query.addEventListener('change', onQuery)
  unregister = registerTickerCallback(frame)
})

onUnmounted(() => {
  unregister?.()
  query?.removeEventListener('change', onQuery)
  state.setCursor('default')
})
</script>

<template>
  <section id="work" ref="root" data-act="work" class="work relative z-10" :style="{ minHeight: flat ? '100dvh' : '320dvh' }" aria-labelledby="work-title">
    <div class="stage" :class="{ flat }">
      <header id="work-title" class="head">
        <RippleHeading text="Work" class="title" />
        <p class="data-text hint">{{ flat ? 'Swipe or use the arrows. Open any project.' : 'Scroll or drag to spin. Open any project.' }}</p>
      </header>

      <div ref="aperture" class="aperture">
        <div
          class="viewport"
          :class="{ dragging }"
          data-no-blackhole
          @pointerdown="onDown"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="onUp"
          @click.capture="onClickCapture"
          @dragstart.prevent
        >
          <div ref="strip" class="strip" @scroll.passive="onStripScroll">
            <div ref="ring" class="ring">
              <div v-for="(p, i) in ALL_PROJECTS" :key="p.slug" ref="slots" class="slot" :style="{ '--turn': `${i * STEP}deg` }">
                <!-- click sits here: a tilted card half falls behind its face for hit testing -->
                <div class="face" @click="open(i)">
                  <article
                    class="card proximity-card"
                    :class="{ front: !flat && i === front }"
                    data-proximity
                    :data-tilt="!flat && i === front ? '10' : undefined"
                    @pointerenter="state.setCursor('lens', `Open ${p.number}`)"
                    @pointerleave="state.setCursor('default')"
                  >
                    <div class="top data-text">
                      <span class="number">{{ p.number }}</span>
                      <span class="kind">{{ p.kind === 'personal' ? 'Personal' : 'Sideline Technologies' }}</span>
                    </div>
                    <RippleHeading :key="String(settled === i)" tag="h3" :text="p.title" :radius="140" class="name" />
                    <p class="tagline">{{ p.tagline }}</p>
                    <ul class="tags data-text" aria-label="Built with">
                      <li v-for="t in [p.accentTag, ...p.tech.slice(0, 3)]" :key="t" class="interactive-chip">{{ t }}</li>
                    </ul>
                    <button type="button" class="cue tactile" :aria-label="`Inspect project ${p.number}: ${p.title}`" aria-haspopup="dialog" @focus="onFocus(i, $event)">
                      Inspect project <span aria-hidden="true">→</span>
                    </button>
                  </article>
                </div>
                <div class="back" aria-hidden="true"><span>{{ p.number }}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav class="controls" aria-label="Spin through projects" data-no-blackhole>
        <button type="button" class="chip interactive-chip" data-proximity aria-label="Previous project" @click="goTo(front - 1)">← Prev</button>
        <div class="dots">
          <button
            v-for="(p, i) in ALL_PROJECTS"
            :key="p.slug"
            type="button"
            class="chip dot data-text interactive-chip"
            data-proximity
            :aria-current="i === front ? 'true' : undefined"
            :aria-label="`${p.number}: ${p.title}`"
            @click="goTo(i)"
          >{{ p.number }}</button>
        </div>
        <button type="button" class="chip interactive-chip" data-proximity aria-label="Next project" @click="goTo(front + 1)">Next →</button>
      </nav>
    </div>
    <ProjectDetailView />
  </section>
</template>

<style src="./work.css"></style>
<style scoped>
.stage {
  --card-w: clamp(340px, 27vw, 390px);
  --card-h: clamp(400px, 58dvh, 500px);
  --radius: calc(var(--card-w) * 1.18);
  position: sticky;
  top: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 0.75rem;
  height: 100dvh;
  overflow: clip;
  padding: 5rem 0 1.25rem;
}
.head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.25rem 1.5rem; width: min(100%, 80rem); margin-inline: auto; padding-inline: clamp(1.25rem, 4vw, 3rem); }
.title { margin: 0; font-size: clamp(2.25rem, 4vw, 3.5rem); line-height: 1; letter-spacing: -0.03em; }
.hint { margin: 0; color: var(--ds-text-muted); }
.aperture { display: grid; grid-template-columns: minmax(0, 1fr); min-height: 0; }
.viewport { display: grid; grid-template-columns: minmax(0, 1fr); align-items: center; perspective: 1400px; touch-action: pan-y; cursor: grab; user-select: none; }
.viewport.dragging { cursor: grabbing; }
.strip { transform-style: preserve-3d; }
.ring {
  position: relative;
  width: var(--card-w);
  height: var(--card-h);
  margin-inline: auto;
  transform: translateZ(calc(var(--radius) * -1));
  transform-style: preserve-3d;
}
.slot { position: absolute; inset: 0; transform: rotateY(var(--turn)) translateZ(var(--radius)); transform-style: preserve-3d; }
.face, .back { position: absolute; inset: 0; backface-visibility: hidden; }
.back {
  display: grid;
  place-items: center;
  border: 1px solid var(--ds-border);
  border-radius: 2px;
  background: rgb(17 17 21 / 0.82);
  color: var(--ds-text-muted);
  font-family: var(--ds-font-display);
  font-size: 5rem;
  opacity: var(--lum, 0.4);
  transform: rotateY(180deg);
}
.card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  height: 100%;
  padding: 1.5rem;
  border-radius: 2px;
  background: rgb(17 17 21 / 0.92);
  backdrop-filter: blur(12px);
  opacity: var(--lum, 1);
  cursor: pointer;
}
.card.front {
  opacity: 1;
  box-shadow: 0 0 0 1px color-mix(in oklab, var(--ds-accent) 65%, transparent), 0 0 48px -12px color-mix(in oklab, var(--ds-accent) 60%, transparent);
}
.top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; color: var(--ds-text-muted); }
.number { color: var(--ds-accent); font-size: 1.5rem; }
.kind { border: 1px solid var(--ds-border); border-radius: 2px; padding: 0.15rem 0.5rem; }
.name { margin: auto 0 0; font-size: clamp(2rem, 3vw, 2.6rem); line-height: 1.02; letter-spacing: -0.02em; }
.tagline { margin: 0; line-height: 1.4; }
.tags { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
.tags li { border: 1px solid var(--ds-border); border-radius: 2px; padding: 0.2rem 0.55rem; color: var(--ds-text-muted); }
.cue { display: flex; justify-content: space-between; align-items: center; min-height: 2.75rem; margin-top: 0.5rem; padding: 0.5rem 0 0; border: 0; border-top: 1px solid var(--ds-border); background: none; color: var(--ds-accent); font: inherit; font-weight: 600; cursor: pointer; }
.controls { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.5rem 1rem; padding-inline: 1rem; }
.dots { display: flex; gap: 0.35rem; }
.dot { min-width: 2.5rem; padding-inline: 0.4rem; }
.dot[aria-current='true'] { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }

/* flat strip: reduced motion and narrow screens */
.stage.flat { position: static; height: auto; min-height: 100dvh; align-content: center; grid-template-rows: auto auto auto; }
.flat .viewport { perspective: none; touch-action: auto; cursor: auto; user-select: auto; }
.flat .strip { overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; }
.flat .ring { display: flex; gap: 1rem; width: max-content; height: auto; margin: 0; padding: 0.5rem max(1rem, calc((100vw - min(84vw, 390px)) / 2)); transform: none; }
.flat .slot { position: relative; inset: auto; width: min(84vw, 390px); transform: none; scroll-snap-align: center; }
.flat .face { position: relative; }
.flat .card { min-height: 24rem; }
.flat .back { display: none; }
@media (max-width: 767px) {
  .dots { order: 3; width: 100%; justify-content: center; }
}
</style>
