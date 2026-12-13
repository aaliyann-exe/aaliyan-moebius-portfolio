import { shallowReactive } from 'vue'
import type { UnifiedProject } from '@/data/portfolio'

export type ChamberPhase = 'idle' | 'opening' | 'open' | 'closing'

/** ms: forward dive into the throat, before the tunnel transit */
export const DIVE_MS = 820
/** ms: extra tunnel rush inserted before the chamber emerges (+1s) */
export const TUNNEL_TRANSIT_MS = 1000
/** ms: iris opens and the chamber is revealed, measured from the start of the forward warp */
export const EMERGE_MS = 580 + TUNNEL_TRANSIT_MS
/** ms; shared by the portal canvas and the chamber so their clocks agree */
export const WARP_MS = { enter: DIVE_MS + TUNNEL_TRANSIT_MS, jump: 380, exit: 620 } as const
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
