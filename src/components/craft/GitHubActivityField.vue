<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { triggerShockwave } from '@/composables/useMasterTicker'
import { GITHUB_SNAPSHOT, type GithubData, type GithubDay } from '@/data/githubSnapshot'
import './craft.css'

const MODES = [
  { id: 'matrix', label: 'Matrix' },
  { id: 'tempo', label: 'Tempo' },
  { id: 'repos', label: 'Repos' },
] as const
type Mode = (typeof MODES)[number]['id']

const data = ref<GithubData>(GITHUB_SNAPSHOT)
const mode = ref<Mode>('matrix')
const spotlight = ref<'none' | 'streak' | 'busiest'>('none')
const hoverIdx = ref<number | null>(null)
const pinnedIdx = ref<number | null>(null)
const focusIdx = ref(0)
const lang = ref<string | null>(null)
const tempoNote = ref('')
const now = ref(Date.now())
const matrixEl = ref<HTMLElement | null>(null)
const pulse = ref(false)

const days = computed(() => data.value.weeks.flat())
const cols = computed(() => data.value.weeks.length)
const peak = computed(() => Math.max(1, ...days.value.map((d) => d.count)))
const busiestIdx = computed(() => days.value.findIndex((d) => d.date === data.value.busiestDay.date))
const streakSet = computed(() => {
  const { start, end } = data.value.longestStreak
  return new Set(days.value.filter((d) => d.date >= start && d.date <= end).map((d) => d.date))
})

const dayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
const weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' })
const rtf = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
const nf = new Intl.NumberFormat('en-US')
const utc = (date: string) => new Date(date + 'T00:00:00Z')
const plural = (n: number, one: string) => `${nf.format(n)} ${one}${n === 1 ? '' : 's'}`

function ago(iso: string) {
  const sec = Math.round((Date.parse(iso) - now.value) / 1000)
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]] as const) {
    if (Math.abs(sec) >= size) return rtf.format(Math.trunc(sec / size), unit)
  }
  return 'just now'
}

const monthLabels = computed(() => {
  const out: { col: number; text: string }[] = []
  let prev = -1
  data.value.weeks.forEach((w, i) => {
    const m = utc(w[0].date).getUTCMonth()
    if (m !== prev) out.push({ col: i + 1, text: monthFmt.format(utc(w[0].date)) })
    prev = m
  })
  if (out.length > 1 && out[1].col - out[0].col < 3) out.shift()
  return out
})

const tempo = computed(() => {
  const week = Array<number>(7).fill(0)
  const months = new Map<string, { label: string; total: number }>()
  for (const d of days.value) {
    const dt = utc(d.date)
    week[dt.getUTCDay()] += d.count
    const key = d.date.slice(0, 7)
    const entry = months.get(key) ?? { label: monthFmt.format(dt), total: 0 }
    entry.total += d.count
    months.set(key, entry)
  }
  const weekdays = week.map((total, i) => ({ label: weekdayFmt.format(new Date(Date.UTC(2024, 0, 7 + i))), total }))
  const monthly = [...months.values()]
  return {
    weekdays, monthly,
    weekMax: Math.max(1, ...weekdays.map((d) => d.total)),
    monthMax: Math.max(1, ...monthly.map((m) => m.total)),
  }
})

// language spectrum, ranked, tinted from the site palette so no stock language color leaks in
const TONES = ['var(--ds-accent)', 'var(--ds-particle-gold)', 'var(--ds-text)', 'var(--ds-text-muted)', 'color-mix(in oklab, var(--ds-accent) 50%, var(--ds-surface-interactive))', 'color-mix(in oklab, var(--ds-particle-gold) 45%, var(--ds-surface-interactive))']
const spectrum = computed(() => {
  const sizes = new Map<string, number>()
  for (const r of data.value.topRepos) for (const l of r.languages) sizes.set(l.name, (sizes.get(l.name) ?? 0) + l.size)
  const total = [...sizes.values()].reduce((a, b) => a + b, 0) || 1
  const ranked = [...sizes].sort((a, b) => b[1] - a[1])
  return ranked.map(([name, size], i) => ({ name, pct: (size / total) * 100, tone: TONES[Math.min(i, TONES.length - 1)] }))
})
const repoHasLang = (r: GithubData['topRepos'][number]) => !!lang.value && r.languages.some((l) => l.name === lang.value)
const langPct = computed(() => spectrum.value.find((s) => s.name === lang.value)?.pct ?? 0)
const matchCount = computed(() => data.value.topRepos.filter(repoHasLang).length)

const shownIdx = computed(() => hoverIdx.value ?? pinnedIdx.value)
const readout = computed(() => {
  if (mode.value === 'tempo' && tempoNote.value) return tempoNote.value
  if (mode.value === 'repos' && lang.value) return `${lang.value} is ${langPct.value.toFixed(1)}% of public code, found in ${plural(matchCount.value, 'repo')}.`
  if (mode.value === 'matrix' && shownIdx.value !== null) {
    const d = days.value[shownIdx.value]
    const pct = Math.round((d.count / peak.value) * 100)
    return `${dayFmt.format(utc(d.date))}: ${plural(d.count, 'contribution')}, level ${d.level} of 4, ${pct}% of the busiest day.`
  }
  const b = data.value.busiestDay
  return `Busiest day was ${dayFmt.format(utc(b.date))} with ${plural(b.count, 'contribution')}. Hover or arrow through the matrix to read any day.`
})

const near = computed(() => {
  const set = new Set<number>()
  const i = shownIdx.value
  if (i === null) return set
  for (const o of [-8, -7, -6, -1, 1, 6, 7, 8]) if (days.value[i + o]) set.add(i + o)
  return set
})

let lastTick = 0
function enter(i: number) {
  if (hoverIdx.value === i) return
  hoverIdx.value = i
  const t = performance.now()
  if (t - lastTick > 70) {
    lastTick = t
    window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'tick' }))
  }
}
function leave() { hoverIdx.value = null }

function cellClass(d: GithubDay, i: number) {
  return {
    [`lv${d.level}`]: true,
    near: near.value.has(i),
    lift: shownIdx.value === i,
    pinned: pinnedIdx.value === i,
    streak: spotlight.value === 'streak' && streakSet.value.has(d.date),
    dim: spotlight.value === 'streak' && !streakSet.value.has(d.date),
    beacon: pulse.value && spotlight.value === 'busiest' && i === busiestIdx.value,
  }
}

function pin(i: number, el: HTMLElement) {
  pinnedIdx.value = pinnedIdx.value === i ? null : i
  focusIdx.value = i
  const r = el.getBoundingClientRect()
  triggerShockwave(((r.left + r.width / 2) / window.innerWidth) * 2 - 1, 1 - ((r.top + r.height / 2) / window.innerHeight) * 2, 0.8)
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'snap' }))
}

function onKey(event: KeyboardEvent) {
  const step: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ArrowRight: 7, ArrowLeft: -7 }
  let to: number | undefined
  if (event.key in step) to = focusIdx.value + step[event.key]
  else if (event.key === 'Home') to = 0
  else if (event.key === 'End') to = days.value.length - 1
  if (to === undefined) return
  event.preventDefault()
  to = Math.min(days.value.length - 1, Math.max(0, to))
  focusIdx.value = to
  nextTick(() => matrixEl.value?.querySelector<HTMLElement>(`[data-i="${to}"]`)?.focus())
}

function setMode(m: Mode) {
  mode.value = m
  tempoNote.value = ''
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'detent' }))
}
function toggleSpot(kind: 'streak' | 'busiest') {
  const on = spotlight.value !== kind
  spotlight.value = on ? kind : 'none'
  mode.value = 'matrix'
  window.dispatchEvent(new CustomEvent('continuum:foley', { detail: 'detent' }))
  pulse.value = on && kind === 'busiest'
  if (!pulse.value) return
  pinnedIdx.value = busiestIdx.value
  focusIdx.value = busiestIdx.value
  nextTick(() => {
    const el = matrixEl.value?.querySelector<HTMLElement>(`[data-i="${busiestIdx.value}"]`)
    if (!el) return
    const r = el.getBoundingClientRect()
    triggerShockwave(((r.left + r.width / 2) / window.innerWidth) * 2 - 1, 1 - ((r.top + r.height / 2) / window.innerHeight) * 2, 0.8)
  })
}

const rangeLabel = computed(() => {
  const d = days.value
  return d.length ? `${shortFmt.format(utc(d[0].date))} ${utc(d[0].date).getUTCFullYear()} to ${shortFmt.format(utc(d[d.length - 1].date))} ${utc(d[d.length - 1].date).getUTCFullYear()}` : ''
})
const streakRange = computed(() => {
  const s = data.value.longestStreak
  return s.length ? `${shortFmt.format(utc(s.start))} to ${shortFmt.format(utc(s.end))}` : ''
})

onMounted(async () => {
  focusIdx.value = busiestIdx.value >= 0 ? busiestIdx.value : 0
  try {
    const res = await fetch('/api/github', { headers: { Accept: 'application/json' } })
    if (!res.ok) return
    const next = await res.json() as GithubData
    if (Array.isArray(next.weeks) && next.weeks.length > 40 && Array.isArray(next.topRepos)) {
      data.value = next
      now.value = Date.now()
      focusIdx.value = Math.min(focusIdx.value, next.weeks.flat().length - 1)
    }
  } catch { /* the bundled snapshot already shows real numbers */ }
})
</script>

<template>
  <section class="gh" aria-labelledby="gh-title">
    <div class="gh-head">
      <div>
        <RippleHeading id="gh-title" tag="h3" text="GitHub history" class="cx-sub gh-title" />
        <p class="gh-lede">Every square is a day. Poke around, pin a day, or let the buttons find the good ones.</p>
      </div>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Spotlight">
        <button type="button" class="cx-btn" :aria-pressed="spotlight === 'streak'" @click="toggleSpot('streak')">Peak streak</button>
        <button type="button" class="cx-btn" :aria-pressed="spotlight === 'busiest'" @click="toggleSpot('busiest')">Busiest day</button>
      </div>
    </div>

    <div class="cx-obsidian gh-panel">
      <div class="gh-stats">
        <dl class="stat" tabindex="0"><dt>Last 12 months</dt><dd class="tabular-nums">{{ nf.format(data.totalContributions) }}</dd><dd class="sub">{{ nf.format(data.commits) }} commits{{ data.pullRequests || data.issues ? `, ${data.pullRequests} PRs, ${data.issues} issues` : '' }}</dd></dl>
        <dl class="stat" tabindex="0"><dt>Current streak</dt><dd class="tabular-nums">{{ plural(data.currentStreak, 'day') }}</dd></dl>
        <dl class="stat" tabindex="0"><dt>Longest streak</dt><dd class="tabular-nums">{{ plural(data.longestStreak.length, 'day') }}</dd><dd class="sub tabular-nums">{{ streakRange }}</dd></dl>
        <dl class="stat" tabindex="0"><dt>Public repos</dt><dd class="tabular-nums">{{ data.repoCount }}</dd><dd class="sub tabular-nums">{{ nf.format(data.privateContributions) }} more contributions are private</dd></dl>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2" role="group" aria-label="View">
          <button v-for="m in MODES" :key="m.id" type="button" class="cx-btn gh-pill" :aria-pressed="mode === m.id" @click="setMode(m.id)">{{ m.label }}</button>
        </div>
        <span class="gh-range tabular-nums">{{ rangeLabel }}</span>
      </div>

      <p class="gh-readout tabular-nums" role="status" aria-live="polite">{{ readout }}</p>

      <div v-if="mode === 'matrix'" class="gh-scroll">
        <div class="gh-matrix-wrap" :style="{ '--cols': cols }">
          <div class="gh-months" aria-hidden="true">
            <span v-for="m in monthLabels" :key="m.col" :style="{ gridColumn: m.col }">{{ m.text }}</span>
          </div>
          <div ref="matrixEl" class="gh-matrix" role="group" :aria-label="`Contribution matrix, ${rangeLabel}. Arrow keys move between days, Enter pins one.`" @keydown="onKey" @mouseleave="leave">
            <button
              v-for="(d, i) in days" :key="d.date" type="button" class="cell" :class="cellClass(d, i)" :data-i="i"
              :tabindex="focusIdx === i ? 0 : -1"
              :aria-label="`${dayFmt.format(utc(d.date))}, ${plural(d.count, 'contribution')}`"
              @mouseenter="enter(i)" @focus="enter(i); focusIdx = i" @blur="leave" @click="pin(i, $event.currentTarget as HTMLElement)"
            />
          </div>
          <div class="gh-legend" aria-hidden="true">
            <span>Quiet</span>
            <i v-for="l in 5" :key="l" class="cell" :class="`lv${l - 1}`" />
            <span>Heavy</span>
          </div>
        </div>
      </div>

      <div v-else-if="mode === 'tempo'" class="gh-tempo">
        <section aria-label="Contributions by weekday">
          <h4 class="gh-h">By weekday</h4>
          <div class="bars bars--7">
            <button
              v-for="w in tempo.weekdays" :key="w.label" type="button" class="bar" :aria-label="`${w.label}: ${plural(w.total, 'contribution')}`"
              @mouseenter="tempoNote = `${w.label}: ${plural(w.total, 'contribution')} across the year.`" @focus="tempoNote = `${w.label}: ${plural(w.total, 'contribution')} across the year.`"
              @mouseleave="tempoNote = ''" @blur="tempoNote = ''"
            >
              <span class="track"><span class="fill magma-meter" :style="{ height: `${(w.total / tempo.weekMax) * 100}%` }" /></span>
              <span class="lab">{{ w.label }}</span>
            </button>
          </div>
        </section>
        <section aria-label="Contributions by month">
          <h4 class="gh-h">By month</h4>
          <div class="bars bars--m" :style="{ '--n': tempo.monthly.length }">
            <button
              v-for="(m, i) in tempo.monthly" :key="i" type="button" class="bar" :aria-label="`${m.label}: ${plural(m.total, 'contribution')}`"
              @mouseenter="tempoNote = `${m.label}: ${plural(m.total, 'contribution')}.`" @focus="tempoNote = `${m.label}: ${plural(m.total, 'contribution')}.`"
              @mouseleave="tempoNote = ''" @blur="tempoNote = ''"
            >
              <span class="track"><span class="fill magma-meter" :style="{ height: `${(m.total / tempo.monthMax) * 100}%` }" /></span>
              <span class="lab">{{ m.label }}</span>
            </button>
          </div>
        </section>
      </div>

      <ul v-else class="gh-repos">
        <li v-for="r in data.topRepos.slice(0, 6)" :key="r.name" class="repo" :class="{ hit: repoHasLang(r), miss: !!lang && !repoHasLang(r) }">
          <a :href="r.url" target="_blank" rel="noopener noreferrer" class="repo-link">
            <span class="repo-name">{{ r.name }}</span>
            <span class="repo-desc">{{ r.description || 'No description yet.' }}</span>
            <span class="repo-meta tabular-nums">{{ r.language || 'Mixed' }}, pushed {{ ago(r.pushedAt) }}</span>
          </a>
        </li>
      </ul>

      <div class="gh-spectrum">
        <h4 class="gh-h">Language spectrum</h4>
        <div class="spec" role="group" aria-label="Language proportions" @mouseleave="lang = null">
          <button
            v-for="s in spectrum" :key="s.name" type="button" class="seg" :class="{ on: lang === s.name, off: !!lang && lang !== s.name }"
            :style="{ flexGrow: s.pct, background: s.tone }" :aria-label="`${s.name}: ${s.pct.toFixed(1)} percent`"
            @mouseenter="lang = s.name" @focus="lang = s.name" @blur="lang = null"
          />
        </div>
        <ul class="spec-key tabular-nums">
          <li v-for="s in spectrum.slice(0, 6)" :key="s.name"><i :style="{ background: s.tone }" />{{ s.name }} {{ s.pct.toFixed(1) }}%</li>
        </ul>
      </div>

      <div class="gh-pushes">
        <h4 class="gh-h">Recent pushes</h4>
        <ol>
          <li v-for="p in data.recentPushes.slice(0, 3)" :key="p.pushedAt">
            <a :href="p.url" target="_blank" rel="noopener noreferrer">{{ p.repo }}</a>
            <span class="msg">{{ p.message || 'Pushed new commits.' }}</span>
            <time class="when tabular-nums" :datetime="p.pushedAt">{{ ago(p.pushedAt) }}</time>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
.gh { display: grid; gap: 1.25rem; min-width: 0; }
.gh-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; }
.gh-title { margin: 0; }
.gh-lede { margin: 0.5rem 0 0; max-width: 46ch; color: var(--ds-text-muted); line-height: 1.55; }
.gh-panel { display: grid; gap: 1.25rem; }
.gh-pill { min-height: 2.5rem; padding-inline: 1rem; }
.gh-range { color: var(--ds-text-muted); font-family: var(--ds-font-mono); font-size: 0.8rem; }
.gh-h { margin: 0 0 0.6rem; font-family: var(--ds-font-body); font-size: 0.9rem; font-weight: 600; color: var(--ds-text-muted); }

.gh-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem 1.5rem; }
.stat { margin: 0; display: grid; gap: 0.15rem; align-content: start; }
.stat dt { color: var(--ds-text-muted); font-size: 0.85rem; }
.stat dd { margin: 0; }
.stat dd:not(.sub) { font-family: var(--ds-font-display); font-size: clamp(1.5rem, 3.4vw, 2.1rem); line-height: 1.1; }
.stat .sub { color: var(--ds-text-muted); font-family: var(--ds-font-mono); font-size: 0.75rem; }

.gh-readout { margin: 0; min-height: 3rem; font-family: var(--ds-font-mono); font-size: 0.85rem; line-height: 1.55; color: var(--ds-text); }

.gh-scroll { overflow-x: auto; padding-block: 0.5rem 0.25rem; }
.gh-matrix-wrap { min-width: 40rem; display: grid; gap: 0.4rem; }
.gh-months, .gh-matrix { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 3px; }
.gh-months { font-family: var(--ds-font-mono); font-size: 0.68rem; color: var(--ds-text-muted); }
.gh-months span { white-space: nowrap; }
.gh-matrix { grid-template-rows: repeat(7, auto); grid-auto-flow: column; }
.cell { display: block; width: 100%; aspect-ratio: 1; padding: 0; border: 0; border-radius: 2px; background: var(--ds-surface-interactive); cursor: pointer; position: relative; }
.lv0 { background: var(--ds-surface-interactive); }
.lv1 { background: color-mix(in oklab, var(--ds-accent) 28%, var(--ds-surface-interactive)); }
.lv2 { background: color-mix(in oklab, var(--ds-accent) 52%, var(--ds-surface-interactive)); }
.lv3 { background: color-mix(in oklab, var(--ds-accent) 78%, var(--ds-surface-interactive)); }
.lv4 { background: var(--ds-accent); }
.cell:focus-visible { outline: 2px solid var(--ds-text); outline-offset: 2px; z-index: 3; }
.cell.near { filter: brightness(1.35); }
.cell.lift { z-index: 2; box-shadow: 0 0.35rem 0.75rem rgb(0 0 0 / 0.55); outline: 1px solid var(--ds-text); }
.cell.pinned { outline: 2px solid var(--ds-particle-gold); outline-offset: 1px; z-index: 2; }
.cell.streak { background: var(--ds-particle-gold); }
.cell.dim { opacity: 0.28; }
.gh-legend { display: flex; align-items: center; justify-content: flex-end; gap: 4px; font-size: 0.7rem; color: var(--ds-text-muted); }
.gh-legend .cell { width: 0.75rem; cursor: default; }

.gh-tempo { display: grid; gap: 1.5rem; }
.bars { display: grid; gap: 0.5rem; align-items: end; }
.bars--7 { grid-template-columns: repeat(7, minmax(0, 1fr)); }
.bars--m { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 0.35rem; }
.bar { display: grid; gap: 0.35rem; padding: 0; border: 0; background: none; color: var(--ds-text-muted); font: inherit; font-size: 0.72rem; cursor: pointer; min-width: 0; }
.track { display: flex; align-items: end; height: 6.5rem; border-radius: 3px; background: var(--ds-surface-interactive); overflow: hidden; }
.fill { position: relative; display: block; width: 100%; background-color: var(--ds-accent); border-radius: 3px 3px 0 0; transform-origin: bottom; }
.bar:hover .fill, .bar:focus-visible .fill { background-color: var(--ds-particle-gold); }
.bar:hover, .bar:focus-visible { color: var(--ds-text); }
.bar:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
.lab { text-align: center; font-family: var(--ds-font-mono); }

.gh-repos { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; margin: 0; padding: 0; list-style: none; }
.repo { min-width: 0; border: 1px solid var(--ds-border); border-radius: 0.375rem; background: var(--ds-surface-interactive); }
.repo-link { display: grid; gap: 0.35rem; padding: 0.9rem 1rem; color: inherit; text-decoration: none; min-height: 100%; }
.repo-link:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; border-radius: 0.375rem; }
.repo-name { font-family: var(--ds-font-display); font-size: 1.1rem; overflow-wrap: anywhere; }
.repo-desc { color: var(--ds-text-muted); font-size: 0.9rem; line-height: 1.45; }
.repo-meta { font-family: var(--ds-font-mono); font-size: 0.75rem; color: var(--ds-text-muted); }
.repo:hover, .repo:focus-within, .repo.hit { border-color: var(--ds-accent); }
.repo.miss { opacity: 0.4; }

.spec { display: flex; gap: 3px; height: 1.25rem; }
.seg { flex-basis: 0; min-width: 6px; padding: 0; border: 0; border-radius: 3px; cursor: pointer; }
.seg:focus-visible { outline: 2px solid var(--ds-text); outline-offset: 2px; }
.seg.off { opacity: 0.3; }
.seg.on { outline: 2px solid var(--ds-text); outline-offset: 1px; }
.spec-key { display: flex; flex-wrap: wrap; gap: 0.35rem 1.1rem; margin: 0.7rem 0 0; padding: 0; list-style: none; font-family: var(--ds-font-mono); font-size: 0.75rem; color: var(--ds-text-muted); }
.spec-key li { display: inline-flex; align-items: center; gap: 0.4rem; }
.spec-key i { width: 0.6rem; height: 0.6rem; border-radius: 2px; }

.gh-pushes ol { display: grid; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
.gh-pushes li { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.15rem; padding-block: 0.5rem; border-top: 1px solid var(--ds-border); }
.gh-pushes a { color: var(--ds-text); font-family: var(--ds-font-mono); font-size: 0.85rem; text-decoration: underline; text-decoration-color: var(--ds-accent); text-underline-offset: 3px; width: fit-content; }
.gh-pushes a:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
.msg { color: var(--ds-text-muted); line-height: 1.45; overflow-wrap: anywhere; }
.when { font-family: var(--ds-font-mono); font-size: 0.75rem; color: var(--ds-text-muted); }

@media (min-width: 640px) {
  .gh-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .gh-repos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gh-pushes li { grid-template-columns: 11rem minmax(0, 1fr) auto; align-items: baseline; gap: 1rem; }
}
@media (min-width: 1024px) {
  .gh-repos { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (prefers-reduced-motion: no-preference) {
  .cell { transition: translate 160ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), filter 200ms, opacity 240ms, background-color 240ms; }
  .cell.lift { translate: 0 -3px; scale: 1.7; }
  .cell.near { scale: 1.15; }
  .cell.beacon { animation: beacon 1.1s var(--ease-out-expo) infinite; }
  .fill { animation: grow 620ms var(--ease-out-expo) backwards; }
  .repo { transition: translate 200ms var(--ease-out-expo), border-color 160ms, opacity 200ms; }
  .repo:hover, .repo:focus-within { translate: 0 -2px; }
  .seg { transition: opacity 180ms, outline-color 180ms; }
}
@media (prefers-reduced-motion: reduce) {
  .cell.lift { outline-width: 2px; }
}
@keyframes grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes beacon { 0% { box-shadow: 0 0 0 0 color-mix(in oklab, var(--ds-particle-gold) 80%, transparent); scale: 1.6; } 100% { box-shadow: 0 0 0 0.9rem transparent; scale: 1.6; } }
.stat:is(:hover, :focus-visible) { box-shadow: -2px 0 var(--ds-accent); background: var(--ds-surface-interactive); }
.stat:is(:hover, :focus-visible) dd, .gh-readout:hover, .gh-range:hover,
.spec-key li:hover, .gh-pushes li:is(:hover, :focus-within) .when { color: var(--ds-particle-gold); }
.cell:is(:hover, :focus-visible) { box-shadow: inset 0 0 0 1px var(--ds-particle-gold); }
@media (prefers-reduced-motion: no-preference) {
  :is(button.cell, .bar, .seg, .repo-link):active { scale: .97; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .cell.lift { box-shadow: 0 0.35rem 0.75rem rgb(11 22 38 / 0.2); }

/* Ice thin-glass: directional bevel */
:root[data-theme='light'] .repo,
:root[data-theme='light'] .stat {
  isolation: isolate; background: var(--ds-ice-glass-bg, linear-gradient(145deg, rgb(255 255 255 / 0.52), rgb(214 236 248 / 0.3)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .repo:is(:hover, :focus-visible),
:root[data-theme='light'] .stat:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }
:root[data-theme='light'] .seg {
  isolation: isolate; background: var(--ds-ice-glass-control, linear-gradient(145deg, rgb(255 255 255 / 0.62), rgb(200 228 243 / 0.38)));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%)); backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  border: 1px solid var(--ds-ice-border, rgb(120 178 208 / 0.42)); border-top-color: var(--ds-ice-border-top, rgb(255 255 255 / 0.9)); border-left-color: var(--ds-ice-border-left, rgb(255 255 255 / 0.7));
  box-shadow: var(--ds-ice-glass-shadow, inset 1px 1px 0 rgb(255 255 255 / 0.85), inset -1px -1px 0 rgb(120 178 208 / 0.28), 0 8px 22px -10px rgb(11 22 38 / 0.28));
}
:root[data-theme='light'] .seg:is(:hover, :focus-visible) { box-shadow: var(--ds-ice-glass-shadow-hover, inset 1px 1px 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 rgb(120 178 208 / 0.4), 0 12px 28px -10px rgb(11 22 38 / 0.36)); }

/* Fire lava hover border */
:root:not([data-theme='light']) .repo:is(:hover, :focus-visible),
:root:not([data-theme='light']) .stat:is(:hover, :focus-visible),
:root:not([data-theme='light']) .seg:is(:hover, :focus-visible) {
  border-color: #f06019; border-top-color: #ffe5a4; border-left-color: #ffc355; border-bottom-color: #86152b;
  box-shadow: inset 0 1px 0 rgb(255 229 164 / 0.55), inset 0 -1px 0 #86152b, 0 0 0 1px rgb(240 96 25 / 0.55), 0 0 18px -2px rgb(255 105 33 / 0.58);
}
</style>
