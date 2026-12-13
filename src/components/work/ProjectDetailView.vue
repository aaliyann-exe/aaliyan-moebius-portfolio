<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch, type Component } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { useContinuumState } from '@/composables/useMasterTicker'
import { ALL_PROJECTS, type UnifiedProject } from '@/data/portfolio'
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

const state = useContinuumState()
const index = computed(() => ALL_PROJECTS.findIndex((p) => p.slug === state.selectedProjectSlug))
const project = computed<UnifiedProject | undefined>(() => ALL_PROJECTS[index.value])
const neighbour = (step: number) => ALL_PROJECTS[(index.value + step + ALL_PROJECTS.length) % ALL_PROJECTS.length]

const chamber = ref<HTMLElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)

function close() {
  state.setCursor('default')
  state.selectProject(null)
}

function go(step: number) {
  state.setCursor('default')
  state.selectProject(neighbour(step).slug)
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}

/** freezes the page behind while the view is open */
function lock(on: boolean) {
  const app = document.getElementById('app')
  if (app) app.inert = on
  document.documentElement.style.overflow = on ? 'hidden' : ''
  if (on) window.addEventListener('keydown', onKey)
  else window.removeEventListener('keydown', onKey)
}

watch(() => !!project.value, async (open) => {
  lock(open)
  if (!open) return
  await nextTick()
  closeButton.value?.focus({ preventScroll: true })
}, { immediate: true })

watch(index, () => { chamber.value?.scrollTo({ top: 0 }) })

onUnmounted(() => lock(false))
</script>

<template>
  <Teleport to="body">
    <Transition name="curtain">
      <div v-if="project" ref="chamber" class="work chamber" role="dialog" aria-modal="true" aria-labelledby="detail-title" data-lenis-prevent data-no-blackhole>
        <div class="bar">
          <button ref="closeButton" type="button" class="chip interactive-chip" data-proximity @click="close">← Back to work</button>
          <div class="chips">
            <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Previous project: ${neighbour(-1).title}`" @click="go(-1)">← {{ neighbour(-1).number }}</button>
            <button type="button" class="chip interactive-chip" data-proximity :aria-label="`Next project: ${neighbour(1).title}`" @click="go(1)">{{ neighbour(1).number }} →</button>
          </div>
        </div>

        <article :key="project.slug" class="body">
          <div class="story">
            <p class="data-text meta">{{ project.number }} · {{ project.year }} · {{ project.role }} · {{ project.kind === 'personal' ? 'Personal' : 'Client work at Sideline Technologies (PVT) LTD' }}</p>
            <div id="detail-title"><RippleHeading tag="h2" :text="project.title" :radius="180" class="title" /></div>
            <p class="blurb">{{ project.blurb }}</p>
            <p v-for="(para, n) in project.description ?? []" :key="n">{{ para }}</p>

            <aside class="note-card proximity-card" data-proximity data-tilt="7">
              <RippleHeading tag="h3" :text="project.kind === 'personal' ? 'What I would do differently' : 'My part'" :radius="120" class="subtitle" />
              <p>{{ project.kind === 'personal' ? project.whatIDoDifferently : project.hisPart }}</p>
            </aside>

            <ul class="chips plain data-text" aria-label="Built with">
              <li v-for="t in project.tech" :key="t" class="tag interactive-chip" data-proximity>{{ t }}</li>
            </ul>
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
                @pointerenter="link.label === 'Live site' && state.setCursor('lens', 'Visit live site ↗')"
                @pointerleave="state.setCursor('default')"
              >{{ link.label }} <span aria-hidden="true">↗</span></a>
            </div>
            <p v-else class="note">You are inside it right now.</p>
          </div>

          <div class="demo">
            <figure class="hero-shot">
              <img :src="`/projects/${project.slug}.webp`" :alt="`${project.title} home page`" width="960" height="600" decoding="async">
            </figure>
            <div class="demo-card proximity-card" data-proximity data-tilt="10">
              <component :is="SANDBOXES[project.number]" />
            </div>
          </div>
        </article>
      </div>
    </Transition>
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
  background: rgb(8 8 10 / 0.96);
  backdrop-filter: blur(16px);
}
.bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem; padding: 0.75rem clamp(1rem, 4vw, 3rem); border-bottom: 1px solid var(--ds-border); background: rgb(8 8 10 / 0.94); }
.body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2.5rem; align-items: start; width: min(100%, 80rem); margin-inline: auto; padding: clamp(2rem, 6vh, 4rem) clamp(1rem, 4vw, 3rem) 5rem; }
.story { display: grid; gap: 1.1rem; min-width: 0; }
.story p { margin: 0; max-width: 62ch; }
.story .meta { color: var(--ds-text-muted); }
.title { margin: 0; font-size: clamp(2.5rem, 5.5vw, 4.75rem); line-height: 0.98; letter-spacing: -0.03em; }
.story .blurb { font-family: var(--ds-font-display); font-size: 1.35rem; line-height: 1.35; }
.note-card { display: grid; gap: 0.5rem; max-width: 62ch; padding: 1.25rem 1.25rem 1.25rem 1.5rem; border-radius: 2px; background: var(--ds-surface-elevated); box-shadow: inset 3px 0 0 var(--ds-accent); }
.subtitle { margin: 0; font-size: 1.3rem; line-height: 1.2; }
.plain { margin: 0; padding: 0; list-style: none; }
.tag { border: 1px solid var(--ds-border); border-radius: 2px; padding: 0.3rem 0.65rem; color: var(--ds-text-muted); }
.demo { display: grid; gap: 1.25rem; min-width: 0; }
.hero-shot { margin: 0; overflow: hidden; border: 1px solid var(--ds-border); border-radius: 6px; }
.hero-shot img { display: block; width: 100%; height: auto; }
.demo-card { padding: clamp(1rem, 2.5vw, 1.75rem); border-radius: 2px; background: rgb(17 17 21 / 0.92); }

@media (min-width: 1024px) {
  .body { grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 3.5rem; }
}

.curtain-enter-active,
.curtain-leave-active { transition: clip-path 620ms var(--ease-out-expo), translate 620ms var(--ease-out-expo), opacity 280ms var(--ease-out-quint); }
.curtain-enter-from,
.curtain-leave-to { clip-path: inset(100% 0 0 0); translate: 0 4rem; opacity: 0; }
.curtain-enter-to,
.curtain-leave-from { clip-path: inset(0); }
</style>
