import { onMounted, shallowRef } from 'vue'

export interface SignalEcho { nx: number, ny: number, city: string, country: string, created_at: string }
export type SendResult = 'saved' | 'limited' | 'failed'

/** newest first, at most 25 */
const echoes = shallowRef<SignalEcho[]>([])
const available = shallowRef(true)
let loading: Promise<void> | null = null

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

async function sendSignalEcho(nx: number, ny: number): Promise<SendResult> {
  try {
    const res = await fetch('/api/signals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nx, ny }) })
    if (res.status === 429) return 'limited'
    const data = await res.json()
    if (!res.ok || !data?.echo) return 'failed'
    echoes.value = [data.echo, ...echoes.value].slice(0, 25)
    available.value = true
    return 'saved'
  } catch { return 'failed' }
}

export function useSignalEchoes() {
  onMounted(() => (loading ??= load()))
  return { echoes, available, sendSignalEcho }
}
