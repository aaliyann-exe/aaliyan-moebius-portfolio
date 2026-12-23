<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { getViewportSize, registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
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
  engineering: 'Engineering / Day',
  academia: 'Academia / Evening',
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
const lockedCompanion = computed(() => byId(locked.value).companion ?? null)
const preview = ref<MilestoneId | null>(null)
const scrubX = ref<number | null>(null)
const inspected = computed(() => preview.value ?? locked.value)
const activeTrack = computed(() => byId(inspected.value).track)
const xOfId = (id: MilestoneId) => entries.find((e) => e.id === id)!.x
const target = computed(() => (preview.value ? xOfId(preview.value) : (scrubX.value ?? xOfId(locked.value))))

// Each packet follows its entire branch, including the common stem.
const STEM = 'M40 204 H170'
const FORK_ENG = 'C245 204 245 120 320 120'
const FORK_UNI = 'H440 C500 204 500 288 560 288'
const routes = [
  { track: 'engineering', d: `${STEM} ${FORK_ENG} H960` },
  { track: 'academia', d: `${STEM} ${FORK_UNI} H960` },
] as const
const loom = ref<HTMLElement | null>(null)
const visible = ref(false)
const entered = ref(false)
const playhead = ref<HTMLElement | null>(null)
const month = ref(monthAt(target.value))
let current = target.value
let scrolled = 0
let glow = ''
let receivers: { el: HTMLElement; x: number }[] = []
function place(x: number) {
  current = x
  if (playhead.value) playhead.value.style.transform = `translate3d(${x}%, 0, 0)`
  month.value = monthAt(x)
  for (const { el, x: receiverX } of receivers) {
    const prox = Math.max(0, 1 - Math.abs(receiverX - x) / 9).toFixed(2)
    if (el.style.getPropertyValue('--prox') !== prox) el.style.setProperty('--prox', prox)
  }
}
let unregister: (() => void) | null = null
let observer: IntersectionObserver | undefined
let loomResize: ResizeObserver | undefined
let loomDocTop = 0
let loomHeight = 0
let loomMeasured = false
function measureLoom() {
  if (!loom.value) return
  const box = loom.value.getBoundingClientRect()
  loomDocTop = box.top + window.scrollY
  loomHeight = box.height
  loomMeasured = true
}
onMounted(() => {
  if (!loom.value) return
  const wide = window.matchMedia('(min-width: 768px)')
  receivers = Array.from(loom.value.querySelectorAll<HTMLElement>('[data-x]'), el => ({ el, x: Number(el.dataset.x) }))
  const packets = Array.from(loom.value.querySelectorAll<SVGPathElement>('.packet'), (el, i) => ({ el, phase: i * 140 }))
  measureLoom()
  loomResize = new ResizeObserver(measureLoom)
  loomResize.observe(loom.value)
  window.addEventListener('resize', measureLoom, { passive: true })
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      visible.value = entry.isIntersecting
      if (entry.isIntersecting) {
        entered.value = true
        measureLoom()
      }
    })
    observer.observe(loom.value)
  } else {
    entered.value = visible.value = true
  }
  place(target.value)
  unregister = registerTickerCallback((_time, deltaMs) => {
    if (!visible.value || state.isReducedMotion) return
    if (wide.matches) {
      if (!loomMeasured) measureLoom()
      const vh = getViewportSize().height
      const boxTop = loomDocTop - state.rawScrollY
      scrolled = Math.min(1, Math.max(0, (vh - boxTop) / (vh + loomHeight)))
      // the glow drives an SVG filter, so it moves in coarse steps
      const nextGlow = (Math.round(scrolled * 12) / 12).toFixed(2)
      if (nextGlow !== glow) loom.value!.style.setProperty('--glow', glow = nextGlow)
      for (const packet of packets) {
        const speed = packet.el.dataset.track === activeTrack.value ? 0.19 : 0.105
        packet.phase = (packet.phase + Math.min(64, deltaMs) * speed) % 500
        packet.el.style.strokeDashoffset = String(-((packet.phase + scrolled * 750) % 500))
      }
    }
    const gap = target.value - current
    if (gap === 0) return
    const next = Math.abs(gap) < 0.05
      ? target.value
      : current + gap * (1 - Math.exp(-deltaMs / 90))
    place(next)
  })
})
onUnmounted(() => {
  observer?.disconnect()
  loomResize?.disconnect()
  window.removeEventListener('resize', measureLoom)
  unregister?.()
})
watch([target, () => state.isReducedMotion], ([x, reduced]) => { if (reduced) place(x) })

const readout = computed(() => `${Math.floor(month.value / 12)} / ${String((month.value % 12) + 1).padStart(2, '0')}`)
const parallel = computed(() => month.value >= PARALLEL_FROM)
const engineering = computed(() => month.value >= INDUSTRY_FROM)
const badge = computed(() => (parallel.value ? 'PARALLEL / DAY + EVENING' : engineering.value ? 'INDUSTRY' : 'ORIGIN'))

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
function spotlight(event: PointerEvent) {
  if (event.pointerType === 'touch' || state.isReducedMotion) return
  const el = event.currentTarget as HTMLElement
  const box = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${event.clientX - box.left}px`)
  el.style.setProperty('--my', `${event.clientY - box.top}px`)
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
  <div ref="loom" class="loom cx-obsidian" :data-track="activeTrack"
    :class="{ 'is-eng': engineering, 'is-par': parallel, entered, visible, motion: !state.isReducedMotion }" data-no-blackhole>
    <header class="head">
      <RippleHeading tag="h3" text="Trajectory" class="title" />
      <div class="clock">
        <span class="badge data-text">{{ badge }}</span>
        <time class="readout font-display tabular-nums" :datetime="readout.replace(' / ', '-')">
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
        <span v-for="(x, i) in TIES" :key="x" class="tie" :data-x="x" :style="{ left: `${((x - 56) / 40) * 100}%`, '--i': i }"><i /></span>
      </div>
      <svg class="rails" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
        <path class="trunk draw" pathLength="1" :d="`${STEM} ${FORK_ENG}`" />
        <path class="trunk trunk--fine draw" pathLength="1" :d="`M170 204 ${FORK_UNI}`" />
        <path class="rail rail--eng draw" pathLength="1" d="M320 120 H960" />
        <path class="rail rail--uni draw" pathLength="1" d="M560 288 H960" />
        <path v-for="route in routes" :key="route.track" class="packet" :data-track="route.track" :d="route.d" pathLength="1000" />
      </svg>

      <span class="m-rail m-rail--eng" aria-hidden="true" />
      <span class="m-rail m-rail--uni" aria-hidden="true" />

      <span class="lane lane--eng data-text">Engineering</span>
      <span class="lane lane--uni data-text">Academia</span>
      <span class="gate" aria-hidden="true" />
      <span class="junction" aria-hidden="true" />

      <button
        v-for="(entry, i) in entries" :key="entry.id" type="button" class="node tactile"
        :class="[`node--${entry.id}`, `node--${entry.track}`, { 'is-companion': entry.id === lockedCompanion }]" :style="{ '--x': `${entry.x}%`, '--i': i }" :data-node="entry.id" :data-x="entry.x"
        :aria-pressed="locked === entry.id" aria-controls="about-milestone"
        @click="lock(entry.id)" @focus="lock(entry.id)"
        @pointerenter="hover($event, entry.id)" @pointermove="spotlight" @pointerleave="preview = null"
      >
        <span class="dot" aria-hidden="true" />
        <span class="tag">
          <span class="when data-text">{{ entry.dateShort }}</span>
          <span class="name">{{ entry.title }}</span>
          <span class="org">{{ entry.id === 'air-university' ? 'Air University / Evening' : entry.track === 'origin' ? entry.organisation : 'Sideline Technologies' }}</span>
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

      <p class="side side--uni m-0"><span class="data-text">Evening</span> Air University</p>
    </div>

    <div id="about-milestone" class="deck" tabindex="0" @pointermove="spotlight">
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
              <button type="button" class="chip tactile" aria-haspopup="dialog" @click="state.selectProject(project.slug)">{{ project.label }} <span aria-hidden="true"></span></button>
            </li>
          </ul>
        </div>
        <button v-if="entry.other" type="button" class="companion tactile" :class="`companion--${entry.other.track}`" @pointermove="spotlight" @click="jump(entry.other.id)">

          <span class="data-text">Alongside / {{ TRACK_LABEL[entry.other.track] }}</span>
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
.badge::before { content: ''; display: inline-block; width: 0.42rem; height: 0.42rem; margin-inline-end: 0.6rem; vertical-align: 0.09em; border-radius: 50%; background: currentColor; color: var(--ds-text-muted); }
.is-eng .badge::before { color: var(--eng); box-shadow: 0 0 7px currentColor; }
.readout { min-width: 6.5em; overflow: hidden; font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.05; text-align: right; }
.tickover { display: inline-block; }

/* narrow: twin vertical rails, one row per milestone */
.stage { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 0.5rem; row-gap: 0.625rem; }
.rails, .field, .lane, .gate, .junction, .axis, .playhead { display: none; }
.m-rail { position: relative; overflow: hidden; width: 2px; margin-left: 0.3rem; justify-self: start; }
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
.dot { position: relative; flex: none; width: 0.875rem; height: 0.875rem; border: 2px solid var(--c); border-radius: 50%; background: var(--ds-surface-elevated); box-shadow: 0 0 calc(var(--prox, 0) * 18px) var(--c); }
.dot::after, .node--sideline-engineer .dot::before { content: ''; position: absolute; inset: -5px; border: 1px solid var(--c); border-radius: 50%; opacity: 0; }
.node--sideline-engineer .dot::before { inset: -7px; border-style: dashed; opacity: 0.65; }
.node[aria-pressed='true'] .dot { background: var(--c); }
.node[aria-pressed='true'].node--academia { box-shadow: 0 0 0 2px var(--c), 0 0 16px color-mix(in srgb, var(--c) 45%, transparent); }
.node.is-companion { border-color: color-mix(in srgb, var(--c) 70%, transparent); border-style: dashed; box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 22%, transparent), 0 0 14px color-mix(in srgb, var(--c) 35%, transparent); }
.node.is-companion .dot { background: color-mix(in srgb, var(--c) 55%, var(--ds-surface-elevated)); }
.node.is-companion .dot::after { opacity: 0.9; }
.node--sideline-engineer .dot { border-radius: 2px; rotate: 45deg; }
.tag { display: grid; gap: 0.1rem; min-width: 0; }
.when { color: var(--c); }
.name { font-size: 0.95rem; line-height: 1.25; }
.org { font-size: 0.8rem; color: color-mix(in srgb, var(--ds-text) 55%, var(--ds-text-muted)); }

.beacon { grid-row: 5; display: flex; align-items: center; gap: 0.5rem; }
.beacon i { position: relative; width: 0.875rem; height: 0.875rem; border-radius: 50%; }
.beacon i::before, .beacon i::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1px solid; opacity: 0; }
.beacon--eng { grid-column: 1; color: var(--eng); }
.beacon--uni { grid-column: 2; color: var(--uni); }
.beacon i { background: currentColor; }

.split { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 0.5rem 0.75rem; visibility: hidden; }
.split.on { visibility: visible; }
.split > p:first-child { grid-column: 1 / -1; color: var(--ds-text-muted); }
.side { position: relative; overflow: hidden; display: grid; gap: 0.15rem; padding-block: 0.5rem; font-size: 0.95rem; }
.side::before, .side::after { content: ''; position: absolute; inset: 0 0 auto; height: 2px; background: var(--c); }
.side::before { opacity: 0.65; }
.side::after { background: linear-gradient(90deg, transparent 35%, var(--c) 47%, var(--ds-text) 50%, transparent 56%); }
.side--eng { --c: var(--eng); }
.side--eng span { color: var(--eng); }
.side--uni { --c: var(--uni); text-align: right; }
.side--uni span { color: var(--uni); }
.link { color: var(--ds-text-muted); }

/* panels share one cell, so switching never moves the page */
.deck { --c: var(--eng); position: relative; display: grid; border-top: 1px solid var(--ds-border); padding-top: 1.25rem; }
.loom[data-track='academia'] .deck { --c: var(--uni); }
.node::before, .deck::before, .companion::before {
  content: ''; position: absolute; inset: 0; pointer-events: none; border-radius: inherit; opacity: 0;
  background: radial-gradient(ellipse 11rem 7rem at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--c) 17%, transparent), transparent);
}
.deck::before { background: radial-gradient(ellipse 18rem 12rem at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--c) 8%, transparent), transparent); }
.panel { position: relative; }
.panel { grid-area: 1 / 1; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 1rem; visibility: hidden; }
.panel.on { visibility: visible; }
.meta { display: grid; align-content: start; gap: 0.35rem; color: var(--ds-text-muted); }
.track-name { color: var(--uni); }
.panel--engineering .track-name { color: var(--eng); }
.body { display: grid; align-content: start; gap: 0.5rem; }
.projects { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.25rem 0 0; padding: 0; list-style: none; }
.chip {
  position: relative; isolation: isolate; overflow: hidden;
  min-height: 2.75rem; padding: 0.4rem 0.85rem; border: 1px solid var(--ds-text-muted); border-radius: 2px;
  background: var(--ds-surface-interactive); color: var(--ds-text); font: inherit; font-size: 0.9rem; cursor: pointer;
}
.chip::before { content: ''; position: absolute; z-index: -1; inset: 0; background: var(--eng); transform: scaleX(0); transform-origin: left; }
.chip span { display: inline-block; margin-left: 0.12em; }
.chip:is(:hover, :focus-visible) { border-color: var(--eng); color: var(--ds-on-accent); }
.chip:is(:hover, :focus-visible)::before { transform: scaleX(1); }
.companion {
  --c: var(--uni); position: relative;
  display: grid; align-content: start; gap: 0.25rem; padding: 0.75rem 2rem 0.75rem 0.9rem; border: 1px solid var(--ds-border); border-top: 2px solid var(--c);
  border-radius: 0.375rem; background: var(--ds-surface); color: var(--ds-text); font: inherit; text-align: left; cursor: pointer;
}
.companion--engineering { --c: var(--eng); }
.companion .data-text { color: var(--uni); }
.companion--engineering .data-text { color: var(--eng); }
.companion .arrow { position: absolute; top: 0.6rem; right: 0.75rem; color: var(--c); }
.companion:is(:hover, :focus-visible) { border-top-color: color-mix(in srgb, var(--c) 55%, var(--ds-text)); background: var(--ds-surface-interactive); }
.node:is(:hover, :focus-visible) { border-color: var(--c); box-shadow: 0 0 14px color-mix(in srgb, var(--c) 18%, transparent); }
@media (hover: hover) {
  .node:hover::before, .deck:hover::before, .companion:hover::before { opacity: 1; }
}

/* wide: horizontal dual rail with playhead */
@media (min-width: 768px) {
  .stage { display: block; height: 25rem; overflow-x: clip; cursor: ew-resize; touch-action: pan-y; }
  .m-rail { display: none; }
  .rails { display: block; position: absolute; inset: 0; width: 100%; height: 100%; }
  .rails { pointer-events: none; }
  .rails path { fill: none; stroke-width: 2; }
  .trunk { stroke: var(--uni); }
  .trunk--fine { stroke-width: 1px !important; opacity: 0.55; }
  .rail { opacity: 0.35; }
  .rail--uni { opacity: 0.75; stroke-width: 2.5px; }
  .junction {
    display: block; position: absolute; z-index: 2; left: 56%; top: 72%; width: 0.875rem; height: 0.875rem; translate: -50% -50%;
    border-radius: 50%; border: 2px solid var(--ds-particle-gold); background: var(--ds-surface-elevated); pointer-events: none;
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--uni) 28%, transparent), 0 0 12px color-mix(in srgb, var(--ds-particle-gold) 60%, transparent);
  }
  .is-par .junction { background: var(--ds-particle-gold); }
  .rail--eng { stroke: var(--eng); }
  .rail--uni { stroke: var(--uni); }
  .is-eng .rail--eng, .is-par .rail--uni { opacity: 1; }
  .packet { display: none; stroke: var(--c); stroke-dasharray: 12 488; stroke-linecap: round; }
  .packet[data-track='engineering'] { --c: var(--eng); }
  .packet[data-track='academia'] { --c: var(--uni); }
  .loom[data-track='engineering'] .rail--eng, .loom[data-track='academia'] .rail--uni { filter: drop-shadow(0 0 calc(2px + var(--glow, 0) * 7px) currentColor); opacity: 1; }
  .rail--eng { color: var(--eng); }
  .rail--uni { color: var(--uni); }
  .loom[data-track='engineering'] .packet[data-track='engineering'], .loom[data-track='academia'] .packet[data-track='academia'] {
    stroke: color-mix(in srgb, var(--c) 62%, var(--ds-text)); stroke-width: 3;
  }

  .field {
    display: block; position: absolute; left: 56%; width: 40%; top: 30%; height: 42%;
    overflow: hidden; pointer-events: none; opacity: 0.5;
  }
  .is-par .field { opacity: 1; }
  .field::before { content: ''; position: absolute; inset: 0 -16px; background: repeating-linear-gradient(135deg, var(--ds-border) 0 1px, transparent 1px 8px); }
  .tie { position: absolute; inset-block: 0; width: 1px; opacity: calc(0.42 + 0.58 * var(--prox, 0)); background: linear-gradient(var(--eng), var(--uni)); }
  .tie i { position: absolute; left: -2px; top: calc(50% - 2.5px); width: 5px; height: 5px; border-radius: 50%; background: currentColor; color: var(--uni); scale: calc(1 + 0.7 * var(--prox, 0)); box-shadow: 0 0 7px currentColor; }

  .lane { display: block; position: absolute; z-index: 2; translate: 0 -50%; padding-block: 0.15rem; background: var(--ds-surface-elevated); }
  .lane--eng { top: 30%; left: 0; color: var(--eng); }
  .lane--uni { top: 86%; left: 0; color: var(--uni); }
  .gate { display: block; position: absolute; left: 72%; top: calc(30% - 1.1rem); width: 1px; height: 2.2rem; background: var(--eng); }

  /* the dot centre sits on the rail: padding 0.4rem + 1px border + half a dot */
  .node, .node--origin, .node--academia, .node--sideline-intern, .node--sideline-engineer {
    --pin: calc(0.4rem + 1px + 0.4375rem);
    position: absolute; z-index: 3; left: var(--x); width: 11rem; flex-direction: column; align-items: center;
    gap: 0.4rem; padding: 0.4rem; text-align: center;
  }
  .node--engineering { top: 30%; flex-direction: column-reverse; translate: -50% calc(-100% + var(--pin)); }
  .node--academia { top: 72%; translate: -50% calc(-1 * var(--pin)); min-width: 11rem; min-height: 3.5rem; border-color: color-mix(in srgb, var(--uni) 45%, var(--ds-border)); }
  .node--academia .tag { border-color: color-mix(in srgb, var(--uni) 55%, var(--ds-border)); background: color-mix(in srgb, var(--uni) 10%, rgb(17 17 21 / 0.92)); }
  .node--academia .name { color: var(--ds-text); font-weight: 600; }
  .node--academia:is(:hover, :focus-visible) { border-color: var(--ds-particle-gold); box-shadow: 0 0 0 2px color-mix(in srgb, var(--ds-particle-gold) 55%, transparent); }
  .node--academia:focus-visible { outline: 2px solid var(--ds-particle-gold); outline-offset: 2px; }
  .node--origin { top: 51%; width: 9.5rem; align-items: flex-start; text-align: left; translate: calc(-1 * var(--pin)) calc(-1 * var(--pin)); }
  .when { display: none; }
  /* keeps the playhead from striking through labels */
  .tag { justify-items: inherit; padding: 0.2rem 0.4rem; border: 1px solid var(--ds-border); border-radius: 0.25rem; background: rgb(17 17 21 / 0.9); }

  .beacon { position: absolute; left: 96%; translate: -0.4375rem -0.4375rem; flex-direction: column; align-items: flex-start; gap: 0.25rem; }
  .beacon--eng { top: 30%; }
  .beacon--uni { top: 72%; }

  .axis { display: block; position: absolute; inset: auto 0 0; height: 1.5rem; border-top: 1px solid var(--ds-border); color: var(--ds-text-muted); }
  .axis span { position: absolute; top: 0.35rem; translate: -50% 0; white-space: nowrap; }
  .axis span:first-child { translate: -0.4375rem 0; }
  .axis span:last-child { translate: -70% 0; }

  .playhead { display: block; position: absolute; inset: 0; z-index: 1; pointer-events: none; }
  .playhead span { position: absolute; top: 0; bottom: 1.5rem; left: 0; width: 1px; background: var(--eng); box-shadow: 0 0 6px var(--eng); }
  .playhead::before { content: ''; position: absolute; inset: 0 auto 1.5rem -2.5rem; width: 5rem; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--eng) 9%, transparent), transparent); }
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
  .motion { --running: paused; --settle: cubic-bezier(0.16, 1, 0.3, 1); }
  .motion.visible { --running: running; }
  .motion.entered .draw { stroke-dasharray: 1; animation: draw 620ms var(--settle) var(--delay, 0ms) backwards; }
  .trunk--fine { --delay: 160ms; }
  .rail--eng { --delay: 340ms; }
  .rail--uni { --delay: 530ms; }
  .motion.entered .node { animation: arrive 370ms var(--settle) calc(70ms + var(--i) * 145ms) backwards; }
  .motion.entered .packet { display: inline; animation: ignite 450ms ease-out 680ms backwards; }
  .motion .field::before { animation: weave 3.6s linear infinite var(--running); }
  .motion .tie i { animation: harmonic 3.2s ease-in-out calc(var(--i) * -0.53s) infinite alternate var(--running); }
  .motion .node--sideline-engineer .dot::before { animation: spin-slow 18s linear infinite var(--running); }
  .motion .beacon i { box-shadow: 0 0 9px currentColor; animation: breathe 3s ease-in-out infinite var(--running); }
  .motion .beacon i::before, .motion .beacon i::after { animation: sonar 3s ease-out infinite var(--running); }
  .motion .beacon i::after { animation-delay: -1.5s; }
  .motion .badge::before, .motion .split.on .link { animation: breathe 2.8s ease-in-out infinite var(--running); }
  .motion.is-par .badge::before { animation-name: alternating-signal; }
  .motion .split.on .side::after { animation: sweep 4.8s linear infinite var(--running); }
  .motion .split.on .side--uni::after { animation-direction: reverse; }
  .motion .m-rail::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 36%, var(--ds-text) 49%, transparent 52%); animation: descend 4s linear infinite var(--running); }
  .motion .m-rail--uni::after { animation-delay: -1.7s; }
  .motion[data-track='engineering'] .m-rail--eng::after, .motion[data-track='academia'] .m-rail--uni::after { animation-duration: 2.8s; }

  .motion .rail, .motion .field { transition: opacity 280ms, filter 200ms; }
  .motion :is(.node, .chip, .companion) { transition: transform 280ms var(--settle), border-color 180ms, box-shadow 180ms, background-color 180ms; }
  .motion :is(.node, .companion, .deck)::before { transition: opacity 180ms; }
  .motion .dot, .motion .arrow, .motion .chip span, .motion .chip::before { transition: transform 220ms var(--settle); }
  .motion .tickover { animation: tickover 210ms var(--settle); }
  .motion .panel.on :is(.meta, .body > *, .companion) { animation: masked-rise 340ms var(--settle) var(--delay, 0ms) backwards; }
  .body > :nth-child(1) { --delay: 35ms; }
  .body > :nth-child(2) { --delay: 65ms; }
  .body > :nth-child(3) { --delay: 95ms; }
  .body > :nth-child(4) { --delay: 125ms; }
  .companion { --delay: 150ms; }
  @media (hover: hover) {
    .motion .node:hover { transform: translateY(-3px); }
    .motion .node:hover .dot { transform: scale(1.16); }
    .motion .node:hover .dot::after { animation: sonar 1.45s ease-out infinite var(--running); }
    .motion :is(.companion, .chip):hover { transform: translateY(-2px); }
    .motion .companion:hover .arrow { transform: translateX(3px); }
    .motion .chip:hover span { transform: translate(2px, -2px); }
  }
}
@keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes arrive { from { opacity: 0; transform: translateY(6px); } }
@keyframes ignite { from { opacity: 0; } }
@keyframes weave { to { transform: translateX(11.314px); } }
@keyframes spin-slow { to { transform: rotate(1turn); } }
@keyframes breathe { 50% { opacity: 0.65; transform: scale(0.94); } }
@keyframes alternating-signal { 0%, 100% { color: var(--eng); } 50% { color: var(--uni); transform: scale(0.86); } }
@keyframes sonar { from { transform: scale(0.85); opacity: 0.8; } to { transform: scale(2.7); opacity: 0; } }
@keyframes sweep { from { transform: translateX(-100%); } 72%, to { transform: translateX(100%); } }
@keyframes descend { from { transform: translateY(-55%); } to { transform: translateY(65%); } }
@keyframes harmonic { from { translate: 0 -4.7rem; color: var(--eng); } to { translate: 0 4.7rem; color: var(--uni); } }
@keyframes tickover { from { transform: translateY(16%); color: var(--eng); } }
@keyframes masked-rise { from { opacity: 0; translate: 0 6px; clip-path: inset(0 0 22%); } to { clip-path: inset(0); } }
.node:is(:hover, :focus-visible) .when, .clock:hover .readout,
.meta span:hover, .side:hover .data-text { color: var(--ds-particle-gold); }
.deck:is(:hover, :focus-visible, :focus-within) { border-color: var(--ds-accent); }
.deck:focus-visible::before, .node:focus-visible::before, .companion:focus-visible::before { opacity: 1; }
.stage:has(.node--engineering:is(:hover, :focus-visible)) .rail--eng,
.stage:has(.node--academia:is(:hover, :focus-visible)) .rail--uni,
.stage:has(.node--origin:is(:hover, :focus-visible)) .trunk,
.rails .draw:hover { stroke: var(--ds-particle-gold); }
.stage:has(.node--engineering:is(:hover, :focus-visible)) .m-rail--eng,
.stage:has(.node--academia:is(:hover, :focus-visible)) .m-rail--uni,
.m-rail:hover { background: var(--ds-particle-gold); }
.rails .draw { pointer-events: stroke; }
@media (prefers-reduced-motion: no-preference) {
  :is(.node, .chip, .companion):active { scale: .97; }
}

/* ── Ice (light) theme ── */
@media (min-width: 768px) {
  :root[data-theme='light'] .tag { background: var(--ds-glass-strong); box-shadow: var(--ds-shadow-soft); }
  :root[data-theme='light'] .node--academia .tag { background: color-mix(in srgb, var(--uni) 10%, var(--ds-glass-strong)); }
}
</style>
