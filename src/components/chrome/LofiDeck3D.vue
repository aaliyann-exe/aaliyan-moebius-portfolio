<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { useContinuumState } from '@/composables/useMasterTicker'
import { createLofiPlayer } from './lofiEngine'

const MOODS = ['01 Night Rain', '02 Warm Tape', '03 Late Compile']

const state = useContinuumState()
const audio = state.audio
const open = ref(false)
const usingFile = ref(false)
const expander = ref<HTMLButtonElement | null>(null)
const collapser = ref<HTMLButtonElement | null>(null)
const mood = computed(() => MOODS[audio.trackIndex % MOODS.length] ?? '')

let player: ReturnType<typeof createLofiPlayer> | null = null

async function toggleOpen(value: boolean) {
  open.value = value
  await nextTick()
  ;(value ? collapser : expander).value?.focus({ preventScroll: true })
}

function skip(step: number) {
  audio.trackIndex = (audio.trackIndex + step + MOODS.length) % MOODS.length
}

watch(() => audio.playing, (on) => {
  if (on) void player?.play(audio.trackIndex, audio.volume)
  else player?.pause()
})
watch(() => audio.trackIndex, (index) => player?.setTrack(index))
watch(() => audio.volume, (level) => player?.setLevel(level))

onMounted(() => {
  player = createLofiPlayer({
    onSource: (file) => { usingFile.value = file },
    onBlocked: () => { audio.playing = false },
  })
  if (audio.playing) void player.play(audio.trackIndex, audio.volume)
})
onUnmounted(() => {
  player?.destroy()
  player = null
  audio.playing = false
})
</script>

<template>
  <div
    class="deck fixed bottom-4 left-4 z-40 lg:left-14"
    :class="{ 'is-playing': audio.playing }"
    data-no-blackhole
    @keydown.esc="open && toggleOpen(false)"
  >
    <div v-if="!open" class="pill proximity-card tactile" data-proximity data-no-blackhole>
      <span class="bars" aria-hidden="true"><i v-for="n in 4" :key="n" :style="{ '--i': n }" /></span>
      <span class="text-sm font-semibold text-ink">Lo-Fi</span>
      <button type="button" class="key tactile" :aria-label="audio.playing ? 'Pause Lo-Fi' : 'Play Lo-Fi'" @click="audio.togglePlay()">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2.5 13.5 8 4 13.5z'" /></svg>
      </button>
      <button ref="expander" type="button" class="key tactile" aria-label="Open Lo-Fi deck" aria-expanded="false" @click="toggleOpen(true)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 4.5 13 10l-1.2 1.1L8 7l-3.8 4.1L3 10z" /></svg>
      </button>
    </div>

    <section v-else class="card proximity-card" data-tilt="12" data-proximity data-no-blackhole aria-label="Lo-Fi deck">
      <header class="flex items-center gap-2">
        <span class="led" aria-hidden="true" />
        <RippleHeading tag="h2" text="Lo-Fi Deck" :radius="90" class="title" />
        <button ref="collapser" type="button" class="key tactile ml-auto" aria-label="Close Lo-Fi deck" aria-expanded="true" @click="toggleOpen(false)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 11.5 3 6l1.2-1.1L8 9l3.8-4.1L13 6z" /></svg>
        </button>
      </header>

      <div class="well" aria-hidden="true">
        <span class="platter"><span class="disc"><span class="label" /></span></span>
        <span class="arm" />
      </div>

      <p class="data-text text-muted" aria-live="polite">{{ audio.playing ? 'Playing' : 'Paused' }} · {{ usingFile ? 'lofi.mp3' : mood }}</p>

      <div class="moods" role="group" aria-label="Mood">
        <button
          v-for="(name, i) in MOODS"
          :key="name"
          type="button"
          class="mood interactive-chip"
          :class="{ 'is-active': !usingFile && audio.trackIndex === i }"
          :aria-pressed="!usingFile && audio.trackIndex === i"
          :disabled="usingFile"
          @click="audio.trackIndex = i"
        >{{ name }}</button>
      </div>

      <div class="transport">
        <button type="button" class="key tactile" aria-label="Previous track" :disabled="usingFile" @click="skip(-1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h2v10H3zM13 3v10L6 8z" /></svg>
        </button>
        <button type="button" class="key main tactile" :aria-label="audio.playing ? 'Pause' : 'Play'" @click="audio.togglePlay()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M4 2.5 13.5 8 4 13.5z'" /></svg>
        </button>
        <button type="button" class="key tactile" aria-label="Next track" :disabled="usingFile" @click="skip(1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 3h2v10h-2zM3 3l7 5-7 5z" /></svg>
        </button>
      </div>

      <label class="level data-text text-muted">
        <span>Level</span>
        <input v-model.number="audio.volume" type="range" min="0" max="1" step="0.01" />
        <span class="tabular-nums">{{ Math.round(audio.volume * 100) }}</span>
      </label>

      <p class="data-text note text-muted">Drop /public/audio/lofi.mp3 to override</p>
    </section>
  </div>
</template>

<style scoped>
.pill,
.card {
  background: var(--ds-surface-elevated);
  border-radius: 6px;
  box-shadow: 0 14px 30px -14px var(--ds-surface);
}
.pill { display: flex; align-items: center; gap: 0.55rem; padding: 0.3rem 0.35rem 0.3rem 0.75rem; }

.bars { display: flex; height: 14px; align-items: flex-end; gap: 2px; }
.bars i {
  width: 3px;
  height: 100%;
  background: var(--ds-accent);
  transform-origin: bottom;
  scale: 1 0.25;
}
.is-playing .bars i { animation: bounce 760ms ease-in-out calc(var(--i) * -190ms) infinite alternate; }
@keyframes bounce { from { scale: 1 0.2; } to { scale: 1 1; } }

.key {
  display: grid;
  width: 2.25rem;
  height: 2.25rem;
  place-items: center;
  border: 1px solid var(--ds-border);
  border-radius: 4px;
  background: var(--ds-surface-interactive);
  color: var(--ds-text);
  transition: scale 160ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint);
}
.key:hover:not(:disabled) { border-color: var(--ds-accent); color: var(--ds-accent); }
.key svg { width: 0.85rem; height: 0.85rem; fill: currentcolor; }
.key.main { width: 3.25rem; background: var(--ds-accent); color: var(--ds-on-accent); }
.key.main:hover { color: var(--ds-on-accent); }
button:disabled { opacity: 0.4; }

.card {
  display: flex;
  width: min(17.5rem, calc(100vw - 2rem));
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.75rem;
}
.card > * { translate: 0 0 18px; }
.title { font-size: 1.05rem; color: var(--ds-text); }
.led { width: 7px; height: 7px; border-radius: 50%; background: var(--ds-border); }
.is-playing .led { background: var(--ds-accent); box-shadow: 0 0 10px 2px var(--ds-accent); }

.well {
  position: relative;
  display: grid;
  height: 7.5rem;
  place-items: center;
  border: 1px solid var(--ds-border);
  border-radius: 4px;
  background: var(--ds-surface);
  transform-style: preserve-3d;
}
.platter { display: block; translate: 0 0 26px; }
.disc {
  display: grid;
  width: 6.25rem;
  height: 6.25rem;
  place-items: center;
  border-radius: 50%;
  background:
    conic-gradient(transparent 0 40deg, color-mix(in srgb, var(--ds-text) 16%, transparent) 60deg, transparent 80deg 220deg, color-mix(in srgb, var(--ds-text) 10%, transparent) 240deg, transparent 260deg),
    repeating-radial-gradient(circle, var(--ds-surface-interactive) 0 2px, var(--ds-surface) 2px 4px);
  box-shadow: 0 10px 18px -6px var(--ds-surface);
  animation: spin 3.2s linear infinite paused;
}
.is-playing .disc { animation-play-state: running; }
@keyframes spin { to { rotate: 360deg; } }
.label {
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 50%;
  background: radial-gradient(circle, var(--ds-surface) 0 3px, var(--ds-accent) 4px 55%, var(--ds-particle-gold) 56%);
}
.arm {
  position: absolute;
  top: 0.75rem;
  right: 2.5rem;
  width: 3px;
  height: 4rem;
  border-radius: 2px;
  background: var(--ds-text-muted);
  transform-origin: top;
  rotate: 4deg;
  translate: 0 0 40px;
  transition: rotate 420ms var(--ease-out-quint);
}
.is-playing .arm { rotate: 34deg; }

.moods { display: grid; gap: 0.3rem; }
.mood {
  min-height: 1.9rem;
  padding: 0 0.6rem;
  border: 1px solid var(--ds-border);
  border-radius: 4px;
  text-align: left;
  font-size: 0.85rem;
  color: var(--ds-text-muted);
}
.mood.is-active { border-color: var(--ds-accent); color: var(--ds-text); }

.transport { display: flex; justify-content: center; gap: 0.5rem; }
.level { display: flex; align-items: center; gap: 0.6rem; }
.level input { min-width: 0; flex: 1; accent-color: var(--ds-accent); }
.note { font-size: 0.7rem; }
@media (prefers-reduced-motion: reduce) {
  .is-playing .bars i, .disc { animation: none; }
}
</style>
