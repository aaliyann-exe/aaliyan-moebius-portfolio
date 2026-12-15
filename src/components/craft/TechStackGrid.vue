<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { ALL_PROJECTS, TECH_STACK, type SkillLevel, type TechCategory, type TechItem } from '@/data/portfolio'
import TechIcon from './TechIcon.vue'
import './craft.css'

const CATEGORIES: readonly TechCategory[] = ['Writing', 'Building', '3D & Motion', 'Client & QA', 'Shipping']
const FILTERS = ['All', ...CATEGORIES] as const
const LEVELS: readonly SkillLevel[] = ['learning', 'working in it', 'comfortable']

const state = useContinuumState()

const filter = ref<(typeof FILTERS)[number]>('All')
const wide = ref(true)
/** pinned scroll runway: wide screens with motion allowed; everything else is a plain flow */
const scrub = computed(() => wide.value && state.isInfiniteEnabled && !state.isReducedMotion)
const activeIndex = ref(0)
const bleed = ref(false)
/** true once the visitor clicks or keyboard-activates a category or tool: scroll no longer drives selection */
let userPinned = false
const groups = computed(() => CATEGORIES
  .filter((c) => scrub.value || filter.value === 'All' || c === filter.value)
  .map((category) => ({ category, items: TECH_STACK.filter((t) => t.category === category) })))

const preview = ref<TechItem | null>(null)
const pinned = ref<TechItem | null>(null)
const pointed = ref('')
const flagship = computed(() => {
  const items = groups.value.flatMap((g) => g.items)
  return items.find((t) => t.id === 'vue') ?? items[0]
})
const representative = computed(() => {
  const items = TECH_STACK.filter((t) => t.category === CATEGORIES[activeIndex.value])
  return items.find((t) => t.id === 'vue') ?? items[0] ?? flagship.value
})
const current = computed(() => pinned.value ?? preview.value ?? (scrub.value ? representative.value : flagship.value))
const tick = () => window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'tick' }))
const bursts = reactive<Record<string, number>>({})

const warm = (category: TechCategory) => category === '3D & Motion' || category === 'Client & QA'

/** projects whose own tag list names this tool */
const shipped = computed(() => ALL_PROJECTS.filter((p) =>
  p.tech.some((t) => t === current.value.name || (current.value.id === 'vue' && t === 'Vue'))))

const closeButton = ref<HTMLButtonElement | null>(null)
let tileOpener: HTMLElement | null = null
let chipOpener: HTMLElement | null = null

function hover(event: PointerEvent, item: TechItem) {
  if (event.pointerType !== 'mouse') return
  tick()
  pointed.value = item.id
  preview.value = item
}

async function pin(event: MouseEvent, item: TechItem) {
  tick()
  tileOpener = event.currentTarget as HTMLElement
  if (scrub.value) { userPinned = true; activeIndex.value = Math.max(0, CATEGORIES.indexOf(item.category)) }
  pinned.value = item
  preview.value = item
  bursts[item.id] = (bursts[item.id] ?? 0) + 1
  if (wide.value) return
  await nextTick()
  closeButton.value?.focus({ preventScroll: true })
}

function release() {
  if (!pinned.value) return
  pinned.value = null
  if (!wide.value) tileOpener?.focus({ preventScroll: true })
}

function choose(next: (typeof FILTERS)[number]) {
  tick()
  filter.value = next
  const keeps = (item: TechItem | null) => !!item && (next === 'All' || item.category === next)
  if (!keeps(pinned.value)) pinned.value = null
  if (!keeps(preview.value)) preview.value = null
}

function chooseCategory(index: number) {
  tick()
  userPinned = true
  activeIndex.value = index
  if (pinned.value && pinned.value.category !== CATEGORIES[index]) pinned.value = null
  preview.value = null
}

function leaveMatrix() {
  pointed.value = ''
  preview.value = null
}

function openProject(event: MouseEvent, slug: string) {
  tick()
  chipOpener = event.currentTarget as HTMLElement
  state.selectProject(slug)
}

// after the detail view closes, focus comes back to the chip that opened it
watch(() => state.selectedProjectSlug, (slug) => {
  if (slug || !chipOpener) return
  const chip = chipOpener
  chipOpener = null
  setTimeout(() => chip.focus({ preventScroll: true }), 0)
})

// capture phase: an open project view owns Escape
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && !state.selectedProjectSlug) release()
}

const grid = ref<HTMLElement | null>(null)
const entered = ref(false)
const root = ref<HTMLElement | null>(null)
const chassis = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const rulerFill = ref<HTMLElement | null>(null)
const rulerPct = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
let nearObserver: IntersectionObserver | null = null
let near = false
let unregister: (() => void) | null = null
let pos = 0
let lastChassis = ''
let lastTrack = ''
let lastPct = -1

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

/** writes only GPU properties: chassis transform, track translate, ruler scale */
function apply(p: number, vh: number, lerpK: number) {
  const el = chassis.value
  const tr = track.value
  if (!el || !tr) return
  let scale = 1
  let rotate = 0
  let lift = 0
  if (p < 0.22) {
    const e = smooth(p / 0.22)
    scale = 0.8 + 0.2 * e
    rotate = 8 * (1 - e)
  } else if (p > 0.84) {
    const q = smooth((p - 0.84) / 0.16)
    scale = 1 - 0.1 * q
    lift = -0.04 * vh * q
    rotate = -6 * q
  }
  const css = `perspective(1400px) translate3d(0, ${lift.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rotate.toFixed(3)}deg)`
  if (css !== lastChassis) { lastChassis = css; el.style.transform = css }
  const isBleed = p >= 0.22
  if (isBleed !== bleed.value) bleed.value = isBleed

  const prog = clamp01((p - 0.22) / 0.62)
  const t = prog * CATEGORIES.length
  const i = Math.min(CATEGORIES.length - 1, Math.floor(t))
  const f = t - i
  // hold each discipline, glide between them over the last 30% of its segment
  const scroll = i + (i === CATEGORIES.length - 1 ? 0 : smooth(clamp01((f - 0.7) / 0.3)))
  const target = userPinned ? activeIndex.value : scroll
  pos += (target - pos) * lerpK
  if (Math.abs(target - pos) < 0.0005) pos = target
  const move = `translate3d(${(-pos * 100).toFixed(3)}%, 0, 0)`
  if (move !== lastTrack) { lastTrack = move; tr.style.transform = move; tr.style.setProperty('--pos', pos.toFixed(4)) }
  if (!userPinned) {
    const idx = Math.round(scroll)
    if (idx !== activeIndex.value) activeIndex.value = idx
  }
  if (rulerFill.value) rulerFill.value.style.transform = `scaleX(${prog.toFixed(4)})`
  const pct = Math.round(prog * 100)
  if (pct !== lastPct && rulerPct.value) { lastPct = pct; rulerPct.value.textContent = String(pct).padStart(2, '0') }
}

function resetUser() {
  if (!userPinned && !pinned.value) return
  userPinned = false
  pinned.value = null
}

function frame() {
  const host = root.value
  if (!scrub.value || !near || !host) return
  const vh = window.innerHeight
  const box = host.getBoundingClientRect()
  if (box.bottom <= 0 || box.top >= vh) { resetUser(); return }
  const p = clamp01(-box.top / Math.max(1, box.height - vh))
  apply(p, vh, 0.2)
}

function clearScrub() {
  lastChassis = ''; lastTrack = ''; lastPct = -1
  if (chassis.value) chassis.value.style.transform = ''
  if (track.value) { track.value.style.transform = ''; track.value.style.removeProperty('--pos') }
  bleed.value = false
  userPinned = false
}

watch(scrub, async (on) => {
  if (!on) { clearScrub(); return }
  await nextTick()
  pos = activeIndex.value
  const host = root.value
  if (host) {
    const box = host.getBoundingClientRect()
    apply(clamp01(-box.top / Math.max(1, box.height - window.innerHeight)), window.innerHeight, 1)
  }
})
let query: MediaQueryList | null = null
const onQuery = () => { wide.value = !!query?.matches }

onMounted(() => {
  query = window.matchMedia('(min-width: 1024px)')
  query.addEventListener('change', onQuery)
  onQuery()
  window.addEventListener('keydown', onKey, true)
  observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    entered.value = true
    observer?.disconnect()
  }, { rootMargin: '0px 0px -10% 0px' })
  if (grid.value) observer.observe(grid.value)
  nearObserver = new IntersectionObserver((entries) => {
    near = entries[entries.length - 1].isIntersecting
    if (!near) resetUser()
  }, { rootMargin: '300px 0px' })
  if (root.value) nearObserver.observe(root.value)
  unregister = registerTickerCallback(frame)
  if (scrub.value && root.value) {
    const box = root.value.getBoundingClientRect()
    apply(clamp01(-box.top / Math.max(1, box.height - window.innerHeight)), window.innerHeight, 1)
  }
})
onUnmounted(() => {
  unregister?.()
  nearObserver?.disconnect()
  observer?.disconnect()
  query?.removeEventListener('change', onQuery)
  window.removeEventListener('keydown', onKey, true)
})
</script>

<template>
  <section
    id="stack" ref="root" data-act="stack" class="stack relative z-10" :class="{ 'is-scrub': scrub }"
    :style="{ minHeight: scrub ? '260dvh' : '100dvh' }" aria-labelledby="stack-title"
  >
   <div class="pin">
    <div ref="chassis" class="chassis" :data-bleed="scrub ? bleed : undefined">
     <div class="bench">
      <template v-if="scrub">
        <span class="tick tick--tl" aria-hidden="true" /><span class="tick tick--tr" aria-hidden="true" />
        <span class="tick tick--bl" aria-hidden="true" /><span class="tick tick--br" aria-hidden="true" />
      </template>
    <div class="cx-shell grid grid-cols-[minmax(0,1fr)] gap-8">
      <header class="grid gap-6">
        <RippleHeading id="stack-title" tag="h2" text="Tools & Stack" :radius="180" class="cx-title" />
        <div v-if="scrub" class="flex flex-wrap gap-2" role="group" aria-label="Jump to a discipline">
          <button
            v-for="(c, i) in CATEGORIES" :key="c" type="button" class="cx-btn interactive-chip btn-pill-kinetic"
            :aria-pressed="activeIndex === i" @click="chooseCategory(i)"
          >{{ c }}</button>
        </div>
        <div v-else class="flex flex-wrap gap-2" role="group" aria-label="Filter tools by category">
          <button
            v-for="f in FILTERS" :key="f" type="button" class="cx-btn interactive-chip btn-pill-kinetic"
            :aria-pressed="filter === f" @click="choose(f)"
          >{{ f }}</button>
        </div>
        <div v-if="scrub" class="ruler" aria-hidden="true">
          <div class="ruler-line"><i ref="rulerFill" /></div>
          <span class="ruler-count data-text">{{ activeIndex + 1 }}/{{ CATEGORIES.length }} <b ref="rulerPct">00</b>%</span>
        </div>
      </header>

      <div class="matrix" @pointerleave="leaveMatrix">
        <div class="groups-host">
        <div ref="grid" class="groups" :class="{ 'is-in': entered }">
         <div ref="track" class="track">
          <div
            v-for="(group, gi) in groups" :key="group.category" class="group"
            :style="{ '--count': group.items.length, '--gi': gi }" :inert="scrub && gi !== activeIndex"
          >
            <h3 class="group-title data-text">{{ group.category }}</h3>
            <ul class="tiles m-0 list-none p-0">
              <li v-for="(t, i) in group.items" :key="t.id" class="slot" :style="{ '--i': i }">
                <button
                  type="button" class="tile proximity-card" :class="{ 'tile--warm': warm(t.category), 'is-current': current.id === t.id }"
                  data-proximity data-tilt="8" :aria-pressed="pinned?.id === t.id" aria-controls="stack-detail"
                  @pointerenter="hover($event, t)" @pointerleave="pointed = ''"
                  @focus="pointed = t.id; preview = t" @blur="pointed = ''"
                  @click="pin($event, t)"
                >
                  <TechIcon :name="t.icon" :live="pointed === t.id || pinned?.id === t.id" :burst="bursts[t.id] ?? 0" />
                  <span class="tile-name font-display">{{ t.name }}</span>
                </button>
              </li>
            </ul>
          </div>
         </div>
        </div>
        </div>

        <div class="rail">
          <Teleport to="body" :disabled="wide">
            <aside
              v-show="wide || (pinned && !state.selectedProjectSlug)" id="stack-detail"
              class="inspector" :class="{ 'inspector--drawer': !wide, 'tile--warm': warm(current.category) }"
              aria-label="Tool inspector" data-lenis-prevent data-no-blackhole
            >
              <div class="status">
                <button v-if="pinned" type="button" class="pill data-text tactile" @click="release">Unpin</button>
                <button v-if="!wide" ref="closeButton" type="button" class="cx-btn tactile" @click="release">Close</button>
              </div>

              <div :key="current.id" class="card">
                <div class="showcase">
                  <TechIcon :name="current.icon" live :burst="bursts[current.id] ?? 0" style="--ti-size: 5.5rem" />
                </div>
                <div>
                  <h3 class="m-0 font-display text-3xl">{{ current.name }}</h3>
                  <p class="data-text m-0 text-muted">{{ current.category }}</p>
                </div>

                <div v-if="current.skillLevel" class="grid gap-2">
                  <div class="meter" aria-hidden="true">
                    <span v-for="(level, i) in LEVELS" :key="level" :class="{ on: i <= LEVELS.indexOf(current.skillLevel) }" />
                  </div>
                  <p class="data-text m-0 text-accent">{{ current.skillLevel }}</p>
                  <p v-if="current.skillNote" class="m-0">{{ current.skillNote }}</p>
                </div>
                <p v-else class="m-0 text-muted">Part of the working kit. The projects below show it in use better than a self-rating would.</p>

                <div class="grid gap-2">
                  <h4 class="m-0 text-sm font-semibold">Shipped In</h4>
                  <ul v-if="shipped.length" class="m-0 flex list-none flex-wrap gap-2 p-0">
                    <li v-for="p in shipped" :key="p.slug">
                      <button type="button" class="cx-btn interactive-chip btn-pill-kinetic" @click="openProject($event, p.slug)">{{ p.title }}</button>
                    </li>
                  </ul>
                  <p v-else class="m-0 text-sm text-muted">I use this in my own time. I have yet to ship a project with it.</p>
                </div>
              </div>
            </aside>
          </Teleport>
        </div>
      </div>
      <p class="sr-only" role="status">{{ pinned ? `${pinned.name} pinned` : '' }}</p>
    </div>
     </div>
    </div>
   </div>
  </section>
</template>

<style scoped>
.matrix { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
.group-title { margin: 0 0 0.6rem; color: var(--ds-text-muted); font-weight: 500; }
.groups-host { container-type: inline-size; min-width: 0; }
.groups { display: flex; flex-wrap: wrap; align-content: start; gap: 1.25rem 0.75rem; }
.group { flex: 1 0 100%; min-width: 0; }
.tiles { display: grid; grid-template-columns: repeat(min(var(--count), 3), minmax(0, 1fr)); gap: 0.5rem; }
/* wide: a six-track composition (6 / 2 + 3 / 5 + 1), so no row is left ragged */
@container (min-width: 42rem) {
  .group { flex: var(--count) 1 calc(var(--count) * (100% - 3.75rem) / 6); }
  .tiles { grid-template-columns: repeat(var(--count), minmax(0, 1fr)); }
}
.slot { display: grid; min-width: 0; }
.tile {
  display: grid; justify-items: start; align-content: space-between; gap: 0.75rem;
  min-width: 0; min-height: 6.5rem; padding: 0.7rem; border-radius: 0.5rem;
  background: var(--ds-surface-elevated); color: var(--ds-text); font: inherit; text-align: left; cursor: pointer;
}
.tile-name { max-width: 100%; font-size: 0.8125rem; line-height: 1.2; overflow-wrap: anywhere; }
.tile:hover { border-color: color-mix(in srgb, var(--ds-accent) 60%, var(--ds-border)); }
.tile :deep(.ti) { transition: color 200ms var(--ease-out-quint), translate 200ms var(--ease-out-quint); }
.tile:hover :deep(.ti), .tile:focus-visible :deep(.ti), .tile.is-current :deep(.ti) { color: var(--ds-accent); translate: 0 -2px; }
.tile--warm:hover :deep(.ti), .tile--warm:focus-visible :deep(.ti), .tile--warm.is-current :deep(.ti) { color: var(--ds-particle-gold); }
.tile.is-current { background: var(--ds-surface-interactive); }
.tile[aria-pressed='true'] { border-color: var(--ds-accent); }

.inspector {
  display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 1rem;
  padding: 1.25rem; border: 1px solid var(--ds-border); border-radius: 0.75rem;
  background: var(--ds-surface-elevated); color: var(--ds-text);
  overflow-y: auto; overscroll-behavior: contain;
}
.inspector--drawer {
  position: fixed; z-index: 65; top: 4.5rem; bottom: 1rem; right: 0.75rem; width: min(21rem, calc(100vw - 1.5rem));
  border-color: var(--ds-accent);
}
.status { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; }
.pill {
  display: inline-flex; align-items: center; gap: 0.5rem; min-height: 2rem; padding: 0.25rem 0.75rem;
  border: 1px solid var(--ds-border); border-radius: 999px; background: var(--ds-surface); color: var(--ds-text-muted); font-size: 0.75rem;
}
button.pill { border-color: var(--ds-accent); color: var(--ds-text); cursor: pointer; }
.card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.showcase {
  display: grid; place-items: center; height: 9.5rem; border-radius: 0.5rem; overflow: hidden; color: var(--ds-accent);
  background:
    linear-gradient(var(--ds-border) 1px, transparent 1px) 0 0 / 100% 1.5rem,
    linear-gradient(90deg, var(--ds-border) 1px, transparent 1px) 0 0 / 1.5rem 100%,
    var(--ds-surface);
}
.inspector.tile--warm .showcase { color: var(--ds-particle-gold); }
.meter { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.3rem; }
.meter span { height: 0.4rem; border-radius: 999px; background: var(--ds-border); }
.meter span.on { background: var(--ds-accent); }

@media (min-width: 1024px) {
  .matrix { grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); }
  .inspector { position: sticky; top: 5rem; max-height: calc(100dvh - 6rem); }
  /* sticky needs the column to stretch the full matrix height */
  .rail { min-width: 0; }
}

/* clears the fixed navigation when the section is jumped to */
#stack { scroll-margin-top: 5rem; }
#stack:not(.is-scrub) .cx-shell { padding-top: 7.5rem; }

/* ---- pinned bleed workbench (wide, motion allowed) ---- */
.is-scrub .pin { position: sticky; top: 0; height: 100dvh; }
.is-scrub .chassis {
  position: relative; height: 100%; padding: 4.5rem 1.25rem 1.25rem; transform-origin: 50% 50%; will-change: transform; backface-visibility: hidden;
  background:
    linear-gradient(var(--ds-border) 1px, transparent 1px) 0 0 / 100% 1.25rem,
    linear-gradient(90deg, var(--ds-border) 1px, transparent 1px) 0 0 / 1.25rem 100%,
    var(--ds-surface);
}
.is-scrub .bench {
  position: relative; height: 100%; min-height: 0; overflow: clip; border: 1px solid var(--ds-text-muted); background: var(--ds-surface);
}
.is-scrub .cx-shell { width: 100%; height: 100%; padding: 1.25rem 1.75rem; align-content: start; gap: 1rem; grid-template-rows: auto minmax(0, 1fr); }
.is-scrub .cx-title { font-size: clamp(1.75rem, 3.2vw, 2.75rem); }
.is-scrub .matrix { min-height: 0; grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); align-items: stretch; }
.is-scrub .groups-host { overflow: clip; align-self: center; }
.is-scrub .groups { display: block; }
.is-scrub .track { display: flex; flex-wrap: nowrap; width: 100%; will-change: transform; }
.is-scrub .group { flex: 0 0 100%; min-width: 0; }
.is-scrub .group-title { font-family: var(--ds-font-display); font-size: clamp(1.5rem, 2.6vw, 2.25rem); color: var(--ds-text); margin-bottom: 1rem; }
.is-scrub .tiles { grid-template-columns: repeat(auto-fill, minmax(7.25rem, 1fr)); gap: 0.75rem; }
.is-scrub .tile { min-height: 8rem; }
.is-scrub .tile-name { font-size: 0.75rem; letter-spacing: -0.01em; }
.is-scrub .slot:nth-child(odd) { --dir: 1; }
.is-scrub .slot:nth-child(even) { --dir: -1; margin-top: 1.25rem; }
.is-scrub .slot { translate: calc((var(--pos, 0) - var(--gi)) * 34px * var(--dir, 1)) 0; }
.is-scrub .rail { min-height: 0; }
.is-scrub .inspector { top: 0; max-height: 100%; height: 100%; }
.is-scrub .showcase { height: 6.5rem; }
.is-scrub #stack-detail { min-height: 0; }
.tick { position: absolute; width: 0.9rem; height: 0.9rem; border: 0 solid var(--ds-accent); pointer-events: none; z-index: 1; }
.tick--tl { top: -1px; left: -1px; border-width: 2px 0 0 2px; }
.tick--tr { top: -1px; right: -1px; border-width: 2px 2px 0 0; }
.tick--bl { bottom: -1px; left: -1px; border-width: 0 0 2px 2px; }
.tick--br { bottom: -1px; right: -1px; border-width: 0 2px 2px 0; }
.chassis[data-bleed='true'] .tick { opacity: 0.35; }
.ruler { display: flex; align-items: center; gap: 1rem; }
.ruler-line { position: relative; flex: 1; height: 1px; background: var(--ds-border); }
.ruler-line i { position: absolute; inset: -1px 0 auto 0; height: 3px; background: var(--ds-accent); transform: scaleX(0); transform-origin: left center; }
.ruler-count { font-variant-numeric: tabular-nums; color: var(--ds-text-muted); font-size: 0.75rem; min-width: 6rem; text-align: right; }
.ruler-count b { font-weight: 500; color: var(--ds-text); }

@media (prefers-reduced-motion: no-preference) {
  .is-scrub .slot { transition: none; }
  .tile { transition: translate 220ms var(--ease-out-expo), scale 160ms var(--ease-out-quint), border-color 180ms, background-color 180ms; }
  .tile:hover { translate: 0 -3px; }
  .tile:active { scale: 0.97; }
  .slot { opacity: 0; }
  .is-in .slot { opacity: 1; animation: tile-in 600ms var(--ease-out-expo) calc(var(--i) * 45ms) backwards; }
  .card { animation: card-in 420ms var(--ease-out-expo); }
  .inspector--drawer { animation: drawer-in 420ms var(--ease-out-expo); }
}
@keyframes tile-in { from { opacity: 0; translate: 0 1.5rem; } }
@keyframes card-in { from { opacity: 0; translate: 1.25rem 0; scale: 0.97; } }
@keyframes drawer-in { from { opacity: 0; translate: 100% 0; } }
</style>
