<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, type Component } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { useContinuumState } from '@/composables/useMasterTicker'
import { ALL_PROJECTS, type UnifiedProject } from '@/data/portfolio'
import { chamberTransition as flip, getCardRect, host, liveLink } from './chamberTransition'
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

const EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)'
const QUINT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const COUNT = ALL_PROJECTS.length
const total = String(COUNT).padStart(2, '0')

const state = useContinuumState()
const index = computed(() => ALL_PROJECTS.findIndex((p) => p.slug === state.selectedProjectSlug))
const project = computed<UnifiedProject | undefined>(() => ALL_PROJECTS[index.value])
const neighbour = (step: number) => ALL_PROJECTS[(index.value + step + COUNT) % COUNT]

const chamber = ref<HTMLElement | null>(null)
const backdrop = ref<HTMLElement | null>(null)
const ghost = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)
const flying = ref(false)
const progress = ref(0)
const view = ref<'preview' | 'spec'>('preview')
const focused = ref<number | null>(null)
const picked = ref<string | null>(null)

const scope = (p: UnifiedProject) => (p.kind === 'personal' ? 'Personal' : 'Client work at Sideline Technologies (PVT) LTD')
const telemetry = computed(() => {
  const p = project.value!
  return [['Index', `${p.number} / ${total}`], ['Year', p.year], ['Role', p.role], ['Scope', scope(p)]]
})
const spec = computed(() => {
  const p = project.value!
  return [['Role', p.role], ['Year', p.year], ['Scope', scope(p)], ['Stack', `${p.tech.length} tools`], ['Live host', host(p)]]
})
const narrative = computed(() => [project.value!.blurb, ...(project.value!.description ?? [])])
const usedIn = computed(() => ALL_PROJECTS.filter((p) => !!picked.value && p.tech.includes(picked.value)))

// --- open / close flight ---

let run = 0
let running: Animation[] = []

function stop() {
  run++
  running.forEach((a) => a.cancel())
  running = []
}

function play(el: Element, frames: Keyframe[], duration: number, easing: string) {
  const animation = el.animate(frames, { duration, easing, fill: 'both' })
  running.push(animation)
  return animation.finished.then(() => {}, () => {})
}

/** circle centred on the card, large enough at full size to reach the farthest corner */
function aperture(card: DOMRect) {
  const x = card.left + card.width / 2
  const y = card.top + card.height / 2
  const full = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  return (r: 'card' | 'full' | 'none') =>
    `circle(${r === 'full' ? full : r === 'card' ? Math.min(card.width, card.height) / 2 : 0}px at ${x}px ${y}px)`
}

const place = (to: DOMRect, base: DOMRect, tilt = 0) =>
  `translate3d(${to.left - base.left}px, ${to.top - base.top}px, 0) scale(${to.width / base.width}) perspective(1400px) rotateX(${tilt}deg)`

function pin(el: HTMLElement, rect: DOMRect) {
  Object.assign(el.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px` })
}

const heroRect = () => chamber.value?.querySelector('.hero-shot')?.getBoundingClientRect()

async function open() {
  stop()
  const token = run
  const origin = flip.originRect
  const still = state.isReducedMotion
  flip.phase = 'opening'
  flying.value = !!origin && !still
  await nextTick()
  if (token !== run) return
  closeButton.value?.focus({ preventScroll: true })

  const root = chamber.value
  if (!root) return
  const hero = heroRect()
  if (still || !origin || !ghost.value || !backdrop.value || !hero) {
    flying.value = false
    await play(root, [{ opacity: 0 }, { opacity: 1 }], 180, 'ease-out')
  } else {
    pin(ghost.value, hero)
    const circle = aperture(origin)
    const meta = ghost.value.querySelector('.meta')!
    play(backdrop.value, [{ clipPath: circle('card') }, { clipPath: circle('full') }], 520, EXPO)
    play(meta, [{ opacity: 1 }, { opacity: 0 }], 260, 'ease-out')
    await play(ghost.value, [{ transform: place(origin, hero, 7) }, { transform: place(hero, hero) }], 520, EXPO)
  }
  if (token !== run) return
  flip.phase = 'open'
  flying.value = false
  await nextTick()
  // the fill would otherwise pin the backdrop to this viewport size
  running.forEach((a) => a.cancel())
  running = []
}

async function close() {
  if (!project.value || flip.phase === 'closing') return
  state.setCursor('default')
  // mid-open, the return flight starts from wherever the ghost is now
  const midway = flying.value ? ghost.value?.getBoundingClientRect() : undefined
  stop()
  const token = run
  const still = state.isReducedMotion
  const slug = project.value.slug
  flip.phase = 'closing'
  const root = chamber.value
  const card = still ? null : getCardRect(slug)

  if (root && card) {
    // modules are already fading, so a jump back to the hero is not seen
    if (!midway) await new Promise((resolve) => setTimeout(resolve, 160))
    if (token !== run) return
    root.scrollTo({ top: 0, behavior: 'instant' })
    flying.value = true
    await nextTick()
    const hero = heroRect()
    if (token !== run) return
    if (ghost.value && backdrop.value && hero) {
      const target = getCardRect(slug) ?? card
      pin(ghost.value, hero)
      const circle = aperture(target)
      play(backdrop.value, [{ clipPath: circle('full') }, { clipPath: circle('none') }], 440, QUINT)
      play(ghost.value.querySelector('.meta')!, [{ opacity: 0 }, { opacity: 1 }], 440, 'ease-in')
      await play(ghost.value, [{ transform: place(midway ?? hero, hero) }, { transform: place(target, hero) }], 440, QUINT)
    }
  } else if (root) {
    await play(root, [{ opacity: 1 }, { opacity: 0 }], 180, 'ease-out')
  }
  if (token !== run) return
  reset()
  state.selectProject(null)
}

function reset() {
  flying.value = false
  flip.phase = 'idle'
  flip.originRect = null
  flip.activeSlug = null
  flip.direction = 0
}

// --- navigation inside the chamber ---

function show(slug: string, direction?: 1 | -1) {
  const target = ALL_PROJECTS.findIndex((p) => p.slug === slug)
  if (target === index.value || flip.phase !== 'open') return
  state.setCursor('default')
  flip.direction = direction ?? (target > index.value ? 1 : -1)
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

/** freezes the page behind while the view is open */
function lock(on: boolean) {
  const app = document.getElementById('app')
  if (app) app.inert = on
  // the gutter stays, so the card does not shift under the return flight
  document.documentElement.style.scrollbarGutter = on ? 'stable' : ''
  document.documentElement.style.overflow = on ? 'hidden' : ''
  if (on) window.addEventListener('keydown', onKey)
  else window.removeEventListener('keydown', onKey)
}

function onScroll() {
  const el = chamber.value
  if (!el) return
  const range = el.scrollHeight - el.clientHeight
  progress.value = range > 0 ? Math.min(1, el.scrollTop / range) : 0
}

function onPointer(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${event.clientX - r.left}px`)
  el.style.setProperty('--my', `${event.clientY - r.top}px`)
}

watch(() => !!project.value, (open_) => {
  lock(open_)
  if (open_) {
    progress.value = 0
    flip.activeSlug = state.selectedProjectSlug
    open()
  } else if (flip.phase !== 'idle') {
    stop()
    reset()
  }
}, { immediate: true })

watch(() => project.value?.slug, (slug) => {
  view.value = 'preview'
  focused.value = null
  picked.value = null
  if (!slug) return
  flip.activeSlug = slug
  progress.value = 0
  chamber.value?.scrollTo({ top: 0, behavior: 'instant' })
})

onUnmounted(() => {
  stop()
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
      :class="{ flip: !state.isReducedMotion, airborne: flying }"
      :data-phase="flip.phase"
      :style="{ '--dir': flip.direction }"
      role="dialog"
      aria-modal="true"
      :aria-label="project.title"
      data-lenis-prevent
      data-no-blackhole
      @scroll.passive="onScroll"
    >
      <div ref="backdrop" class="backdrop" aria-hidden="true" />

      <div class="bar" data-module style="--i: 0">
        <button ref="closeButton" type="button" class="chip interactive-chip" data-proximity aria-keyshortcuts="Escape" @click="close">← Back to work <kbd class="data-text" aria-hidden="true">Esc</kbd></button>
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
          <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Previous project: ${neighbour(-1).title}`" @click="go(-1)">← Prev</button>
          <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Next project: ${neighbour(1).title}`" @click="go(1)">Next →</button>
        </div>
        <span class="progress" aria-hidden="true" :style="{ transform: `scaleX(${progress})` }" />
      </div>

      <Transition :name="state.isReducedMotion ? 'fade' : 'slide'" mode="out-in" @after-enter="onScroll">
        <article :key="project.slug" class="body">
          <div class="visual">
            <div class="tilt" data-tilt="4">
              <figure class="hero-shot" @pointermove="onPointer">
                <div class="chrome data-text" aria-hidden="true">
                  <span class="lights"><i /><i /><i /></span>
                  <span class="url">{{ host(project) }}</span>
                </div>
                <div class="port">
                  <template v-if="view === 'preview'">
                    <img :src="`/projects/${project.slug}.webp`" :alt="`${project.title} home page`" width="960" height="600" decoding="async">
                    <a
                      v-if="liveLink(project)"
                      class="visit data-text"
                      :href="liveLink(project)!.href"
                      target="_blank"
                      rel="noopener noreferrer"
                      @pointerenter="state.setCursor('lens', 'Visit live site ↗')"
                      @pointerleave="state.setCursor('default')"
                    ><span>Visit live site ↗</span></a>
                  </template>
                  <dl v-else class="spec data-text">
                    <div v-for="[term, value] in spec" :key="term"><dt>{{ term }}</dt><dd>{{ value }}</dd></div>
                  </dl>
                </div>
                <span class="brackets" aria-hidden="true"><i /><i /><i /><i /></span>
                <span class="glow" aria-hidden="true" />
              </figure>
            </div>
            <div class="chips toggle" role="group" aria-label="Frame view" data-module style="--i: 1">
              <button type="button" class="chip interactive-chip" :aria-pressed="view === 'preview'" @click="view = 'preview'">Preview</button>
              <button type="button" class="chip interactive-chip" :aria-pressed="view === 'spec'" @click="view = 'spec'">Architecture Spec</button>
            </div>
          </div>

          <div class="dossier">
            <header data-module style="--i: 1">
              <RippleHeading tag="h2" :text="project.title" :radius="180" class="title" />
            </header>

            <dl class="telemetry" data-module style="--i: 2">
              <div v-for="[term, value] in telemetry" :key="term" class="cell proximity-card" data-proximity>
                <dt class="data-text">{{ term }}</dt>
                <dd>{{ value }}</dd>
              </div>
            </dl>

            <div class="narrative" data-module style="--i: 3">
              <section v-for="(para, n) in narrative" :key="n" class="passage" :class="{ lead: n === 0, on: focused === n, dim: focused !== null && focused !== n }">
                <p>{{ para }}</p>
                <button
                  v-if="narrative.length > 1"
                  type="button"
                  class="focus data-text tactile"
                  :aria-pressed="focused === n"
                  :aria-label="`Focus passage ${n + 1} of ${narrative.length}`"
                  @click="focused = focused === n ? null : n"
                >{{ focused === n ? 'Show all' : 'Focus' }}</button>
              </section>
            </div>

            <div data-module style="--i: 4">
              <aside class="note-card proximity-card" data-proximity data-tilt="6">
                <RippleHeading tag="h3" :text="project.kind === 'personal' ? 'What I would do differently' : 'My part'" :radius="120" class="subtitle" />
                <p>{{ project.kind === 'personal' ? project.whatIDoDifferently : project.hisPart }}</p>
              </aside>
            </div>

            <div class="stack" data-module style="--i: 5">
              <ul class="chips plain data-text" aria-label="Built with">
                <li v-for="t in project.tech" :key="t">
                  <button type="button" class="chip interactive-chip proximity-card" data-proximity :aria-pressed="picked === t" @click="picked = picked === t ? null : t">{{ t }}</button>
                </li>
              </ul>
              <div class="used" aria-live="polite">
                <template v-if="picked">
                  <span class="note">{{ picked }} in {{ usedIn.length }} of {{ total }} projects</span>
                  <span v-for="p in usedIn" :key="p.slug" class="data-text">
                    <span v-if="p.slug === project.slug" class="here">{{ p.number }} {{ p.title }}</span>
                    <button v-else type="button" class="jump interactive-text" @click="show(p.slug)">{{ p.number }} {{ p.title }}</button>
                  </span>
                </template>
              </div>
            </div>

            <div data-module style="--i: 6">
              <div v-if="project.links.length" class="chips">
                <a
                  v-for="link in project.links"
                  :key="link.href"
                  class="action interactive-chip"
                  :class="{ primary: link.label === 'Live site' }"
                  data-proximity
                  :href="link.href"
                  target="_blank"
                  rel="noopener noreferrer"
                >{{ link.label }} <span class="arrow" aria-hidden="true">↗</span></a>
              </div>
              <p v-else class="note">You are inside it right now.</p>
            </div>
          </div>

          <div class="lab" data-module style="--i: 4">
            <section class="lab-frame proximity-card" data-proximity :aria-label="`Sandbox lab: ${project.title}`">
              <header class="lab-head data-text">
                <span>Sandbox lab {{ project.number }}</span>
                <span>{{ project.accentTag }}</span>
              </header>
              <div class="lab-body">
                <component :is="SANDBOXES[project.number]" />
              </div>
            </section>
          </div>
        </article>
      </Transition>

      <div v-if="flying" ref="ghost" class="ghost" aria-hidden="true">
        <div class="chrome data-text">
          <span class="lights"><i /><i /><i /></span>
          <span class="url">{{ host(project) }}</span>
        </div>
        <img :src="`/projects/${project.slug}.webp`" alt="" width="960" height="600">
        <div class="meta">
          <p class="data-text facts">
            <span class="number">{{ project.number }} / {{ total }}</span>
            <span>{{ project.year }}</span>
            <span>{{ project.kind === 'personal' ? 'Personal' : 'Sideline Technologies' }}</span>
          </p>
          <p class="name">{{ project.title }}</p>
          <span class="cue">Inspect project ↗</span>
        </div>
        <span class="brackets"><i /><i /><i /><i /></span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.chamber {
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow-x: clip;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.backdrop { position: fixed; inset: 0; z-index: -1; background: rgb(8 8 10 / 0.97); }

.bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.75rem clamp(1rem, 4vw, 3rem); border-bottom: 1px solid var(--ds-border); background: rgb(8 8 10 / 0.94); }
kbd { padding: 0 0.35rem; border: 1px solid var(--ds-border); border-bottom-width: 2px; border-radius: 3px; color: var(--ds-text-muted); }
.index { display: flex; gap: 0.3rem; }
.work .num { position: relative; min-width: 2.5rem; padding-inline: 0.4rem; }
.work .num[aria-current='page'] { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }
.tip { position: absolute; top: calc(100% + 0.6rem); left: 50%; translate: -50% 0; padding: 0.3rem 0.6rem; border: 1px solid var(--ds-border); border-radius: 2px; background: var(--ds-surface-elevated); color: var(--ds-text); white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity 160ms var(--ease-out-quint); }
.num:hover .tip, .num:focus-visible .tip { opacity: 1; }
.progress { position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--ds-accent); transform-origin: left; }

.body { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: 'visual' 'dossier' 'lab'; gap: 2rem; align-items: start; width: min(100%, 80rem); margin-inline: auto; padding: clamp(1.25rem, 5vh, 3.5rem) clamp(1rem, 4vw, 3rem) 5rem; }
.visual { grid-area: visual; display: grid; gap: 0.75rem; min-width: 0; }
.dossier { grid-area: dossier; display: grid; gap: 1.25rem; min-width: 0; }
.lab { grid-area: lab; min-width: 0; }
@media (min-width: 1024px) {
  .body { grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); grid-template-areas: 'dossier visual' 'dossier lab'; grid-template-rows: auto 1fr; column-gap: 3.5rem; }
}

.hero-shot, .ghost { margin: 0; overflow: hidden; border: 1px solid var(--ds-border); border-radius: 6px; background: var(--ds-surface-elevated); }
.hero-shot { position: relative; --mx: 50%; --my: 50%; transition: border-color 180ms var(--ease-out-quint); }
.hero-shot:hover, .hero-shot:focus-within { border-color: color-mix(in oklab, var(--ds-accent) 70%, var(--ds-border)); }
.port { position: relative; aspect-ratio: 16 / 10; background: var(--ds-surface-interactive); }
.port img, .ghost img { display: block; width: 100%; aspect-ratio: 16 / 10; height: auto; object-fit: cover; }
.visit { position: absolute; inset: 0; display: flex; align-items: flex-end; justify-content: flex-end; padding: 0.75rem; color: var(--ds-text); text-decoration: none; }
.visit span { padding: 0.35rem 0.65rem; border-radius: 2px; background: var(--ds-accent); color: var(--ds-on-accent); opacity: 0; translate: 0 0.4rem; transition: opacity 180ms var(--ease-out-quint), translate 180ms var(--ease-out-quint); }
.visit:hover span, .visit:focus-visible span { opacity: 1; translate: 0; }
.visit:focus-visible { outline-offset: -3px; }
.spec { position: absolute; inset: 0; display: grid; align-content: center; margin: 0; padding: 0.5rem 1.5rem; overflow: auto; }
.spec div { display: grid; grid-template-columns: 6rem minmax(0, 1fr); gap: 0.75rem; padding-block: 0.35rem; border-bottom: 1px solid var(--ds-border); }
.spec dt { color: var(--ds-text-muted); }
.spec dd { margin: 0; }
.glow { position: absolute; inset: 0; background: radial-gradient(260px circle at var(--mx) var(--my), color-mix(in oklab, var(--ds-accent) 18%, transparent), transparent 70%); opacity: 0; pointer-events: none; transition: opacity 240ms var(--ease-out-quint); }
.hero-shot:hover .glow { opacity: 1; }
.brackets i { position: absolute; width: 0.9rem; height: 0.9rem; border: 0 solid var(--ds-accent); pointer-events: none; }
.brackets i:nth-child(1) { top: 4px; left: 4px; border-width: 1px 0 0 1px; }
.brackets i:nth-child(2) { top: 4px; right: 4px; border-width: 1px 1px 0 0; }
.brackets i:nth-child(3) { bottom: 4px; left: 4px; border-width: 0 0 1px 1px; }
.brackets i:nth-child(4) { bottom: 4px; right: 4px; border-width: 0 1px 1px 0; }

.ghost { position: fixed; z-index: 3; transform-origin: 0 0; pointer-events: none; will-change: transform; }
/* overlaid, so the ghost is exactly the hero frame once the meta has faded */
.ghost .meta { background: var(--ds-surface-elevated); }

.title { margin: 0; font-size: clamp(2.5rem, 5.5vw, 4.75rem); line-height: 0.98; letter-spacing: -0.03em; }
.telemetry { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; margin: 0; }
.cell { padding: 0.6rem 0.75rem; border-radius: 2px; background: var(--ds-surface-elevated); }
.cell dt { color: var(--ds-text-muted); }
.cell dd { margin: 0; font-size: 0.95rem; line-height: 1.4; font-variant-numeric: tabular-nums; }
.narrative { display: grid; gap: 0.5rem; }
.passage { display: grid; justify-items: start; gap: 0.5rem; padding: 0.75rem 0.9rem; border-radius: 2px; box-shadow: inset 2px 0 0 var(--ds-border); transition: box-shadow 180ms var(--ease-out-quint), background-color 180ms var(--ease-out-quint), color 180ms var(--ease-out-quint); }
.passage:hover, .passage:focus-within, .passage.on { background: var(--ds-surface-elevated); box-shadow: inset 2px 0 0 var(--ds-accent); }
.passage.dim { color: var(--ds-text-muted); }
.passage p, .note-card p { margin: 0; max-width: 62ch; }
.passage.lead p { font-family: var(--ds-font-display); font-size: 1.35rem; line-height: 1.35; }
.focus { min-height: 1.75rem; padding: 0.1rem 0.5rem; border: 1px solid var(--ds-border); border-radius: 2px; background: none; color: var(--ds-text-muted); cursor: pointer; }
.focus:hover, .focus[aria-pressed='true'] { border-color: var(--ds-accent); color: var(--ds-text); }
.note-card { display: grid; gap: 0.5rem; padding: 1.25rem 1.25rem 1.25rem 1.5rem; border-radius: 2px; background: var(--ds-surface-elevated); box-shadow: inset 3px 0 0 var(--ds-accent); }
.subtitle { margin: 0; font-size: 1.3rem; line-height: 1.2; }
.stack { display: grid; gap: 0.5rem; }
.plain { margin: 0; padding: 0; list-style: none; }
.used { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 1rem; min-height: 1.75rem; }
.here { color: var(--ds-accent); }
.jump { min-height: 1.75rem; padding: 0; border: 0; background: none; color: var(--ds-text); font: inherit; cursor: pointer; }
.arrow { transition: translate 180ms var(--ease-out-quint); }
.action:hover .arrow, .action:focus-visible .arrow { translate: 3px -3px; }

.lab-frame { border-radius: 2px; background: var(--ds-surface-elevated); }
.lab-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.25rem 1rem; padding: 0.6rem clamp(1rem, 2.5vw, 1.75rem); border-bottom: 1px solid var(--ds-border); color: var(--ds-text-muted); }
.lab-body { padding: clamp(1rem, 2.5vw, 1.75rem); }

/* module reveal; skipped under reduced motion */
.flip [data-module] { transition: opacity 280ms var(--ease-out-quint), translate 420ms var(--ease-out-expo); transition-delay: calc(var(--i, 0) * 45ms); }
.flip[data-phase='opening'] [data-module] { opacity: 0; translate: 0 14px; transition: none; }
.flip[data-phase='closing'] [data-module] { opacity: 0; translate: 0 10px; transition-duration: 160ms; transition-delay: 0ms; }
.airborne .hero-shot { visibility: hidden; }

.slide-enter-active, .slide-leave-active { transition: opacity 180ms var(--ease-out-quint), translate 260ms var(--ease-out-expo); }
.slide-enter-from { opacity: 0; translate: calc(var(--dir) * 3rem) 0; }
.slide-leave-to { opacity: 0; translate: calc(var(--dir) * -3rem) 0; }
.fade-enter-active, .fade-leave-active { transition: opacity 90ms ease-out; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
