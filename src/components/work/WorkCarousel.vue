<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { getViewportSize, measure as measureTicker, registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { onThemeChange, useTheme } from '@/composables/useTheme'
import { ALL_PROJECTS, onProjectShotError, projectShot } from '@/data/portfolio'
import { chamberTransition, host, registerCardRect } from './chamberTransition'
import ProjectDetailView from './ProjectDetailView.vue'
import WormholePortalCanvas from './WormholePortalCanvas.vue'

const COUNT = ALL_PROJECTS.length
const LAST = COUNT - 1
const PERSPECTIVE = 2000
/** radians of orbit between neighbouring cards */
const TURN = 1.08
const Z_FRONT = 120
const Z_BACK = -950
const DRAG_PX_PER_CARD = 280
const DRAG_SLOP = 6

const state = useContinuumState()
const { theme } = useTheme()
let offTheme: (() => void) | undefined
const narrow = ref(false)
type Mode = 'ribbon' | 'strip' | 'grid'
const choice = ref<Mode | null>(null)
const mode = computed<Mode>(() => {
  if (state.isReducedMotion) return 'grid'
  const wanted = choice.value ?? 'ribbon'
  return wanted === 'ribbon' && narrow.value ? 'strip' : wanted
})
const modes = computed<[Mode, string][]>(() => {
  const all: [Mode, string][] = [['ribbon', 'Ribbon'], ['strip', 'Strip'], ['grid', 'Grid']]
  if (state.isReducedMotion) return []
  return narrow.value ? all.slice(1) : all
})
const pad = (n: number) => String(n).padStart(2, '0')
const foley = (detail: 'snap' | 'tick') => window.dispatchEvent(new CustomEvent('continuum:foley', { detail }))

const root = ref<HTMLElement | null>(null)
const viewport = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)
const track = ref<SVGSVGElement | null>(null)
const flow = ref<SVGPathElement | null>(null)
const slots = ref<HTMLElement[]>([])
const front = ref(0)
const dragging = ref(false)
const size = ref({ w: 0, h: 0, card: 0 })

// card indices; none of these drive rendering, so they stay out of Vue reactivity
let current = 0
let scrollPos = 0
let offset = 0
let drawn = ''
/** degrees of spring-damped lean, fed by drag, wheel and swipe velocity */
let bank = 0
let bankVel = 0
let lastPos = 0
let drag: { id: number; x: number; from: number; moved: boolean } | null = null
let swallowClick = false
let rootDocTop = 0
let rootHeight = 0
let rootMeasured = false
let query: MediaQueryList | null = null
let observer: ResizeObserver | null = null
let unregister: (() => void) | null = null
let unregisterRect: (() => void) | null = null

const mod = (n: number, m: number) => ((n % m) + m) % m
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const smooth = (n: number) => { const t = clamp(n, 0, 1); return t * t * (3 - 2 * t) }

/** where a card sits on the helix, `d` cards away from the front one */
function helix(d: number) {
  const angle = d * TURN
  const sin = Math.sin(angle)
  const depth = (1 - Math.cos(clamp(angle, -Math.PI, Math.PI))) / 2
  return {
    x: sin * Math.min(size.value.w * 0.4, 680),
    y: d * Math.min(size.value.h * 0.17, 108),
    z: Z_FRONT + (Z_BACK - Z_FRONT) * depth,
    ry: -34 * sin,
    rz: 5 * sin,
    depth,
  }
}

/** screen-space rails under and over the cards, projected the same way CSS projects them */
const rails = computed(() => {
  const { w, h, card } = size.value
  const line = (rise: number) => {
    let path = ''
    for (let d = -3; d <= 3.001; d += 0.1) {
      const p = helix(d)
      const f = PERSPECTIVE / (PERSPECTIVE - p.z)
      path += `${path ? 'L' : 'M'}${(w / 2 + p.x * f).toFixed(1)} ${(h / 2 + (p.y + rise) * f).toFixed(1)}`
    }
    return path
  }
  return w ? { under: line(card * 0.4), over: line(-card * 0.4), mid: line(0) } : null
})

function lean(position: number, deltaMs: number) {
  const steps = clamp(deltaMs / (1000 / 60), 0.25, 3)
  const target = clamp(((position - lastPos) / steps) * -90, -6, 6)
  lastPos = position
  for (let left = steps; left > 0; left--) {
    const h = Math.min(1, left)
    bankVel = (bankVel + (target - bank) * 0.14 * h) * Math.pow(0.72, h)
    bank = clamp(bank + bankVel * h, -6, 6)
  }
  if (!target && Math.abs(bank) < 0.01 && Math.abs(bankVel) < 0.01) bank = bankVel = 0
}

let bankWritten = ''
function frame(_time: number, deltaMs: number) {
  const el = root.value
  if (mode.value === 'strip' && strip.value) {
    // measured in cards, so the lean matches the ribbon's
    lean(strip.value.scrollLeft / (size.value.card * 1.6 || 1), deltaMs)
    const next = `${bank.toFixed(2)}deg`
    if (next !== bankWritten) { bankWritten = next; strip.value.style.setProperty('--bank', next) }
    return
  }
  if (!el || mode.value !== 'ribbon' || !size.value.w) return
  if (!rootMeasured) measure()
  const vh = getViewportSize().height
  const rTop = rootDocTop - state.rawScrollY
  const rBottom = rTop + rootHeight
  if (rBottom < 0 || rTop > vh) return

  const travel = rootHeight - vh
  // short holds at both ends so 01 and 06 rest square to the viewer
  const progress = travel > 0 ? clamp((-rTop / travel - 0.05) / 0.9, 0, 1) : 0
  const next = progress * LAST
  if (!drag) offset *= Math.exp(-Math.abs(next - scrollPos))
  scrollPos = next
  current += (scrollPos + offset - current) * (1 - Math.pow(0.86, deltaMs / (1000 / 60)))
  if (Math.abs(scrollPos + offset - current) < 0.001) current = scrollPos + offset

  lean(current, deltaMs)
  const enter = smooth(1 - rTop / vh)
  const key = `${bank.toFixed(2)}|${current.toFixed(4)}|${enter.toFixed(3)}|${size.value.w}|${size.value.h}`
  if (key === drawn) return
  drawn = key

  slots.value.forEach((slot, i) => {
    const d = i - current
    const p = helix(d)
    const opacity = (1 - smooth((Math.abs(d) - 2.1) / 1.1)) * (0.2 + 0.8 * enter)
    slot.style.transform = `translate(-50%, -50%) translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, ${(p.z - (1 - enter) * 700).toFixed(1)}px) rotateY(${(p.ry + bank).toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg)`
    slot.style.opacity = opacity.toFixed(3)
    slot.style.pointerEvents = opacity > 0.1 ? 'auto' : 'none'
    slot.style.setProperty('--veil', (0.62 * smooth(p.depth * 1.6)).toFixed(3))
  })
  if (track.value) track.value.style.opacity = enter.toFixed(3)
  flow.value?.style.setProperty('stroke-dashoffset', `${(current * 260).toFixed(1)}`)

  front.value = clamp(Math.round(current), 0, LAST)
}

/** the card the ribbon is heading for, which is ahead of `front` mid-spin */
const heading = () => (mode.value === 'ribbon' ? clamp(Math.round(scrollPos + offset), 0, LAST) : front.value)

function goTo(index: number) {
  const i = mod(index, COUNT)
  if (mode.value === 'ribbon') {
    offset = i - scrollPos
    return
  }
  front.value = i
  const list = strip.value
  const item = slots.value[i]
  if (mode.value === 'strip' && list && item) {
    list.scrollTo({ left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2, behavior: 'smooth' })
  }
}

function onStripScroll() {
  const list = strip.value
  if (mode.value !== 'strip' || !list) return
  const centre = list.scrollLeft + list.clientWidth / 2
  const distance = slots.value.map((el) => Math.abs(el.offsetLeft + el.offsetWidth / 2 - centre))
  front.value = distance.indexOf(Math.min(...distance))
}

function onDown(event: PointerEvent) {
  if (mode.value !== 'ribbon' || !event.isPrimary || event.button !== 0) return
  swallowClick = false
  drag = { id: event.pointerId, x: event.clientX, from: scrollPos + offset, moved: false }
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
  offset = clamp(drag.from - dx / DRAG_PX_PER_CARD, -0.3, LAST + 0.3) - scrollPos
}

function onUp(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.id) return
  if (drag.moved) {
    swallowClick = true
    offset = heading() - scrollPos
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

const activeIndex = computed(() => ALL_PROJECTS.findIndex((p) => p.slug === chamberTransition.activeSlug))
const parted = computed(() => chamberTransition.phase === 'opening' || chamberTransition.phase === 'open')
/** the card the ghost is standing in for */
const lifted = (i: number) => i === activeIndex.value && !!chamberTransition.originRect && !state.isReducedMotion

// the slot, not the card: it never carries the receding offset
const cardRect = (slug: string) => slots.value[ALL_PROJECTS.findIndex((p) => p.slug === slug)]?.getBoundingClientRect() ?? null

function onCard(index: number, event: MouseEvent) {
  const onCue = !!(event.target as HTMLElement).closest('.cue')
  if (mode.value === 'ribbon' && index !== front.value && !onCue) return goTo(index)
  state.setCursor('default')
  const card = event.currentTarget as HTMLElement
  chamberTransition.originRect = card.getBoundingClientRect()
  chamberTransition.sourceEl = card
  goTo(index)
  state.selectProject(ALL_PROJECTS[index].slug)
}

function onFocus(index: number, event: FocusEvent) {
  if ((event.target as HTMLElement).matches(':focus-visible')) goTo(index)
}

function onKey(event: KeyboardEvent) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (mode.value === 'grid' || state.selectedProjectSlug || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  if ((event.target as Element).closest?.('input, select, textarea, [role="slider"], [role="tablist"]')) return
  const r = root.value?.getBoundingClientRect()
  const middle = window.innerHeight / 2
  if (!r || r.top > middle || r.bottom < middle) return
  event.preventDefault()
  goTo(clamp(heading() + (event.key === 'ArrowRight' ? 1 : -1), 0, LAST))
}

// follow prev/next inside the detail view, then hand focus back to that card
watch(() => state.selectedProjectSlug, async (slug, previous) => {
  const index = ALL_PROJECTS.findIndex((p) => p.slug === (slug ?? previous))
  if (index < 0) return
  goTo(index)
  if (slug) return
  await nextTick()
  const source = chamberTransition.sourceEl
  chamberTransition.sourceEl = null
  // the opening card if it is still the one shown, else that slot's cue
  const cue = source?.isConnected && slots.value[index]?.contains(source)
    ? source.querySelector<HTMLButtonElement>('.cue') ?? source
    : slots.value[index]?.querySelector<HTMLButtonElement>('.cue')
  cue?.focus({ preventScroll: true })
})

watch(front, () => foley('snap'))

/** FLIP: measure, relayout, then glide every card from where it was */
async function switchMode(next: Mode) {
  if (next === mode.value) return
  foley('tick')
  const keep = front.value
  const cards = slots.value.map((slot) => slot.firstElementChild as HTMLElement)
  const before = cards.map((card) => card.getBoundingClientRect())
  cards.forEach((card) => card.getAnimations().forEach((a) => a.id === 'flip' && a.cancel()))

  choice.value = next
  await nextTick()
  const el = root.value
  if (!el) return
  // the section changes height, so re-anchor the page on it
  measureTicker()
  const travel = next === 'ribbon' ? el.offsetHeight - window.innerHeight : 0
  const top = el.getBoundingClientRect().top + window.scrollY + travel * (0.05 + (0.9 * keep) / LAST)
  window.scrollTo({ top, behavior: 'instant' })
  front.value = keep
  const list = strip.value
  const item = slots.value[keep]
  if (list) list.scrollLeft = next === 'strip' && item ? item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2 : 0
  if (next === 'ribbon') {
    measure()
    scrollPos = current = lastPos = keep
    offset = 0
    drawn = ''
    frame(0, 1000 / 60)
  }
  await nextTick()

  cards.forEach((card, i) => {
    const from = before[i]
    const to = card.getBoundingClientRect()
    if (!from.width || !to.width) return
    // screen px back into the card's own space, which the helix may have scaled
    const k = to.width / card.offsetWidth
    const dx = (from.left + from.width / 2 - to.left - to.width / 2) / k
    const dy = (from.top + from.height / 2 - to.top - to.height / 2) / k
    const glide = card.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: 'translate(0px, 0px) scale(1)' }],
      { duration: 620, delay: Math.abs(i - keep) * 25, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
    )
    glide.id = 'flip'
  })
}

// the layouts share the DOM, so clear what the ticker wrote
watch(mode, () => {
  drawn = ''
  bank = bankVel = 0
  strip.value?.style.removeProperty('--bank')
  slots.value.forEach((slot) => slot.removeAttribute('style'))
})

const onQuery = () => { narrow.value = !!query?.matches }

function measure() {
  const el = viewport.value
  if (!el) return
  size.value = { w: el.clientWidth, h: el.clientHeight, card: slots.value[0]?.offsetHeight ?? 0 }
  if (root.value) {
    const r = root.value.getBoundingClientRect()
    rootDocTop = r.top + window.scrollY
    rootHeight = r.height
    rootMeasured = true
  }
}

onMounted(() => {
  query = window.matchMedia('(max-width: 767px)')
  onQuery()
  query.addEventListener('change', onQuery)
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', measure, { passive: true })
  observer = new ResizeObserver(measure)
  if (viewport.value) observer.observe(viewport.value)
  if (root.value) observer.observe(root.value)
  unregister = registerTickerCallback(frame)
  unregisterRect = registerCardRect(cardRect)
  // keeps the shared theme ref in sync when the root attribute changes outside setTheme
  offTheme = onThemeChange(() => {})
})

onUnmounted(() => {
  unregister?.()
  unregisterRect?.()
  offTheme?.()
  observer?.disconnect()
  query?.removeEventListener('change', onQuery)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', measure)
  state.setCursor('default')
})
</script>

<template>
  <section id="work" ref="root" data-act="work" class="work relative z-10" :style="{ minHeight: mode === 'ribbon' ? '420dvh' : '100dvh' }" aria-labelledby="work-title">
    <div class="stage" :class="[mode, { returning: chamberTransition.phase === 'closing' }]">
      <header id="work-title" class="head">
        <RippleHeading text="Work" class="title" />
        <div class="tools" data-no-blackhole>
          <div v-if="modes.length" class="chips" role="group" aria-label="Layout">
            <button v-for="[name, label] in modes" :key="name" type="button" class="chip interactive-chip" :aria-pressed="mode === name" @click="switchMode(name)">{{ label }}</button>
          </div>
          <p class="data-text counter">{{ pad(front + 1) }} / {{ pad(COUNT) }}</p>
          <nav v-if="mode !== 'grid'" class="controls" aria-label="Move through projects">
            <button type="button" class="chip interactive-chip" data-proximity aria-label="Previous project" @click="goTo(heading() - 1)">Prev</button>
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
            <button type="button" class="chip interactive-chip" data-proximity aria-label="Next project" @click="goTo(heading() + 1)">Next</button>
          </nav>
        </div>
      </header>

      <div class="aperture">
        <svg v-if="mode === 'ribbon' && rails" ref="track" class="track" aria-hidden="true">
          <path class="rail over" :d="rails.over" />
          <path ref="flow" class="rail flow" :d="rails.mid" />
          <path class="rail under" :d="rails.under" />
        </svg>
        <div
          ref="viewport"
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
          <div ref="strip" class="scroller" @scroll.passive="onStripScroll">
            <div class="helix">
              <div v-for="(p, i) in ALL_PROJECTS" :key="p.slug" ref="slots" class="slot">
                <article
                  class="card" data-proximity
                  :data-project-id="p.slug"
                  :class="{ front: mode === 'ribbon' && i === front, receded: parted && i !== activeIndex, before: i < activeIndex, lifted: lifted(i) }"
                  @click="onCard(i, $event)"
                  @pointerenter="state.setCursor('lens', mode !== 'ribbon' || i === front ? `Open ${p.number}` : `Show ${p.number}`)"
                  @pointerleave="state.setCursor('default')"
                >
                  <div class="chrome data-text" aria-hidden="true">
                    <span class="lights"><i /><i /><i /></span>
                    <span class="url">{{ host(p) }}</span>
                  </div>
                  <div class="shot">
                    <img :src="projectShot(p.slug, theme)" :alt="`${p.title} home page`" width="960" height="600" loading="lazy" decoding="async" draggable="false" @error="onProjectShotError($event, p.slug)">
                    <span class="glare" aria-hidden="true" />
                  </div>
                  <div class="meta">
                    <p class="data-text facts">
                      <span class="number">{{ p.number }} / {{ String(COUNT).padStart(2, '0') }}</span>
                      <span>{{ p.year }}</span>
                      <span class="kind">{{ p.kind === 'personal' ? 'Personal' : 'Sideline Technologies' }}</span>
                    </p>
                    <h3 class="name">{{ p.title }}</h3>
                    <button type="button" class="cue tactile" :aria-label="`Inspect project ${p.number}: ${p.title}`" aria-haspopup="dialog" @focus="onFocus(i, $event)">
                      Inspect project
                    </button>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
    <ProjectDetailView />
    <WormholePortalCanvas />
  </section>
</template>

<style src="./work.css"></style>
<style scoped>
.stage {
  --card-w: min(46vw, 680px, max(360px, (100dvh - 21rem) * 1.6));
  position: sticky;
  top: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  gap: 0.75rem;
  height: 100dvh;
  overflow: clip;
  padding: 5rem 0 1.25rem;
}
.head { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1.5rem; width: min(100%, 80rem); margin-inline: auto; padding-inline: clamp(1.25rem, 4vw, 3rem); }
.title { margin: 0; font-size: clamp(2.25rem, 4vw, 3.5rem); line-height: 1; letter-spacing: -0.03em; }
.aperture { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); min-height: 0; }
.track { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.rail { fill: none; stroke-width: 1; }
.rail.under { stroke: color-mix(in oklab, var(--ds-accent) 70%, transparent); stroke-width: 1.5; }
.rail.over { stroke: rgb(243 241 236 / 0.14); }
.rail.flow { stroke: color-mix(in oklab, var(--ds-accent) 45%, transparent); stroke-dasharray: 2 24; stroke-width: 2; }
.viewport { position: relative; min-height: 0; perspective: 2000px; touch-action: pan-y; cursor: grab; user-select: none; }
.viewport.dragging { cursor: grabbing; }
/* the 3d planes ignore the pointer so cards behind z = 0 stay clickable */
.scroller, .helix { position: absolute; inset: 0; transform-style: preserve-3d; pointer-events: none; }
.slot { position: absolute; top: 50%; left: 50%; width: var(--card-w); transform: translate(-50%, -50%); pointer-events: auto; }
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--ds-border);
  border-radius: 6px;
  background: var(--ds-surface-elevated);
  cursor: pointer;
}
/* non-selected cards bend away from the throat; transforming the card leaves the slot's helix alone */
.stage:not(.grid) .card { transition: transform 320ms var(--ease-out-quint), translate 320ms var(--ease-out-quint), scale 320ms var(--ease-out-quint), filter 320ms var(--ease-out-quint); }
.stage:not(.grid) .card.receded { transform: perspective(1200px) translateZ(-220px) rotateX(6deg) rotateY(-28deg); translate: 5rem 0; scale: 0.92; filter: opacity(0.35); }
.stage:not(.grid) .card.receded.before { transform: perspective(1200px) translateZ(-220px) rotateX(6deg) rotateY(28deg); translate: -5rem 0; }
/* held until the reverse tunnel starts to clear */
.stage.returning:not(.grid) .card { transition-delay: 240ms; }
.card.lifted { opacity: 0; }
/* atmospheric depth; --veil is 0 on the front card */
.card::before {
  --spot-x: inherit;
  --spot-y: inherit;
  content: '';
  position: absolute;
  z-index: 1;
  inset: 0;
  border: 1px solid transparent;
  border-radius: inherit;
  background: radial-gradient(8rem circle at var(--spot-x, 50%) var(--spot-y, 0%), var(--ds-particle-gold), transparent) border-box;
  mask: linear-gradient(var(--ds-text) 0 0) padding-box, linear-gradient(var(--ds-text) 0 0);
  mask-composite: exclude;
  opacity: 0;
  pointer-events: none;
}
.card:is(:hover, :focus-within)::before { opacity: 1; }
.card::after { content: ''; position: absolute; inset: 0; background: var(--ds-surface); opacity: var(--veil, 0); pointer-events: none; }
.card.front { border-color: color-mix(in oklab, var(--ds-accent) 70%, var(--ds-border)); box-shadow: 0 28px 60px -28px rgb(0 0 0 / 0.9); }
.shot { position: relative; overflow: hidden; aspect-ratio: 16 / 10; background: var(--ds-surface-interactive); }
.glare { position: absolute; inset: 0; background: linear-gradient(115deg, transparent 38%, rgb(243 241 236 / 0.16) 50%, transparent 62%); translate: -110% 0; pointer-events: none; }
.card.front .glare { animation: glare 900ms var(--ease-out-quint); }
.card:hover .glare { animation: glare-hover 800ms var(--ease-out-quint); }
@keyframes glare { from { translate: -110% 0; } to { translate: 110% 0; } }
@keyframes glare-hover { from { translate: -110% 0; } to { translate: 110% 0; } }
@media (prefers-reduced-motion: reduce) { .card .glare { display: none; } }
.stage.strip .card:not(.receded) { transform: perspective(1200px) rotateY(var(--bank, 0deg)); }
.shot img { display: block; width: 100%; height: 100%; object-fit: cover; }
.card:hover .cue, .cue:focus-visible { background-size: 100% 100%; border-color: var(--ds-accent); color: var(--ds-on-accent); }
/* a click on a background card brings it forward; keyboard can still reach its button */
.ribbon .card:not(.front) .cue { pointer-events: none; }
.tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.5rem 1rem; }
.counter { margin: 0; color: var(--ds-text-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.dots { display: flex; gap: 0.35rem; }
.dot { min-width: 2.5rem; padding-inline: 0.4rem; font-variant-numeric: tabular-nums; }
.dot[aria-current='true'] { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }

/* swipe strip (narrow) and static grid (reduced motion) */
.stage.strip, .stage.grid { position: static; height: auto; min-height: 100dvh; align-content: center; grid-template-rows: none; }
.stage.strip { --card-w: min(84vw, 420px); }
.strip .viewport, .grid .viewport { perspective: none; touch-action: auto; cursor: auto; user-select: auto; }
.stage.grid .scroller { position: static; pointer-events: auto; }
.stage.strip .scroller { position: relative; pointer-events: auto; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; }
.stage.strip .helix { position: static; display: flex; gap: 1rem; width: max-content; padding: 0.5rem max(1rem, calc((100vw - var(--card-w)) / 2)); pointer-events: auto; }
.stage.grid .helix { position: static; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); gap: 1.25rem; width: min(100%, 80rem); margin-inline: auto; padding-inline: clamp(1rem, 4vw, 3rem); pointer-events: auto; }
.stage.strip .slot, .stage.grid .slot { position: static; width: auto; transform: none; }
.stage.strip .slot { flex: none; width: var(--card-w); scroll-snap-align: center; }
.stage.strip .card, .stage.grid .card { height: 100%; }
@media (max-width: 767px) {
  .tools { width: 100%; justify-content: space-between; }
  .controls { width: 100%; justify-content: space-between; }
  .dots { order: 3; width: 100%; justify-content: space-between; }
}
.card:is(:hover, :focus-within) { border-color: var(--ds-accent); }
.card .meta, .card .url { user-select: text; }
.card:is(:hover, :focus-within) .meta { box-shadow: inset 2px 0 var(--ds-accent); }
.card:is(:hover, :focus-within) .number { color: var(--ds-particle-gold); }
.shot::after {
  content: '';
  position: absolute;
  inset: 0.45rem;
  pointer-events: none;
  background:
    linear-gradient(var(--ds-particle-gold) 0 0) left top / 1rem 1px,
    linear-gradient(var(--ds-particle-gold) 0 0) left top / 1px 1rem,
    linear-gradient(var(--ds-accent) 0 0) right bottom / 1rem 1px,
    linear-gradient(var(--ds-accent) 0 0) right bottom / 1px 1rem;
  background-repeat: no-repeat;
  opacity: 0;
}
.card:is(:hover, :focus-within) .shot::after { opacity: 1; }
@media (prefers-reduced-motion: no-preference) {
  .shot::after { transition: opacity 160ms ease-out; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .rail.over { stroke: rgb(11 22 38 / 0.14); }
:root[data-theme='light'] .card.front { box-shadow: var(--ds-shadow-lift), 0 0 0 1px color-mix(in srgb, var(--ds-frost-glint) 25%, transparent); }
:root[data-theme='light'] .card::before { background: radial-gradient(8rem circle at var(--spot-x, 50%) var(--spot-y, 0%), var(--ds-frost-glint), transparent) border-box; }
:root[data-theme='light'] .glare { background: linear-gradient(115deg, transparent 38%, rgb(255 255 255 / 0.55) 50%, transparent 62%); }

:root[data-theme='light'] .card {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .card:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .card:hover,
:root:not([data-theme='light']) .cue:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
