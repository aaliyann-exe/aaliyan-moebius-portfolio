/** synthesised block sounds; the audio context is only created on the first one, after a gesture */
export function createBlockSound(volume: () => number) {
  let audio: AudioContext | null = null
  let noise: AudioBuffer | null = null

  function context() {
    if (!audio) {
      audio = new AudioContext()
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (audio.state === 'suspended') void audio.resume()
    return audio
  }

  function fade(ac: AudioContext, level: number, duration: number) {
    const gain = ac.createGain()
    gain.gain.setValueAtTime(level * volume(), ac.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration)
    gain.connect(ac.destination)
    return gain
  }

  return {
    /** filtered noise: breaking, digging, explosions */
    burst(duration: number, cutoff: number, level: number) {
      const ac = context()
      const source = ac.createBufferSource()
      const filter = ac.createBiquadFilter()
      source.buffer = noise
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(cutoff, ac.currentTime)
      filter.frequency.exponentialRampToValueAtTime(60, ac.currentTime + duration)
      source.connect(filter).connect(fade(ac, level, duration))
      source.start()
      source.stop(ac.currentTime + duration)
    },
    /** a square-wave slide */
    tone(from: number, to: number, duration: number, level: number) {
      const ac = context()
      const osc = ac.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(from, ac.currentTime)
      osc.frequency.exponentialRampToValueAtTime(to, ac.currentTime + duration)
      osc.connect(fade(ac, level, duration))
      osc.start()
      osc.stop(ac.currentTime + duration)
    },
    close() {
      void audio?.close()
      audio = null
    },
  }
}
