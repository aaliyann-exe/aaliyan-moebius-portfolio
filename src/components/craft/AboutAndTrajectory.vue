<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { BIO_PARAGRAPHS, EDUCATION, EXPERIENCE, PRINCIPLES, TIMELINE } from '@/data/portfolio'
import { registerTickerCallback, useContinuumState } from '@/composables/useMasterTicker'
import PrincipleDemo from './PrincipleDemo.vue'
import './craft.css'

const state = useContinuumState()

const entries = TIMELINE.map((entry) => ({
  ...entry,
  extra: entry.id === 'sideline' ? [EXPERIENCE[0].type, EXPERIENCE[0].note]
    : entry.id === 'air-university' ? [EDUCATION[0].organisation] : [],
}))

const open = reactive(new Set<string>())
/** opened by hover alone: the first click keeps it open instead of closing it */
const peeked = new Set<string>()
function toggle(id: string) {
  if (peeked.delete(id)) return
  if (open.has(id)) open.delete(id)
  else open.add(id)
}
// hover only opens: closing on leave would move the cards under the pointer
function peek(event: PointerEvent, id: string) {
  if (event.pointerType !== 'mouse' || open.has(id)) return
  peeked.add(id)
  open.add(id)
}

const root = ref<HTMLElement | null>(null)
const left = ref<HTMLElement | null>(null)
const right = ref<HTMLElement | null>(null)
let visible = false
let last = ''
let unregister: (() => void) | null = null
let observer: IntersectionObserver | null = null

onMounted(() => {
  const host = root.value
  if (!host) return
  observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
  observer.observe(host)
  const split = window.matchMedia('(min-width: 1024px)')
  unregister = registerTickerCallback(() => {
    if (!visible || !left.value || !right.value) return
    const still = state.isReducedMotion || !split.matches
    const t = still ? 1 : Math.min(1, Math.max(0, (window.innerHeight - host.getBoundingClientRect().top) / window.innerHeight))
    const gap = ((1 - t) ** 2 * 96).toFixed(1)
    if (gap === last) return
    last = gap
    left.value.style.translate = `-${gap}px 0`
    right.value.style.translate = `${gap}px 0`
  })
})

onUnmounted(() => {
  unregister?.()
  observer?.disconnect()
})
</script>

<template>
  <section id="about" ref="root" data-act="about" class="relative z-10 overflow-x-clip" style="min-height: 175dvh" aria-labelledby="about-title">
    <div class="cx-shell grid gap-16 lg:grid-cols-[5fr_7fr]">
      <div ref="left" class="grid min-w-0 content-start gap-16">
        <div>
          <RippleHeading id="about-title" tag="h2" text="About" :radius="180" class="cx-title" />
          <p v-for="(paragraph, i) in BIO_PARAGRAPHS" :key="i" class="interactive-text mb-4 max-w-[62ch]">{{ paragraph }}</p>
        </div>

        <div>
          <RippleHeading tag="h3" text="Trajectory" class="cx-sub" />
          <ol class="signal m-0 grid list-none gap-4 p-0 pl-6">
            <li v-for="entry in entries" :key="entry.id" class="relative">
              <span class="node" aria-hidden="true" />
              <article class="milestone proximity-card" :class="{ 'is-open': open.has(entry.id) }" data-proximity data-tilt="6" @pointerenter="peek($event, entry.id)">
                <h4 class="m-0">
                  <button type="button" class="head tactile" :aria-expanded="open.has(entry.id)" :aria-controls="`time-${entry.id}`" @click="toggle(entry.id)">
                    <span class="data-text text-muted">{{ entry.date }}</span>
                    <span class="font-display text-xl">{{ entry.title }}</span>
                  </button>
                </h4>
                <div :id="`time-${entry.id}`" class="more" :inert="!open.has(entry.id)">
                  <div class="overflow-hidden">
                    <p class="m-0 px-4">{{ entry.detail }}</p>
                    <p v-for="line in entry.extra" :key="line" class="m-0 mt-1 px-4 text-muted">{{ line }}</p>
                    <div class="h-4" />
                  </div>
                </div>
              </article>
            </li>
          </ol>
        </div>
      </div>

      <div ref="right" class="min-w-0">
        <RippleHeading tag="h3" text="Engineering principles" class="cx-sub" />
        <ol class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-5 p-0 md:grid-cols-2">
          <li v-for="(principle, i) in PRINCIPLES" :key="principle" class="grid min-w-0 grid-cols-[minmax(0,1fr)]" :class="{ 'md:translate-y-10': i % 2 }">
            <article class="proximity-card cx-panel grid min-w-0 grid-cols-[minmax(0,1fr)] content-between gap-4" data-proximity data-tilt="8">
              <div>
                <span class="font-display text-4xl text-accent tabular-nums" aria-hidden="true">0{{ i + 1 }}</span>
                <p class="m-0 mt-2">{{ principle }}</p>
              </div>
              <PrincipleDemo :index="i" />
            </article>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* craft.css zeroes .cx-title margins, which beats a utility */
.cx-title { margin-bottom: 2rem; }
.signal { border-left: 2px solid var(--ds-accent); }
.node { position: absolute; left: calc(-1.5rem - 6px); top: 1.4rem; width: 10px; height: 10px; border-radius: 50%; background: var(--ds-accent); }
.milestone { border-radius: 0.5rem; background: var(--ds-surface-elevated); }
.head { display: grid; gap: 0.25rem; width: 100%; padding: 1rem; border: 0; background: none; color: var(--ds-text); font: inherit; text-align: left; cursor: pointer; }
.more { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 320ms var(--ease-out-quint); }
.is-open .more { grid-template-rows: 1fr; }
</style>
