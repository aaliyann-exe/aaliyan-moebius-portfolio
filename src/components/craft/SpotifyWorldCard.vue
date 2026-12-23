<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useContinuumState } from '@/composables/useMasterTicker'

interface NowPlaying {
  configured: boolean
  isPlaying: boolean
  recentlyPlayed?: boolean
  title?: string
  artist?: string
  album?: string
  albumImageUrl?: string
  songUrl?: string
  progressMs?: number
  durationMs?: number
}

const POLL_MS = 30_000
const MAX_TILT = 9

const state = useContinuumState()
const root = ref<HTMLElement | null>(null)
const data = shallowRef<NowPlaying | null>(null)
const progress = ref(0)
const visible = ref(false)

const hasTrack = computed(() => Boolean(data.value?.title))
const live = computed(() => hasTrack.value && data.value?.isPlaying === true)
const status = computed(() => {
  if (!data.value) return 'Checking Spotify'
  if (live.value) return 'Now playing'
  if (data.value.recentlyPlayed) return 'Last played'
  return hasTrack.value ? 'Paused' : 'Spotify is offline'
})
const offline = computed(() => !hasTrack.value)
function spinDeck(): void {
  window.dispatchEvent(new CustomEvent('continuum:toggle-deck', { detail: { open: true, play: true } }))
}
const ratio = computed(() => {
  const total = data.value?.durationMs
  return total ? Math.min(1, progress.value / total) : 0
})

function clock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

let fetchedAt = 0
let inFlight = false

async function poll(): Promise<void> {
  if (inFlight) return
  inFlight = true
  try {
    const res = await fetch('/api/spotify')
    // the Vite dev server has no functions, so anything but JSON counts as offline
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('offline')
    const next = (await res.json()) as NowPlaying
    data.value = next
    progress.value = next.progressMs ?? 0
  } catch {
    data.value = { configured: false, isPlaying: false }
  } finally {
    fetchedAt = Date.now()
    inFlight = false
  }
}

let pollTimer: number | undefined
let clockTimer: number | undefined

function stopTimers(): void {
  window.clearInterval(pollTimer)
  window.clearInterval(clockTimer)
}

watch(visible, (on) => {
  stopTimers()
  if (!on) return
  if (Date.now() - fetchedAt >= POLL_MS) void poll()
  pollTimer = window.setInterval(() => void poll(), POLL_MS)
  let last = Date.now()
  clockTimer = window.setInterval(() => {
    const now = Date.now()
    if (live.value) progress.value = Math.min(data.value?.durationMs ?? 0, progress.value + now - last)
    last = now
  }, 1000)
})

let observer: IntersectionObserver | null = null
let onScreen = false
const syncVisible = () => { visible.value = onScreen && !document.hidden }

onMounted(() => {
  void poll()
  observer = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? false
    syncVisible()
  })
  if (root.value) observer.observe(root.value)
  document.addEventListener('visibilitychange', syncVisible)
})

onUnmounted(() => {
  stopTimers()
  observer?.disconnect()
  document.removeEventListener('visibilitychange', syncVisible)
})

function tilt(event: PointerEvent): void {
  const el = root.value
  if (!el || event.pointerType === 'touch' || state.isReducedMotion) return
  const r = el.getBoundingClientRect()
  const x = (event.clientX - r.left) / r.width
  const y = (event.clientY - r.top) / r.height
  el.style.setProperty('--rx', `${((0.5 - y) * 2 * MAX_TILT).toFixed(2)}deg`)
  el.style.setProperty('--ry', `${((x - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`)
  el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`)
  el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`)
}

function rest(): void {
  for (const name of ['--rx', '--ry', '--gx', '--gy']) root.value?.style.removeProperty(name)
}
</script>

<template>
  <article
    ref="root"
    class="sp"
    :class="{ 'sp--live': live, 'sp--off': offline }"
    aria-label="Spotify player"
    @pointermove="tilt"
    @pointerleave="rest"
  >
    <div class="sp-card">
      <header class="sp-head">
        <img class="sp-logo" src="/assets/spotify-logo.png" alt="Spotify" width="32" height="32" loading="lazy" decoding="async" />
        <span class="sp-status">{{ status }}</span>
        <span class="sp-eq" aria-hidden="true"><i /><i /><i /><i /></span>
      </header>

      <p v-if="offline" class="sp-note">Nothing playing right now. The lo-fi deck is always open.</p>
      <button v-if="offline" type="button" class="sp-btn sp-btn--spin" @click="spinDeck">Spin Lo-Fi Deck</button>

      <div v-if="!offline" class="sp-track">
        <img
          v-if="data?.albumImageUrl"
          class="sp-art"
          :src="data.albumImageUrl"
          :alt="`Album cover: ${data.album}`"
          width="88"
          height="88"
        />
        <div v-else class="sp-art sp-art--empty" aria-hidden="true" />
        <div class="sp-meta">
          <p class="sp-title" :title="data?.title">{{ data?.title ?? 'Nothing on right now' }}</p>
          <p class="sp-artist" :title="data?.artist">{{ data?.artist ?? 'The Lo-Fi Deck is always open' }}</p>
          <a v-if="data?.songUrl" class="sp-link" :href="data.songUrl" target="_blank" rel="noopener noreferrer">
            Open in Spotify
          </a>
        </div>
      </div>

      <div v-if="live && data?.durationMs" class="sp-progress">
        <span>{{ clock(progress) }}</span>
        <div
          class="sp-bar"
          role="progressbar"
          aria-label="Track progress"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="Math.round(ratio * 100)"
        >
          <i :style="{ transform: `scaleX(${ratio})` }" />
        </div>
        <span>{{ clock(data.durationMs) }}</span>
      </div>

      <button v-if="!offline && !live" type="button" class="sp-btn" :aria-pressed="state.audio.playing" @click="state.audio.togglePlay()">
        {{ state.audio.playing ? 'Pause Lo-Fi Deck' : 'Play Lo-Fi Deck' }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.sp {
  --sp-green: #1ed760;
  box-sizing: border-box;
  perspective: 900px;
  width: min(100%, 24rem);
  max-width: 100%;
  min-width: 0;
}
.sp-card {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  max-width: 100%;
  overflow: hidden;
  gap: 1rem;
  padding: 1.25rem;
  border: 1px solid var(--ds-border);
  border-radius: 0.75rem;
  background: var(--ds-surface-elevated);
  transform: rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform 240ms var(--ease-out-quint), box-shadow 240ms var(--ease-out-quint), border-color 240ms;
}
/* glare sits under the content so it never tints the logo or the cover art */
.sp-card::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 0%), rgb(255 255 255 / 0.1), transparent 55%);
  opacity: 0;
  transition: opacity 240ms;
}
.sp:hover .sp-card,
.sp:focus-within .sp-card {
  border-color: color-mix(in srgb, var(--sp-green) 55%, var(--ds-border));
  box-shadow: 0 18px 40px -18px color-mix(in srgb, var(--sp-green) 50%, transparent);
}
.sp:hover .sp-card::before { opacity: 1; }
/* cursor-tracking rim (gold to vermilion) rides the same --gx/--gy as the glare */
.sp-card::after {
  content: ''; position: absolute; inset: -1px; z-index: 2; padding: 1px; border-radius: inherit; pointer-events: none; opacity: 0;
  background: radial-gradient(12rem circle at var(--gx, 50%) var(--gy, 0%), var(--ds-particle-gold), var(--ds-accent) 45%, transparent 75%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  transition: opacity 240ms var(--ease-out-quint);
}
.sp:is(:hover, :focus-within) .sp-card::after { opacity: 1; }
.sp-head, .sp-track, .sp-progress, .sp-note { position: relative; border-radius: 0.375rem; box-shadow: inset 2px 0 0 transparent; }
.sp-track:hover, .sp-head:hover, .sp-progress:hover, .sp-note:hover { box-shadow: inset 2px 0 0 var(--ds-accent); }
.sp-status { transition: color 160ms; }
.sp-head:hover .sp-status { color: var(--ds-text); text-shadow: 0 0 10px rgb(229 192 123 / 0.35); }
.sp-logo { transition: scale 200ms var(--ease-out-quint), filter 240ms; }
.sp-logo:hover { scale: 1.08; filter: drop-shadow(0 0 8px color-mix(in srgb, var(--sp-green) 70%, transparent)); }
.sp-eq:hover i { background: var(--ds-particle-gold); }
.sp-art { position: relative; transition: scale 240ms var(--ease-out-expo), box-shadow 240ms var(--ease-out-quint); }
.sp-art:hover { scale: 1.04; box-shadow: 0 0 0 1px var(--ds-particle-gold), 0 10px 22px -8px rgb(229 192 123 / 0.5); }
.sp-art:active { scale: 0.97; }
.sp-title, .sp-artist { transition: color 160ms; }
.sp-meta:hover .sp-title { color: var(--ds-particle-gold); }
.sp-meta:hover .sp-artist { color: var(--ds-text); }
.sp-link { position: relative; background: linear-gradient(currentColor, currentColor) 0 100% / 0 1px no-repeat; transition: background-size 240ms var(--ease-out-expo), color 160ms, scale 160ms var(--ease-out-quint); }
.sp-link:is(:hover, :focus-visible) { background-size: 100% 1px; color: var(--ds-text); }
.sp-link:active { scale: 0.97; }
.sp-progress span:hover { color: var(--ds-text); }
.sp-bar { transition: height 160ms, box-shadow 200ms; }
.sp-bar:hover { box-shadow: 0 0 8px color-mix(in srgb, var(--sp-green) 60%, transparent); }
.sp-btn { transition: border-color 160ms, background-color 160ms, box-shadow 200ms var(--ease-out-quint), scale 160ms var(--ease-out-quint), translate 180ms var(--ease-out-quint); }
.sp-btn:hover { translate: 0 -1px; border-color: var(--ds-particle-gold); background-color: var(--ds-surface); box-shadow: inset 2px 0 0 var(--ds-accent), 0 8px 18px -10px rgb(229 192 123 / 0.6); }
.sp-btn--spin:hover { background-color: color-mix(in srgb, var(--ds-accent) 88%, #fff); border-color: var(--ds-particle-gold); }
.sp-btn:active { scale: 0.97; translate: 0 0; }
.sp-btn:focus-visible { box-shadow: inset 2px 0 0 var(--ds-accent); }
.sp-head { display: flex; align-items: center; gap: 0.625rem; min-width: 0; max-width: 100%; box-sizing: border-box; }
.sp-logo { border-radius: 0.25rem; }
.sp-status { min-width: 0; font-size: 0.875rem; color: var(--ds-text-muted); }
.sp-eq { display: flex; align-items: flex-end; gap: 3px; height: 1rem; margin-left: auto; visibility: hidden; }
.sp-eq i { width: 3px; height: 100%; background: var(--sp-green); transform-origin: bottom; transform: scaleY(0.4); }
.sp--live .sp-eq { visibility: visible; }
.sp--live .sp-eq i { animation: sp-eq 820ms ease-in-out infinite alternate; }
.sp--live .sp-eq i:nth-child(2) { animation-duration: 560ms; animation-delay: -300ms; }
.sp--live .sp-eq i:nth-child(3) { animation-duration: 980ms; animation-delay: -540ms; }
.sp--live .sp-eq i:nth-child(4) { animation-duration: 690ms; animation-delay: -120ms; }
@keyframes sp-eq { from { transform: scaleY(0.2); } to { transform: scaleY(1); } }
.sp-track { display: flex; gap: 0.875rem; align-items: center; min-width: 0; max-width: 100%; box-sizing: border-box; }
.sp-art { flex: none; width: 5.5rem; height: 5.5rem; border-radius: 4px; }
.sp-art--empty { background: var(--ds-surface-interactive); }
.sp-meta { flex: 1 1 0; min-width: 0; max-width: 100%; box-sizing: border-box; }
.sp-title, .sp-artist { margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sp-title { font-family: var(--ds-font-display); font-size: 1.15rem; color: var(--ds-text); }
.sp-artist { font-size: 0.875rem; color: var(--ds-text-muted); }
.sp-link { display: inline-block; padding-block: 0.375rem; font-size: 0.875rem; color: var(--sp-green); }
.sp-progress {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  font-family: var(--ds-font-mono);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--ds-text-muted);
}
.sp-bar { flex: 1; height: 4px; overflow: hidden; border-radius: 2px; background: var(--ds-surface-interactive); }
.sp-bar i { display: block; height: 100%; background: var(--sp-green); transform-origin: left; transition: transform 1s linear; }
.sp-btn {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--ds-text-muted);
  border-radius: 0.375rem;
  background: var(--ds-surface-interactive);
  color: var(--ds-text);
  font: inherit;
  font-size: 0.95rem;
  cursor: pointer;
}
.sp--off .sp-card { gap: 0.625rem; padding: 0.875rem; }
.sp--off .sp-logo { width: 1.5rem; height: 1.5rem; filter: grayscale(1); opacity: 0.8; }
.sp--off .sp-status::after { content: ''; display: inline-block; width: 0.375rem; height: 0.375rem; margin-left: 0.5rem; vertical-align: middle; border-radius: 50%; background: color-mix(in srgb, var(--sp-green) 55%, var(--ds-text-muted)); }
.sp.sp--off:hover .sp-card, .sp.sp--off:focus-within .sp-card { border-color: var(--ds-text-muted); box-shadow: none; }
.sp-note { margin: 0; font-size: 0.875rem; line-height: 1.45; color: var(--ds-text-muted); text-wrap: pretty; }
.sp-btn--spin { border-color: var(--ds-accent); background: var(--ds-accent); color: var(--ds-on-accent); font-weight: 600; }
.sp-btn--spin:active { scale: 0.97; }
.sp-btn[aria-pressed='true'] { border-color: var(--sp-green); }
.sp-btn:focus-visible, .sp-link:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .sp-card, .sp-card::before, .sp-card::after, .sp-bar i, .sp-link { transition: none; }
  .sp-art:hover, .sp-logo:hover { scale: 1; }
  .sp-btn:hover { translate: 0 0; }
  .sp--live .sp-eq i { animation: none; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .sp-head:hover .sp-status { text-shadow: none; }
:root[data-theme='light'] .sp-art:hover { box-shadow: 0 0 0 1px var(--ds-accent), 0 10px 22px -8px color-mix(in srgb, var(--ds-frost-glint) 55%, transparent); }
:root[data-theme='light'] .sp-btn:hover { box-shadow: inset 2px 0 0 var(--ds-accent), var(--ds-shadow-soft); }

/* ── Fire: flowing molten lava progress ── */
:root:not([data-theme='light']) .sp-bar i {
  position: relative;
  overflow: hidden;
  background: linear-gradient(90deg, #86152b, #f06019 50%, #ffc355 82%, #b92920);
  box-shadow: 0 0 8px rgb(255 105 33 / 0.8);
}
:root:not([data-theme='light']) .sp-bar i::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 20%, #ffe5a4aa 50%, transparent 80%);
}
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-theme='light']) .sp-bar i::after { animation: sp-lava 2.8s linear infinite; }
}
@keyframes sp-lava { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
:root:not([data-theme='light']) .sp-bar { overflow: visible; }

/* Ice: directional-bevel glass */
:root[data-theme='light'] .sp-card {
  isolation: isolate;
  background: var(--ds-ice-glass-bg, var(--ds-glass-strong));
  border: 1px solid var(--ds-ice-border, var(--ds-border));
  border-top-color: var(--ds-ice-border-top, var(--ds-ice-border, var(--ds-border)));
  border-left-color: var(--ds-ice-border-left, var(--ds-ice-border, var(--ds-border)));
  box-shadow: var(--ds-ice-glass-shadow, var(--ds-shadow-soft));
  backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
  -webkit-backdrop-filter: var(--ds-ice-filter, blur(14px) saturate(150%));
}
:root[data-theme='light'] .sp:is(:hover, :focus-within) .sp-card { box-shadow: var(--ds-ice-glass-shadow-hover, var(--ds-ice-glass-shadow, var(--ds-shadow-soft))); }
:root[data-theme='light'] .sp-bar i { background: var(--ds-accent); }
</style>
