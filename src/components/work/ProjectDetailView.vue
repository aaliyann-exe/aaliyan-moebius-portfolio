<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, type Component } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { useTheme } from '@/composables/useTheme'
import { ALL_PROJECTS, onProjectShotError, projectShot, type UnifiedProject } from '@/data/portfolio'
import { chamberTransition as flip, flipMorph, EMERGE_MS, endWarp, FADE_MS, getCardRect, host, startWarp, WARP_MS } from './chamberTransition'
import { rewriteFor } from '@/data/rewrites'
import DraftRewriteScrubber from './DraftRewriteScrubber.vue'
import CrochetOrderSandbox from './CrochetOrderSandbox.vue'
import PageRouteSandbox from './PageRouteSandbox.vue'
import RoadmapSandbox from './RoadmapSandbox.vue'
import RugCalculatorSandbox from './RugCalculatorSandbox.vue'
import SiteTelemetrySandbox from './SiteTelemetrySandbox.vue'
import VariantMatrixSandbox from './VariantMatrixSandbox.vue'

const SANDBOXES: Record<UnifiedProject['number'], Component> = {
  '01': RoadmapSandbox,
  '02': CrochetOrderSandbox,
  '03': SiteTelemetrySandbox,
  '04': VariantMatrixSandbox,
  '05': RugCalculatorSandbox,
  '06': PageRouteSandbox,
}

const COUNT = ALL_PROJECTS.length
const total = String(COUNT).padStart(2, '0')

const state = useContinuumState()
const { theme } = useTheme()
const index = computed(() => ALL_PROJECTS.findIndex((p) => p.slug === state.selectedProjectSlug))
const project = computed<UnifiedProject | undefined>(() => ALL_PROJECTS[index.value])
const neighbour = (step: number) => ALL_PROJECTS[(index.value + step + COUNT) % COUNT]

type Lens = 'all' | 'overview' | 'narrative' | 'reflection'

const chamber = ref<HTMLElement | null>(null)
const space = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
/** FLIP target: the hero frame the clicked card morphs into */
const heroTarget = ref<HTMLElement | null>(null)
defineExpose({ heroTarget })
const rewrite = computed(() => rewriteFor(project.value?.slug))
const view = ref<'preview' | 'xray'>('preview')
const lens = ref<Lens>('all')
const picked = ref<string | null>(null)

const scope = (p: UnifiedProject) => (p.kind === 'personal' ? 'Personal' : 'Client work at Sideline Technologies (PVT) LTD')
const telemetry = computed(() => {
  const p = project.value!
  return [['Index', `${p.number} / ${total}`], ['Year', p.year], ['Role', p.role], ['Scope', scope(p)], ['Live host', host(p)]]
})
const spec = computed(() => {
  const p = project.value!
  return [['Role', p.role], ['Year', p.year], ['Scope', scope(p)], ['Stack', p.tech.join(', ')], ['Live host', host(p)]]
})
const reflectionTitle = computed(() => (project.value!.kind === 'personal' ? 'What I would do differently' : 'My part'))
const lenses = computed(() => {
  const list: [Lens, string][] = [['all', 'Whole dossier'], ['overview', 'Overview']]
  if (project.value!.caseStudy) list.push(['narrative', 'Case study'])
  list.push(['reflection', project.value!.kind === 'personal' ? 'Reflection' : 'My part'])
  return list
})
const lensClass = (name: Lens) => ({ on: lens.value === name, dim: lens.value !== 'all' && lens.value !== name })
const study = computed(() => {
  const c = project.value!.caseStudy
  return c ? [['Problem', [c.problem]], ['My part', [c.part]], ['Decisions', c.decisions], ['Result', [c.result]]] as [string, readonly string[]][] : []
})
const usedIn = computed(() => ALL_PROJECTS.filter((p) => !!picked.value && p.tech.includes(picked.value)))

// --- open / close flight ---

let run = 0
let running: Animation[] = []

function stop() {
  run++
  running.forEach((a) => a.cancel())
  running = []
}

function play(el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
  const animation = el.animate(frames, { fill: 'both', ...options })
  running.push(animation)
  return animation.finished.then(() => {}, () => {})
}

const NEAR = 'perspective(1400px) translateZ(0px) rotateX(0deg) scale(1)'

async function open() {
  stop()
  const token = run
  const origin = flip.originRect
  const still = state.isReducedMotion
  flip.phase = 'opening'
  await nextTick()
  if (token !== run) return
  closeButton.value?.focus({ preventScroll: true })

  const root = chamber.value
  if (!root || !space.value || !project.value) return
  if (still) {
    await play(root, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' })
  } else {
    startWarp('enter', project.value, origin)
    // measure before the space transform starts; the morph replaces the recede when it runs
    const morph = flipMorph(heroTarget.value, origin, { delay: EMERGE_MS, duration: WARP_MS.enter - EMERGE_MS })
    if (morph) running.push(morph)
    // hidden until the void is solid, then revealed by the iris
    play(root, [{ opacity: 0 }, { opacity: 0, offset: (EMERGE_MS - 40) / WARP_MS.enter }, { opacity: 1, offset: (EMERGE_MS + 2) / WARP_MS.enter }, { opacity: 1 }], { duration: WARP_MS.enter })
    if (morph) await morph.finished.then(() => {}, () => {})
    else await play(space.value, [{ transform: 'perspective(1400px) translateZ(-380px) rotateX(7deg) scale(0.86)' }, { transform: NEAR }], { delay: EMERGE_MS, duration: WARP_MS.enter - EMERGE_MS, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
  }
  if (token !== run) return
  flip.phase = 'open'
  // a filled transform would keep the chamber on its own layer
  running.forEach((a) => a.cancel())
  running = []
}

async function close() {
  if (!project.value || flip.phase === 'closing') return
  state.setCursor('default')
  const root = chamber.value
  // mid-open the chamber may still be hidden; start from what is on screen
  const opacity = root ? Number(getComputedStyle(root).opacity) : 1
  stop()
  const token = run
  const current = project.value
  flip.phase = 'closing'

  if (root && state.isReducedMotion) {
    await play(root, [{ opacity }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out' })
  } else if (root && space.value) {
    const card = getCardRect(current.slug)
    // hides the real card while the portal's copy flies back to it
    flip.originRect = card
    startWarp('exit', current, card)
    // reverse FLIP: the hero frame shrinks back onto its card; no card on screen -> recede
    const morph = flipMorph(heroTarget.value, card, { reverse: true, duration: WARP_MS.exit * 0.4 })
    if (morph) running.push(morph)
    else play(space.value, [{ transform: NEAR }, { transform: 'perspective(1400px) translateZ(-260px) rotateX(0deg) scale(0.88)' }], { duration: 200, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' })
    await play(root, [{ opacity }, { opacity, offset: 0.3 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], { duration: WARP_MS.exit })
  }
  if (token !== run) return
  reset()
  state.selectProject(null)
}

function reset() {
  flip.phase = 'idle'
  flip.originRect = null
  flip.activeSlug = null
  flip.direction = 0
}

// --- navigation inside the chamber ---

function show(slug: string, direction?: 1 | -1) {
  const target = ALL_PROJECTS.findIndex((p) => p.slug === slug)
  if (target < 0 || target === index.value || flip.phase !== 'open') return
  state.setCursor('default')
  flip.direction = direction ?? (target > index.value ? 1 : -1)
  if (!state.isReducedMotion) startWarp('jump', ALL_PROJECTS[target])
  state.selectProject(slug)
}

const go = (step: 1 | -1) => show(neighbour(step).slug, step)

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') return void close()
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if ((event.target as Element).closest?.('input, select, textarea, [role="slider"], [role="tablist"], [role="radiogroup"]')) return
  event.preventDefault()
  go(event.key === 'ArrowRight' ? 1 : -1)
}

const swallow = (event: Event) => { event.stopPropagation(); event.preventDefault() }

/** a click or Escape during the warp jumps straight to where it was heading */
function skip(event: Event) {
  const warp = flip.warp
  if (!warp || warp.kind === 'jump') return
  if (event instanceof KeyboardEvent && event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  if (event.type === 'pointerdown') {
    // the click that follows must not land on whatever just appeared
    window.addEventListener('click', swallow, true)
    window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', swallow, true)), { capture: true, once: true })
  }
  running.forEach((a) => a.finish())
  endWarp()
}

let restore: (() => void) | null = null

const announce = (locked: boolean) => window.dispatchEvent(new CustomEvent('continuum:scroll-lock', { detail: { locked, source: 'chamber' } }))

/** freezes the page behind while the view is open; puts back what it found, so locks nest */
function lock(on: boolean) {
  if (on === !!restore) return
  if (on) {
    const app = document.getElementById('app')
    const html = document.documentElement.style
    const before = { inert: app?.inert ?? false, gutter: html.scrollbarGutter, overflow: html.overflow }
    restore = () => {
      if (app) app.inert = before.inert
      html.scrollbarGutter = before.gutter
      html.overflow = before.overflow
    }
    announce(true)
    if (app) app.inert = true
    // the gutter stays, so the card does not shift under the return flight
    html.scrollbarGutter = 'stable'
    html.overflow = 'hidden'
    window.addEventListener('keydown', skip, true)
    window.addEventListener('pointerdown', skip, true)
    window.addEventListener('keydown', onKey)
  } else {
    restore?.()
    restore = null
    window.removeEventListener('keydown', skip, true)
    window.removeEventListener('pointerdown', skip, true)
    window.removeEventListener('keydown', onKey)
    // after restoring, so a lock manager can re-apply for any source still holding one
    announce(false)
  }
}

// --- pointer and scroll parallax ---

let unregister: (() => void) | null = null
let px = 0
let py = 0
let written = ''

function parallax(_time: number, deltaMs: number) {
  const el = chamber.value
  if (!el) return
  const still = state.isReducedMotion
  const follow = !still && !state.isCoarsePointer && state.pointer.active
  const k = 1 - Math.pow(0.9, deltaMs / (1000 / 60))
  px += ((follow ? state.pointer.nx : 0) - px) * k
  py += ((follow ? state.pointer.ny : 0) - py) * k
  const range = el.scrollHeight - el.clientHeight
  const top = el.scrollTop
  const values = [px.toFixed(3), py.toFixed(3), still ? '0' : top.toFixed(0), (range > 0 ? Math.min(1, top / range) : 0).toFixed(4)]
  const key = values.join()
  if (key === written) return
  written = key
  ;['--px', '--py', '--scroll-y', '--scroll-p'].forEach((name, i) => el.style.setProperty(name, values[i]))
}

function drift(on: boolean) {
  unregister?.()
  unregister = on ? registerTickerCallback(parallax) : null
  px = py = 0
  written = ''
}

function onPointer(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${((event.clientX - r.left) / r.width) * 100}%`)
  el.style.setProperty('--my', `${((event.clientY - r.top) / r.height) * 100}%`)
}

function magnet(event: PointerEvent) {
  if (state.isReducedMotion || event.pointerType !== 'mouse') return
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--gx', `${((event.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px`)
  el.style.setProperty('--gy', `${((event.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`)
}

function release(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  el.style.removeProperty('--gx')
  el.style.removeProperty('--gy')
}

watch(() => !!project.value, (open_) => {
  lock(open_)
  drift(open_)
  if (open_) {
    flip.activeSlug = state.selectedProjectSlug
    open()
  } else if (flip.phase !== 'idle') {
    stop()
    endWarp()
    reset()
  }
}, { immediate: true })

watch(() => project.value?.slug, (slug) => {
  view.value = 'preview'
  lens.value = 'all'
  picked.value = null
  if (!slug) return
  flip.activeSlug = slug
  written = ''
  chamber.value?.scrollTo({ top: 0, behavior: 'instant' })
})

onUnmounted(() => {
  stop()
  drift(false)
  lock(false)
  reset()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="project"
      ref="chamber"
      class="work chamber"
      :class="{ still: state.isReducedMotion }"
      :data-phase="flip.phase"
      :style="{ '--dir': flip.direction }"
      role="dialog"
      aria-modal="true"
      :aria-label="project.title"
      data-lenis-prevent
      data-no-blackhole
    >
      <div class="deep" aria-hidden="true">
        <span class="floor" />
        <span class="mark">{{ project.number }}</span>
      </div>

      <div class="bar">
        <button ref="closeButton" type="button" class="chip interactive-chip" data-proximity aria-keyshortcuts="Escape" @click="close"> Back to work <kbd class="data-text" aria-hidden="true">Esc</kbd></button>
        <nav class="index" aria-label="Projects">
          <button
            v-for="p in ALL_PROJECTS"
            :key="p.slug"
            type="button"
            class="chip num data-text interactive-chip"
            :aria-current="p.slug === project.slug ? 'page' : undefined"
            :aria-label="`${p.number}: ${p.title}`"
            @click="show(p.slug)"
          >{{ p.number }}<span class="tip" aria-hidden="true">{{ p.title }}</span></button>
        </nav>
        <div class="chips">
          <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Previous project: ${neighbour(-1).title}`" @click="go(-1)">Prev</button>
          <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Next project: ${neighbour(1).title}`" @click="go(1)">Next</button>
        </div>
        <span class="progress magma-meter" aria-hidden="true" />
      </div>

      <div ref="space" class="space">
        <Transition :name="state.isReducedMotion ? 'fade' : 'jump'" mode="out-in">
          <article :key="project.slug" class="body">
            <section class="hero" aria-label="Project overview">
              <div class="rig">
                <div class="calibration" aria-hidden="true">
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M 2 78 C 8 8, 74 -10, 99 34" /></svg>
                  <span class="brackets"><i /><i /><i /><i /></span>
                </div>

                <figure ref="heroTarget" class="hero-shot" @pointermove="onPointer">
                  <div class="chrome data-text">
                    <span class="lights" aria-hidden="true"><i /><i /><i /></span>
                    <span class="url">{{ host(project) }}</span>
                    <span class="modes" role="group" aria-label="Frame view">
                      <button type="button" :aria-pressed="view === 'preview'" @click="view = 'preview'">Preview</button>
                      <button type="button" :aria-pressed="view === 'xray'" @click="view = 'xray'">Architecture X-Ray</button>
                    </span>
                  </div>
                  <div class="port" :class="{ xray: view === 'xray' }">
                    <img :src="projectShot(project.slug, theme)" :alt="`${project.title} home page`" width="960" height="600" decoding="async" @error="onProjectShotError($event, project.slug)">
                    <dl v-if="view === 'xray'" class="spec data-text">
                      <div v-for="[term, value] in spec" :key="term"><dt>{{ term }}</dt><dd>{{ value }}</dd></div>
                    </dl>
                    <span class="sheen" aria-hidden="true" />
                  </div>
                </figure>

                <div class="headline">
                  <RippleHeading tag="h2" :text="project.title" :radius="180" class="title" />
                  <div v-if="project.links.length" class="chips" @pointermove="magnet" @pointerleave="release">
                    <a
                      v-for="link in project.links"
                      :key="link.href"
                      class="action interactive-chip"
                      :class="{ primary: link.label === 'Live site' }"
                      data-proximity
                      :href="link.href"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ link.label === 'Live site' ? 'Visit live site' : link.label }} </a>
                  </div>
                  <p v-else class="note">You are inside it right now.</p>
                </div>

                <dl class="telemetry">
                  <div v-for="[term, value] in telemetry" :key="term" class="cell">
                    <dt class="data-text">{{ term }}</dt>
                    <dd>{{ value }}</dd>
                  </div>
                </dl>
              </div>
            </section>

            <div class="deck">
              <div class="dossier">
                <div class="chips" role="group" aria-label="Dossier lens">
                  <button v-for="[name, label] in lenses" :key="name" type="button" class="chip interactive-chip" :aria-pressed="lens === name" @click="lens = name">{{ label }}</button>
                </div>

                <section class="slab proximity-card lead" :class="lensClass('overview')" data-proximity data-tilt="4">
                  <p>{{ project.blurb }}</p>
                </section>
                <section v-for="[heading, paras] in study" :key="heading" class="slab study proximity-card" :class="lensClass('narrative')" data-proximity data-tilt="4">
                  <h3 class="subtitle">{{ heading }}</h3>
                  <p v-for="para in paras" :key="para">{{ para }}</p>
                </section>
                <aside class="slab proximity-card reflection" :class="lensClass('reflection')" data-proximity data-tilt="5">
                  <RippleHeading tag="h3" :text="reflectionTitle" :radius="120" class="subtitle" />
                  <p>{{ project.kind === 'personal' ? project.whatIDoDifferently : project.hisPart }}</p>
                </aside>

                <DraftRewriteScrubber v-if="rewrite" :key="rewrite.slug" :entry="rewrite" class="rewrite-scrubber" />

                <div class="stack">
                  <ul class="chips plain data-text" aria-label="Built with">
                    <li v-for="t in project.tech" :key="t">
                      <button type="button" class="chip tech interactive-chip proximity-card" data-proximity data-tilt="14" :aria-pressed="picked === t" @click="picked = picked === t ? null : t">{{ t }}</button>
                    </li>
                  </ul>
                  <div class="used" aria-live="polite">
                    <template v-if="picked">
                      <span class="note">{{ picked }} in {{ usedIn.length }} of {{ total }} projects</span>
                      <span v-for="p in usedIn" :key="p.slug" class="data-text">
                        <span v-if="p.slug === project.slug" class="here">{{ p.number }} {{ p.title }}</span>
                        <button v-else type="button" class="jump-link interactive-text" @click="show(p.slug)">{{ p.number }} {{ p.title }}</button>
                      </span>
                    </template>
                  </div>
                </div>
              </div>

              <section class="console proximity-card" data-proximity :aria-label="`Sandbox lab: ${project.title}`">
                <header class="lab-head data-text">
                  <span>Sandbox lab {{ project.number }}</span>
                  <span>{{ project.accentTag }}</span>
                </header>
                <div class="lab-body">
                  <component :is="SANDBOXES[project.number]" />
                </div>
                <span class="brackets" aria-hidden="true"><i /><i /><i /><i /></span>
              </section>
            </div>
          </article>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.chamber {
  --px: 0;
  --py: 0;
  --scroll-y: 0;
  --scroll-p: 0;
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow-x: clip;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: rgb(8 8 10 / 0.98);
}

/* deep space: pinned to the viewport, drifting slower than the content */
.deep { position: fixed; inset: 0; z-index: 0; overflow: hidden; perspective: 1200px; pointer-events: none; }
.floor {
  position: absolute; left: -50%; right: -50%; bottom: -12%; height: 70%;
  background-image: linear-gradient(rgb(243 241 236 / 0.07) 1px, transparent 1px), linear-gradient(90deg, rgb(243 241 236 / 0.07) 1px, transparent 1px);
  background-size: 72px 72px;
  background-position: 0 calc(var(--scroll-y) * -0.25px);
  transform-origin: 50% 100%;
  transform: translateX(calc(var(--px) * -28px)) rotateX(calc(62deg + var(--py) * 3deg));
  mask-image: linear-gradient(transparent, #000 75%);
}
.mark {
  position: absolute; top: 8%; right: 4%;
  color: rgb(243 241 236 / 0.055);
  font-family: var(--ds-font-display); font-size: clamp(14rem, 42vw, 38rem); line-height: 1; font-variant-numeric: tabular-nums;
  transform: translate3d(calc(var(--px) * -36px), calc(var(--scroll-y) * -0.14px + var(--py) * 24px), -220px);
}

.bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.75rem clamp(1rem, 4vw, 3rem); border-bottom: 1px solid var(--ds-border); background: rgb(8 8 10 / 0.94); }
kbd { padding: 0 0.35rem; border: 1px solid var(--ds-border); border-bottom-width: 2px; border-radius: 3px; color: var(--ds-text-muted); }
.index { display: flex; gap: 0.3rem; }
.work .num { position: relative; min-width: 2.5rem; padding-inline: 0.4rem; }
.work .num[aria-current='page'] { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }
.tip { position: absolute; top: calc(100% + 0.6rem); left: 50%; translate: -50% 0; padding: 0.3rem 0.6rem; border: 1px solid var(--ds-border); border-radius: 2px; background: var(--ds-surface-elevated); color: var(--ds-text); white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity 160ms var(--ease-out-quint); }
.num:hover .tip, .num:focus-visible .tip { opacity: 1; }
.progress { position: absolute; left: 0; right: 0; bottom: -1px; height: 1px; background: var(--ds-accent); transform: scaleX(var(--scroll-p)); transform-origin: left; }

.space { position: relative; z-index: 1; transform-origin: 50% 40dvh; }
.body { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(2.5rem, 8vh, 5rem); width: min(100%, 80rem); margin-inline: auto; padding: clamp(1.5rem, 5vh, 3.5rem) clamp(1rem, 4vw, 3rem) 5rem; }

/* hero stage: four planes under one perspective */
.hero { perspective: 1600px; }
.rig {
  display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem;
  transform-style: preserve-3d;
  transform: rotateX(calc(var(--py) * 4deg)) rotateY(calc(var(--px) * 6deg));
  /* the flat container would otherwise swallow clicks meant for planes behind it */
  pointer-events: none;
}
.hero-shot, .telemetry, .headline .chips, .headline .title { pointer-events: auto; }
.calibration { display: none; position: relative; transform: translateZ(-60px) scale(1.05); }
.calibration svg { position: absolute; inset: -2rem; width: calc(100% + 4rem); height: calc(100% + 4rem); overflow: visible; }
.calibration path { fill: none; stroke: var(--ds-accent); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.calibration .brackets i { width: 2rem; height: 2rem; margin: -1.25rem; border-color: var(--ds-text-muted); }
.hero-shot { position: relative; transform-origin: 0 0; --mx: 50%; --my: 50%; margin: 0; overflow: hidden; border: 1px solid var(--ds-border); border-radius: 6px; background: var(--ds-surface-elevated); box-shadow: 0 40px 80px -40px rgb(0 0 0 / 0.95); }
.hero-shot:hover, .hero-shot:focus-within { border-color: color-mix(in oklab, var(--ds-accent) 70%, var(--ds-border)); }
.work .hero-shot .chrome { height: auto; min-height: 2.5rem; }
.modes { display: flex; gap: 0.25rem; margin-left: auto; }
.modes button { min-height: 1.75rem; padding: 0.1rem 0.6rem; border: 1px solid var(--ds-border); border-radius: 2px; background: none; color: var(--ds-text-muted); font: inherit; white-space: nowrap; cursor: pointer; }
.modes button {
  background: linear-gradient(rgb(255 106 69 / 0.22), rgb(255 106 69 / 0.22)) left / 0% 100% no-repeat;
  transition: background-size 260ms var(--ease-out-expo), border-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), translate 260ms cubic-bezier(0.34, 1.56, 0.64, 1), scale 160ms var(--ease-out-quint);
}
.modes button:hover, .modes button:focus-visible { border-color: var(--ds-accent); color: var(--ds-text); background-size: 100% 100%; translate: 0 -1px; }
.modes button:active { scale: 0.97; }
.modes button[aria-pressed='true'] { border-color: var(--ds-accent); background: var(--ds-accent); color: var(--ds-on-accent); }
.port { position: relative; aspect-ratio: 16 / 10; background: var(--ds-surface); }
.port img { display: block; width: 100%; height: 100%; object-fit: cover; transition: opacity 240ms var(--ease-out-quint); }
.port.xray img { opacity: 0.1; }
.spec { position: absolute; inset: 0; display: grid; align-content: safe center; margin: 0; padding: 0.5rem clamp(0.75rem, 3vw, 2rem); overflow: auto; background-image: linear-gradient(rgb(255 106 69 / 0.12) 1px, transparent 1px), linear-gradient(90deg, rgb(255 106 69 / 0.12) 1px, transparent 1px); background-size: 32px 32px; }
.spec div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); gap: 0.75rem; padding-block: 0.35rem; border-bottom: 1px solid var(--ds-border); }
.spec dt { color: var(--ds-particle-gold); }
.spec dd { margin: 0; }
.sheen { position: absolute; inset: 0; background: radial-gradient(circle at var(--mx) var(--my), rgb(243 241 236 / 0.16), transparent 45%); opacity: 0; pointer-events: none; transition: opacity 240ms var(--ease-out-quint); }
.hero-shot:hover .sheen { opacity: 1; }
.telemetry { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; margin: 0; transform: translateZ(45px); }
.cell { padding: 0.55rem 0.75rem; border: 1px solid var(--ds-border); border-radius: 2px; background: var(--ds-surface-elevated); box-shadow: 0 18px 36px -18px rgb(0 0 0 / 0.95); }
.cell dt { color: var(--ds-text-muted); }
.cell dd { margin: 0; font-size: 0.9rem; line-height: 1.35; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.headline { display: grid; justify-items: start; gap: 0.75rem; min-width: 0; transform: translateZ(75px); }
.title { margin: 0; max-width: 100%; padding: 0.15em 0.3em 0.2em 0; border-radius: 2px; font-size: clamp(2.5rem, 6vw, 5.25rem); line-height: 0.98; letter-spacing: -0.03em; text-shadow: 0 2px 28px rgb(8 8 10), 0 0 8px rgb(8 8 10); }
.headline .chips { translate: var(--gx, 0) var(--gy, 0); transition: translate 220ms var(--ease-out-quint); }
.headline .action { min-height: 3rem; padding-inline: 1.25rem; font-weight: 600; }
.arrow { transition: translate 180ms var(--ease-out-quint); }
.action:hover .arrow, .action:focus-visible .arrow { translate: 3px -3px; }

@media (max-width: 639px) {
  .bar .index { order: 1; width: 100%; justify-content: space-between; }
  .work .hero-shot .chrome { flex-wrap: wrap; padding-block: 0.4rem; }
  .modes { width: 100%; margin-left: 0; }
  .modes button { flex: 1; }
}
/* no room, and nothing to hover on touch */
@media (hover: none), (max-width: 639px) {
  .tip { display: none; }
}
@media (min-width: 640px) {
  .telemetry { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (min-width: 1024px) {
  .rig { grid-template-columns: repeat(12, minmax(0, 1fr)); grid-template-rows: auto auto; column-gap: 1rem; row-gap: 0; }
  .calibration { display: block; grid-area: 1 / 4 / 2 / 13; }
  .hero-shot { grid-area: 1 / 4 / 2 / 13; }
  .telemetry { grid-area: 1 / 1 / 2 / 5; grid-template-columns: minmax(0, 1fr); align-self: center; width: 82%; }
  .headline { grid-area: 2 / 1 / 3 / 13; margin-top: -2.5rem; }
  /* keeps the title and primary CTA on the first screen of a 768px laptop */
  .port { width: 100%; max-height: calc(100dvh - 19rem); }
  .port img { object-position: top; }
}

/* dossier and sandbox deck */
.deck { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; align-items: start; }
@media (min-width: 1024px) {
  .deck { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 3rem; }
}
.dossier { display: grid; gap: 0.9rem; min-width: 0; }
.slab {
  display: grid; gap: 0.5rem; padding: 1.1rem 1.25rem 1.1rem 1.5rem;
  border-width: 1px; border-style: solid; border-radius: 2px;
  background: var(--ds-surface-elevated);
  box-shadow: inset 3px 0 0 var(--ds-border), 0 6px 0 -1px var(--ds-surface), 0 7px 0 -1px var(--ds-border), 0 24px 40px -28px rgb(0 0 0 / 0.95);
  transition: box-shadow 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint), translate 260ms var(--ease-out-expo), scale 260ms var(--ease-out-expo);
}
.slab:hover, .slab.on, .slab.reflection {
  box-shadow: inset 3px 0 0 var(--ds-accent), 0 6px 0 -1px var(--ds-surface), 0 7px 0 -1px var(--ds-border), 0 24px 40px -28px rgb(0 0 0 / 0.95);
}
.slab.on { translate: 0 -3px; }
.slab.dim { color: var(--ds-text-muted); scale: 0.975; box-shadow: inset 3px 0 0 var(--ds-border); }
.slab p { margin: 0; max-width: 62ch; }
.slab.study { display: grid; gap: 0.6rem; }
.slab.lead p { font-family: var(--ds-font-display); font-size: 1.35rem; line-height: 1.35; }
.subtitle { margin: 0; font-size: 1.3rem; line-height: 1.2; }
.stack { display: grid; gap: 0.5rem; margin-top: 0.5rem; }
.plain { margin: 0; padding: 0; list-style: none; }
.work .tech { box-shadow: 0 4px 0 -1px var(--ds-border); }
.used { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 1rem; min-height: 1.75rem; }
.here { color: var(--ds-accent); }
.jump-link { min-height: 1.75rem; padding: 0; border: 0; background: linear-gradient(var(--ds-accent), var(--ds-accent)) left bottom / 0% 1px no-repeat; color: var(--ds-text); font: inherit; cursor: pointer; transition: background-size 260ms var(--ease-out-expo), color 180ms var(--ease-out-quint); }
.jump-link:hover, .jump-link:focus-visible { background-size: 100% 1px; color: var(--ds-accent); }

.console {
  min-width: 0; border-width: 1px; border-style: solid; border-radius: 4px; padding: 0.5rem;
  background: var(--ds-surface-interactive);
  box-shadow: inset 0 1px 0 rgb(243 241 236 / 0.1), 0 8px 0 -2px var(--ds-surface-elevated), 0 9px 0 -2px var(--ds-border), 0 36px 60px -36px rgb(0 0 0);
}
.lab-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem 1rem; padding: 0.35rem 0.75rem 0.75rem; color: var(--ds-text-muted); }
.lab-body { padding: clamp(0.9rem, 2.5vw, 1.5rem); border: 1px solid var(--ds-border); border-radius: 2px; background: var(--ds-surface-elevated); }
.brackets i { position: absolute; width: 0.9rem; height: 0.9rem; border: 0 solid var(--ds-accent); pointer-events: none; }
.brackets i:nth-child(1) { top: 2px; left: 2px; border-width: 1px 0 0 1px; }
.brackets i:nth-child(2) { top: 2px; right: 2px; border-width: 1px 1px 0 0; }
.brackets i:nth-child(3) { bottom: 2px; left: 2px; border-width: 0 0 1px 1px; }
.brackets i:nth-child(4) { bottom: 2px; right: 2px; border-width: 0 1px 1px 0; }

.still .rig, .still .calibration, .still .telemetry, .still .headline { transform: none; }
.still .floor { transform: rotateX(62deg); }
.still .mark { transform: translateZ(-220px); }

/* content swap under the mini burst */
.jump-enter-active { transition: opacity 230ms var(--ease-out-quint), transform 250ms var(--ease-out-expo); }
.jump-leave-active { transition: opacity 130ms ease-in, transform 130ms ease-in; }
.jump-enter-from { opacity: 0; transform: perspective(1400px) translate3d(calc(var(--dir) * 3rem), 0, -320px); }
.jump-leave-to { opacity: 0; transform: perspective(1400px) translate3d(calc(var(--dir) * -3rem), 0, -320px); }
.fade-enter-active, .fade-leave-active { transition: opacity 90ms ease-out; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.cell:hover, .used:is(:hover, :focus-within), .lab-head:hover {
  border-color: var(--ds-accent);
  box-shadow: inset 2px 0 var(--ds-accent);
}
.cell:hover dt, .slab:hover .subtitle { color: var(--ds-particle-gold); }
.hero-shot:focus-within .sheen { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .headline .chips, .modes button:is(:hover, :focus-visible) { translate: none; transition: none; }
  .modes button:active { scale: none; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .floor { background-image: linear-gradient(rgb(11 22 38 / 0.07) 1px, transparent 1px), linear-gradient(90deg, rgb(11 22 38 / 0.07) 1px, transparent 1px); }
:root[data-theme='light'] .mark { color: rgb(2 132 199 / 0.07); }
:root[data-theme='light'] .bar { background: var(--ds-glass-strong); -webkit-backdrop-filter: blur(16px) saturate(170%); backdrop-filter: blur(16px) saturate(170%); }
:root[data-theme='light'] .hero-shot { box-shadow: var(--ds-shadow-lift); }
:root[data-theme='light'] .modes button { background: linear-gradient(color-mix(in srgb, var(--ds-frost-glint) 24%, transparent), color-mix(in srgb, var(--ds-frost-glint) 24%, transparent)) left / 0% 100% no-repeat; }
:root[data-theme='light'] .modes button:is(:hover, :focus-visible) { background-size: 100% 100%; }
:root[data-theme='light'] .modes button[aria-pressed='true'] { background: var(--ds-accent); }
:root[data-theme='light'] .spec { background-image: linear-gradient(rgb(2 132 199 / 0.1) 1px, transparent 1px), linear-gradient(90deg, rgb(2 132 199 / 0.1) 1px, transparent 1px); }
:root[data-theme='light'] .sheen { background: radial-gradient(circle at var(--mx) var(--my), rgb(255 255 255 / 0.5), transparent 45%); }
:root[data-theme='light'] .cell { box-shadow: var(--ds-shadow-soft); }
:root[data-theme='light'] .title { text-shadow: 0 2px 28px var(--ds-surface), 0 0 8px var(--ds-surface); }
:root[data-theme='light'] .slab { box-shadow: inset 0 1px 0 var(--ds-sheen), inset 3px 0 0 var(--ds-border), 0 6px 0 -1px var(--ds-surface), 0 7px 0 -1px var(--ds-border), 0 24px 40px -28px rgb(11 22 38 / 0.28); }
:root[data-theme='light'] .slab:is(:hover, .on, .reflection) { box-shadow: inset 0 1px 0 var(--ds-sheen), inset 3px 0 0 var(--ds-accent), 0 6px 0 -1px var(--ds-surface), 0 7px 0 -1px var(--ds-border), 0 24px 40px -28px rgb(11 22 38 / 0.28); }
:root[data-theme='light'] .slab.dim { box-shadow: inset 0 1px 0 var(--ds-sheen), inset 3px 0 0 var(--ds-border); }
:root[data-theme='light'] .console { box-shadow: inset 0 1px 0 var(--ds-sheen), 0 8px 0 -2px var(--ds-surface-elevated), 0 9px 0 -2px var(--ds-border), 0 36px 60px -36px rgb(11 22 38 / 0.35); }

/* ── Ice (light) theme ── */
:root[data-theme='light'] .chamber { background: radial-gradient(120% 80% at 80% 0%, color-mix(in srgb, var(--ds-frost-glint) 12%, transparent), transparent 60%), rgb(244 248 252 / 0.98); }

:root[data-theme='light'] .bar,
:root[data-theme='light'] .cell,
:root[data-theme='light'] .chamber,
:root[data-theme='light'] .console,
:root[data-theme='light'] .slab,
:root[data-theme='light'] .port,
:root[data-theme='light'] .lab-body {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .tip,
:root[data-theme='light'] .jump-link {
  isolation: isolate;
  background: var(--ds-ice-glass-control);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .bar:hover,
:root[data-theme='light'] .cell:hover,
:root[data-theme='light'] .chamber:hover,
:root[data-theme='light'] .console:hover,
:root[data-theme='light'] .slab:hover,
:root[data-theme='light'] .port:hover,
:root[data-theme='light'] .lab-body:hover,
:root[data-theme='light'] .tip:hover,
:root[data-theme='light'] .jump-link:hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .bar:hover,
:root:not([data-theme='light']) .cell:hover,
:root:not([data-theme='light']) .chamber:hover,
:root:not([data-theme='light']) .console:hover,
:root:not([data-theme='light']) .slab:hover,
:root:not([data-theme='light']) .port:hover,
:root:not([data-theme='light']) .lab-body:hover,
:root:not([data-theme='light']) .tip:hover,
:root:not([data-theme='light']) .jump-link:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
