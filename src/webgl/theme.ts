export const FIRE_SURFACE = 0x08080a
export const ICE_SURFACE = 0xf4f8fc

export const isIceTheme = () => document.documentElement.dataset.theme === 'light'

export function observeIceTheme(apply: (ice: boolean) => void): () => void {
  const sync = () => apply(isIceTheme())
  const root = document.documentElement
  const observer = new MutationObserver(sync)
  observer.observe(root, { attributeFilter: ['data-theme'] })
  window.addEventListener('aaliyan:theme-change', sync)
  sync()

  return () => {
    observer.disconnect()
    window.removeEventListener('aaliyan:theme-change', sync)
  }
}
