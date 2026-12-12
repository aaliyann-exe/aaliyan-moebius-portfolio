<script setup lang="ts">
import { computed, ref } from 'vue'

const nodes = [
  { name: 'Where you are', text: 'You pick roughly where you are.' },
  { name: 'Next step', text: 'It gives you the next thing to learn.' },
  { name: 'Reason', text: 'Along with a reason that thing comes next.' },
  { name: 'Cut', text: 'The hard part was deciding what to leave out.' },
] as const
const step = ref(0)
const node = computed(() => nodes[step.value]!)
</script>

<template>
  <div>
    <ol class="path" aria-label="Ordered path">
      <li v-for="(n, i) in nodes" :key="n.name" :class="{ done: i <= step }">
        <button type="button" class="sp-btn" :aria-pressed="step === i" @click="step = i">{{ i + 1 }}. {{ n.name }}</button>
      </li>
    </ol>
    <p class="reading" aria-live="polite">{{ node.text }}</p>
    <div class="sp-row">
      <button type="button" class="sp-btn" :disabled="step === 0" @click="step--">Previous step</button>
      <button type="button" class="sp-btn" :disabled="step === nodes.length - 1" @click="step++">Next step</button>
    </div>
  </div>
</template>

<style scoped>
.path { display: grid; }
.path li { padding: 0 0 0.5rem 0.75rem; border-left: 3px solid var(--ds-border); }
.path li.done { border-left-color: var(--ds-accent); }
.reading { min-height: 3.25rem; margin-top: 0.75rem; font-family: var(--font-display); font-size: 1.25rem; line-height: 1.3; }
</style>
