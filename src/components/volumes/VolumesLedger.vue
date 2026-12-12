<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import { motion, MotionConfig } from 'motion-v'
import { useMasterTicker } from '../../composables/useMasterTicker'
import { volumes } from '../../data/portfolio'
import VolumeSpecimenLens from './VolumeSpecimenLens.vue'

const props = defineProps<{ activeVolume?: number | null }>()
const emit = defineEmits<{ (e: 'focus-volume', index: number | null): void }>()

const isIndex = (i: number | null | undefined): i is number => i != null && volumes[i] !== undefined
const current = ref(isIndex(props.activeVolume) ? props.activeVolume : 0)
const open = ref<boolean[]>(volumes.map(() => false))
const volume = computed(() => volumes[current.value]!)

watch(() => props.activeVolume, (i) => {
  if (isIndex(i)) current.value = i
})

function select(index: number): void {
  current.value = index
  emit('focus-volume', index)
}

// No hover selection: volumes differ in height, so selecting under a resting pointer makes the sticky index oscillate.
function onFocus(event: FocusEvent, index: number): void {
  // Pointer focus is left to click, so the layout cannot move between mousedown and mouseup.
  if ((event.target as HTMLElement).matches(':focus-visible')) select(index)
}

const grid = useTemplateRef<HTMLElement>('grid')

async function choose(index: number): Promise<void> {
  select(index)
  await nextTick()
  // A shorter volume can leave the reader past its start; bring the new one back into view.
  if (grid.value && grid.value.getBoundingClientRect().top < 0) useMasterTicker().scrollTo(grid.value, { offset: -72, immediate: true })
}

function onFocusOut(event: FocusEvent): void {
  const section = event.currentTarget as HTMLElement
  if (!section.contains(event.relatedTarget as Node | null)) emit('focus-volume', null)
}
</script>

<template>
  <MotionConfig reduced-motion="user">
    <section
      id="volumes"
      class="ledger"
      aria-labelledby="volumes-title"
      @pointerleave="emit('focus-volume', null)"
      @focusout="onFocusOut"
    >
      <h2 id="volumes-title" class="heading">Volumes 01–06</h2>

      <div ref="grid" class="grid">
        <nav class="index" aria-labelledby="volumes-selector">
          <p id="volumes-selector" class="index-label">Select a volume</p>
          <ol>
            <li v-for="(v, i) in volumes" :key="v.slug">
              <button
                type="button"
                class="entry"
                :aria-pressed="current === i"
                :aria-controls="`volume-${v.slug}`"
                @click="choose(i)"
                @focus="onFocus($event, i)"
              >
                <span class="mono">VOL. {{ v.number }}</span>
                <span class="entry-title">{{ v.title }}</span>
                <span class="mono">{{ v.year }} · {{ v.kind === 'client' ? 'Client' : 'Personal' }}</span>
                <motion.span
                  v-if="current === i"
                  layout-id="volume-registration"
                  class="registration"
                  aria-hidden="true"
                  :transition="{ type: 'spring', stiffness: 420, damping: 36 }"
                />
              </button>
            </li>
          </ol>
        </nav>

        <div class="specimen">
          <VolumeSpecimenLens :volume="volume" />
        </div>

        <div class="metrics">
          <article
            v-for="(v, i) in volumes"
            v-show="current === i"
            :id="`volume-${v.slug}`"
            :key="v.slug"
            :aria-labelledby="`volume-${v.slug}-title`"
          >
            <p class="mono">VOL. {{ v.number }} · {{ v.year }} · {{ v.role }}</p>
            <h3 :id="`volume-${v.slug}-title`" class="title">{{ v.title }}</h3>
            <p class="blurb">{{ v.blurb }}</p>

            <CollapsibleRoot v-model:open="open[i]" :unmount-on-hide="false">
              <CollapsibleTrigger class="trigger">
                {{ open[i] ? 'Close' : 'Open' }} engineering dossier
                <span class="sr-only">for {{ v.title }}</span>
                <span aria-hidden="true">{{ open[i] ? '−' : '+' }}</span>
              </CollapsibleTrigger>
              <CollapsibleContent class="dossier">
                <template v-if="v.kind === 'personal'">
                  <p v-for="paragraph in v.description" :key="paragraph" class="body">{{ paragraph }}</p>
                  <div class="stamp">
                    <h4>What I would do differently</h4>
                    <p class="body">{{ v.whatIDoDifferently }}</p>
                  </div>
                </template>
                <div v-else class="stamp">
                  <h4>My part</h4>
                  <p class="body">{{ v.hisPart }}</p>
                </div>

                <ul class="tags" aria-label="Technology">
                  <li v-for="tag in v.tech" :key="tag" class="mono">{{ tag }}</li>
                </ul>
                <ul v-if="v.links.length" class="links">
                  <li v-for="link in v.links" :key="link.href">
                    <a :href="link.href" target="_blank" rel="noopener noreferrer">
                      {{ link.label }} <span aria-hidden="true">↗</span>
                      <span class="sr-only">for {{ v.title }} (opens in a new tab)</span>
                    </a>
                  </li>
                </ul>
              </CollapsibleContent>
            </CollapsibleRoot>
          </article>
        </div>
      </div>
    </section>
  </MotionConfig>
</template>

<style scoped>
.ledger { position: relative; padding: clamp(4.5rem, 7vw, 6rem) clamp(1rem, 3vw, 3rem) clamp(3rem, 7vw, 6rem); background: var(--ds-surface); color: var(--ds-text); }
.heading { font-family: var(--font-display); font-size: clamp(2rem, 4.5vw, 4rem); line-height: 1; letter-spacing: -0.02em; margin-bottom: 2rem; }
.grid { display: grid; grid-template-areas: "index" "specimen" "metrics"; grid-template-columns: minmax(0, 1fr); gap: 1.5rem; }
.index { grid-area: index; min-width: 0; }
.specimen { grid-area: specimen; min-width: 0; }
.metrics { grid-area: metrics; min-width: 0; }
.index-label { font-weight: 600; margin-bottom: 0.5rem; }
.index ol { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
.mono { font-family: var(--font-mono); font-size: 0.78rem; line-height: 1.4; font-variant-numeric: tabular-nums; color: var(--ds-text-muted); }
.entry { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 0.25rem; width: 100%; height: 100%; padding: 0.625rem 0.625rem 0.75rem; border: 1px solid var(--ds-text-muted); border-radius: var(--radius-control, 2px); text-align: left; overflow-wrap: anywhere; cursor: pointer; transition: transform 160ms var(--ease-press), background-color 160ms var(--ease-press); }
.entry[aria-pressed="true"] { background: var(--ds-surface-raised); border-color: var(--ds-text); }
.entry-title { font-family: var(--font-display); font-size: 1.0625rem; line-height: 1.15; }
.registration { position: absolute; left: -1px; right: -1px; bottom: -1px; height: 3px; background: var(--ds-accent); }
.entry:active, .trigger:active, .links a:active { transform: scale(0.97); }
.title { font-family: var(--font-display); font-size: clamp(1.75rem, 3vw, 2.75rem); line-height: 1.05; margin: 0.25rem 0 0.75rem; }
.blurb { max-width: 62ch; font-size: 1.1875rem; line-height: 1.5; margin-bottom: 1.25rem; }
.trigger { display: inline-flex; gap: 0.75rem; min-height: 2.75rem; align-items: center; padding: 0.5rem 1rem; border: 1px solid var(--ds-text); border-radius: var(--radius-control, 2px); font-weight: 600; cursor: pointer; transition: transform 160ms var(--ease-press); }
.dossier { padding-top: 1.25rem; }
.body { max-width: 62ch; font-size: 1.0625rem; line-height: 1.62; margin-bottom: 1rem; }
.stamp { max-width: 66ch; margin: 1.5rem 0; padding: 1rem; border: 2px solid var(--ds-accent); background: var(--ds-surface-raised); }
.stamp h4 { display: inline-block; margin-bottom: 0.75rem; padding: 0.25rem 0.5rem; background: var(--ds-accent); color: var(--ds-on-accent); font-weight: 700; }
.stamp .body { margin: 0; }
.tags, .links { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1rem; }
.tags li { padding: 0.25rem 0.5rem; border: 1px solid var(--ds-border); }
.links a { display: inline-flex; align-items: center; gap: 0.25rem; min-height: 2.75rem; padding: 0.5rem 1rem; border: 1px solid var(--ds-text-muted); border-radius: var(--radius-control, 2px); text-decoration: underline; text-underline-offset: 3px; transition: transform 160ms var(--ease-press); }

@media (min-width: 48rem) {
  .grid { grid-template-areas: "index specimen" "index metrics"; grid-template-columns: 13rem minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 2rem; }
  .index { position: sticky; top: 4.5rem; align-self: start; max-height: calc(100dvh - 5.5rem); overflow-y: auto; padding: 4px; }
  .index ol { grid-template-columns: minmax(0, 1fr); }
}
@media (min-width: 87.5rem) {
  .grid { grid-template-columns: 17rem minmax(0, 1fr); column-gap: 3rem; }
}
@media (prefers-reduced-motion: reduce) {
  .entry, .trigger, .links a { transition: none; }
}
</style>
