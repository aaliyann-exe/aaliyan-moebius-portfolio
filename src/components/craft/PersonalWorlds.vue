<script setup lang="ts">
import { computed, markRaw, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { PERSONAL_WORLDS, type PersonalWorld } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import WorldEmblem from './WorldEmblem.vue'
import VoxelEasterEgg from './VoxelEasterEgg.vue'
import SpotifyWorldCard from './SpotifyWorldCard.vue'
import type { PersonalWorldsScene } from '@/webgl/worlds/PersonalWorldsScene'
import type { World3DId } from '@/webgl/worlds/types'
import './craft.css'

type WorldId = PersonalWorld['id']
/** blowing up the TNT block opens the sandbox */
const GAME_ID: WorldId = 'minecraft'
/** worlds rendered as 3D toys, with what poking each one does */
const TOYS: Record<World3DId, string> = {
  perfumes: 'Spray the perfume bottle',
  coffee: 'Hold to tip the iced coffee',
  blender: 'Take a bite of the donut',
  minecraft: 'Light the TNT and open the block sandbox',
  anime: 'Transform anime plushie',
}
const isToy = (id: WorldId): id is World3DId => id in TOYS
const game = PERSONAL_WORLDS.find((w) => w.id === GAME_ID)!

const state = useContinuumState()

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const viewport = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const bgGrid = ref<HTMLElement | null>(null)
const prologueFig = ref<HTMLElement | null>(null)
const railFill = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const webglCanvas = ref<HTMLCanvasElement | null>(null)
const scene = shallowRef<PersonalWorldsScene | null>(null)
/** bumped on release: a force-lost context cannot be reused, so the canvas is replaced */
const canvasKey = ref(0)
const selected = ref<WorldId | null>(null)
const hovered = ref<WorldId | null>(null)
const focused = ref<WorldId | null>(null)
const gameOpen = ref(false)
const wide = ref(true)
/** pinned horizontal runway: wide screens with motion allowed; everything else is a plain flow grid */
const scrub = computed(() => wide.value && state.isInfiniteEnabled && !state.isReducedMotion)
const focusedNumber = computed(() => Math.max(0, PERSONAL_WORLDS.findIndex((w) => w.id === focused.value)) + 1)
const scrollLock = (locked: boolean) => window.dispatchEvent(new CustomEvent('continuum:scroll-lock', { detail: { locked, source: 'world-dialog', inertApp: false } }))
const world = computed(() => PERSONAL_WORLDS.find((w) => w.id === selected.value) ?? null)

/* ---------- popover ---------- */
const stickerButton = (id: WorldId) => stage.value?.querySelector<HTMLButtonElement>(`[data-world="${id}"]`)

async function pick(id: WorldId) {
  if (selected.value === id) return closeCard()
  selected.value = id
  await nextTick()
  card.value?.focus({ preventScroll: true })
}

function closeCard(restoreFocus = true) {
  const id = selected.value
  if (!id) return
  selected.value = null
  if (restoreFocus) stickerButton(id)?.focus({ preventScroll: true })
}

function onDialogKey(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); closeCard(); return }
  if (event.key !== 'Tab' || !card.value) return
  const items = Array.from(card.value.querySelectorAll<HTMLElement>('button, a[href]'))
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  const outside = !card.value.contains(active)
  if (event.shiftKey && (outside || active === first || active === card.value)) { event.preventDefault(); last?.focus() }
  else if (!event.shiftKey && (outside || active === last)) { event.preventDefault(); first?.focus() }
}

// flush sync so the lock is released before focus is handed back or the sandbox opens
watch(() => selected.value !== null, (open) => {
  scrollLock(open)
  if (open) window.addEventListener('keydown', onDialogKey)
  else window.removeEventListener('keydown', onDialogKey)
}, { flush: 'sync' })

function onOutside(event: PointerEvent) {
  const target = event.target as Element
  if (!selected.value || card.value?.contains(target) || target.closest('[data-world]')) return
  closeCard(false)
}

/* ---------- 3D toys ---------- */
let boomTimer: number | undefined

function onExplode() {
  const r = stickerButton(GAME_ID)?.closest('.world')?.getBoundingClientRect()
  if (r) {
    state.triggerShockwave(
      ((r.left + r.width / 2) / window.innerWidth) * 2 - 1,
      1 - ((r.top + r.height / 2) / window.innerHeight) * 2,
      2,
    )
  }
  // let the debris read before the sandbox covers it
  boomTimer = window.setTimeout(() => {
    selected.value = null
    gameOpen.value = true
  }, state.isReducedMotion ? 0 : 650)
}

function poke(id: World3DId) {
  if (id !== 'coffee') scene.value?.triggerClick(id)
  // the two toys that keep their state, remembered across a scene release
  if (scene.value && id === 'anime') machinePlush = !machinePlush
  if (scene.value && id === 'blender') donutBites = (donutBites + 1) % 4
  if (id !== GAME_ID) void pick(id)
  // without WebGL there is no block to blow up
  else if (!scene.value) gameOpen.value = true
}

function hold(id: World3DId, holding: boolean) {
  if (id === 'coffee') scene.value?.setHold(id, holding)
}

function holdKey(id: World3DId, event: KeyboardEvent) {
  if (id !== 'coffee' || (event.key !== ' ' && event.key !== 'Enter')) return
  event.preventDefault()
  hold(id, event.type === 'keydown')
  // preventDefault swallowed the native click
  if (event.type === 'keyup') void pick(id)
}

function hoverToy(id: World3DId, event: PointerEvent) {
  hovered.value = id
  if (event.pointerType === 'touch') return
  const r = (event.currentTarget as HTMLElement).getBoundingClientRect()
  scene.value?.setHovered(id, ((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1)
}

function leaveToy(id: World3DId) {
  hold(id, false)
  hovered.value = null
  scene.value?.setHovered(null)
}

/* ---------- horizontal boulevard ---------- */
const MAX_TURN = 13
const MAX_SHIFT = 26
const FLOW_DEPTH = 0.65

/** per-card geometry, cached at measure time; (wcx, wcy) is the media window centre at track x = 0 */
interface Cell { id: WorldId; el: HTMLElement; layer: HTMLElement; wcx: number; wcy: number; cardCx: number; size: number; d: number }
let cells: Cell[] = []
let lastTime = 0
let width = 0
let height = 0
let viewW = 0
let maxTravel = 0
let lastX = Number.NaN
/** within the observer margin; the scene only exists while this holds */
let near = false
let unregister: (() => void) | null = null
let resizer: ResizeObserver | null = null
let query: MediaQueryList | null = null

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** layout reads happen here, never per frame */
function measure() {
  const host = stage.value
  const view = viewport.value
  const tr = track.value
  if (!host || !view || !tr) return
  width = host.clientWidth
  height = host.clientHeight
  viewW = view.clientWidth
  maxTravel = scrub.value ? Math.max(0, tr.scrollWidth - viewW) : 0
  const baseX = view.offsetLeft + tr.offsetLeft
  const baseY = view.offsetTop + tr.offsetTop
  cells = Array.from(tr.querySelectorAll<HTMLElement>('.world'), (el) => {
    const win = el.querySelector<HTMLElement>('.win')!
    return {
      id: el.dataset.slot as WorldId, el, layer: win.firstElementChild as HTMLElement, d: 0, size: win.offsetWidth,
      cardCx: el.offsetLeft + el.offsetWidth / 2,
      wcx: baseX + el.offsetLeft + win.offsetLeft + win.offsetWidth / 2,
      wcy: baseY + el.offsetTop + win.offsetTop + win.offsetHeight / 2,
    }
  })
  if (bgGrid.value) bgGrid.value.style.width = `${width + maxTravel * 0.3}px`
  scene.value?.resize(width, height)
  lastX = Number.NaN
  syncLayout()
}

/** one geometry read, then writes: transforms, counter-shift, focus and toy rects */
function layout(x: number, p: number) {
  if (Math.abs(x - lastX) < 0.01) return
  lastX = x
  const centre = viewW / 2 + (viewport.value?.offsetLeft ?? 0)
  let best: WorldId | null = null
  let bestD = Infinity
  for (const cell of cells) {
    const sx = cell.wcx + x
    const d = clamp((sx - centre) / (viewW / 2 || 1), -1, 1)
    cell.d = d
    // a short dead zone keeps the focused card razor sharp
    const flat = Math.abs(d) < 0.05 ? 0 : d
    const abs = Math.abs(flat)
    cell.el.style.transform = abs ? `perspective(1200px) rotateY(${(flat * -MAX_TURN).toFixed(2)}deg) scale(${(1 - abs * 0.08).toFixed(4)})` : 'perspective(1200px) rotateY(0deg) scale(1)'
    cell.layer.style.transform = `translate3d(${(d * MAX_SHIFT).toFixed(2)}px, 0, 0)`
    if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = cell.id }
    if (isToy(cell.id)) scene.value?.setSlotRect(cell.id, sx + d * MAX_SHIFT, cell.wcy, cell.size)
  }
  if (best && best !== focused.value) focused.value = best
  if (prologueFig.value) prologueFig.value.style.transform = `translate3d(${(-x * (1 - FLOW_DEPTH)).toFixed(2)}px, 0, 0)`
  if (bgGrid.value) bgGrid.value.style.transform = `translate3d(${(x * 0.3).toFixed(2)}px, 0, 0)`
  track.value!.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
  if (railFill.value) railFill.value.style.transform = `scaleX(${p.toFixed(4)})`
}

/** static pose: flow grid, or the current scroll position when pinned */
function syncLayout() {
  if (!scrub.value) {
    for (const cell of cells) {
      cell.el.style.transform = ''
      cell.layer.style.transform = ''
      if (isToy(cell.id)) scene.value?.setSlotRect(cell.id, cell.wcx, cell.wcy, cell.size)
    }
    if (track.value) track.value.style.transform = ''
    if (prologueFig.value) prologueFig.value.style.transform = ''
    if (bgGrid.value) bgGrid.value.style.transform = ''
    focused.value = null
    return
  }
  const host = root.value
  if (!host) return
  const box = host.getBoundingClientRect()
  const p = clamp(-box.top / Math.max(1, box.height - window.innerHeight), 0, 1)
  layout(-p * maxTravel, p)
}

function goTo(index: number) {
  const host = root.value
  const cell = cells[index]
  if (!host || !cell || !scrub.value || maxTravel <= 0) return
  const box = host.getBoundingClientRect()
  const travel = Math.max(1, box.height - window.innerHeight)
  const p = clamp((cell.cardCx - viewW / 2) / maxTravel, 0, 1)
  window.scrollTo({ top: window.scrollY + box.top + p * travel, behavior: state.isReducedMotion ? 'auto' : 'smooth' })
}

function onWorldFocus(id: WorldId) {
  const index = cells.findIndex((c) => c.id === id)
  if (index >= 0 && scrub.value && Math.abs(cells[index].d) > 0.5) goTo(index)
}

function frame(time: number, deltaMs: number) {
  if (!near || gameOpen.value || !root.value) return
  // the only geometry read of the frame; exact viewport test (the observer margin is much wider)
  const box = root.value.getBoundingClientRect()
  const vh = window.innerHeight
  if (box.bottom <= 0 || box.top >= vh) return
  lastTime = time
  if (scrub.value) {
    const p = clamp(-box.top / Math.max(1, box.height - vh), 0, 1)
    layout(-p * maxTravel, p)
  }
  // toys keep rendering under reduced motion so poking them still responds
  scene.value?.render(time, deltaMs / 1000, state.isReducedMotion)
}

watch(scrub, async () => {
  await nextTick()
  measure()
})

const onQuery = () => { wide.value = !!query?.matches }

let sceneObserver: IntersectionObserver | null = null

function onContextLost() {
  scene.value?.dispose()
  scene.value = null
}

const RELEASE_DELAY_MS = 2000
let releaseTimer: number | undefined
let sceneLoading = false
let sceneFailed = false
let canvasUsed = false
let unmounted = false
let machinePlush = false
let donutBites = 0

async function createScene() {
  if (scene.value || sceneLoading || sceneFailed) return
  sceneLoading = true
  try {
    const { PersonalWorldsScene } = await import('@/webgl/worlds/PersonalWorldsScene')
    const el = webglCanvas.value
    if (unmounted || !near || !el) return
    const lite = window.matchMedia('(pointer: coarse)').matches
    el.addEventListener('webglcontextlost', onContextLost, { once: true })
    canvasUsed = true
    const next = markRaw(new PersonalWorldsScene(el, onExplode, lite))
    scene.value = next
    measure()
    restoreToys(next)
  } catch (error) {
    sceneFailed = true
    console.warn('3D toys unavailable, showing stickers', error)
  } finally {
    sceneLoading = false
  }
}

/** replays kept toy state with motion reduced, so it lands settled instead of animating */
function restoreToys(next: PersonalWorldsScene) {
  if (!machinePlush && !donutBites) return
  next.render(lastTime, 0, true)
  if (machinePlush) next.triggerClick('anime')
  for (let i = 0; i < donutBites; i++) next.triggerClick('blender')
  next.render(lastTime, 0, true)
}

function releaseScene() {
  if (!canvasUsed) return
  canvasUsed = false
  // dispose() forces a context loss; the listener must not outlive this scene
  webglCanvas.value?.removeEventListener('webglcontextlost', onContextLost)
  scene.value?.dispose()
  scene.value = null
  canvasKey.value++
}

onMounted(() => {
  query = window.matchMedia('(min-width: 1024px)')
  query.addEventListener('change', onQuery)
  onQuery()
  sceneObserver = new IntersectionObserver((entries) => {
    near = entries[entries.length - 1].isIntersecting
    window.clearTimeout(releaseTimer)
    if (near) void createScene()
    else releaseTimer = window.setTimeout(releaseScene, RELEASE_DELAY_MS)
  }, { rootMargin: `${Math.max(320, Math.round(window.innerHeight * 1.5))}px 0px` })
  if (root.value) sceneObserver.observe(root.value)
  measure()
  resizer = new ResizeObserver(measure)
  if (stage.value) resizer.observe(stage.value)
  // the player grows when track data arrives
  const player = stage.value?.querySelector('.player')
  if (player) resizer.observe(player)
  unregister = registerTickerCallback(frame)
  document.addEventListener('pointerdown', onOutside)
})

onUnmounted(() => {
  unmounted = true
  unregister?.()
  window.clearTimeout(releaseTimer)
  resizer?.disconnect()
  query?.removeEventListener('change', onQuery)
  document.removeEventListener('pointerdown', onOutside)
  window.clearTimeout(boomTimer)
  sceneObserver?.disconnect()
  if (selected.value) scrollLock(false)
  window.removeEventListener('keydown', onDialogKey)
  webglCanvas.value?.removeEventListener('webglcontextlost', onContextLost)
  scene.value?.dispose()
  scene.value = null
})
</script>

<template>
  <section
    id="worlds" ref="root" data-act="worlds" class="worlds relative z-10" :class="{ 'is-scrub': scrub }"
    :style="{ minHeight: scrub ? '320dvh' : undefined }" aria-labelledby="worlds-title"
  >
    <div class="pin">
      <div ref="stage" class="stage" data-no-blackhole>
        <div v-if="scrub" ref="bgGrid" class="bg-grid" aria-hidden="true" />

        <header class="intro">
          <RippleHeading id="worlds-title" tag="h2" text="Off-screen, what fuels the craft." :radius="180" class="cx-title" />
        </header>

        <div ref="viewport" class="viewport">
          <ul ref="track" class="track" aria-label="Off-screen worlds">
            <li class="prologue">
              <figure ref="prologueFig" class="medallion">
                <div class="frame">
                  <img src="/portraits/childhood-cutout.png" alt="Childhood photo of Aaliyan wearing a white 2012 Spain soccer t-shirt" width="430" height="707" loading="lazy" decoding="async">
                </div>
                <figcaption>Where it started</figcaption>
              </figure>
            </li>
            <li
              v-for="w in PERSONAL_WORLDS" :key="w.id" class="world" :class="{ 'is-focus': focused === w.id }"
              :data-slot="w.id" @focusin="onWorldFocus(w.id)"
            >
              <div class="win">
                <div class="layer">
                  <button
                    v-if="isToy(w.id)"
                    type="button" class="toy" :aria-label="`${w.name}: ${TOYS[w.id as World3DId]}`" :data-world="w.id"
                    :aria-haspopup="w.id === GAME_ID ? undefined : 'dialog'" :aria-expanded="w.id === GAME_ID ? undefined : selected === w.id"
                    @click="poke(w.id as World3DId)"
                    @pointerdown="hold(w.id as World3DId, true)" @pointerup="hold(w.id as World3DId, false)" @pointercancel="leaveToy(w.id as World3DId)"
                    @pointerenter="hoverToy(w.id as World3DId, $event)" @pointermove="hoverToy(w.id as World3DId, $event)" @pointerleave="leaveToy(w.id as World3DId)"
                    @keydown="holdKey(w.id as World3DId, $event)" @keyup="holdKey(w.id as World3DId, $event)" @focus="hovered = w.id" @blur="leaveToy(w.id as World3DId)"
                    @contextmenu.prevent
                  >
                    <span v-if="!scene" class="die"><WorldEmblem :id="w.id" :active="hovered === w.id" /></span>
                  </button>
                  <div v-else class="player" @pointerenter="hovered = w.id" @pointerleave="hovered = null" @focusin="hovered = w.id" @focusout="hovered = null">
                    <SpotifyWorldCard />
                  </div>
                </div>
              </div>
              <button
                v-if="!isToy(w.id)"
                type="button" class="name name--button" :data-world="w.id" aria-haspopup="dialog"
                :aria-expanded="selected === w.id" :aria-label="`About ${w.name}`" @click="pick(w.id)"
              >{{ w.name }}</button>
              <span v-else class="name" aria-hidden="true">{{ w.name }}</span>
            </li>
          </ul>
        </div>

        <canvas :key="canvasKey" ref="webglCanvas" class="worlds-3d" aria-hidden="true" />

        <nav v-if="scrub" class="rail" aria-label="Worlds camera rail">
          <div class="rail-line"><i ref="railFill" /></div>
          <ol class="stations">
            <li v-for="(w, i) in PERSONAL_WORLDS" :key="w.id">
              <button type="button" class="station data-text" :aria-current="focused === w.id" :aria-label="`Go to ${w.name}`" @click="goTo(i)">{{ w.name }}</button>
            </li>
          </ol>
          <span class="rail-count data-text">{{ focusedNumber }}/{{ PERSONAL_WORLDS.length }}</span>
        </nav>

        <Transition name="card">
          <div
            v-if="world" :key="world.id" ref="card" class="card"
            role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="world-card-title"
          >
            <div class="card-head">
              <h3 id="world-card-title" class="m-0 font-display text-3xl">{{ world.name }}</h3>
              <button type="button" class="cx-btn close" aria-label="Close" @click="closeCard()">x</button>
            </div>
            <p class="m-0 text-lg text-gold">{{ world.line }}</p>
            <p class="m-0 text-muted">{{ world.detail }}</p>
            <div v-if="world.id === 'music'" class="deck-row">
              <button type="button" class="cx-btn interactive-chip deck" :aria-pressed="state.audio.playing" @click="state.audio.togglePlay()">
                {{ state.audio.playing ? 'Pause Lo-Fi Deck' : 'Play Lo-Fi Deck' }}
              </button>
              <span class="bars" :class="{ 'is-playing': state.audio.playing }" aria-hidden="true"><i v-for="n in 7" :key="n" :style="{ '--n': n }" /></span>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <VoxelEasterEgg v-model:open="gameOpen" :line="game.line" :detail="game.detail" />
  </section>
</template>

<style scoped>
.worlds { position: relative; padding-block: 6.5rem 3rem; scroll-margin-top: 5rem; overflow-x: clip; }
.stage { position: relative; display: flex; flex-direction: column; gap: 1.5rem; }
.worlds-3d { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
.intro { display: grid; gap: 0.75rem; justify-items: center; width: min(100% - 2rem, 64rem); margin-inline: auto; text-align: center; }
.viewport { position: relative; }
.bg-grid {
  position: absolute; left: 0; top: 0; bottom: 0; pointer-events: none;
  background:
    linear-gradient(90deg, var(--ds-border) 1px, transparent 1px) 0 0 / 6rem 100%,
    linear-gradient(var(--ds-border) 1px, transparent 1px) 0 0 / 100% 6rem;
  opacity: 0.55; will-change: transform;
}

/* flow: a wrapping grid of the same cards */
.track { position: relative; display: grid; grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr)); gap: 2.5rem 1.5rem; justify-items: center; margin: 0; padding: 1rem; list-style: none; }
.prologue { grid-column: 1 / -1; }
.world { --win: min(100%, 17rem); position: relative; display: grid; justify-items: center; gap: 0.6rem; width: 100%; backface-visibility: hidden; }
.win { position: relative; width: var(--win); aspect-ratio: 1; overflow: clip; border: 1px solid var(--ds-border); background: var(--ds-surface-elevated); }
.layer { position: absolute; inset: 0 -30px; display: grid; place-items: center; padding-inline: 30px; will-change: transform; }
.world.is-focus .win { border-color: var(--ds-accent); box-shadow: 0 0 0 1px var(--ds-accent), 0 0 28px rgb(255 106 69 / 0.22); }

.toy { position: absolute; inset: 0; display: block; padding: 0; border: 0; background: none; color: var(--ds-text); cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* soft radial sheen that seats each model on the obsidian */
.toy::before { content: ''; position: absolute; inset: 8%; border-radius: 50%; pointer-events: none; background: radial-gradient(circle at 42% 38%, rgb(229 192 123 / 0.13), rgb(255 106 69 / 0.06) 42%, transparent 68%); }
.toy:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: -4px; }
.die { display: block; width: 70%; height: 70%; margin: 15%; }
.name {
  padding: 0.15rem 0.55rem; border: 1px solid var(--ds-border); border-radius: 0.25rem; background: var(--ds-surface-elevated);
  font-family: var(--ds-font-mono); font-size: 0.75rem; line-height: 1.5rem; color: var(--ds-text); white-space: nowrap;
}
.name--button { min-height: 1.75rem; cursor: pointer; }
.name--button:hover, .name--button[aria-expanded='true'], .world.is-focus .name { border-color: var(--ds-accent); }
.name--button:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
.player { width: 100%; }
.player :deep(.sp) { width: 100%; }
.player :deep(.sp-card) { gap: 0.75rem; padding: 0.875rem; }
.player :deep(.sp-art) { width: 4rem; height: 4rem; }

.medallion {
  position: relative; display: flex; flex-direction: column; width: clamp(8.75rem, 18vw, 13.5rem); aspect-ratio: 2 / 3; margin: 0 auto; padding: 0.5rem; border-radius: 0.35rem; background: #f6efe2;
  box-shadow: inset 0 0 0 1px rgb(36 27 18 / 0.18), inset 0 0 24px rgb(120 82 36 / 0.18), 0 2px 3px rgb(0 0 0 / 0.35), 0 10px 18px rgb(0 0 0 / 0.35), 0 28px 48px rgb(0 0 0 / 0.5);
  rotate: -1.5deg; will-change: transform;
}
.frame {
  position: relative; flex: 1; min-height: 0; overflow: hidden; border: 3px double #3a2a18;
  background: radial-gradient(ellipse at 50% 38%, #fbf6ea 0%, #f1e6d0 62%, #dfcba6 100%);
}
.frame img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; object-position: bottom center; filter: sepia(0.18) contrast(1.05) saturate(0.92) drop-shadow(0 3px 6px rgb(58 42 24 / 0.38)); }
figcaption {
  display: grid; justify-items: center; gap: 0.1rem; padding: 0.4rem 0.1rem 0; border-top: 1px solid rgb(36 27 18 / 0.55); margin-top: 0.4rem;
  color: #241b12; font-family: var(--ds-font-display); font-size: clamp(0.85rem, 1.4vw, 1.1rem); line-height: 1.1; text-align: center; text-wrap: balance;
}
figcaption::after { content: '2012' / ''; font-family: var(--ds-font-mono); font-size: 0.625rem; letter-spacing: 0.3em; text-indent: 0.3em; font-variant-numeric: tabular-nums; }

/* pinned: sticky 100dvh stage, one horizontal boulevard */
.worlds.is-scrub { padding-block: 0; }
.is-scrub .pin { position: sticky; top: 0; height: 100dvh; overflow: clip; }
.is-scrub .stage { height: 100%; padding: 4.75rem 0 6rem; gap: 1rem; }
.is-scrub .cx-title { font-size: clamp(1.75rem, 3.4vw, 3rem); }
.is-scrub .viewport { flex: 1; min-height: 0; overflow: clip; }
.is-scrub .track {
  display: flex; align-items: center; gap: clamp(2rem, 5vw, 5rem); width: max-content; height: 100%; padding: 0 calc(50vw - var(--win) / 2) 0 clamp(2rem, 8vw, 8rem);
  will-change: transform;
}
.is-scrub .prologue { flex: 0 0 auto; }
.is-scrub .medallion { width: min(clamp(8.75rem, 18vw, 13.5rem), 26dvh); }
.is-scrub .stage { --win: clamp(11rem, min(24vw, 38dvh), 21rem); }
.is-scrub .world { --win: clamp(11rem, min(24vw, 38dvh), 21rem); flex: 0 0 var(--win); width: var(--win); }

.rail { position: absolute; left: clamp(1.5rem, 6vw, 6rem); right: clamp(1.5rem, 6vw, 6rem); bottom: 4.5rem; display: grid; gap: 0.5rem; z-index: 2; }
.rail-line { position: relative; height: 1px; background: var(--ds-text-muted); opacity: 0.6; }
.rail-line i { position: absolute; inset: 0; background: var(--ds-accent); transform: scaleX(0); transform-origin: left center; }
.stations { display: flex; justify-content: space-between; margin: 0; padding: 0; list-style: none; }
.station { min-height: 2rem; padding: 0.25rem 0.4rem; border: 0; background: none; color: var(--ds-text-muted); font-size: 0.75rem; cursor: pointer; }
.station:hover, .station[aria-current='true'] { color: var(--ds-accent); }
.station:focus-visible { outline: 2px solid var(--ds-focus); outline-offset: 2px; }
.rail-count { position: absolute; right: 0; top: -1.5rem; font-variant-numeric: tabular-nums; color: var(--ds-text-muted); font-size: 0.75rem; }

.card {
  position: fixed; z-index: 70; left: 50%; top: 50%; translate: -50% -50%; width: min(22rem, calc(100vw - 1.5rem)); display: grid; gap: 0.6rem; padding: 1.1rem 1.25rem 1.25rem;
  border: 1px solid var(--ds-border); border-top: 3px solid var(--ds-accent); border-radius: 0.5rem;
  background: var(--ds-surface-elevated); box-shadow: 0 24px 48px rgb(0 0 0 / 0.6);
}
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.close { min-width: 2.75rem; padding: 0; }
.deck-row { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
.deck { border-color: var(--ds-accent); }
.bars { display: flex; align-items: flex-end; gap: 3px; height: 1.75rem; }
.bars i { width: 4px; height: 100%; background: var(--ds-particle-gold); transform: scaleY(0.2); transform-origin: bottom; }
.bars.is-playing i { animation: bar calc(420ms + var(--n) * 70ms) ease-in-out infinite alternate; }
.card-enter-active, .card-leave-active { transition: opacity 180ms var(--ease-out-quint), scale 180ms var(--ease-out-quint); }
.card-enter-from, .card-leave-to { opacity: 0; scale: 0.96; }
@media (prefers-reduced-motion: no-preference) {
  .win, .name { transition: border-color 180ms var(--ease-out-quint), box-shadow 180ms var(--ease-out-quint); }
}

@keyframes bar { to { transform: scaleY(1); } }

@media (max-width: 640px) {
  .track { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .bars.is-playing i { animation: none; transform: scaleY(0.7); }
}
</style>
