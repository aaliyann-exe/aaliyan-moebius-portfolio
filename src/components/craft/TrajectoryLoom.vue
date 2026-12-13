<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { CLIENT_PROJECTS, TIMELINE, type MilestoneId, type TimelineEntry, type TrackId } from '@/data/portfolio'

const state = useContinuumState()

const monthIndex = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1
const today = new Date()
const NOW = Math.max(today.getFullYear() * 12 + today.getMonth(), monthIndex('2026-12'))
const INDUSTRY_FROM = monthIndex('2025-12')
const PARALLEL_FROM = monthIndex('2026-08')

/** [month, % across the stage]: spaced for reading, so the dense 2026 months stay apart */
const ANCHORS: readonly (readonly [number, number])[] = [
  [monthIndex('2022-09'), 4],
  [INDUSTRY_FROM, 32],
  [PARALLEL_FROM, 56],
  [monthIndex('2026-09'), 72],
  [NOW, 96],
]
function interpolate(value: number, from: 0 | 1): number {
  const to = from === 0 ? 1 : 0
  const last = ANCHORS.length - 1
  const v = Math.min(Math.max(value, ANCHORS[0][from]), ANCHORS[last][from])
  const i = Math.max(1, ANCHORS.findIndex((a) => a[from] >= v))
  const a = ANCHORS[i - 1]
  const b = ANCHORS[i]
  return a[to] + ((v - a[from]) / (b[from] - a[from])) * (b[to] - a[to])
}
const xOf = (month: number) => interpolate(month, 0)
const monthAt = (x: number) => Math.round(interpolate(x, 1))

const TRACK_LABEL: Record<TrackId, string> = {
  origin: 'Origin',
  engineering: 'Engineering · Day',
  academia: 'Academia · Evening',
}
const SHORT_PROJECT: Record<string, string> = {
  ruggedyann: 'Ruggedyann',
  'alluring-rugs': 'Alluring Rugs',
  'world-life-education-centre': 'World Life Edu',
}
function duration(entry: TimelineEntry): string {
  const months = (entry.end ? monthIndex(entry.end) : NOW) - monthIndex(entry.start)
  const years = Math.floor(months / 12)
  const rest = months % 12
  const span = [years && `${years} yr`, rest && `${rest} mo`].filter(Boolean).join(' ') || 'Under a month'
  return entry.end ? span : `${span} so far`
}
const byId = (id: MilestoneId) => TIMELINE.find((e) => e.id === id)!
const entries = TIMELINE.map((entry) => ({
  ...entry,
  x: xOf(monthIndex(entry.start)),
  span: duration(entry),
  projects: entry.projectSlugs.map((slug) => ({
    slug,
    label: SHORT_PROJECT[slug] ?? CLIENT_PROJECTS.find((p) => p.slug === slug)?.title ?? slug,
  })),
  other: entry.companion ? byId(entry.companion) : null,
}))

// opens on the most recent milestone
const locked = ref<MilestoneId>('sideline-engineer')
const preview = ref<MilestoneId | null>(null)
const scrubX = ref<number | null>(null)
const inspected = computed(() => preview.value ?? locked.value)
const xOfId = (id: MilestoneId) => entries.find((e) => e.id === id)!.x
const target = computed(() => (preview.value ? xOfId(preview.value) : (scrubX.value ?? xOfId(locked.value))))

/* playhead: glides on the shared ticker */
const playhead = ref<HTMLElement | null>(null)
const month = ref(monthAt(target.value))
let current = target.value
function place(x: number) {
  current = x
  if (playhead.value) playhead.value.style.transform = `translate3d(${x}%, 0, 0)`
  month.value = monthAt(x)
}
let unregister: (() => void) | null = null
onMounted(() => {
  place(target.value)
  unregister = registerTickerCallback((_time, deltaMs) => {
    const gap = target.value - current
    if (gap === 0) return
    const next = state.isReducedMotion || Math.abs(gap) < 0.05
      ? target.value
      : current + gap * (1 - Math.exp(-deltaMs / 90))
    place(next)
  })
})
onUnmounted(() => unregister?.())
watch(target, (x) => { if (state.isReducedMotion) place(x) })

const readout = computed(() => `${Math.floor(month.value / 12)} · ${String((month.value % 12) + 1).padStart(2, '0')}`)
const parallel = computed(() => month.value >= PARALLEL_FROM)
const engineering = computed(() => month.value >= INDUSTRY_FROM)
const badge = computed(() => (parallel.value ? 'PARALLEL · DAY + EVENING' : engineering.value ? 'INDUSTRY' : 'ORIGIN'))

/* selection */
const stage = ref<HTMLElement | null>(null)
const nodeEl = (id: MilestoneId) => stage.value?.querySelector<HTMLElement>(`[data-node="${id}"]`)
function lock(id: MilestoneId) {
  locked.value = id
  scrubX.value = null
}
function jump(id: MilestoneId) {
  lock(id)
  preview.value = null
  nodeEl(id)?.focus({ preventScroll: true })
}
function onKey(event: KeyboardEvent) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!step) return
  event.preventDefault()
  const i = entries.findIndex((e) => e.id === locked.value)
  jump(entries[(i + step + entries.length) % entries.length].id)
}
function hover(event: PointerEvent, id: MilestoneId) {
  if (event.pointerType === 'mouse') preview.value = id
}

/* scrubbing, horizontal layout only */
let dragging = false
const horizontal = () => window.matchMedia('(min-width: 768px)').matches
function scrub(event: PointerEvent) {
  if (!stage.value || !horizontal()) return
  if (event.pointerType !== 'mouse' && !dragging) return
  const box = stage.value.getBoundingClientRect()
  const x = Math.min(96, Math.max(4, ((event.clientX - box.left) / box.width) * 100))
  scrubX.value = x
  if (!dragging) return
  // a drag selects what was running at that point; the lower half reads the evening track
  const at = monthAt(x)
  const lower = event.clientY - box.top > box.height * 0.51
  locked.value = lower && at >= PARALLEL_FROM
    ? 'air-university'
    : [...entries].reverse().find((e) => e.track !== 'academia' && monthIndex(e.start) <= at)!.id
}
function down(event: PointerEvent) {
  if (!horizontal() || event.button !== 0 || (event.target as Element).closest('button')) return
  event.preventDefault()
  dragging = true
  stage.value?.setPointerCapture(event.pointerId)
  scrub(event)
}
function up() { dragging = false }
function leave() {
  if (dragging) return
  scrubX.value = null
  preview.value = null
}
function cancel() {
  dragging = false
  leave()
}

const TIES = [60, 66, 72, 78, 84, 90]
const AXIS = [
  { x: 4, label: 'Sep 2022' },
  { x: 32, label: 'Dec 2025' },
  { x: 56, label: 'Aug 2026' },
  { x: 72, label: 'Sep 2026' },
  { x: 96, label: 'Now' },
]
</script>

<template>
  <div class="loom cx-obsidian" :class="{ 'is-eng': engineering, 'is-par': parallel }" data-no-blackhole>
    <header class="head">
      <RippleHeading tag="h3" text="Trajectory" class="title" />
      <div class="clock">
        <span class="badge data-text">{{ badge }}</span>
        <time class="readout font-display tabular-nums" :datetime="readout.replace(' · ', '-')">
          <span :key="readout" class="tickover">{{ readout }}</span>
        </time>
      </div>
    </header>

    <div
      ref="stage" class="stage" role="group" aria-label="Career and study milestones"
      @keydown="onKey" @pointerdown="down" @pointermove="scrub" @pointerup="up"
      @pointercancel="cancel" @pointerleave="leave"
    >
      <div class="field" aria-hidden="true">
        <span v-for="(x, i) in TIES" :key="x" class="tie" :style="{ left: `${((x - 56) / 40) * 100}%`, '--i': i }"><i /></span>
      </div>
      <svg class="rails" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        <path class="trunk" d="M40 510 H170 C245 510 245 300 320 300" />
        <path class="trunk trunk--fine" d="M170 510 H440 C500 510 500 720 560 720" />
        <path class="rail rail--eng" d="M320 300 H960" />
        <path class="rail rail--uni" d="M560 720 H960" />
      </svg>

      <span class="m-rail m-rail--eng" aria-hidden="true" />
      <span class="m-rail m-rail--uni" aria-hidden="true" />

      <span class="lane lane--eng data-text">Engineering</span>
      <span class="lane lane--uni data-text">Academia</span>
      <span class="gate" aria-hidden="true" />

      <button
        v-for="entry in entries" :key="entry.id" type="button" class="node tactile"
        :class="[`node--${entry.id}`, `node--${entry.track}`]" :style="{ '--x': `${entry.x}%` }" :data-node="entry.id"
        :aria-pressed="locked === entry.id" aria-controls="about-milestone"
        @click="lock(entry.id)" @focus="lock(entry.id)"
        @pointerenter="hover($event, entry.id)" @pointerleave="preview = null"
      >
        <span class="dot" aria-hidden="true" />
        <span class="tag">
          <span class="when data-text">{{ entry.dateShort }}</span>
          <span class="name">{{ entry.title }}</span>
          <span class="org">{{ entry.id === 'air-university' ? 'Air University · Evening' : entry.track === 'origin' ? entry.organisation : 'Sideline Technologies' }}</span>
        </span>
      </button>

      <span class="beacon beacon--eng data-text"><i aria-hidden="true" />Now</span>
      <span class="beacon beacon--uni data-text"><i aria-hidden="true" />Now</span>

      <div class="axis data-text" aria-hidden="true">
        <span v-for="tick in AXIS" :key="tick.label" :style="{ left: `${tick.x}%` }">{{ tick.label }}</span>
      </div>
      <div ref="playhead" class="playhead" aria-hidden="true"><span /></div>
    </div>

    <div class="split" :class="{ on: parallel }">
      <p class="data-text m-0">Running in parallel</p>
      <p class="side side--eng m-0"><span class="data-text">Day</span> Sideline Technologies</p>
      <span class="link" aria-hidden="true">↔</span>
      <p class="side side--uni m-0"><span class="data-text">Evening</span> Air University</p>
    </div>

    <div id="about-milestone" class="deck">
      <article v-for="entry in entries" :key="entry.id" class="panel" :class="[`panel--${entry.track}`, { on: inspected === entry.id }]">
        <div class="meta data-text">
          <span class="track-name">{{ TRACK_LABEL[entry.track] }}</span>
          <span class="tabular-nums">{{ entry.date }}</span>
          <span class="tabular-nums">{{ entry.span }}</span>
        </div>
        <div class="body">
          <h4 class="m-0 font-display text-2xl">{{ entry.title }}</h4>
          <p class="m-0 text-muted">{{ entry.organisation }}</p>
          <p class="m-0 max-w-[62ch]">{{ entry.detail }}</p>
          <ul v-if="entry.projects.length" class="projects" aria-label="Shipped projects">
            <li v-for="project in entry.projects" :key="project.slug">
              <button type="button" class="chip tactile" aria-haspopup="dialog" @click="state.selectProject(project.slug)">{{ project.label }}</button>
            </li>
          </ul>
        </div>
        <button v-if="entry.other" type="button" class="companion tactile" :class="`companion--${entry.other.track}`" @click="jump(entry.other.id)">
          <span class="data-text">Alongside · {{ TRACK_LABEL[entry.other.track] }}</span>
          <span class="font-display text-lg">{{ entry.other.title }}</span>
          <span class="text-sm text-muted">{{ entry.other.organisation }}</span>
        </button>
      </article>
    </div>
  </div>
</template>

<style scoped>
.loom { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; --eng: var(--ds-accent); --uni: var(--ds-particle-gold); }

.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.75rem 1.5rem; }
.title { margin: 0; font-size: clamp(2rem, 4.5vw, 3.25rem); line-height: 1; }
.clock { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.25rem; }
.badge { min-width: 25ch; padding: 0.35rem 0.6rem; border: 1px solid var(--ds-text-muted); border-radius: 2px; text-align: center; }
.is-eng .badge { border-color: var(--eng); }
.is-par .badge { border-color: var(--uni); }
.readout { min-width: 6.5em; overflow: hidden; font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.05; text-align: right; }
.tickover { display: inline-block; }

/* narrow: twin vertical rails, one row per milestone */
.stage { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 0.5rem; row-gap: 0.625rem; }
.rails, .field, .lane, .gate, .axis, .playhead { display: none; }
.m-rail { width: 2px; margin-left: 0.3rem; justify-self: start; }
.m-rail--eng { grid-area: 2 / 1 / 6 / 2; background: var(--eng); }
.m-rail--uni { grid-area: 3 / 2 / 6 / 3; background: var(--uni); }
.node {
  --c: var(--ds-text-muted);
  position: relative; display: flex; align-items: flex-start; gap: 0.5rem; min-width: 0; padding: 0.6rem 0.5rem 0.6rem 0;
  border: 1px solid transparent; border-radius: 0.375rem; background: none; color: var(--ds-text);
  font: inherit; text-align: left; cursor: pointer; user-select: text;
}
.node--origin { --c: var(--uni); grid-area: 1 / 1 / 2 / 3; }
.node--engineering { --c: var(--eng); }
.node--academia { --c: var(--uni); grid-area: 3 / 2; }
.node--sideline-intern { grid-area: 2 / 1; }
.node--sideline-engineer { grid-area: 4 / 1; }
.node[aria-pressed='true'] { border-color: var(--c); background: var(--ds-surface-interactive); }
.dot { flex: none; width: 0.875rem; height: 0.875rem; border: 2px solid var(--c); border-radius: 50%; background: var(--ds-surface-elevated); }
.node[aria-pressed='true'] .dot { background: var(--c); }
.node--sideline-engineer .dot { border-radius: 2px; rotate: 45deg; }
.tag { display: grid; gap: 0.1rem; min-width: 0; }
.when { color: var(--c); }
.name { font-size: 0.95rem; line-height: 1.25; }
.org { font-size: 0.8rem; color: var(--ds-text-muted); }

.beacon { grid-row: 5; display: flex; align-items: center; gap: 0.5rem; }
.beacon i { position: relative; width: 0.875rem; height: 0.875rem; border-radius: 50%; }
.beacon i::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1px solid; opacity: 0; }
.beacon--eng { grid-column: 1; color: var(--eng); }
.beacon--uni { grid-column: 2; color: var(--uni); }
.beacon i { background: currentColor; }

.split { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 0.5rem 0.75rem; visibility: hidden; }
.split.on { visibility: visible; }
.split > p:first-child { grid-column: 1 / -1; color: var(--ds-text-muted); }
.side { display: grid; gap: 0.15rem; padding-block: 0.5rem; border-top: 2px solid; font-size: 0.95rem; }
.side--eng { border-color: var(--eng); }
.side--eng span { color: var(--eng); }
.side--uni { border-color: var(--uni); text-align: right; }
.side--uni span { color: var(--uni); }
.link { color: var(--ds-text-muted); }

/* panels share one cell, so switching never moves the page */
.deck { display: grid; border-top: 1px solid var(--ds-border); padding-top: 1.25rem; }
.panel { grid-area: 1 / 1; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 1rem; visibility: hidden; }
.panel.on { visibility: visible; }
.meta { display: grid; align-content: start; gap: 0.35rem; color: var(--ds-text-muted); }
.track-name { color: var(--uni); }
.panel--engineering .track-name { color: var(--eng); }
.body { display: grid; align-content: start; gap: 0.5rem; }
.projects { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.25rem 0 0; padding: 0; list-style: none; }
.chip {
  min-height: 2.75rem; padding: 0.4rem 0.85rem; border: 1px solid var(--ds-text-muted); border-radius: 2px;
  background: var(--ds-surface-interactive); color: var(--ds-text); font: inherit; font-size: 0.9rem; cursor: pointer;
}
.chip:hover { border-color: var(--eng); }
.companion {
  display: grid; align-content: start; gap: 0.25rem; padding: 0.75rem 0.9rem; border: 1px solid var(--ds-border); border-top: 2px solid var(--uni);
  border-radius: 0.375rem; background: var(--ds-surface); color: var(--ds-text); font: inherit; text-align: left; cursor: pointer;
}
.companion--engineering { border-top-color: var(--eng); }
.companion .data-text { color: var(--uni); }
.companion--engineering .data-text { color: var(--eng); }
.companion:hover { background: var(--ds-surface-interactive); }

/* wide: horizontal dual rail with playhead */
@media (min-width: 768px) {
  .stage { display: block; height: 25rem; overflow-x: clip; cursor: ew-resize; touch-action: pan-y; }
  .m-rail { display: none; }
  .rails { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
  .rails path { fill: none; stroke-width: 2px; vector-effect: non-scaling-stroke; }
  .trunk { stroke: var(--uni); }
  .trunk--fine { stroke-width: 1px !important; opacity: 0.55; }
  .rail { opacity: 0.35; }
  .rail--eng { stroke: var(--eng); }
  .rail--uni { stroke: var(--uni); }
  .is-eng .rail--eng, .is-par .rail--uni { opacity: 1; }

  .field {
    display: block; position: absolute; left: 56%; width: 40%; top: 30%; height: 42%;
    background: repeating-linear-gradient(135deg, var(--ds-border) 0 1px, transparent 1px 9px); opacity: 0.5;
  }
  .is-par .field { opacity: 1; }
  .tie { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ds-text-muted); opacity: 0.5; }
  .tie i { position: absolute; left: -2px; top: calc(50% - 2.5px); width: 5px; height: 5px; border-radius: 50%; background: var(--ds-text); }

  .lane { display: block; position: absolute; z-index: 2; translate: 0 -50%; padding-block: 0.15rem; background: var(--ds-surface-elevated); }
  .lane--eng { top: 30%; left: 0; color: var(--eng); }
  .lane--uni { top: 72%; right: calc(44% + 1.25rem); color: var(--uni); }
  .gate { display: block; position: absolute; left: 72%; top: calc(30% - 1.1rem); width: 1px; height: 2.2rem; background: var(--eng); }

  /* the dot centre sits on the rail: padding 0.4rem + 1px border + half a dot */
  .node, .node--origin, .node--academia, .node--sideline-intern, .node--sideline-engineer {
    --pin: calc(0.4rem + 1px + 0.4375rem);
    position: absolute; z-index: 2; left: var(--x); width: 11rem; flex-direction: column; align-items: center;
    gap: 0.4rem; padding: 0.4rem; text-align: center;
  }
  .node--engineering { top: 30%; flex-direction: column-reverse; translate: -50% calc(-100% + var(--pin)); }
  .node--academia { top: 72%; translate: -50% calc(-1 * var(--pin)); }
  .node--origin { top: 51%; width: 9.5rem; align-items: flex-start; text-align: left; translate: calc(-1 * var(--pin)) calc(-1 * var(--pin)); }
  .when { display: none; }
  /* keeps the playhead from striking through labels */
  .tag { justify-items: inherit; padding-inline: 0.25rem; background: var(--ds-surface-elevated); }
  .node[aria-pressed='true'] .tag { background: var(--ds-surface-interactive); }

  .beacon { position: absolute; left: 96%; translate: -0.4375rem -0.4375rem; flex-direction: column; align-items: flex-start; gap: 0.25rem; }
  .beacon--eng { top: 30%; }
  .beacon--uni { top: 72%; }

  .axis { display: block; position: absolute; inset: auto 0 0; height: 1.5rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
  .axis span { position: absolute; top: 0.35rem; translate: -50% 0; white-space: nowrap; }
  .axis span:first-child { translate: -0.4375rem 0; }
  .axis span:last-child { translate: -70% 0; }

  .playhead { display: block; position: absolute; inset: 0; pointer-events: none; }
  .playhead span { position: absolute; top: 0; bottom: 1.5rem; left: 0; width: 1px; background: var(--eng); }
  .playhead span::before { content: ''; position: absolute; top: 0; left: -3px; width: 7px; height: 7px; background: var(--eng); rotate: 45deg; }

  .split { grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr); }
  .split > p:first-child { grid-column: auto; }
  .side { display: block; }
  .side span { margin-right: 0.5rem; }

  .panel { grid-template-columns: 11rem minmax(0, 1fr); gap: 1rem 1.5rem; }
  .companion { grid-column: 2; }
}
@media (min-width: 1024px) {
  .panel { grid-template-columns: 13rem minmax(0, 1fr) 15rem; }
  .companion { grid-column: auto; }
}

@media (prefers-reduced-motion: no-preference) {
  .rail, .field { transition: opacity 400ms var(--ease-out-expo); }
  .node, .chip, .companion { transition: border-color 200ms, background-color 200ms; }
  .tickover { animation: tickover 260ms var(--ease-out-expo); }
  .panel.on { animation: rise 420ms var(--ease-out-expo); }
  .beacon i::after { animation: pulse 2.4s var(--ease-out-expo) infinite; }
  .is-par .tie i { animation: harmonic 2.8s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -0.47s); }
}
@keyframes tickover { from { translate: 0 45%; opacity: 0.3; } }
@keyframes rise { from { opacity: 0; translate: 0 0.75rem; } }
@keyframes pulse { from { scale: 1; opacity: 0.9; } to { scale: 2.6; opacity: 0; } }
@keyframes harmonic { from { translate: 0 -3.5rem; } to { translate: 0 3.5rem; } }
</style>
