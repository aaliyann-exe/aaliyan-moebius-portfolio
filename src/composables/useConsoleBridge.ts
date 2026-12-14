let initialized = false

function serialize(arg: unknown) {
  const seen = new WeakSet<object>()
  try {
    const json = JSON.stringify(arg, (_, value: unknown) => {
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) return '[Circular]'
        seen.add(value)
        if (value instanceof Error) return `${value.name}: ${value.message}`
      }
      if (typeof value === 'bigint' || typeof value === 'symbol' || typeof value === 'function') return String(value)
      return value === undefined ? 'undefined' : value
    })
    return JSON.parse(json)
  } catch { return '[Unserializable]' }
}

export function initConsoleBridge() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  const origLog = console.log.bind(console)
  origLog('%cSignal Ledger%c · console.log("your message") is recorded here.',
    'color:#FF6A45;font-weight:bold', 'color:#9A989E')
  let sent = 0
  let previous = ''
  let lastSent = 0

  console.log = (...args: unknown[]) => {
    origLog(...args)
    if (sent >= 25) return
    try {
      if (typeof args[0] === 'string' && args[0].startsWith('%c')) {
        const format = args[0]
        const values = args.slice(1)
        const kept: unknown[] = []
        const label = format.replace(/%%|%[csdifoO]/g, spec => {
          if (spec === '%%') return spec
          if (!values.length) return spec === '%c' ? '' : spec
          const value = values.shift()
          if (spec === '%c') return ''
          kept.push(value)
          return spec
        })
        args = [label, ...kept, ...values]
      }
      const safeArgs = args.map(serialize)
      const message = safeArgs.map(arg => typeof arg === 'string' ? arg : JSON.stringify(arg)).join(' ').trim().slice(0, 2000)
      const now = performance.now()
      if (!message || /^\[(vite|hmr|vue|gsap|three)/i.test(message)) return
      if (message === previous && now - lastSent < 1500) return
      previous = message
      lastSent = now
      sent++
      void fetch('/api/console', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ message, args: JSON.stringify(safeArgs).length <= 4000 ? safeArgs : [], path: location.pathname }),
      }).catch(() => {})
    } catch { /* Recording must never interrupt DevTools. */ }
  }
}
