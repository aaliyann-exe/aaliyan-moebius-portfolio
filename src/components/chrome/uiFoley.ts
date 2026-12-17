/** Zero-asset UI micro-foley. Owns the AudioContext shared with the Lo-Fi player; silent until enabled. */

import { ref } from 'vue'

export type FoleyKind = 'tick' | 'snap' | 'detent' | 'chime' | 'whoosh' | 'key'

interface Voice {
  wave: OscillatorType | 'noise'
  from: number
  to: number
  length: number
  peak: number
  delay?: number
}

const VOICES: Record<FoleyKind, Voice[]> = {
  tick: [{ wave: 'square', from: 2600, to: 2000, length: 0.012, peak: 0.04 }],
  snap: [{ wave: 'noise', from: 3200, to: 1400, length: 0.022, peak: 0.08 }],
  detent: [{ wave: 'triangle', from: 900, to: 520, length: 0.02, peak: 0.05 }],
  chime: [
    { wave: 'sine', from: 1318, to: 1318, length: 0.16, peak: 0.05 },
    { wave: 'sine', from: 1976, to: 1976, length: 0.22, peak: 0.035, delay: 0.055 },
  ],
  whoosh: [{ wave: 'noise', from: 400, to: 2400, length: 0.044, peak: 0.07 }],
  key: [{ wave: 'noise', from: 1800, to: 900, length: 0.018, peak: 0.06 }],
}

const reducedQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

export const sfxEnabled = ref(false)
const reducedMotion = ref(reducedQuery?.matches ?? false)
/** true once the visitor has picked a side; Lo-Fi must not override it */
let chosen = false

let shared: AudioContext | null = null
let noise: AudioBuffer | null = null
let lastAt = 0
const holders = new Set<symbol>()

/** call from a click or key press the first time so the context may start */
export function getAudioContext(): AudioContext {
  if (!shared || shared.state === 'closed') {
    shared = new AudioContext()
    noise = null
    lastAt = 0
  }
  return shared
}

/** suspend or close the shared context only when nothing else needs it */
function settle(close = false) {
  if (!shared || holders.size || sfxEnabled.value) return
  if (close) {
    void shared.close().catch(() => {})
    shared = null
    noise = null
  } else if (shared.state === 'running') {
    void shared.suspend().catch(() => {})
  }
}

export const holdAudio = (owner: symbol) => { holders.add(owner) }

export function releaseAudio(owner: symbol, close = false) {
  holders.delete(owner)
  settle(close)
}

export function setSfxEnabled(on: boolean) {
  chosen = true
  sfxEnabled.value = on
  if (!on) return settle()
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
}

/** Lo-Fi turning on brings SFX with it, unless the visitor already chose */
export function followLofi() {
  if (chosen) return
  setSfxEnabled(true)
  chosen = false
}

export const toggleSfx = () => setSfxEnabled(!sfxEnabled.value)

export function useFoleyState() {
  return { sfxEnabled, reducedMotion, toggleSfx }
}

function ready(): AudioContext | null {
  if (!sfxEnabled.value || reducedMotion.value || document.hidden || !shared) return null
  if (shared.state === 'running') return shared
  if (shared.state === 'suspended') void shared.resume().catch(() => {})
  return null
}

function voice(ctx: AudioContext, spec: Voice) {
  const at = ctx.currentTime + (spec.delay ?? 0)
  const end = at + spec.length
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(spec.peak, at + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  gain.connect(ctx.destination)
  let source: AudioScheduledSourceNode
  let filter: BiquadFilterNode | null = null
  let pitch: AudioParam
  if (spec.wave === 'noise') {
    if (!noise) {
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const node = ctx.createBufferSource()
    node.buffer = noise
    filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    node.connect(filter).connect(gain)
    pitch = filter.frequency
    source = node
  } else {
    const node = ctx.createOscillator()
    node.type = spec.wave
    node.connect(gain)
    pitch = node.frequency
    source = node
  }
  pitch.setValueAtTime(spec.from, at)
  pitch.exponentialRampToValueAtTime(spec.to, end)
  source.onended = () => {
    source.disconnect()
    filter?.disconnect()
    gain.disconnect()
  }
  source.start(at)
  source.stop(end)
}

function play(voices: Voice[]) {
  const ctx = ready()
  if (!ctx || ctx.currentTime - lastAt < 0.035) return
  lastAt = ctx.currentTime
  for (const spec of voices) voice(ctx, spec)
}

export const playHoverTick = () => play(VOICES.tick)
export const playDetent = () => play(VOICES.detent)
export const playChime = () => play(VOICES.chime)

/** `power` follows the particle shockwave scale (about 0..3.2). */
export function playShockwaveThump(power = 1) {
  const p = Number.isFinite(power) ? Math.min(3.2, Math.max(0, power)) : 1
  if (p === 0) return
  if (document.documentElement.dataset.theme === 'light') {
    play([
      { wave: 'sine', from: 145 + p * 18, to: 65, length: 0.14 + p * 0.045, peak: 0.07 + p * 0.027 },
      { wave: 'noise', from: 3100, to: 1600, length: 0.077 + p * 0.024, peak: 0.046 + p * 0.012 },
    ])
    return
  }
  play([{ wave: 'sine', from: 90 + p * 18, to: 38, length: 0.18 + p * 0.05, peak: 0.1 + p * 0.04 }])
}

export function playParticleCharge() {
  if (document.documentElement.dataset.theme === 'light') {
    play([{ wave: 'sine', from: 620, to: 980, length: 0.24, peak: 0.048 }])
    return
  }
  play([{ wave: 'triangle', from: 70, to: 132, length: 0.22, peak: 0.071 }])
}

export function foley(kind: FoleyKind) {
  window.dispatchEvent(new CustomEvent<FoleyKind>('continuum:foley', { detail: kind }))
}

function onFoley(event: Event) {
  const kind = (event as CustomEvent<FoleyKind>).detail
  if (VOICES[kind]) play(VOICES[kind])
}

const onMotionChange = (event: MediaQueryListEvent) => { reducedMotion.value = event.matches }

if (typeof window !== 'undefined') {
  window.addEventListener('continuum:foley', onFoley)
  window.addEventListener('aaliyan:toggle-sfx', toggleSfx)
  reducedQuery?.addEventListener('change', onMotionChange)
  import.meta.hot?.dispose(() => {
    window.removeEventListener('continuum:foley', onFoley)
    window.removeEventListener('aaliyan:toggle-sfx', toggleSfx)
    reducedQuery?.removeEventListener('change', onMotionChange)
    void shared?.close()
  })
}
