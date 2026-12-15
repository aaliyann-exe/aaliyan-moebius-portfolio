<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, ref } from 'vue'

interface Node { name: string; why: string }
interface Start { label: string; nodes: Node[]; skip: string[] }

const starts: Start[] = [
  {
    label: 'Zero code',
    nodes: [
      { name: 'HTML structure', why: 'First, because everything later needs something on screen to act on.' },
      { name: 'CSS box model and layout', why: 'Next, because a page you can arrange shows you whether your structure was right.' },
      { name: 'JavaScript values and functions', why: 'Then behaviour, once there is a page worth changing.' },
      { name: 'DOM events', why: 'This joins the three: a click on your HTML runs your function.' },
    ],
    skip: ['Frameworks', 'Build tools', 'TypeScript'],
  },
  {
    label: 'Know HTML/CSS',
    nodes: [
      { name: 'JavaScript values and functions', why: 'You can already lay out a page, so the missing piece is making it respond.' },
      { name: 'DOM events', why: 'The shortest route from a function to something you can see.' },
      { name: 'Arrays and objects', why: 'Real pages show lists of things, and this is how you hold them.' },
      { name: 'Vue components', why: 'After you have updated a list by hand once, you know what a framework saves you.' },
    ],
    skip: ['CSS frameworks', 'State libraries', 'Server code'],
  },
  {
    label: 'Stuck on async JS',
    nodes: [
      { name: 'Callbacks and the order code runs', why: 'Start here: confusion about async is usually confusion about what runs first.' },
      { name: 'Promises', why: 'A promise is a named way to say "run this later", once later makes sense.' },
      { name: 'async and await', why: 'Easier to read, and only safe to trust once you know it is promises underneath.' },
      { name: 'fetch and error handling', why: 'Now use it on something real, including the case where it fails.' },
    ],
    skip: ['Web workers', 'Streams', 'Reactive libraries'],
  },
]

const startIndex = ref(0)
const step = ref(0)
const start = computed(() => starts[startIndex.value])

function pick(i: number) {
  startIndex.value = i
  step.value = 0
}
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Pick your next step" :radius="120" class="box-title" />
    <fieldset>
      <legend>Where are you now?</legend>
      <div class="chips">
        <button v-for="(s, i) in starts" :key="s.label" type="button" class="chip interactive-chip" data-proximity :aria-pressed="i === startIndex" @click="pick(i)">{{ s.label }}</button>
      </div>
    </fieldset>
    <ol class="path">
      <li v-for="(n, i) in start.nodes" :key="n.name">
        <button type="button" class="node interactive-chip" data-proximity :aria-pressed="i === step" @click="step = i">
          <span class="data-text">{{ i + 1 }}</span>{{ n.name }}
        </button>
      </li>
    </ol>
    <p class="why proximity-card" data-proximity aria-live="polite">{{ start.nodes[step].why }}</p>
    <button type="button" class="action interactive-chip" data-proximity @click="step = (step + 1) % start.nodes.length">
      {{ step === start.nodes.length - 1 ? 'Back to step 1' : 'Next step' }}
    </button>
    <p class="note">Skip for now: {{ start.skip.join(', ') }}.</p>
    <p class="note">Sample path written for this demo. The full roadmaps are on the live site.</p>
  </div>
</template>

<style scoped>
.box { display: grid; gap: 0.8rem; justify-items: start; }
.path { display: grid; gap: 0.35rem; width: 100%; margin: 0; padding: 0; list-style: none; }
.node { width: 100%; justify-content: flex-start; }
.why { width: 100%; margin: 0; padding: 0.6rem 0.75rem; min-height: 4.6em; font-size: 0.95rem; }
.node:is(:hover, :focus-visible) span { text-decoration: underline; text-underline-offset: 0.18em; }
.why:hover { box-shadow: inset 2px 0 var(--ds-accent); }
</style>
