<script setup lang="ts">
import { computed, ref } from 'vue'

type Rank = { name: string, visits: number }
type Location = { country: string, city: string, region: string, latitude: string | null, longitude: string | null, visits: number }
export interface Insights {
  summary: { totalVisitsAll: number, totalVisitsExclOwner: number, avgDurationMs: number, avgScrollPct: number, bounceRatePct: number }
  timeseries: { bucket: string, visits: number, uniqueVisitors: number }[]
  locations: Location[]
  referrers: { source: string, visits: number }[]
  devices: { deviceTypes: Rank[], browsers: Rank[], oses: Rank[] }
  engagement: { sectionsFunnel: Rank[], topProjects: Rank[] }
  recentSessions: { id: string, ip: string, city: string, country: string, device_type: string, browser: string, os: string,
    created_at: string, last_ping_at: string, duration_ms: number, max_scroll_pct: number, sections_viewed: string[],
    projects_viewed: string[], clicks_count: number, referrer: string, is_owner: boolean }[]
  consoleMessages: { id: string, created_at: string, message: string, path: string }[]
}
const props = defineProps<{ data: Insights, excludeOwner: boolean }>()
const hover = ref<number | null>(null)
const date = (s: string) => new Date(s).toLocaleString(undefined, { hour12: true })
const duration = (ms: number) => Math.round(ms / 1000) + 's'
const kpis = computed(() => [
  ['Visits', props.excludeOwner ? props.data.summary.totalVisitsExclOwner : props.data.summary.totalVisitsAll],
  ['Avg. foreground time', duration(props.data.summary.avgDurationMs)], ['Avg. scroll', props.data.summary.avgScrollPct + '%'],
  ['Bounce rate', props.data.summary.bounceRatePct + '%'],
])
const points = computed(() => {
  const rows = props.data.timeseries
  const max = rows.reduce((m,r) => Math.max(m,r.visits),1)
  const start = Date.parse(rows[0]?.bucket ?? '')
  const span = Date.parse(rows.at(-1)?.bucket ?? '') - start
  return rows.map(r => ({ ...r, x: span ? 8 + 584 * (Date.parse(r.bucket) - start) / span : 300,
    y: 125 - 115 * r.visits / max, uniqueY: 125 - 115 * r.uniqueVisitors / max }))
})
function inspect(event: PointerEvent) {
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width * 600
  hover.value = points.value.reduce((best,p,i,a) => Math.abs(p.x-x) < Math.abs(a[best].x-x) ? i : best,0)
}
const selected = computed(() => hover.value === null ? null : points.value[hover.value])
const dots = computed(() => props.data.locations.filter(l => l.latitude && l.longitude && Math.abs(+l.latitude)<=90 && Math.abs(+l.longitude)<=180))
const groups = computed(() => {
  const countries = new Map<string,number>()
  for (const l of props.data.locations) countries.set(l.country || 'Unknown',(countries.get(l.country || 'Unknown') ?? 0) + l.visits)
  return [
    { title:'Top countries', rows:[...countries].map(([name,visits]) => ({ name,visits })).sort((a,b)=>b.visits-a.visits) },
    { title:'Top cities', rows:props.data.locations.filter(l=>l.city).map(l=>({ name:[l.city,l.region,l.country].filter(Boolean).join(', '), visits:l.visits })) },
    { title:'Referrers', rows:props.data.referrers.map(r=>({ name:r.source, visits:r.visits })) },
    { title:'Devices', rows:props.data.devices.deviceTypes }, { title:'Browsers', rows:props.data.devices.browsers },
    { title:'Operating systems', rows:props.data.devices.oses }, { title:'Section reach', rows:props.data.engagement.sectionsFunnel },
    { title:'Top projects', rows:props.data.engagement.topProjects },
  ].map(g => ({ ...g, max: Math.max(1,...g.rows.slice(0,10).map(r=>r.visits)) }))
})
</script>
<template>
  <section class="kpis" aria-label="Visit metrics">
    <div v-for="[label,value] in kpis" :key="label" tabindex="0"><small>{{ label }}</small><strong>{{ value }}</strong></div>
  </section>
  <div class="plots">
    <section><h3>Traffic timeline</h3><small>Visits and <span>unique visitors</span></small>
      <svg v-if="points.length" viewBox="0 0 600 138" preserveAspectRatio="none" role="img" aria-label="Visits and unique visitors over time"
        @pointermove="inspect" @pointerleave="hover = null">
        <path d="M0 125H600 M0 67H600 M0 10H600" class="gridline"/>
        <polyline :points="points.map(p => p.x+','+p.y).join(' ')" class="visits"/>
        <polyline :points="points.map(p => p.x+','+p.uniqueY).join(' ')" class="unique"/>
        <circle v-for="p in points" :key="p.bucket" :cx="p.x" :cy="p.y" r="2.4" fill="#FF6A45" class="dot"/>
        <path v-if="selected" :d="'M'+selected.x+' 0v130'" stroke="#F3F1EC" class="cursor"/>
      </svg>
      <p v-else>No visits in this period.</p>
      <output v-if="selected">{{ date(selected.bucket) }}, {{ selected.visits }} visits, {{ selected.uniqueVisitors }} unique</output>
      <details v-if="points.length"><summary>Timeline values</summary><p v-for="p in points" :key="p.bucket">{{ date(p.bucket) }}, {{ p.visits }} visits, {{ p.uniqueVisitors }} unique</p></details>
    </section>
    <section><h3>Visitor locations</h3><small>World coordinates</small>
      <svg viewBox="0 0 360 180" role="img" aria-label="Visit locations by latitude and longitude">
        <path v-for="x in 11" :key="'x'+x" :d="'M'+x*30+' 0v180'" class="gridline"/>
        <path v-for="y in 5" :key="y" :d="'M0 '+y*30+'h360'" class="gridline"/>
        <g fill="#26262E" class="land"><path d="M12 23l30-7 32 3 18 9 18 6-4 13-19 8-8 18-15 3-9-12-9-5-15-24z M99 79l14-2 23 13-6 25-15 24-7 9-3-28-9-25z M127 12l31-4-8 19-16 4z"/>
        <path d="M162 56l17-6 21 5 15 19-13 16-6 22-9 13-11-24-5-14-16-12z M168 49l9-15 12-6 7 10 17-12 38-12 45 1 48 12-9 11-26 6-11 18-16 2-9 15-8-10-9 15-10-20-12 1-13-12-22-3-9 5z M291 115l21-9 17 8 5 14-18 3-12-4-16 3z"/></g>
        <circle v-for="l in dots" :key="[l.country,l.region,l.city].join('/')" :cx="180+Number(l.longitude)" :cy="90-Number(l.latitude)" :r="Math.min(6,2+Math.log1p(l.visits))" fill="#E5C07B" class="loc"><title>{{ l.city || l.country }}, {{ l.visits }} visits</title></circle>
      </svg><p v-if="!dots.length">No coordinates recorded.</p>
    </section>
  </div>
  <div class="ranks"><section v-for="g in groups" :key="g.title"><h3>{{ g.title }}</h3>
    <p v-if="!g.rows.length">No observations.</p>
    <div v-for="r in g.rows.slice(0,10)" :key="r.name" class="rank" tabindex="0"><span>{{ r.name }}</span><b>{{ r.visits }}</b>
      <svg viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true"><rect :width="100*r.visits/g.max" height="2" fill="currentColor"/></svg></div>
  </section></div>
  <section><h3>Recent visitors ledger</h3><p v-if="!data.recentSessions.length">No sessions recorded.</p>
    <details v-for="s in data.recentSessions" :key="s.id"><summary>{{ date(s.created_at) }}, {{ s.city || s.country || 'Unknown location' }}, {{ duration(s.duration_ms) }}</summary>
      <p>{{ s.ip }} {{ s.is_owner ? '(owner)' : '' }}, {{ [s.device_type,s.browser,s.os].filter(Boolean).join(' / ') }}, {{ s.max_scroll_pct }}% scroll, {{ s.clicks_count }} clicks</p>
      <p>Source {{ s.referrer || 'Direct' }}, Last ping {{ date(s.last_ping_at) }}</p>
      <p>Sections {{ s.sections_viewed.join(', ') || 'None' }}, Projects {{ s.projects_viewed.join(', ') || 'None' }}</p></details>
  </section>
  <section><h3>Console traces</h3><p v-if="!data.consoleMessages.length">No messages recorded.</p>
    <div class="trace" v-for="m in data.consoleMessages" :key="m.id"><small>{{ date(m.created_at) }}, {{ m.path }}</small><p>{{ m.message }}</p></div>
  </section>
</template>
<style scoped>
section { min-width:0; padding:1rem 0; border-top:1px solid #26262E }
.kpis,.plots,.ranks { display:grid; gap:1.2rem; grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr)) }
.kpis>div { border-left:2px solid #FF6A45; padding-left:.8rem }
strong { display:block; font:2rem Fraunces,serif; color:#F3F1EC }
h3 { font:1.45rem Fraunces,serif; margin:0 0 .65rem }
small,p,summary,output,.rank { font: .78rem/1.65 'JetBrains Mono',monospace; font-variant-numeric:tabular-nums; overflow-wrap:anywhere }
small,p { color:#9A989E } small span,.unique { color:#E5C07B }
.plots { grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)) }
.plots svg { width:100%; height:9rem; display:block; margin:.65rem 0 }
.gridline,.visits,.unique { fill:none; vector-effect:non-scaling-stroke; stroke:#26262E }
.visits { stroke:#FF6A45; stroke-width:2 } .unique { stroke:#E5C07B; stroke-dasharray:4 3 }
.rank { display:grid; grid-template-columns:1fr auto; margin:.35rem 0 } .rank svg { grid-column:span 2; width:100%; height:2px; color:#E5C07B; background:#26262E }
details,.trace { padding:.45rem 0; border-bottom:1px solid #26262E } summary { cursor:pointer }
section:is(:hover, :focus-within) { border-color: var(--ds-accent); }
:is(.kpis > div, .rank, .trace, details):is(:hover, :focus-within) { background: var(--ds-surface-interactive); }
.kpis > div:is(:hover, :focus-visible) strong, .rank:is(:hover, :focus-visible) b,
summary:is(:hover, :focus-visible), output:hover { color: var(--ds-particle-gold); }
.rank:is(:hover, :focus-visible) svg { color: var(--ds-accent); }
circle:hover { stroke: var(--ds-text); }
@media (prefers-reduced-motion: no-preference) { summary:active { scale: .97; } }

/* ── Ice (light) theme ── */
:root[data-theme='light'] section { border-top-color: var(--ds-border); }
:root[data-theme='light'] section:is(:hover, :focus-within) { border-color: var(--ds-accent); }
:root[data-theme='light'] .kpis > div { border-left-color: var(--ds-accent); }
:root[data-theme='light'] strong { color: var(--ds-text); }
:root[data-theme='light'] :is(small, p) { color: var(--ds-text-muted); }
:root[data-theme='light'] :is(small span, .unique) { color: var(--ds-particle-gold); }
:root[data-theme='light'] .gridline { stroke: var(--ds-border); }
:root[data-theme='light'] .visits { stroke: var(--ds-accent); }
:root[data-theme='light'] .unique { stroke: var(--ds-particle-gold); }
:root[data-theme='light'] .dot { fill: var(--ds-accent); }
:root[data-theme='light'] .cursor { stroke: var(--ds-text); }
:root[data-theme='light'] .land { fill: var(--ds-surface-interactive); stroke: var(--ds-border); stroke-width: 0.5; }
:root[data-theme='light'] .loc { fill: var(--ds-particle-gold); }
:root[data-theme='light'] .rank svg { color: var(--ds-accent); background: var(--ds-surface-interactive); }
:root[data-theme='light'] :is(details, .trace) { border-bottom-color: var(--ds-border); }
:root[data-theme='light'] .kpis > div:is(:hover, :focus-visible) strong,
:root[data-theme='light'] .rank:is(:hover, :focus-visible) b,
:root[data-theme='light'] :is(summary:is(:hover, :focus-visible), output:hover) { color: var(--ds-particle-gold); }
</style>
