<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import { FLAGSHIP_PROJECTS } from '@/data/portfolio'
import CrochetOrderSandbox from './CrochetOrderSandbox.vue'
import RoadmapSandbox from './RoadmapSandbox.vue'
import SiteTelemetrySandbox from './SiteTelemetrySandbox.vue'
import { useWorkPointer } from './shared'
import './work.css'

const state = useContinuumState()
const { lensOn, lensOff, spot } = useWorkPointer()
const sandboxes = [RoadmapSandbox, CrochetOrderSandbox, SiteTelemetrySandbox]
const count = FLAGSHIP_PROJECTS.length

const pinned = computed(() => !state.isReducedMotion && !state.isCoarsePointer)
const active = ref(0)
const root = ref<HTMLElement | null>(null)
const narrow = ref(false)
// pinning needs a desktop-width viewport as well as motion and a fine pointer
const sticky = computed(() => pinned.value && !narrow.value)

// last scroll-derived step, so a clicked choice holds until scroll crosses a boundary
let scrollStep = -1
let visible = false
let observer: IntersectionObserver | null = null
let unregister: (() => void) | null = null
let query: MediaQueryList | null = null
const onQuery = () => { narrow.value = !!query?.matches }

function follow() {
  const el = root.value
  if (!el || !visible || !sticky.value) return
  const r = el.getBoundingClientRect()
  const travel = r.height - window.innerHeight
  if (travel <= 0) return
  const progress = Math.min(Math.max(-r.top / travel, 0), 0.999)
  const next = Math.floor(progress * count)
  if (next === scrollStep) return
  scrollStep = next
  active.value = next
}

function showRetro(event: Event) {
  const retro = (event.currentTarget as HTMLElement).closest('.story')?.querySelector('.retro')
  retro?.scrollIntoView({ block: 'nearest', behavior: state.isReducedMotion ? 'auto' : 'smooth' })
}

function tilt(event: PointerEvent) {
  spot(event)
  if (!sticky.value) return
  const el = event.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--ry', `${((event.clientX - r.left) / r.width - 0.5) * 4}deg`)
  el.style.setProperty('--rx', `${(0.5 - (event.clientY - r.top) / r.height) * 3}deg`)
}

function untilt(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  el.style.setProperty('--ry', '0deg')
  el.style.setProperty('--rx', '0deg')
}

onMounted(() => {
  query = window.matchMedia('(max-width: 1023px)')
  onQuery()
  query.addEventListener('change', onQuery)
  observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
  if (root.value) observer.observe(root.value)
  unregister = registerTickerCallback(follow)
})

onUnmounted(() => {
  unregister?.()
  observer?.disconnect()
  query?.removeEventListener('change', onQuery)
  lensOff()
})
</script>

<template>
  <section id="flagship" ref="root" data-act="flagship" class="work relative z-10" style="min-height: 390dvh" aria-labelledby="flagship-title">
    <div class="stage" :class="{ pinned: sticky }">
      <header class="head">
        <h2 id="flagship-title">Three projects of my own</h2>
        <nav v-if="sticky" class="chips" aria-label="Choose a project">
          <button v-for="(p, i) in FLAGSHIP_PROJECTS" :key="p.slug" type="button" class="chip pill" :aria-pressed="i === active" @click="active = i">
            <span class="data-text">{{ p.number }}</span><span class="pill-name">{{ p.title }}</span>
          </button>
        </nav>
      </header>

      <article v-for="(p, i) in FLAGSHIP_PROJECTS" v-show="!sticky || i === active" :key="p.slug" class="project">
        <div class="story" :tabindex="sticky ? 0 : undefined" :data-lenis-prevent="sticky ? '' : undefined">
          <p class="data-text meta">{{ p.number }} · {{ p.year }} · {{ p.role }}</p>
          <h3>{{ p.title }}</h3>
          <p class="blurb">{{ p.blurb }}</p>
          <button v-if="sticky" type="button" class="action jump" @click="showRetro">Jump to what I would do differently <span aria-hidden="true">↓</span></button>
          <p v-for="(para, n) in p.description" :key="n">{{ para }}</p>
          <aside class="retro">
            <h4>What I would do differently</h4>
            <p>{{ p.whatIDoDifferently }}</p>
          </aside>
          <ul class="tags data-text" aria-label="Built with">
            <li v-for="t in p.tech" :key="t">{{ t }}</li>
          </ul>
          <div v-if="p.links.length" class="chips">
            <a
              v-for="link in p.links"
              :key="link.href"
              class="action"
              :class="{ primary: link.label === 'Live site' }"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
              @pointerenter="link.label === 'Live site' && lensOn()"
              @pointerleave="lensOff"
            >{{ link.label }} <span aria-hidden="true">↗</span></a>
          </div>
          <p v-else class="note">You are inside it right now.</p>
        </div>

        <div class="preview panel spotlight-surface" @pointermove="tilt" @pointerleave="untilt">
          <div class="preview-scroll" :data-lenis-prevent="sticky ? '' : undefined">
            <p class="preview-title">Try it: {{ p.title }}</p>
            <component :is="sandboxes[i]" />
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.stage {
  display: grid;
  gap: clamp(3rem, 8vh, 6rem);
  width: min(100%, 80rem);
  margin-inline: auto;
  padding: 5rem clamp(1rem, 4vw, 3rem);
}
.stage.pinned {
  position: sticky;
  top: 0;
  height: 100dvh;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 1.5rem;
  padding-block: 5rem 2rem;
}
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; }
h2 { margin: 0; font-size: clamp(1.5rem, 2.4vw, 2rem); line-height: 1.1; }
h3 { margin: 0; font-size: clamp(2.25rem, 5vw, 4.25rem); line-height: 0.98; letter-spacing: -0.03em; }
h4 { margin: 0 0 0.4rem; font-family: var(--ds-font-display); font-size: 1.2rem; }
.pill[aria-pressed='false'] .pill-name { color: var(--ds-text-muted); }
.project { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; align-items: start; min-width: 0; }
.story { display: grid; gap: 1rem; min-width: 0; }
.story p { margin: 0; }
.meta { color: var(--ds-text-muted); }
.blurb { font-family: var(--ds-font-display); font-size: 1.35rem; line-height: 1.35; }
.retro { border-left: 3px solid var(--ds-accent); padding: 0.75rem 0 0.75rem 1.25rem; max-width: 62ch; background: color-mix(in srgb, var(--ds-surface-elevated) 80%, transparent); }
.preview { min-width: 0; }
.preview-scroll { padding: clamp(1rem, 2.5vw, 1.75rem); }
.pinned .project { align-items: stretch; min-height: 0; grid-template-rows: minmax(0, 1fr); }
.pinned .story { align-content: start; overflow-y: auto; padding-right: 0.75rem; padding-bottom: 2rem; mask-image: linear-gradient(#000 calc(100% - 2.5rem), transparent); }
.jump { justify-self: start; }
.pinned .preview { display: flex; flex-direction: column; min-height: 0; align-self: start; max-height: 100%; }
.pinned .preview-scroll { overflow-y: auto; min-height: 0; }
.preview-title { margin: 0 0 1rem; font-family: var(--ds-font-display); font-size: 1.2rem; }

@media (min-width: 1024px) {
  .project { grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr); gap: 3rem; }
  .pinned .preview {
    transform: perspective(1400px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transition: transform 220ms var(--ease-out-quint);
  }
}
@media (max-width: 640px) { .pill-name { display: none; } }
</style>
