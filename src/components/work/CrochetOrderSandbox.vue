<script setup lang="ts">
import RippleHeading from '@/components/ui/RippleHeading.vue'
import { computed, ref, useId } from 'vue'

const pieces = ['Tote bag', 'Cardigan', 'Plush toy', 'Blanket']
const palettes = [
  { name: 'Rust and cream', colors: ['#a4482b', '#e8dcc4', '#6d3322'] },
  { name: 'Moss and oat', colors: ['#6f7441', '#d8c9a3', '#3f4527'] },
  { name: 'Rose and clay', colors: ['#c9807a', '#edd6cb', '#8a4a44'] },
]

const id = useId()
const piece = ref(pieces[0])
const palette = ref(palettes[0])
const size = ref('')

const message = computed(
  () => `Hi, I would like a ${piece.value.toLowerCase()} in ${palette.value.name.toLowerCase()}. Size note: ${size.value.trim() || 'not decided yet'}.`,
)
</script>

<template>
  <div class="box">
    <RippleHeading tag="h3" text="Ask for a piece" :radius="120" class="box-title" />
    <fieldset>
      <legend>What do you want made?</legend>
      <div class="chips">
        <button v-for="p in pieces" :key="p" type="button" class="chip interactive-chip" data-proximity :aria-pressed="p === piece" @click="piece = p">{{ p }}</button>
      </div>
    </fieldset>
    <fieldset>
      <legend>Yarn palette</legend>
      <div class="chips">
        <button v-for="p in palettes" :key="p.name" type="button" class="chip interactive-chip" data-proximity :aria-pressed="p.name === palette.name" @click="palette = p">{{ p.name }}</button>
      </div>
    </fieldset>
    <div>
      <label class="label" :for="id">Size note</label>
      <input :id="id" v-model="size" class="field" data-proximity type="text" maxlength="80" placeholder="e.g. fits a 13 inch laptop" />
    </div>
    <div class="card proximity-card" data-proximity>
      <div class="swatch" aria-hidden="true">
        <span v-for="c in palette.colors" :key="c" :style="{ background: c }" />
      </div>
      <p aria-live="polite">{{ message }}</p>
    </div>
    <p class="note">Demo preview, nothing is sent. Piece types and palettes are examples.</p>
  </div>
</template>

<style scoped>
.box { display: grid; gap: 0.9rem; }
.card { display: grid; grid-template-columns: 3rem 1fr; gap: 0.8rem; padding: 0.8rem; background: var(--ds-surface); }
.swatch { display: grid; }
.card p { margin: 0; font-size: 0.95rem; overflow-wrap: anywhere; }
.card:hover { border-color: var(--ds-accent); }
.swatch span:hover { outline: 2px solid var(--ds-particle-gold); outline-offset: -2px; }
</style>
