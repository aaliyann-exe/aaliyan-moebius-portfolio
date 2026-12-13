<script setup lang="ts">
import { computed, markRaw, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { MusicDeckScene } from '@/webgl/MusicDeckScene'
import { createLofiPlayer, TRACKS, type Track } from './lofiEngine'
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
  expand: 'M8 4.5 13 10l-1.2 1.1L8 7l-3.8 4.1L3 10z',
  close: 'M8 11.5 3 6l1.2-1.1L8 9l3.8-4.1L13 6z',
} as const

const state = useContinuumState()
const audio = state.audio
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

function mountScene() {
  if (!canvas.value || !stage.value || scene.value) return
  try {
    const next = markRaw(new MusicDeckScene(canvas.value))
    next.setReducedMotion(state.isReducedMotion)
    next.setPlaying(audio.playing)
    scene.value = next
    syncDisc()
    observer = new ResizeObserver(() => scene.value?.resize())
    observer.observe(stage.value)
  } catch {
    webgl.value = false
  }
}

function disposeScene() {
  observer?.disconnect()
  observer = null
  scene.value?.dispose()
  scene.value = null
}

async function toggleOpen(value: boolean) {
  resetDrag()
  if (!value) disposeScene()
  open.value = value
  await nextTick()
  if (value) mountScene()
  ;(value ? collapser : expander).value?.focus({ preventScroll: true })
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
  })
  stopTicker = registerTickerCallback((time, deltaMs) => {
    const deck = scene.value
    if (!deck) return
    deck.setReducedMotion(state.isReducedMotion)
    deck.setAudioEnergy(player?.getEnergy() ?? 0)
    deck.setPointer(state.pointer.nx, state.pointer.ny)
    deck.update(time, deltaMs)
  })
  if (audio.playing) void player.play(audio.trackIndex, audio.volume)
})
onUnmounted(() => {
  stopTicker?.()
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
    <div v-if="!open" class="console glass proximity-card" data-proximity data-no-blackhole role="group" aria-label="Music Deck">
      <span class="emblem vinyl" aria-hidden="true" />
      <div class="meta">
        <span class="data-text tag">MUSIC DECK</span>
        <span class="track">{{ title }}</span>
        <span class="data-text tempo">{{ tempo }}</span>
      </div>
      <div class="scope"><MusicVisualizer :read-spectrum="readSpectrum" mode="compact" /></div>
      <div class="controls">
        <button type="button" class="key tactile" aria-label="Previous track" :disabled="override && !customName" @click="skip(-1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.prev" /></svg>
        </button>
        <button type="button" class="key main tactile" :aria-label="audio.playing ? 'Pause Music Deck' : 'Play Music Deck'" @click="audio.togglePlay()">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.playing ? ICON.pause : ICON.play" /></svg>
        </button>
        <button type="button" class="key tactile" aria-label="Next track" :disabled="override && !customName" @click="skip(1)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.next" /></svg>
        </button>
        <button type="button" class="key tactile" aria-label="Mute Music Deck" :aria-pressed="audio.volume === 0" @click="toggleMute">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.volume === 0 ? ICON.muted : ICON.sound" /></svg>
        </button>
        <button ref="expander" type="button" class="key tactile" aria-label="Open Music Deck" aria-expanded="false" @click="toggleOpen(true)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="ICON.expand" /></svg>
        </button>
      </div>
    </div>

    <section
      v-else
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
            <p class="data-text readout" aria-live="polite">{{ audio.playing ? 'Playing' : 'Paused' }} · {{ title }} · {{ tempo }}</p>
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
          <label class="level data-text">
            <span class="sr-only">Volume</span>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path :d="audio.volume === 0 ? ICON.muted : ICON.sound" /></svg>
            <input v-model.number="audio.volume" type="range" min="0" max="1" step="0.01" />
            <span class="value tabular-nums">{{ volumeLabel }}</span>
          </label>
        </div>

        <div class="files">
          <label class="file data-text interactive-chip">
            Open audio file
            <input class="sr-only" type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a" @change="onPick" />
          </label>
          <button v-if="customName" type="button" class="file data-text interactive-chip" @click="ejectFile">Eject file</button>
          <p class="data-text hint">or drop one on the turntable</p>
        </div>
        <p v-if="notice" class="data-text notice" role="alert">{{ notice }}</p>
      </div>
    </section>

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

.console {
  display: grid;
  width: min(44rem, calc(100vw - 2rem));
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'scope scope scope'
    'emblem meta controls';
  align-items: center;
  gap: 0.35rem 0.5rem;
  padding: 0.45rem 0.5rem;
}
.emblem { grid-area: emblem; width: 2.25rem; }
.meta { grid-area: meta; display: grid; min-width: 0; line-height: 1.25; }
.tag { font-size: 0.68rem; color: var(--ds-text-muted); }
.track { overflow: hidden; font-size: 0.85rem; font-weight: 600; color: var(--ds-text); text-overflow: ellipsis; white-space: nowrap; }
.tempo { font-size: 0.68rem; color: var(--disc); }
.scope { grid-area: scope; min-width: 0; }
.scope :deep(canvas) { height: 1rem; }
.controls { grid-area: controls; display: flex; gap: 0.25rem; }
.console .key { width: 2rem; }

@media (min-width: 40rem) {
  /* leave the bottom-right corner to the loop progress ring */
  .console {
    width: min(44rem, calc(100vw - 10rem));
    grid-template-columns: auto minmax(8rem, 12rem) minmax(0, 1fr) auto;
    grid-template-areas: 'emblem meta scope controls';
    gap: 0.75rem;
    padding: 0.55rem 0.65rem;
  }
  .emblem { width: 2.75rem; }
  .scope :deep(canvas) { height: 1.75rem; }
  .console .key { width: 2.25rem; }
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
  transition: scale 160ms var(--ease-out-quint), border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint);
}
.key:hover:not(:disabled) { border-color: var(--ds-accent); color: var(--ds-accent); }
.key:active:not(:disabled) { scale: 0.97; }
.key svg, .level svg { width: 0.85rem; height: 0.85rem; flex: none; fill: currentcolor; }
.key.main { border-color: var(--ds-accent); background: var(--ds-accent); color: var(--ds-on-accent); }
.key.main:hover { color: var(--ds-on-accent); }
button:disabled { opacity: 0.4; }

.panel { width: min(26rem, calc(100vw - 2rem)); }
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

@media (prefers-reduced-motion: reduce) {
  .emblem, .flat { animation: none; }
  .pick:hover:not(:disabled) .vinyl { translate: none; }
}
</style>
