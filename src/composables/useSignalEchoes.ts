import { computed, onMounted, onUnmounted, shallowRef } from 'vue'

export interface SignalEcho { nx: number, ny: number, city: string, country: string, created_at: string }

const echoes = shallowRef<SignalEcho[]>([])
const available = shallowRef(true)
let loading: Promise<void> | null = null
let replayed = false

async function load() {
  try {
    const res = await fetch('/api/signals', { cache: 'no-store' })
    const data = await res.json()
    if (!res.ok || !Array.isArray(data?.echoes)) throw new Error('unavailable')
    echoes.value = data.echoes
    available.value = true
  } catch {
    available.value = false
    loading = null
  }
}

export function useSignalEchoes() {
  const timers: number[] = []
  const echoCount = computed(() => echoes.value.length)
  const ready = () => (loading ??= load())

  async function sendSignalEcho(nx: number, ny: number) {
    try {
      const res = await fetch('/api/signals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nx, ny }) })
      const data = await res.json()
      if (!res.ok || !data?.echo) throw new Error('unavailable')
      echoes.value = [data.echo, ...echoes.value].slice(0, 25)
      available.value = true
      return true
    } catch { return false }
  }

  /** once per page load, oldest of the newest six first */
  async function replayRecentEchoes(triggerFn: (nx: number, ny: number) => void) {
    await ready()
    if (replayed || !echoes.value.length) return
    replayed = true
    echoes.value.slice(0, 6).reverse().forEach((echo, i) => {
      timers.push(window.setTimeout(() => triggerFn(echo.nx, echo.ny), 1200 + i * 650))
    })
  }

  onMounted(ready)
  onUnmounted(() => timers.forEach(window.clearTimeout))

  return { echoes, echoCount, available, sendSignalEcho, replayRecentEchoes }
}
