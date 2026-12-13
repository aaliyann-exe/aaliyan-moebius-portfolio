import { shallowReactive } from 'vue'
import type { UnifiedProject } from '@/data/portfolio'

export type ChamberPhase = 'idle' | 'opening' | 'open' | 'closing'

/** shared between the carousel and the project chamber */
export const chamberTransition = shallowReactive({
  phase: 'idle' as ChamberPhase,
  /** rect of the card that opened the chamber; null when it was opened from elsewhere */
  originRect: null as DOMRect | null,
  activeSlug: null as string | null,
  /** 1 = next, -1 = previous, 0 = fresh open */
  direction: 0 as 1 | -1 | 0,
})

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
