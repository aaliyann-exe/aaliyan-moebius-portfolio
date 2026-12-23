import { clamp } from '@/lib/math'
import { CLIENT_PROJECTS, TIMELINE, type MilestoneId, type TimelineEntry } from '@/data/portfolio'

export const monthIndex = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1
const today = new Date()
const NOW = Math.max(today.getFullYear() * 12 + today.getMonth(), monthIndex('2026-12'))
export const INDUSTRY_FROM = monthIndex('2025-12')
export const PARALLEL_FROM = monthIndex('2026-08')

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
  const v = clamp(value, ANCHORS[0][from], ANCHORS[last][from])
  const i = Math.max(1, ANCHORS.findIndex((a) => a[from] >= v))
  const a = ANCHORS[i - 1]
  const b = ANCHORS[i]
  return a[to] + ((v - a[from]) / (b[from] - a[from])) * (b[to] - a[to])
}
export const xOf = (month: number) => interpolate(month, 0)
export const monthAt = (x: number) => Math.round(interpolate(x, 1))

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
export const byId = (id: MilestoneId) => TIMELINE.find((e) => e.id === id)!
export const entries = TIMELINE.map((entry) => ({
  ...entry,
  x: xOf(monthIndex(entry.start)),
  span: duration(entry),
  projects: entry.projectSlugs.map((slug) => ({
    slug,
    label: SHORT_PROJECT[slug] ?? CLIENT_PROJECTS.find((p) => p.slug === slug)?.title ?? slug,
  })),
  other: entry.companion ? byId(entry.companion) : null,
}))
