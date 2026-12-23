import { useContinuumState } from '@/composables/useMasterTicker'

let arrival: Promise<number | null> | undefined
let sessionId = ''
let stop: (() => void) | undefined
export function getVisitCount() {
  if (arrival) return arrival
  sessionId = crypto.randomUUID()
  arrival = fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ sessionId, path: location.pathname, referrer: document.referrer,
      utmSource: new URLSearchParams(location.search).get('utm_source'), viewport: innerWidth + '×' + innerHeight,
      language: navigator.language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  }).then(async r => {
    const data = r.ok && await r.json()
    if (!data || !data.configured) return null
    const n = data.uniqueVisitors ?? data.totalVisits
    return Number.isSafeInteger(n) && n >= 0 ? Number(n) : null
  }).catch(() => null)
  return arrival
}

export function initVisitorTelemetry() {
  if (stop) return stop
  void getVisitCount()
  const controller = new AbortController()
  const { signal } = controller
  const sections = new Set<string>(), projects = new Set<string>()
  let duration = 0, clicks = 0, scroll = 0
  let started = document.hidden ? null : performance.now()
  function pause() {
    if (started !== null) duration += performance.now() - started
    started = null
  }
  function resume() { if (!document.hidden && started === null) started = performance.now() }
  let deepest = 0
  function noteScroll() { deepest = Math.max(deepest, useContinuumState().rawScrollY) }
  function measure() {
    const height = document.documentElement.scrollHeight - innerHeight
    if (height > 0) scroll = Math.max(scroll, Math.min(100, Math.round(deepest / height * 100)))
  }
  function flush() {
    measure()
    const body = JSON.stringify({ action: 'ping', sessionId, durationMs: Math.round(duration + (started === null ? 0 : performance.now() - started)),
      maxScrollPct: scroll, sectionsViewed: [...sections], projectsViewed: [...projects], clicksCount: clicks })
    if (!navigator.sendBeacon?.('/api/visit', body)) void fetch('/api/visit', { method: 'POST', body, keepalive: true }).catch(() => {})
  }
  const observed = new WeakSet<Element>()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) sections.add((entry.target as HTMLElement).dataset.act!)
  })
  const observeActs = () => {
    document.querySelectorAll('[data-act]').forEach(el => {
      if (observed.has(el)) return
      observed.add(el)
      observer.observe(el)
    })
  }
  observeActs()
  // sections mount lazily; batch the lookups instead of running one per DOM change
  let queued = 0
  const mo = new MutationObserver(() => { queued ||= window.setTimeout(() => { queued = 0; observeActs() }, 500) })
  mo.observe(document.body, { childList: true, subtree: true })
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || event.target.closest('dialog')) return
    clicks++
    const id = event.target.closest<HTMLElement>('[data-project-id]')?.dataset.projectId
    if (id) projects.add(id)
  }, { capture: true, signal })
  noteScroll()
  window.addEventListener('scroll', noteScroll, { passive: true, signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); flush() } else resume() }, { signal })
  window.addEventListener('pagehide', () => { pause(); flush() }, { signal })
  window.addEventListener('pageshow', resume, { signal })
  const timer = window.setInterval(() => { if (!document.hidden) flush() }, 20000)
  stop = () => { controller.abort(); observer.disconnect(); mo.disconnect(); clearInterval(timer); stop = undefined }
  return stop
}
