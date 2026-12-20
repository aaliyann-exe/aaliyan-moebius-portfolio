<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { useContinuumState } from '@/composables/useMasterTicker'
import { ALL_PROJECTS, TECH_STACK, type SkillLevel, type TechCategory, type TechItem } from '@/data/portfolio'
import TechIcon from './TechIcon.vue'
import './craft.css'

const CATEGORIES: readonly TechCategory[] = ['Writing', 'Building', '3D & Motion', 'Client & QA', 'Shipping']
const FILTERS = ['All', ...CATEGORIES] as const
const LEVELS: readonly SkillLevel[] = ['learning', 'working in it', 'comfortable']

const state = useContinuumState()

const filter = ref<(typeof FILTERS)[number]>('All')
const groups = computed(() => CATEGORIES
  .filter((c) => filter.value === 'All' || c === filter.value)
  .map((category) => ({ category, items: TECH_STACK.filter((t) => t.category === category) })))

const preview = ref<TechItem | null>(null)
const pinned = ref<TechItem | null>(null)
const pointed = ref('')
const flagship = computed(() => {
  const items = groups.value.flatMap((g) => g.items)
  return items.find((t) => t.id === 'vue') ?? items[0]
})
const current = computed(() => pinned.value ?? preview.value ?? flagship.value)
const tick = () => window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'tick' }))
const bursts = reactive<Record<string, number>>({})

const warm = (category: TechCategory) => category === '3D & Motion' || category === 'Client & QA'

/** projects whose own tag list names this tool */
const shipped = computed(() => ALL_PROJECTS.filter((p) =>
  p.tech.some((t) => t === current.value.name || (current.value.id === 'vue' && t === 'Vue'))))

const wide = ref(true)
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
let observer: IntersectionObserver | null = null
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
})
onUnmounted(() => {
  observer?.disconnect()
  query?.removeEventListener('change', onQuery)
  window.removeEventListener('keydown', onKey, true)
})
</script>

<template>
  <section id="stack" data-act="stack" class="relative z-10" style="min-height: 100dvh" aria-labelledby="stack-title">
    <div class="cx-shell grid grid-cols-[minmax(0,1fr)] gap-8">
      <header class="grid gap-6">
        <RippleHeading id="stack-title" tag="h2" text="Tools & Stack" :radius="180" class="cx-title" />
        <div class="flex flex-wrap gap-2" role="group" aria-label="Filter tools by category">
          <button
            v-for="f in FILTERS" :key="f" type="button" class="cx-btn interactive-chip btn-pill-kinetic"
            :aria-pressed="filter === f" @click="choose(f)"
          >{{ f }}</button>
        </div>
      </header>

      <div class="matrix" @pointerleave="leaveMatrix">
        <div class="groups-host">
        <div ref="grid" class="groups" :class="{ 'is-in': entered }">
          <div v-for="group in groups" :key="group.category" class="group" :style="{ '--count': group.items.length }">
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
                  <span class="brk" aria-hidden="true" />
                  <TechIcon :name="t.icon" :live="pointed === t.id || pinned?.id === t.id" :burst="bursts[t.id] ?? 0" />
                  <span class="tile-name font-display">{{ t.name }}</span>
                </button>
              </li>
            </ul>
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
                  <span class="sheen" aria-hidden="true" />
                  <TechIcon :name="current.icon" live :burst="bursts[current.id] ?? 0" style="--ti-size: 5.5rem" />
                </div>
                <div>
                  <h3 class="m-0 font-display text-3xl">{{ current.name }}</h3>
                  <p class="data-text m-0 text-muted">{{ current.category }}</p>
                </div>

                <div v-if="current.skillLevel" class="grid gap-2">
                  <div class="meter" aria-hidden="true">
                    <span v-for="(level, i) in LEVELS" :key="level" :class="{ on: i <= LEVELS.indexOf(current.skillLevel), 'magma-meter': i <= LEVELS.indexOf(current.skillLevel) }" />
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
  </section>
</template>

<style scoped>
.matrix { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
.group-title { margin: 0 0 0.6rem; color: var(--ds-text-muted); font-weight: 500; }
.groups-host { container-type: inline-size; min-width: 0; }
.groups { display: flex; flex-wrap: wrap; align-content: start; gap: 1.25rem 0.75rem; }
.group { flex: 1 0 100%; min-width: 0; }
/* auto-fill keeps tiles >= 5.5rem at any width, so 9-item groups wrap cleanly */
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(5.5rem, 100%), 1fr)); gap: 0.5rem; }
.slot { display: grid; min-width: 0; }
.tile {
  display: grid; justify-items: start; align-content: space-between; gap: 0.75rem;
  min-width: 0; min-height: 6.5rem; padding: 0.7rem; border-radius: 0.5rem;
  background: var(--ds-surface-elevated); color: var(--ds-text); font: inherit; text-align: left; cursor: pointer;
}
.tile-name { max-width: 100%; font-size: 0.8125rem; line-height: 1.2; overflow-wrap: anywhere; }
.tile:is(:hover, :focus-visible) { border-color: color-mix(in srgb, var(--ds-accent) 60%, var(--ds-border)); }
.tile:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 3px; }
.tile.tile--warm:is(:hover, :focus-visible) { border-color: color-mix(in srgb, var(--ds-particle-gold) 60%, var(--ds-border)); }
.tile-name { transition: color 180ms var(--ease-out-quint); }
.tile:is(:hover, :focus-visible) .tile-name { color: var(--ds-text); text-shadow: 0 0 12px color-mix(in srgb, var(--ds-accent) 40%, transparent); }
.tile--warm:is(:hover, :focus-visible) .tile-name { text-shadow: 0 0 12px color-mix(in srgb, var(--ds-particle-gold) 40%, transparent); }
/* corner targeting brackets */
.brk {
  --b: var(--ds-accent); position: absolute; inset: 0.3rem; pointer-events: none; opacity: 0; z-index: 1;
  background:
    linear-gradient(var(--b), var(--b)) 0 0 / 0.55rem 1px no-repeat, linear-gradient(var(--b), var(--b)) 0 0 / 1px 0.55rem no-repeat,
    linear-gradient(var(--b), var(--b)) 100% 0 / 0.55rem 1px no-repeat, linear-gradient(var(--b), var(--b)) 100% 0 / 1px 0.55rem no-repeat,
    linear-gradient(var(--b), var(--b)) 0 100% / 0.55rem 1px no-repeat, linear-gradient(var(--b), var(--b)) 0 100% / 1px 0.55rem no-repeat,
    linear-gradient(var(--b), var(--b)) 100% 100% / 0.55rem 1px no-repeat, linear-gradient(var(--b), var(--b)) 100% 100% / 1px 0.55rem no-repeat;
}
.tile--warm .brk { --b: var(--ds-particle-gold); }
.tile:is(:hover, :focus-visible) .brk, .tile[aria-pressed='true'] .brk { opacity: 1; }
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
button.pill:is(:hover, :focus-visible) { background: var(--ds-surface-interactive); color: var(--ds-particle-gold); border-color: var(--ds-particle-gold); }
button.pill:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
button.pill:active { scale: 0.97; }
.inspector { transition: border-color 200ms var(--ease-out-quint), box-shadow 200ms var(--ease-out-quint); }
.inspector:hover { border-color: color-mix(in srgb, var(--ds-accent) 45%, var(--ds-border)); box-shadow: inset 2px 0 0 var(--ds-accent); }
.inspector.tile--warm:hover { border-color: color-mix(in srgb, var(--ds-particle-gold) 45%, var(--ds-border)); box-shadow: inset 2px 0 0 var(--ds-particle-gold); }
.inspector--drawer:hover { border-color: var(--ds-accent); }
.inspector h3, .inspector h4 { transition: color 180ms var(--ease-out-quint); }
.card:hover h3 { color: var(--ds-accent); }
.inspector.tile--warm .card:hover h3 { color: var(--ds-particle-gold); }
.card :is(.data-text, h4) { transition: color 180ms var(--ease-out-quint); }
.card:hover h4 { color: var(--ds-text); }
.sheen {
  position: absolute; inset: 0; pointer-events: none; opacity: 0; translate: -100% 0;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--ds-text) 12%, transparent) 50%, transparent 65%);
}
.showcase { position: relative; transition: box-shadow 200ms var(--ease-out-quint); }
.showcase:hover { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ds-accent) 55%, transparent); }
.showcase:hover .sheen { opacity: 1; translate: 100% 0; }
.inspector.tile--warm .showcase:hover { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ds-particle-gold) 55%, transparent); }
.meter span { transition: background-color 180ms var(--ease-out-quint), opacity 180ms; }
.meter:hover span.on, .meter:hover span:not(.on) { opacity: 1; }
.meter:hover span:not(.on) { background: color-mix(in srgb, var(--ds-accent) 28%, var(--ds-border)); }
.meter:hover span.on { background-color: var(--ds-particle-gold); }
.card p.data-text.text-accent:hover { color: var(--ds-particle-gold); }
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
.meter span { position: relative; height: 0.4rem; border-radius: 999px; background: var(--ds-border); }
.meter span.on { background-color: var(--ds-accent); }
:root:not([data-theme='light']) .meter span.on { overflow: hidden; background: linear-gradient(100deg, #86152b, #f06019 55%, #ffc355 82%, #b92920); box-shadow: 0 0 5px rgb(255 105 33 / 0.62), 0 0 12px rgb(232 63 18 / 0.32); }

@media (min-width: 1024px) {
  .matrix { grid-template-columns: minmax(0, 62fr) minmax(0, 38fr); }
  .inspector { position: sticky; top: 5rem; max-height: calc(100dvh - 6rem); }
  /* sticky needs the column to stretch the full matrix height */
  .rail { min-width: 0; }
}

/* clears the fixed navigation when the section is jumped to */
#stack { scroll-margin-top: 5rem; }
#stack > .cx-shell { padding-top: 7.5rem; }

@media (prefers-reduced-motion: no-preference) {
  .tile { transition: translate 220ms var(--ease-out-expo), scale 160ms var(--ease-out-quint), border-color 180ms, background-color 180ms; }
  .tile:hover { translate: 0 -3px; }
  .tile:active { scale: 0.97; }
  .tile:focus-visible { translate: 0 -3px; }
  .tile .brk { transition: opacity 180ms var(--ease-out-quint), scale 220ms var(--ease-out-expo); scale: 1.12; }
  .tile:is(:hover, :focus-visible) .brk, .tile[aria-pressed='true'] .brk { scale: 1; }
  .sheen { transition: translate 700ms var(--ease-out-expo), opacity 200ms; }
  .meter span { transition: background-color 180ms var(--ease-out-quint), opacity 180ms, scale 200ms var(--ease-out-quint); }
  .meter:hover span { scale: 1 1.5; }
  .inspector { transition: border-color 200ms var(--ease-out-quint), box-shadow 200ms var(--ease-out-quint), translate 220ms var(--ease-out-expo); }
  .inspector:hover { translate: 0 -2px; }
  .inspector--drawer:hover { translate: 0 0; }
  .slot { opacity: 0; }
  .is-in .slot { opacity: 1; animation: tile-in 600ms var(--ease-out-expo) calc(var(--i) * 45ms) backwards; }
  .card { animation: card-in 420ms var(--ease-out-expo); }
  .inspector--drawer { animation: drawer-in 420ms var(--ease-out-expo); }
}
@keyframes tile-in { from { opacity: 0; translate: 0 1.5rem; } }
@keyframes card-in { from { opacity: 0; translate: 1.25rem 0; scale: 0.97; } }
@keyframes drawer-in { from { opacity: 0; translate: 100% 0; } }

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .tile,
:root[data-theme='light'] .inspector,
:root[data-theme='light'] .showcase {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .tile:is(:hover, :focus-visible),
:root[data-theme='light'] .inspector:is(:hover, :focus-visible),
:root[data-theme='light'] .showcase:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }
:root[data-theme='light'] .pill {
  isolation: isolate; background: var(--ds-ice-glass-control, linear-gradient(145deg, rgb(255 255 255 / 0.62), rgb(200 228 243 / 0.38)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .pill:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .tile:is(:hover, :focus-visible),
:root:not([data-theme='light']) .inspector:is(:hover, :focus-visible),
:root:not([data-theme='light']) .pill:is(:hover, :focus-visible),
:root:not([data-theme='light']) .inspector--drawer:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
</style>
