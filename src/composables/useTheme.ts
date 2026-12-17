import { computed, readonly, ref } from 'vue'

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'aaliyan:theme'
export const THEME_EVENT = 'aaliyan:theme-change'

/** Browser chrome tint per theme; mirrors --ds-surface. */
const THEME_COLOR: Record<Theme, string> = { dark: '#08080A', light: '#F4F8FC' }

function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light'
}

function readInitial(): Theme {
  if (typeof document === 'undefined') return 'dark'
  // the pre-paint script in index.html already resolved storage onto the root
  const attr = document.documentElement.dataset.theme
  if (isTheme(attr)) return attr
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isTheme(stored)) return stored
  } catch { /* storage blocked */ }
  return 'dark'
}

const theme = ref<Theme>(readInitial())

function apply(next: Theme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.theme = next
  root.style.colorScheme = next
  root.style.backgroundColor = THEME_COLOR[next]
  document.body?.style.setProperty('background-color', THEME_COLOR[next])
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[next])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', next)
}

export function setTheme(next: Theme) {
  if (!isTheme(next)) return
  theme.value = next
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!reduced && typeof doc.startViewTransition === 'function' && document.visibilityState === 'visible') {
    doc.startViewTransition(() => apply(next))
  } else {
    apply(next)
  }
  try { window.localStorage.setItem(THEME_STORAGE_KEY, next) } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { theme: next } }))
}

export function toggleTheme() {
  setTheme(theme.value === 'light' ? 'dark' : 'light')
}

/** Current theme without subscribing; safe in canvas draw loops. */
export function currentTheme(): Theme {
  return theme.value
}

/**
 * Calls `fn` on every theme change; returns the unsubscribe. Listens to the shared event and to the
 * root attribute, so changes made outside this module (WebGL worker, devtools) are seen too.
 */
export function onThemeChange(fn: (theme: Theme) => void): () => void {
  let last = theme.value
  const fire = () => {
    const attr = document.documentElement.dataset.theme
    const next: Theme = isTheme(attr) ? attr : 'dark'
    if (next !== theme.value) theme.value = next
    if (next === last) return
    last = next
    fn(next)
  }
  window.addEventListener(THEME_EVENT, fire)
  const observer = new MutationObserver(fire)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => {
    window.removeEventListener(THEME_EVENT, fire)
    observer.disconnect()
  }
}

/** Resolved design-token colors for canvas drawing (canvas cannot read var()). */
export function readInk() {
  const css = getComputedStyle(document.documentElement)
  const pick = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  const light = theme.value === 'light'
  return {
    surface: pick('--ds-surface', light ? '#f4f8fc' : '#08080a'),
    elevated: pick('--ds-surface-elevated', light ? '#ffffff' : '#111115'),
    text: pick('--ds-text', light ? '#0b1626' : '#f3f1ec'),
    muted: pick('--ds-text-muted', light ? '#475d78' : '#9a989e'),
    border: pick('--ds-border', light ? '#c8dbee' : '#26262e'),
    accent: pick('--ds-accent', light ? '#0284c7' : '#ff6a45'),
    gold: pick('--ds-particle-gold', light ? '#0e7490' : '#e5c07b'),
  }
}

export function useTheme() {
  return {
    theme: readonly(theme),
    isLight: computed(() => theme.value === 'light'),
    setTheme,
    toggleTheme,
  }
}
