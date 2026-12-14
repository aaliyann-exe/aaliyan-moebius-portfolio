/** Music Deck playback: a dropped file, else /audio/lofi.mp3 when present, else a small Web Audio generator. */

import { computed, ref } from 'vue'
import { useContinuumState } from '@/composables/useMasterTicker'

const FILE_URL = '/audio/lofi.mp3'
const LOOKAHEAD_S = 1.4
const TIMER_MS = 120

/** the live player's analyser, for visualizers outside the deck */
let activeSpectrum: ((out: Uint8Array) => boolean) | null = null

export function readActiveSpectrum(target: Uint8Array): boolean {
  return activeSpectrum ? activeSpectrum(target) : false
}

/** single source of truth for every play indicator */
export const isPlaying = computed(() => useContinuumState().audio.playing)

/* Micro-Foley UI bus: silent until a user gesture enables it */
export type FoleyKind = 'tick' | 'snap' | 'detent' | 'chime' | 'whoosh' | 'key'

/** [wave | noise, start Hz, end Hz, seconds, peak gain] */
const FOLEY: Record<FoleyKind, [OscillatorType | 'noise', number, number, number, number]> = {
  tick: ['square', 2600, 2000, 0.012, 0.04],
  snap: ['noise', 3200, 1400, 0.022, 0.08],
  detent: ['triangle', 900, 520, 0.02, 0.05],
  chime: ['sine', 1318, 1760, 0.044, 0.06],
  whoosh: ['noise', 400, 2400, 0.044, 0.07],
  key: ['noise', 1800, 900, 0.018, 0.06],
}

export const sfxEnabled = ref(false)
let foleyCtx: AudioContext | null = null
let foleyNoise: AudioBuffer | null = null
let foleyLast = 0

/** call from a click or key press so the context is allowed to start */
export function setSfxEnabled(on: boolean) {
  sfxEnabled.value = on
  if (!on) return
  foleyCtx ??= new AudioContext()
  if (foleyCtx.state === 'suspended') void foleyCtx.resume().catch(() => {})
}

export function foley(kind: FoleyKind) {
  window.dispatchEvent(new CustomEvent<FoleyKind>('continuum:foley', { detail: kind }))
}

function playFoley(event: Event) {
  const spec = FOLEY[(event as CustomEvent<FoleyKind>).detail]
  const ctx = foleyCtx
  if (!spec || !sfxEnabled.value || !ctx || ctx.state !== 'running' || document.hidden) return
  const at = ctx.currentTime
  if (at - foleyLast < 0.035) return
  foleyLast = at
  const [type, from, to, length, peak] = spec
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  gain.connect(ctx.destination)
  let source: AudioScheduledSourceNode
  if (type === 'noise') {
    if (!foleyNoise) {
      foleyNoise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate)
      const data = foleyNoise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const node = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    node.buffer = foleyNoise
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, at)
    filter.frequency.exponentialRampToValueAtTime(to, at + length)
    node.connect(filter).connect(gain)
    source = node
  } else {
    const node = ctx.createOscillator()
    node.type = type
    node.frequency.setValueAtTime(from, at)
    node.frequency.exponentialRampToValueAtTime(to, at + length)
    node.connect(gain)
    source = node
  }
  source.onended = () => gain.disconnect()
  source.start(at)
  source.stop(at + length)
}

if (typeof window !== 'undefined') {
  window.addEventListener('continuum:foley', playFoley)
  import.meta.hot?.dispose(() => window.removeEventListener('continuum:foley', playFoley))
}

interface Mood {
  bpm: number
  /** MIDI notes, one chord per bar, root first */
  chords: number[][]
  cutoff: number
  /** rain bed gain, 0 = none */
  rain: number
}

const MOODS: Mood[] = [
  // Dm9, G13, Cmaj7, Am9
  { bpm: 70, cutoff: 1100, rain: 0.05, chords: [[50, 65, 69, 72, 76], [43, 65, 69, 71, 76], [48, 64, 67, 71, 74], [45, 64, 67, 71, 72]] },
  // Fmaj7, Em7, Dm9, Cmaj9
  { bpm: 78, cutoff: 1500, rain: 0, chords: [[41, 64, 67, 69, 72], [40, 62, 67, 71, 74], [38, 60, 65, 69, 76], [36, 59, 64, 67, 74]] },
  // Am9, Fmaj7, Dm7, E7
  { bpm: 84, cutoff: 1900, rain: 0, chords: [[45, 60, 64, 67, 71], [41, 60, 64, 69, 72], [38, 60, 65, 69, 72], [40, 62, 68, 71, 74]] },
]

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
const gainFor = (level: number) => Math.pow(Math.min(1, Math.max(0, level)), 1.6)

export interface Track {
  id: string
  /** position in MOODS, 0-based */
  index: number
  title: string
  bpm: number
  accentHex: string
  labelRingHex: string
}

export const TRACKS: readonly Track[] = [
  { id: 'night-rain', title: 'Night Rain', accentHex: '#F3F1EC', labelRingHex: '#9A989E' },
  { id: 'warm-tape', title: 'Warm Tape', accentHex: '#E5C07B', labelRingHex: '#FF6A45' },
  { id: 'late-compile', title: 'Late Compile', accentHex: '#FF6A45', labelRingHex: '#E5C07B' },
].map((track, index) => ({ ...track, index, bpm: MOODS[index]!.bpm }))

const AUDIO_EXT = /\.(mp3|wav|ogg|m4a)$/i
/** a cross-origin element routed through Web Audio plays silence */
const sameOrigin = (url: string) => url.startsWith('blob:') || new URL(url, location.href).origin === location.origin

export type SourceKind = 'synth' | 'file' | 'custom'

interface Hooks {
  onSource: (kind: SourceKind) => void
  onBlocked: () => void
}

export function createLofiPlayer(hooks: Hooks) {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let bus: GainNode | null = null
  let beds: AudioBufferSourceNode[] = []
  let noise: AudioBuffer | null = null
  let crackle: AudioBuffer | null = null
  let element: HTMLAudioElement | null = null
  let elementUrl = ''
  let media: MediaElementAudioSourceNode | null = null
  let analyser: AnalyserNode | null = null
  let energyBins: Uint8Array<ArrayBuffer> | null = null
  let custom: { url: string; name: string } | null = null
  let generation = 0
  let loads = 0
  let probe: Promise<boolean> | null = null
  let timer = 0
  let sleeper = 0
  let nextTime = 0
  let step = 0
  let track = 0
  let level = 0.6
  let wanted = false
  let dead = false

  // content-type check: dev servers answer a missing file with index.html and HTTP 200
  const hasFile = () => (probe ??= fetch(FILE_URL, { method: 'HEAD' })
    .then((res) => res.ok && (res.headers.get('content-type') ?? '').startsWith('audio/'))
    .catch(() => false))

  function buffer(context: AudioContext, seconds: number, sample: () => number): AudioBuffer {
    const out = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate)
    const data = out.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = sample()
    return out
  }

  function ensureContext(): AudioContext {
    if (ctx) return ctx
    ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    master = ctx.createGain()
    master.gain.value = gainFor(level)
    analyser = ctx.createAnalyser()
    analyser.fftSize = 128
    analyser.smoothingTimeConstant = 0.8
    energyBins = new Uint8Array(analyser.frequencyBinCount)
    master.connect(analyser).connect(limiter).connect(ctx.destination)
    noise = buffer(ctx, 2, () => Math.random() * 2 - 1)
    crackle = buffer(ctx, 4, () => (Math.random() * 2 - 1) * (Math.random() < 0.00012 ? 0.9 : 0.012))
    return ctx
  }

  function envelope(at: number, peak: number, attack: number, length: number): GainNode {
    const node = ctx!.createGain()
    node.gain.setValueAtTime(0.0001, at)
    node.gain.exponentialRampToValueAtTime(peak, at + attack)
    node.gain.exponentialRampToValueAtTime(0.0001, at + length)
    node.connect(bus!)
    return node
  }

  function tone(type: OscillatorType, freq: number, at: number, length: number, out: AudioNode, detune = 0): OscillatorNode {
    const osc = ctx!.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, at)
    osc.detune.value = detune
    osc.connect(out)
    osc.start(at)
    osc.stop(at + length + 0.05)
    return osc
  }

  function hit(at: number, type: BiquadFilterType, freq: number, peak: number, length: number) {
    const source = ctx!.createBufferSource()
    const filter = ctx!.createBiquadFilter()
    source.buffer = noise
    filter.type = type
    filter.frequency.value = freq
    source.connect(filter).connect(envelope(at, peak, 0.004, length))
    source.start(at, Math.random())
    source.stop(at + length + 0.05)
  }

  function keys(mood: Mood, notes: number[], at: number, length: number, peak: number) {
    const filter = ctx!.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = mood.cutoff
    filter.connect(envelope(at, peak, 0.025, length))
    notes.forEach((note, i) => {
      const start = at + i * 0.018
      tone('sine', hz(note), start, length, filter, i % 2 ? 5 : -5)
      tone('triangle', hz(note), start, length, filter, i % 2 ? -7 : 7)
    })
  }

  /** one swung eighth note */
  function schedule(at: number, index: number) {
    const mood = MOODS[track % MOODS.length]!
    const beat = 60 / mood.bpm
    const chord = mood.chords[Math.floor(index / 8) % mood.chords.length]!
    const [root = 48, ...upper] = chord
    const slot = index % 8
    if (slot === 0) {
      keys(mood, upper, at, beat * 3.6, 0.07)
      tone('sine', hz(root), at, beat * 1.8, envelope(at, 0.22, 0.02, beat * 1.8))
    }
    if (slot === 5) keys(mood, upper.slice(1), at, beat * 1.2, 0.04)
    if (slot === 0 || slot === 5) {
      const kick = envelope(at, 0.32, 0.006, 0.28)
      tone('sine', 110, at, 0.28, kick).frequency.exponentialRampToValueAtTime(45, at + 0.16)
    }
    if (slot === 2 || slot === 6) hit(at, 'bandpass', 1800, 0.09, 0.16)
    if (slot % 2 === 1) hit(at, 'highpass', 7000, 0.022, 0.05)
  }

  function pump() {
    if (!ctx) return
    const eighth = 30 / MOODS[track % MOODS.length]!.bpm
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05
    while (nextTime < ctx.currentTime + LOOKAHEAD_S) {
      schedule(nextTime, step)
      nextTime += eighth * (step % 2 === 0 ? 1.14 : 0.86)
      step += 1
    }
  }

  function bed(data: AudioBuffer, peak: number, lowpass?: number) {
    const source = ctx!.createBufferSource()
    const gain = ctx!.createGain()
    source.buffer = data
    source.loop = true
    gain.gain.value = peak
    let head: AudioNode = source
    if (lowpass) {
      const filter = ctx!.createBiquadFilter()
      filter.frequency.value = lowpass
      head = source.connect(filter)
    }
    head.connect(gain).connect(bus!)
    source.start()
    beds.push(source)
  }

  /** drops the current bus, including anything already scheduled on it */
  function stopSynth() {
    window.clearInterval(timer)
    timer = 0
    const old = bus
    const sources = beds
    bus = null
    beds = []
    if (!old || !ctx) return
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    window.setTimeout(() => {
      sources.forEach((source) => source.stop())
      old.disconnect()
    }, 160)
  }

  function startSynth() {
    const context = ensureContext()
    stopSynth()
    bus = context.createGain()
    bus.connect(master!)
    const mood = MOODS[track % MOODS.length]!
    bed(crackle!, 0.16)
    if (mood.rain) bed(noise!, mood.rain, 900)
    step = 0
    nextTime = context.currentTime + 0.05
    pump()
    timer = window.setInterval(pump, TIMER_MS)
  }

  /** drops the media element and its graph node */
  function release() {
    element?.pause()
    media?.disconnect()
    media = null
    element = null
    elementUrl = ''
  }

  /** one element per URL; routed through master so the analyser hears it */
  function attach(url: string): HTMLAudioElement {
    if (element && elementUrl === url) return element
    release()
    const next = new Audio(url)
    next.loop = true
    element = next
    elementUrl = url
    try {
      if (sameOrigin(url)) {
        media = ctx!.createMediaElementSource(next)
        media.connect(master!)
      }
    } catch {
      media = null
    }
    // routed audio is levelled by master; setting both would attenuate twice
    next.volume = media ? 1 : gainFor(level)
    return next
  }

  async function start() {
    window.clearTimeout(sleeper)
    // created and resumed before any await so the click still counts as a user gesture
    const context = ensureContext()
    context.resume().catch(() => hooks.onBlocked())
    const run = ++generation
    const stale = () => !wanted || dead || run !== generation
    let url = custom?.url ?? ''
    if (!url) {
      const file = await hasFile()
      if (stale()) return
      if (file) url = FILE_URL
    }
    if (url) {
      stopSynth()
      try {
        await attach(url).play()
        if (!stale()) hooks.onSource(custom ? 'custom' : 'file')
        return
      } catch {
        if (stale()) return
        release()
        if (custom) {
          hooks.onBlocked()
          return
        }
        probe = Promise.resolve(false)
      }
    }
    release()
    hooks.onSource('synth')
    if (!timer) startSynth()
  }

  function revokeCustom() {
    if (custom) URL.revokeObjectURL(custom.url)
    custom = null
  }

  function canDecode(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const test = new Audio()
      test.preload = 'metadata'
      test.onloadedmetadata = () => resolve(true)
      test.onerror = () => resolve(false)
      test.src = url
    })
  }

  /** false when nothing analysable is playing; `out` is zeroed then */
  function getFrequencyData(out: Uint8Array): boolean {
    if (!analyser || !wanted || ctx?.state !== 'running' || (element && !media)) {
      out.fill(0)
      return false
    }
    analyser.getByteFrequencyData(out as Uint8Array<ArrayBuffer>)
    return true
  }

  activeSpectrum = getFrequencyData

  return {
    async play(index: number, volume: number) {
      wanted = true
      track = index
      level = volume
      await start()
    },
    pause() {
      wanted = false
      element?.pause()
      stopSynth()
      window.clearTimeout(sleeper)
      sleeper = window.setTimeout(() => { if (ctx?.state === 'running') void ctx.suspend() }, 220)
    },
    setTrack(index: number) {
      track = index
      if (timer) startSynth()
    },
    setLevel(volume: number) {
      level = volume
      if (element && !media) element.volume = gainFor(volume)
      if (ctx && master) master.gain.setTargetAtTime(gainFor(volume), ctx.currentTime, 0.03)
    },
    /** resolves with the display name; rejects with an Error for unplayable input */
    async loadCustomFile(file: File): Promise<string> {
      if (!file.type.startsWith('audio/') && !AUDIO_EXT.test(file.name)) {
        throw new Error(`${file.name} is not an audio file`)
      }
      const load = ++loads
      const url = URL.createObjectURL(file)
      const ok = await canDecode(url)
      if (dead || load !== loads || !ok) {
        URL.revokeObjectURL(url)
        throw new Error(ok ? 'superseded' : `This browser cannot play ${file.name}`)
      }
      release()
      revokeCustom()
      custom = { url, name: file.name.replace(/\.[^.]+$/, '') }
      const { name } = custom
      if (wanted) void start()
      return name
    },
    clearCustomFile() {
      loads += 1
      if (!custom) return
      release()
      revokeCustom()
      if (wanted) void start()
    },
    getFrequencyData,
    /** 0..1, mean of the low and mid bins */
    getEnergy(): number {
      if (!energyBins || !getFrequencyData(energyBins)) return 0
      let sum = 0
      for (let i = 0; i < 24; i++) sum += energyBins[i]!
      return sum / (24 * 255)
    },
    destroy() {
      dead = true
      wanted = false
      if (activeSpectrum === getFrequencyData) activeSpectrum = null
      window.clearTimeout(sleeper)
      window.clearInterval(timer)
      timer = 0
      release()
      revokeCustom()
      void ctx?.close()
      ctx = null
      analyser = null
    },
  }
}
