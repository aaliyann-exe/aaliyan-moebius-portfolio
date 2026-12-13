<script setup lang="ts">
import { onUnmounted } from 'vue'
import { CLIENT_PROJECTS } from '@/data/portfolio'
import PageRouteSandbox from './PageRouteSandbox.vue'
import RugCalculatorSandbox from './RugCalculatorSandbox.vue'
import VariantMatrixSandbox from './VariantMatrixSandbox.vue'
import { useWorkPointer } from './shared'
import './work.css'

const { lensOn, lensOff, spot } = useWorkPointer()
const sandboxes = [VariantMatrixSandbox, RugCalculatorSandbox, PageRouteSandbox]
const domain = (href: string) => new URL(href).hostname.replace(/^www\./, '')

onUnmounted(lensOff)
</script>

<template>
  <section id="client" data-act="client" class="work relative z-10" style="min-height: 280dvh" aria-labelledby="client-title">
    <div class="wrap">
      <header class="intro">
        <h2 id="client-title">Client work at Sideline Technologies (PVT) LTD</h2>
        <p>Three client sites I worked on as part of the team. Each panel is a small working demo of one piece of the architecture.</p>
      </header>

      <article v-for="(p, i) in CLIENT_PROJECTS" :key="p.slug" class="row" :class="{ flip: i === 1 }">
        <div class="story">
          <p class="data-text meta">{{ p.number }} · {{ p.year }} · {{ p.role }}</p>
          <h3>{{ p.title }}</h3>
          <p class="blurb">{{ p.blurb }}</p>
          <p class="part">{{ p.hisPart }}</p>
          <ul class="tags data-text" aria-label="Built with">
            <li v-for="t in p.tech" :key="t">{{ t }}</li>
          </ul>
          <div class="chips">
            <a
              v-for="link in p.links"
              :key="link.href"
              class="action primary"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
              @pointerenter="lensOn"
              @pointerleave="lensOff"
            >Visit live site <span aria-hidden="true">↗</span></a>
          </div>
        </div>

        <div class="demo panel spotlight-surface" @pointermove="spot">
          <a
            class="demo-head data-text"
            :href="p.links[0].href"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`Visit ${p.title} live site`"
            @pointerenter="lensOn"
            @pointerleave="lensOff"
          ><span>{{ domain(p.links[0].href) }}</span><span aria-hidden="true">↗</span></a>
          <div class="demo-body"><component :is="sandboxes[i]" /></div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.wrap { display: grid; align-content: space-around; gap: clamp(5rem, 16vh, 10rem); min-height: inherit; width: min(100%, 80rem); margin-inline: auto; padding: 6rem clamp(1rem, 4vw, 3rem); }
h2 { margin: 0 0 1rem; max-width: 18ch; font-size: clamp(2.25rem, 5vw, 4.25rem); line-height: 0.98; letter-spacing: -0.03em; }
h3 { margin: 0; font-size: clamp(1.9rem, 3.5vw, 3rem); line-height: 1.02; letter-spacing: -0.02em; }
.intro p { margin: 0; color: var(--ds-text-muted); }
.row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; align-items: start; }
.story { display: grid; gap: 1rem; min-width: 0; }
.story p { margin: 0; }
.meta { color: var(--ds-text-muted); }
.blurb { font-family: var(--ds-font-display); font-size: 1.3rem; line-height: 1.35; }
.part { border-top: 1px solid var(--ds-border); padding-top: 1rem; }
.demo { min-width: 0; }
.demo-head { display: flex; justify-content: space-between; gap: 1rem; padding: 0.8rem 1.25rem; border-bottom: 1px solid var(--ds-border); color: var(--ds-text); text-decoration: none; }
.demo-head:hover { color: var(--ds-accent); }
.demo-body { padding: clamp(1rem, 2.5vw, 1.75rem); }

@media (min-width: 1024px) {
  .row { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 3rem; }
  .row.flip { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
  .row.flip .story { order: 2; }
}
</style>
