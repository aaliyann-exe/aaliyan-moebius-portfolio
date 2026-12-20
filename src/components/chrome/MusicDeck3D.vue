<script setup lang="ts">
import { computed, markRaw, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import type { MusicDeckScene } from '@/webgl/MusicDeckScene'
import { createLofiPlayer, foley, TRACKS, type Track } from './lofiEngine'
import { followLofi, useFoleyState } from './uiFoley'
import MusicVisualizer from './MusicVisualizer.vue'

const DISC_MIME = 'application/x-music-disc'
const DRAG_SLOP = 6

const ICON = {
  play: 'M4 2.5 13.5 8 4 13.5z',
  pause: 'M4 3h3v10H4zM9 3h3v10H9z',
  prev: 'M3 3h2v10H3zM13 3v10L6 8z',
  next: 'M11 3h2v10h-2zM3 3l7 5-7 5z',
  sound: 'M2 6h3l4-3.5v11L5 10H2zM11 5.2l1-1a5.4 5.4 0 0 1 0 7.6l-1-1a4 4 0 0 0 0-5.6z',
  muted: 'M2 6h3l4-3.5v11L5 10H2zM10.5 6.5l1-1L13 7l1.5-1.5 1 1L14 8l1.5 1.5-1 1L13 9l-1.5 1.5-1-1L12 8z',
  close: 'M8 11.5 3 6l1.2-1.1L8 9l3.8-4.1L13 6z',
} as const

const state = useContinuumState()
const audio = state.audio
const { sfxEnabled, reducedMotion, toggleSfx } = useFoleyState()
const open = ref(false)
/** /audio/lofi.mp3 has taken over from the generator */
const override = ref(false)
const customName = ref('')
const notice = ref('')
const webgl = ref(true)
const dropHover = ref(false)
const overPlatter = ref(false)
const drag = reactive({ index: -1, pointer: -1, active: false, x: 0, y: 0, startX: 0, startY: 0 })

const expander = ref<HTMLButtonElement | null>(null)
let returnTo: HTMLElement | null = null
const collapser = ref<HTMLButtonElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const scene = shallowRef<MusicDeckScene | null>(null)

const track = computed<Track>(() => TRACKS[audio.trackIndex % TRACKS.length]!)
const code = (item: Track) => String(item.index + 1).padStart(2, '0')
const external = computed(() => Boolean(customName.value) || override.value)
const title = computed(() => customName.value || (override.value ? 'lofi.mp3' : `${code(track.value)} ${track.value.title}`))
const tempo = computed(() => (external.value ? 'File' : `${track.value.bpm} BPM`))
const accent = computed(() => (external.value ? '#F3F1EC' : track.value.accentHex))
const volumeLabel = computed(() => Math.round(audio.volume * 100))

let player: ReturnType<typeof createLofiPlayer> | null = null
let stopTicker: (() => void) | null = null
let observer: ResizeObserver | null = null
let lastVolume = audio.volume || 0.6
let suppressClick = false

const readSpectrum = (target: Uint8Array) => player?.getFrequencyData(target) ?? false

function syncDisc() {
  const item = track.value
  if (external.value) scene.value?.loadDisc(-1, customName.value || 'lofi.mp3', accent.value)
  else scene.value?.loadDisc(item.index, item.title, item.accentHex, item.labelRingHex)
}

/** invalidates a chunk load that was overtaken by a close or reopen */
let generation = 0
let stageVisible = false
let intersection: IntersectionObserver | null = null

function frame(time: number, deltaMs: number) {
  const deck = scene.value
  if (!deck || !open.value || !stageVisible || document.hidden) return
  deck.setReducedMotion(state.isReducedMotion)
  deck.setAudioEnergy(player?.getEnergy() ?? 0)
  deck.setPointer(state.pointer.nx, state.pointer.ny)
  deck.update(time, deltaMs)
}

async function mountScene() {
  if (!canvas.value || !stage.value || scene.value) return
  const ticket = ++generation
  try {
    const { MusicDeckScene } = await import('@/webgl/MusicDeckScene')
    if (ticket !== generation || !stageVisible || !open.value || !canvas.value || !stage.value || scene.value) return
    const next = markRaw(new MusicDeckScene(canvas.value))
    next.setReducedMotion(state.isReducedMotion)
    next.setPlaying(audio.playing)
    next.setDropHover(dropHover.value)
    scene.value = next
    syncDisc()
    observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0 && entry.contentRect.height > 0) scene.value?.resize()
    })
    observer.observe(stage.value)
    if (stageVisible) stopTicker ??= registerTickerCallback(frame)
  } catch {
    webgl.value = false
  }
}

function disposeScene() {
  stopTicker?.()
  stopTicker = null
  intersection?.disconnect()
  intersection = null
  stageVisible = false
  generation++
  observer?.disconnect()
  observer = null
  scene.value?.dispose()
  scene.value = null
}

async function toggleOpen(value: boolean) {
  if (value === open.value) return
  resetDrag()
  // a reopen during the exit must not keep the old canvas
  if (value) {
    disposeScene()
    returnTo = document.activeElement as HTMLElement | null
  }
  if (!value) {
    stopTicker?.()
    stopTicker = null
    intersection?.disconnect()
    stageVisible = false
  }
  open.value = value
  foley(value ? 'whoosh' : 'snap')
  await nextTick()
  if (value) {
    if (!open.value || !stage.value) return
    intersection = new IntersectionObserver(entries => {
      if (!open.value || entries[entries.length - 1].target !== stage.value) return
      stageVisible = entries[entries.length - 1].isIntersecting
      if (stageVisible) {
        if (scene.value) stopTicker ??= registerTickerCallback(frame)
        else void mountScene()
      } else {
        stopTicker?.()
        stopTicker = null
      }
    })
    intersection.observe(stage.value)
    collapser.value?.focus({ preventScroll: true })
  } else {
    // the pill is display:none on small screens
    const pill = expander.value
    ;(pill?.getClientRects().length ? pill : returnTo)?.focus({ preventScroll: true })
  }
}

/** the scene stays alive until the exit has played */
function onClosed() {
  if (!open.value) disposeScene()
}

function onToggleDeck(event: Event) {
  const { open: next, play } = (event as CustomEvent<{ open?: boolean; play?: boolean } | null>).detail ?? {}
  if (play !== undefined) audio.playing = play
  if (next !== undefined) void toggleOpen(next)
  else if (play === undefined) void toggleOpen(!open.value)
}

function setHover(active: boolean) {
  dropHover.value = active
  scene.value?.setDropHover(active)
}

function ejectFile() {
  if (!customName.value) return
  customName.value = ''
  player?.clearCustomFile()
}

function loadTrack(index: number) {
  if (override.value && !customName.value) return
  ejectFile()
  notice.value = ''
  audio.trackIndex = index
  audio.playing = true
}

function skip(step: number) {
  loadTrack((audio.trackIndex + step + TRACKS.length) % TRACKS.length)
}

async function loadFile(file: File | undefined) {
  if (!file || !player) return
  try {
    customName.value = await player.loadCustomFile(file)
    notice.value = ''
    audio.playing = true
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message !== 'superseded') notice.value = message
  }
}

function onPick(event: Event) {
  const input = event.target as HTMLInputElement
  void loadFile(input.files?.[0])
  input.value = ''
}

function toggleMute() {
  if (audio.volume > 0) {
    lastVolume = audio.volume
    audio.volume = 0
  } else audio.volume = lastVolume
}

/* pointer drag: mouse, pen and touch */
function overStage(x: number, y: number) {
  const box = stage.value?.getBoundingClientRect()
  return Boolean(box) && x >= box!.left && x <= box!.right && y >= box!.top && y <= box!.bottom
}

function resetDrag() {
  drag.index = -1
  drag.pointer = -1
  drag.active = false
  setHover(false)
}

function onDiscDown(event: PointerEvent, index: number) {
  if (!event.isPrimary || event.button !== 0 || (override.value && !customName.value)) return
  suppressClick = false
  Object.assign(drag, { index, pointer: event.pointerId, active: false, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY })
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onDiscMove(event: PointerEvent) {
  if (event.pointerId !== drag.pointer) return
  drag.x = event.clientX
  drag.y = event.clientY
  if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < DRAG_SLOP) return
  drag.active = true
  setHover(overStage(drag.x, drag.y))
}

function onDiscUp(event: PointerEvent) {
  if (event.pointerId !== drag.pointer) return
  if (drag.active) {
    // the click that follows a drag must not load the disc
    suppressClick = true
    if (overStage(event.clientX, event.clientY)) loadTrack(drag.index)
  }
  resetDrag()
}

function onDiscClick(index: number) {
  if (suppressClick) suppressClick = false
  else loadTrack(index)
}

/* native drag and drop: sleeve captions and local files */
const accepts = (event: DragEvent) =>
  Boolean(event.dataTransfer?.types.some((type) => type === 'Files' || type === DISC_MIME))

function onCaptionDrag(event: DragEvent, index: number) {
  event.dataTransfer?.setData(DISC_MIME, String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}

function onStageDragOver(event: DragEvent) {
  if (!accepts(event)) return
  event.preventDefault()
  event.stopPropagation()
  event.dataTransfer!.dropEffect = 'copy'
  if (!dropHover.value) setHover(true)
}

function onStageDragLeave(event: DragEvent) {
  if (!stage.value?.contains(event.relatedTarget as Node | null)) setHover(false)
}

function onStageDrop(event: DragEvent) {
  if (!accepts(event)) return
  event.preventDefault()
  event.stopPropagation()
  setHover(false)
  const file = event.dataTransfer!.files[0]
  if (file) return void loadFile(file)
  const index = Number.parseInt(event.dataTransfer!.getData(DISC_MIME), 10)
  if (TRACKS[index]) loadTrack(index)
}

/** a file dropped beside the turntable must not navigate away from the page */
function swallowFiles(event: DragEvent) {
  if (!accepts(event)) return
  event.preventDefault()
  if (event.type === 'dragover') event.dataTransfer!.dropEffect = 'none'
}

function onStageClick(event: MouseEvent) {
  if (!scene.value || scene.value.hitPlatter(event.clientX, event.clientY)) audio.togglePlay()
}

function onStageMove(event: PointerEvent) {
  overPlatter.value = scene.value?.hitPlatter(event.clientX, event.clientY) ?? false
}

function onEscape() {
  if (drag.active) resetDrag()
  else if (open.value) void toggleOpen(false)
}

watch(() => audio.playing, (on) => {
  scene.value?.setPlaying(on)
  if (on) followLofi()
  if (on) void player?.play(audio.trackIndex, audio.volume)
  else player?.pause()
})
watch(() => audio.trackIndex, (index) => player?.setTrack(index))
watch(() => audio.volume, (level) => player?.setLevel(level))
watch([() => audio.trackIndex, customName, override], syncDisc)

onMounted(() => {
  player = createLofiPlayer({
    onSource: (kind) => { override.value = kind === 'file' },
    onBlocked: () => { audio.playing = false },
    onToggle: () => audio.togglePlay(),
  })

  if (audio.playing) void player.play(audio.trackIndex, audio.volume)
  window.addEventListener('continuum:toggle-deck', onToggleDeck)
})
onUnmounted(() => {
  window.removeEventListener('continuum:toggle-deck', onToggleDeck)
  disposeScene()
  player?.destroy()
  player = null
  audio.playing = false
})
</script>

<template>
  <div
    class="deck fixed bottom-4 left-4 z-40 lg:left-14"
    :class="{ 'is-playing': audio.playing, 'is-open': open }"
    :style="{ '--disc': accent }"
    data-no-blackhole
    @keydown.esc="onEscape"
  >
    <Transition name="pill" :duration="{ enter: 560, leave: 220 }">
      <div v-if="!open" class="console glass" data-no-blackhole role="group" aria-label="Music Deck" @click="toggleOpen(true)">
        <button ref="expander" type="button" class="opener tactile" aria-label="Open Music Deck" aria-expanded="false" @click.stop="toggleOpen(true)">
          <span class="emblem vinyl" aria-hidden="true" />
          <span class="data-text">Lo-Fi</span>
        </button>
        <button type="button" class="key main" :aria-label="audio.playing ? 'Pause Music Deck' : 'Play Music Deck'" @click.stop="audio.togglePlay()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.playing ? ICON.pause : ICON.play" /></svg>
        </button>
      </div>
    </Transition>

    <Transition name="morph" :duration="{ enter: 720, leave: 420 }" @after-leave="onClosed">
      <section
        v-if="open"
        class="panel glass proximity-card"
        tabindex="-1"
        data-proximity
        data-no-blackhole
        aria-label="Music Deck"
        @dragover="swallowFiles"
        @drop="swallowFiles"
      >
      <div class="body" data-lenis-prevent>
        <header class="head">
          <span class="led" aria-hidden="true" />
          <div class="min-w-0">
            <RippleHeading tag="h2" text="Music Deck" :radius="90" class="title" />
            <p class="data-text readout" aria-live="polite">{{ audio.playing ? 'Playing' : 'Paused' }} / {{ title }} / {{ tempo }}</p>
          </div>
          <button ref="collapser" type="button" class="key tactile ml-auto" aria-label="Close Music Deck" aria-expanded="true" @click="toggleOpen(false)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.close" /></svg>
          </button>
        </header>

        <div
          ref="stage"
          class="stage"
          :class="{ 'is-target': dropHover, 'is-hot': overPlatter }"
          @click="onStageClick"
          @pointermove="onStageMove"
          @pointerleave="overPlatter = false"
          @dragenter="onStageDragOver"
          @dragover="onStageDragOver"
          @dragleave="onStageDragLeave"
          @drop="onStageDrop"
        >
          <canvas v-if="webgl" ref="canvas" class="scene" aria-hidden="true" />
          <span v-else class="flat vinyl" aria-hidden="true" />
          <p v-if="dropHover" class="data-text cue">Release to play on the turntable</p>
        </div>

        <MusicVisualizer :read-spectrum="readSpectrum" mode="full" />

        <ul class="crate" aria-label="Disc crate">
          <li v-for="item in TRACKS" :key="item.id" class="sleeve" :class="{ 'is-active': !external && audio.trackIndex === item.index }">
            <button
              type="button"
              class="pick tactile"
              :style="{ '--disc': item.accentHex, '--ring': item.labelRingHex }"
              :aria-pressed="!external && audio.trackIndex === item.index"
              :aria-label="`Play ${code(item)} ${item.title}, ${item.bpm} BPM`"
              :disabled="override && !customName"
              @pointerdown="onDiscDown($event, item.index)"
              @pointermove="onDiscMove"
              @pointerup="onDiscUp"
              @pointercancel="resetDrag"
              @click="onDiscClick(item.index)"
            >
              <span class="vinyl" aria-hidden="true" />
            </button>
            <span
              class="caption"
              :draggable="!(override && !customName)"
              @dragstart="onCaptionDrag($event, item.index)"
              @dragend="setHover(false)"
            >
              <span class="name">{{ code(item) }} {{ item.title }}</span>
              <span class="data-text">{{ item.bpm }} BPM</span>
            </span>
          </li>
        </ul>

        <div class="transport">
          <button type="button" class="key tactile" aria-label="Previous track" :disabled="override && !customName" @click="skip(-1)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.prev" /></svg>
          </button>
          <button type="button" class="key main tactile" :aria-label="audio.playing ? 'Pause' : 'Play'" @click="audio.togglePlay()">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.playing ? ICON.pause : ICON.play" /></svg>
          </button>
          <button type="button" class="key tactile" aria-label="Next track" :disabled="override && !customName" @click="skip(1)">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.next" /></svg>
          </button>
          <button type="button" class="key tactile" aria-label="Mute Music Deck" :aria-pressed="audio.volume === 0" @click="toggleMute">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.volume === 0 ? ICON.muted : ICON.sound" /></svg>
          </button>
          <label class="level data-text">
            <span class="sr-only">Volume</span>
            <input v-model.number="audio.volume" type="range" :style="{ '--lava-fill': (volumeLabel) + '%' }" min="0" max="1" step="0.01" />
            <span class="value tabular-nums">{{ volumeLabel }}</span>
          </label>
        </div>

        <div class="files">
          <label class="file data-text interactive-chip">
            Open audio file
            <input class="sr-only" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" @change="onPick" />
          </label>
          <button v-if="customName" type="button" class="file data-text interactive-chip" @click="ejectFile">Eject file</button>
          <button
            type="button"
            class="file sfx data-text interactive-chip"
            :aria-pressed="sfxEnabled"
            :disabled="reducedMotion"
            :title="reducedMotion ? 'Muted while reduced motion is on' : undefined"
            @click="toggleSfx"
          >
            UI SFX {{ reducedMotion ? 'muted' : sfxEnabled ? 'on' : 'off' }}
          </button>
          <p class="data-text hint">or drop a file on the turntable</p>
        </div>
        <p v-if="notice" class="data-text notice" role="alert">{{ notice }}</p>
      </div>
      </section>
    </Transition>

    <Teleport to="body">
      <span
        v-if="drag.active"
        class="ghost vinyl"
        aria-hidden="true"
        :style="{ '--disc': TRACKS[drag.index]?.accentHex, '--ring': TRACKS[drag.index]?.labelRingHex, left: `${drag.x}px`, top: `${drag.y}px` }"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.glass {
  border-radius: 8px;
  background: color-mix(in srgb, var(--ds-surface-elevated) 90%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  box-shadow: 0 18px 40px -18px var(--ds-surface);
}

.console, .panel {
  position: absolute;
  bottom: 0;
  left: 0;
  transform-origin: bottom left;
}
.console {
  display: flex;
  width: max-content;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem;
  border: 1px solid var(--ds-border);
  border-radius: 999px;
  cursor: pointer;
  transition: border-color 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint);
}
.console:hover { border-color: var(--ds-accent); translate: 0 -2px; }
.opener { display: flex; align-items: center; gap: 0.45rem; padding-right: 0.2rem; border-radius: 999px; color: var(--ds-text); }
.emblem { width: 2rem; }
.console .key { width: 2rem; height: 2rem; border-radius: 50%; }
@media (max-width: 47.9375rem) {
  .console { display: none; }
}

.vinyl {
  --ring: var(--ds-text-muted);
  display: block;
  aspect-ratio: 1;
  border: 1px solid var(--ds-text-muted);
  border-radius: 50%;
  background:
    radial-gradient(circle closest-side, var(--ds-surface) 0 8%, var(--disc) 9% 32%, var(--ring) 33% 38%, transparent 39%),
    conic-gradient(transparent 0 40deg, color-mix(in srgb, var(--ds-text) 16%, transparent) 60deg, transparent 80deg 220deg, color-mix(in srgb, var(--ds-text) 10%, transparent) 240deg, transparent 260deg),
    repeating-radial-gradient(circle, var(--ds-surface-interactive) 0 1px, var(--ds-surface) 1px 3px);
}
.emblem, .flat { animation: spin 3.2s linear infinite paused; }
.is-playing .emblem, .is-playing .flat { animation-play-state: running; }
@keyframes spin { to { rotate: 360deg; } }

.key {
  display: grid;
  width: 2.25rem;
  height: 2.25rem;
  flex: none;
  place-items: center;
  border: 1px solid var(--ds-text-muted);
  border-radius: 4px;
  background: var(--ds-surface-interactive);
  color: var(--ds-text);
  transition: scale 160ms var(--ease-out-quint), translate 180ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), box-shadow 180ms var(--ease-out-quint);
}
.key:hover:not(:disabled) {
  translate: 0 -2px;
  border-color: var(--ds-accent);
  color: var(--ds-accent);
  box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--ds-accent) 60%, transparent);
}
.key:active:not(:disabled) { scale: 0.97; }
.key svg { width: 0.85rem; height: 0.85rem; flex: none; fill: currentcolor; }
.key.main { border-color: var(--ds-accent); background: var(--ds-accent); color: var(--ds-on-accent); }
.key.main:hover { color: var(--ds-on-accent); }
button:disabled { opacity: 0.4; }

.panel { width: min(26rem, calc(100vw - 2rem)); }

/* pill <-> deck morph */
.morph-enter-active { transition: clip-path 620ms cubic-bezier(0.16, 1, 0.3, 1), scale 620ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms linear; }
.morph-leave-active { pointer-events: none; transition: clip-path 360ms cubic-bezier(0.16, 1, 0.3, 1) 60ms, scale 360ms cubic-bezier(0.16, 1, 0.3, 1) 60ms, opacity 200ms linear 200ms; }
.morph-enter-from, .morph-leave-to { opacity: 0; scale: 0.94; clip-path: inset(calc(100% - 2.75rem) calc(100% - 8rem) 0 0 round 22px); }
.morph-enter-to, .morph-leave-from { clip-path: inset(0 0 0 0 round 8px); }
.morph-enter-active .body > * { transition: opacity 420ms cubic-bezier(0.16, 1, 0.3, 1), translate 520ms cubic-bezier(0.16, 1, 0.3, 1); transition-delay: 80ms; }
.morph-leave-active .body > * { transition: opacity 160ms cubic-bezier(0.16, 1, 0.3, 1), translate 200ms cubic-bezier(0.16, 1, 0.3, 1); }
.morph-enter-from .body > *, .morph-leave-to .body > * { opacity: 0; translate: 0 12px; }
.morph-enter-active .body > :nth-child(2) { transition-delay: 120ms; }
.morph-enter-active .body > :nth-child(3) { transition-delay: 160ms; }
.morph-enter-active .body > :nth-child(4) { transition-delay: 200ms; }
.morph-enter-active .body > :nth-child(5) { transition-delay: 240ms; }
.morph-enter-active .body > :nth-child(6) { transition-delay: 280ms; }
.morph-leave-active .body > :nth-child(1) { transition-delay: 100ms; }
.morph-leave-active .body > :nth-child(2) { transition-delay: 80ms; }
.morph-leave-active .body > :nth-child(3) { transition-delay: 60ms; }
.morph-leave-active .body > :nth-child(4) { transition-delay: 40ms; }
.morph-leave-active .body > :nth-child(5) { transition-delay: 20ms; }
/* platter spin-up */
.morph-enter-active .stage > :is(.scene, .flat) { transition: rotate 700ms cubic-bezier(0.16, 1, 0.3, 1) 120ms, scale 700ms cubic-bezier(0.16, 1, 0.3, 1) 120ms; }
.morph-enter-from .stage > :is(.scene, .flat) { rotate: -35deg; scale: 0.7; }

.pill-enter-active { transition: opacity 260ms cubic-bezier(0.16, 1, 0.3, 1) 260ms, scale 300ms cubic-bezier(0.16, 1, 0.3, 1) 260ms; }
.pill-leave-active { pointer-events: none; transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), scale 200ms cubic-bezier(0.16, 1, 0.3, 1); }
.pill-enter-from, .pill-leave-to { opacity: 0; scale: 0.9; }
.body {
  display: flex;
  max-height: calc(100dvh - 2rem);
  flex-direction: column;
  gap: 0.65rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.8rem;
}
.body > * { flex: none; }
.head { display: flex; align-items: center; gap: 0.6rem; }
.title { margin: 0; font-size: 1.15rem; line-height: 1.2; color: var(--ds-text); }
.readout { margin: 0; color: var(--ds-text-muted); }
.led { width: 8px; height: 8px; flex: none; border: 1px solid var(--ds-text-muted); border-radius: 50%; }
.is-playing .led { border-color: var(--ds-accent); background: var(--ds-accent); box-shadow: 0 0 10px 2px var(--ds-accent); }

.stage {
  position: relative;
  display: grid;
  height: clamp(11rem, 30dvh, 15rem);
  place-items: center;
  border: 1px solid var(--ds-border);
  border-radius: 6px;
  background: var(--ds-surface);
  transition: border-color 180ms var(--ease-out-quint);
}
.stage.is-hot { cursor: pointer; }
.stage.is-target { border-color: var(--ds-accent); }
.scene { position: absolute; inset: 0; width: 100%; height: 100%; }
.flat { --disc: inherit; height: 80%; cursor: pointer; }
.is-target .flat { border-color: var(--ds-accent); box-shadow: 0 0 0 4px var(--ds-accent); }
.cue {
  position: absolute;
  bottom: 0.5rem;
  margin: 0;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  background: var(--ds-accent);
  color: var(--ds-on-accent);
  pointer-events: none;
}

.crate { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin: 0; padding: 0; list-style: none; user-select: none; }
.sleeve {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.5rem 0.35rem;
  border: 1px solid var(--ds-border);
  border-radius: 6px;
  background: var(--ds-surface-interactive);
  transition: border-color 180ms var(--ease-out-quint);
}
.sleeve:hover, .sleeve.is-active { border-color: var(--ds-text-muted); }
.sleeve.is-active { border-color: var(--ds-accent); }
.pick { width: 4.25rem; border-radius: 50%; touch-action: none; cursor: grab; }
.pick .vinyl { width: 100%; transition: translate 220ms var(--ease-out-quint); }
.pick:hover:not(:disabled) .vinyl { translate: 0 -3px; }
.caption { display: grid; max-width: 100%; justify-items: center; text-align: center; line-height: 1.3; cursor: grab; }
.caption .name { font-size: 0.75rem; color: var(--ds-text); }
.caption .data-text { font-size: 0.68rem; color: var(--ds-text-muted); }

.transport { display: flex; align-items: center; gap: 0.4rem; }
.level { display: flex; min-width: 0; flex: 1; align-items: center; gap: 0.5rem; padding-inline-start: 0.4rem; color: var(--ds-text-muted); }
.level input { min-width: 0; flex: 1; accent-color: var(--ds-accent); }
.value { width: 3ch; text-align: right; color: var(--ds-text); }

.files { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.file { padding: 0.25rem 0.6rem; border: 1px solid var(--ds-text-muted); border-radius: 4px; color: var(--ds-text); cursor: pointer; }
.sfx { border-radius: 999px; }
.sfx[aria-pressed='true'] { border-color: var(--ds-accent); color: var(--ds-accent); }
.sfx:disabled { border-color: var(--ds-text-muted); color: var(--ds-text-muted); cursor: not-allowed; }
.file:focus-within { outline: 2px solid var(--ds-focus); outline-offset: 3px; }
.hint { margin: 0; color: var(--ds-text-muted); }
.notice { margin: 0; color: var(--ds-accent); }

.ghost {
  position: fixed;
  z-index: 60;
  width: 4.5rem;
  pointer-events: none;
  translate: -50% -50%;
  box-shadow: 0 16px 24px -8px var(--ds-surface);
}

/* ── hover pass: Dark Continuum V2 ── */
.console { transition-property: border-color, translate, box-shadow; }
.console:hover { box-shadow: 0 18px 40px -18px var(--ds-surface), 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), inset 0 0 16px -8px var(--ds-particle-gold); }
.opener { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.opener:is(:hover, :focus-visible) { color: var(--ds-particle-gold); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 50%, transparent); }
.vinyl { transition: border-color 200ms var(--ease-out-quint), box-shadow 240ms var(--ease-out-quint), filter 200ms var(--ease-out-quint); }
.opener:is(:hover, :focus-visible) .vinyl,
.stage:hover .flat { border-color: var(--ds-accent); box-shadow: 0 0 10px -2px var(--ds-accent); }
.key:focus-visible { border-color: var(--ds-accent); color: var(--ds-accent); box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--ds-accent) 60%, transparent); }
.key.main:is(:hover, :focus-visible):not(:disabled) { filter: brightness(1.12); box-shadow: 0 6px 18px -6px var(--ds-accent), inset 0 0 0 1px var(--ds-particle-gold); }
.key { transition-property: scale, translate, border-color, color, box-shadow, filter; }
.panel { transition: box-shadow 260ms var(--ease-out-quint); }
.led { transition: border-color 180ms var(--ease-out-quint), box-shadow 220ms var(--ease-out-quint), scale 180ms var(--ease-out-quint); }
.head:hover .led { border-color: var(--ds-accent); box-shadow: 0 0 8px 1px var(--ds-accent); scale: 1.25; }
.readout { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.readout:hover { color: var(--ds-text); text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 50%, transparent); }
.stage { transition-property: border-color, box-shadow; transition-duration: 200ms, 260ms; transition-timing-function: var(--ease-out-quint); }
.stage:hover { border-color: color-mix(in srgb, var(--ds-accent) 60%, var(--ds-border)); box-shadow: inset 0 0 28px -14px var(--ds-particle-gold); }
.sleeve { position: relative; transition: border-color 180ms var(--ease-out-quint), box-shadow 240ms var(--ease-out-quint), translate 200ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint); }
.sleeve:hover { translate: 0 -2px; border-color: var(--ds-accent); background: color-mix(in srgb, var(--ds-surface-interactive) 85%, var(--ds-accent) 6%); box-shadow: inset 0 -2px 0 var(--ds-accent), inset 0 0 16px -8px var(--ds-particle-gold); }
.sleeve:focus-within { border-color: var(--ds-accent); box-shadow: inset 0 -2px 0 var(--ds-accent); }
.sleeve:active { scale: 0.97; }
.pick:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 3px; }
.pick:hover:not(:disabled) .vinyl { box-shadow: 0 0 12px -2px var(--ds-accent); border-color: var(--ds-accent); }
.caption .name, .caption .data-text { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.sleeve:hover .caption .data-text { color: var(--ds-particle-gold); text-shadow: 0 0 8px color-mix(in srgb, var(--ds-particle-gold) 45%, transparent); }
.sleeve:hover .caption .name { text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 40%, transparent); }
.level { transition: color 180ms var(--ease-out-quint); }
.level:hover { color: var(--ds-text); }
.level input { cursor: pointer; transition: filter 200ms var(--ease-out-quint); }
.level input:is(:hover, :focus-visible) { filter: drop-shadow(0 0 4px var(--ds-accent)); }
.level input:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 3px; }
.value { transition: color 180ms var(--ease-out-quint), text-shadow 220ms var(--ease-out-quint); }
.level:hover .value { color: var(--ds-particle-gold); text-shadow: 0 0 8px color-mix(in srgb, var(--ds-accent) 50%, transparent); }
.file { position: relative; }
.file:is(:hover, :focus-within, :focus-visible):not(:disabled) { box-shadow: inset 0 -2px 0 var(--ds-accent), inset 0 0 14px -8px var(--ds-particle-gold); }
.file:disabled { pointer-events: none; }
.hint { transition: color 180ms var(--ease-out-quint); }
.hint:hover { color: var(--ds-text); }
.notice { transition: text-shadow 220ms var(--ease-out-quint); }
.notice:hover { text-shadow: 0 0 10px color-mix(in srgb, var(--ds-accent) 55%, transparent); }
.cue { transition: filter 180ms var(--ease-out-quint); }

@media (prefers-reduced-motion: reduce) {
  .sleeve:hover { translate: none; }
  .sleeve:active { scale: none; }
  .head:hover .led { scale: none; }
}
@media (prefers-reduced-motion: reduce) {
  .emblem, .flat { animation: none; }
  .pick:hover:not(:disabled) .vinyl { translate: none; }
  .console, .panel, .body > *, .stage > * { transition: none !important; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .glass {
  border: 1px solid var(--ds-border);
  background: var(--ds-glass-strong);
  -webkit-backdrop-filter: blur(18px) saturate(180%);
  backdrop-filter: blur(18px) saturate(180%);
  box-shadow: var(--ds-shadow-lift), inset 0 1px 0 var(--ds-sheen);
}
:root[data-theme='light'] .console:hover { box-shadow: var(--ds-shadow-lift), 0 0 0 1px color-mix(in srgb, var(--ds-accent) 40%, transparent), inset 0 0 16px -8px var(--ds-frost-glint); }
:root[data-theme='light'] .stage {
  background:
    radial-gradient(70% 60% at 50% 40%, color-mix(in srgb, var(--ds-frost-glint) 14%, transparent), transparent 70%),
    var(--ds-surface-interactive);
}
:root[data-theme='light'] .stage:hover { box-shadow: inset 0 0 28px -14px var(--ds-frost-glint); }
:root[data-theme='light'] .ghost { box-shadow: var(--ds-shadow-lift); }
:root[data-theme='light'] .sleeve { background: var(--ds-surface-elevated); }
:root[data-theme='light'] .sleeve:hover { background: color-mix(in srgb, var(--ds-surface-elevated) 88%, var(--ds-frost-glint) 12%); }
:root[data-theme='light'] .is-playing .led { box-shadow: 0 0 10px 2px var(--ds-frost-glint); }
:root[data-theme='light'] .key.main:is(:hover, :focus-visible):not(:disabled) { filter: brightness(1.06); box-shadow: 0 6px 18px -6px var(--ds-accent), inset 0 0 0 1px var(--ds-frost-glint); }
:root[data-theme='light'] :is(.opener:is(:hover, :focus-visible), .readout:hover, .level:hover .value, .notice:hover, .sleeve:hover .caption .name, .sleeve:hover .caption .data-text) { text-shadow: none; }
:root[data-theme='light'] .opener:is(:hover, :focus-visible) { color: var(--ds-accent); }

:root[data-theme='light'] .console,
:root[data-theme='light'] .glass,
:root[data-theme='light'] .stage {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .sleeve,
:root[data-theme='light'] .key:not(.main):not([aria-pressed='true']) {
  isolation: isolate;
  background: var(--ds-ice-glass-control);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .console:hover,
:root[data-theme='light'] .glass:hover,
:root[data-theme='light'] .stage:hover,
:root[data-theme='light'] .sleeve:hover,
:root[data-theme='light'] .key:not(.main):not([aria-pressed='true']):hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .console:hover,
:root:not([data-theme='light']) .glass:hover,
:root:not([data-theme='light']) .stage:hover,
:root:not([data-theme='light']) .sleeve:hover,
:root:not([data-theme='light']) .key:not(.main):not([aria-pressed='true']):hover,
:root:not([data-theme='light']) .key:hover,
:root:not([data-theme='light']) .opener:hover,
:root:not([data-theme='light']) .close:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}

:root:not([data-theme='light']) .level input {
  appearance: none;
  height: 1.25rem;
  accent-color: #ffc355;
  background: linear-gradient(90deg, #86152b, #f06019, #ffc355, #ffe5a4) left center / var(--lava-fill) 4px no-repeat, linear-gradient(#621424, #621424) center / 100% 4px no-repeat;
  filter: drop-shadow(0 0 3px rgb(255 105 33 / 0.58));
}

/* touch GPUs: cheaper blur over the live WebGL layer; desktop unchanged */
@media (pointer: coarse) {
  .glass {
    background: color-mix(in srgb, var(--ds-surface-elevated) 95%, transparent);
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
  }
}
</style>
