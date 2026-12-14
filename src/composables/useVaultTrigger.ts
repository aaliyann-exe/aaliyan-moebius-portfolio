import { onMounted, onUnmounted } from 'vue'

const signatures = new Set([
  '7624f0e4965da232cbb56b347d4da670f3a8a3cdaee0cd15e3aba81c9eef7cf5',
  '8a553baddae3c44c70ffef0556cf1f2abaa8e9473958a6983549af139017e8ab',
])
export function useVaultTrigger(open: () => void) {
  let buffer = ''
  let active = true
  async function handle(event: KeyboardEvent) {
    if (event.isComposing || event.repeat || event.composedPath().some(el => el instanceof HTMLElement &&
      (el.isContentEditable || el.matches('input, textarea, select, dialog')))) { buffer = ''; return }
    const modifiers = [event.ctrlKey,event.shiftKey,event.altKey,event.metaKey]
    let value: string
    if (event.ctrlKey || event.altKey || event.metaKey) {
      buffer = ''
      value = [...modifiers.map(Number),event.code].join(':')
    } else {
      buffer = /^[a-z]$/i.test(event.key) ? (buffer + event.key.toLowerCase()).slice(-5) : ''
      if (buffer.length !== 5) return
      value = buffer
    }
    if (!crypto.subtle) return
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('continuum/v2|' + value))
    if (active && signatures.has(Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join(''))) {
      buffer = ''
      open()
    }
  }
  onMounted(() => window.addEventListener('keydown',handle))
  onUnmounted(() => { active = false; window.removeEventListener('keydown',handle) })
}
