import { shallowReactive } from 'vue'
import type { UnifiedProject } from '@/data/portfolio'

export type ChamberPhase = 'idle' | 'opening' | 'open' | 'closing'

/** ms; shared by the portal canvas and the chamber so their clocks agree */
export const WARP_MS = { enter: 1200, jump: 360, exit: 520 } as const
/** point on the single 0..1 enter timeline where the iris starts revealing the chamber */
export const IRIS_AT = 0.72
export const EMERGE_MS = WARP_MS.enter * IRIS_AT
export const FADE_MS = 180
export type WarpKind = keyof typeof WARP_MS

export interface Warp {
  id: number
  kind: WarpKind
  project: UnifiedProject
  /** card the dive starts from or returns to; null when there is none on screen */
  rect: DOMRect | null
  /** throat of the wormhole, client px */
  cx: number
  cy: number
  /** 1 = forward, -1 = back */
  direction: 1 | -1
}

/** shared between the carousel, the portal canvas and the project chamber */
export const chamberTransition = shallowReactive({
  phase: 'idle' as ChamberPhase,
  /** rect of the card that opened the chamber; null when it was opened from elsewhere */
  originRect: null as DOMRect | null,
  /** card element that opened the chamber; focus returns here on close */
  sourceEl: null as HTMLElement | null,
  activeSlug: null as string | null,
  /** 1 = next, -1 = previous, 0 = fresh open */
  direction: 0 as 1 | -1 | 0,
  warp: null as Warp | null,
})

let warpId = 0

export function startWarp(kind: WarpKind, project: UnifiedProject, rect: DOMRect | null = null) {
  chamberTransition.warp = {
    id: ++warpId,
    kind,
    project,
    rect,
    cx: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
    cy: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    direction: chamberTransition.direction === -1 ? -1 : 1,
  }
}

export const endWarp = () => { chamberTransition.warp = null }

type CardRectResolver = (slug: string) => DOMRect | null
let resolver: CardRectResolver | null = null

export function registerCardRect(fn: CardRectResolver): () => void {
  resolver = fn
  return () => { if (resolver === fn) resolver = null }
}

/** null when the card is missing or outside the viewport, so there is nowhere to fly to */
export function getCardRect(slug: string): DOMRect | null {
  const r = resolver?.(slug)
  if (!r || !r.width || r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return null
  return r
}

export const liveLink = (p: UnifiedProject) => p.links.find((l) => l.label === 'Live site')
export const host = (p: UnifiedProject) => liveLink(p)?.href.replace(/^https?:\/\/(www\.)?|\/$/g, '') ?? 'this site'

export const FLIP_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** inverse transform that makes `target` occupy `source`; origin top-left */
export function flipDelta(source: DOMRect, target: DOMRect): string {
  const sx = source.width / (target.width || 1)
  const sy = source.height / (target.height || 1)
  return `translate(${source.left - target.left}px, ${source.top - target.top}px) scale(${sx}, ${sy})`
}

/**
 * FLIP geometry morph: `el` glides from `from` into its laid-out box (or, with `reverse`,
 * from its box out to `from`). Returns null under reduced motion or when there is no rect,
 * so the caller falls back to its plain fade.
 */
export function flipMorph(el: HTMLElement | null, from: DOMRect | null, options: { reverse?: boolean; duration: number; delay?: number }): Animation | null {
  if (!el || !from || !from.width || prefersReducedMotion()) return null
  const target = el.getBoundingClientRect()
  if (!target.width || !target.height) return null
  const outside = { transform: flipDelta(from, target), borderRadius: '10px' }
  const home = { transform: 'none', borderRadius: '6px' }
  return el.animate(options.reverse ? [home, outside] : [outside, home], {
    duration: options.duration,
    delay: options.delay ?? 0,
    easing: options.reverse ? 'cubic-bezier(0.5, 0, 0.75, 0)' : FLIP_EASE,
    fill: 'both',
    composite: 'replace',
  })
}
