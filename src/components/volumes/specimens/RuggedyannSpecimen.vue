<script setup lang="ts">
import { computed, ref } from 'vue'

const brands = ['Calvin Klein', 'DKNY', 'Nourison'] as const
const sizes = ['Small', 'Medium', 'Large'] as const
const brand = ref<(typeof brands)[number] | null>(null)
const size = ref<(typeof sizes)[number] | null>(null)
const summary = computed(() => `${brand.value ?? 'All three brands'}, ${size.value ? `${size.value.toLowerCase()} size` : 'all sizes'}`)
const matches = (b: string, s: string) => (!brand.value || brand.value === b) && (!size.value || size.value === s)
</script>

<template>
  <div>
    <p>More than ten thousand rugs, narrowed by brand and size.</p>
    <div class="sp-row" role="group" aria-label="Brand filter">
      <button v-for="b in brands" :key="b" type="button" class="sp-btn" :aria-pressed="brand === b" @click="brand = brand === b ? null : b">{{ b }}</button>
    </div>
    <div class="sp-row" role="group" aria-label="Size filter">
      <button v-for="s in sizes" :key="s" type="button" class="sp-btn" :aria-pressed="size === s" @click="size = size === s ? null : s">{{ s }}</button>
    </div>
    <div class="matrix" aria-hidden="true">
      <template v-for="s in sizes" :key="s">
        <div v-for="b in brands" :key="b" class="cell" :class="{ on: matches(b, s) }">{{ b }}<br>{{ s }}</div>
      </template>
    </div>
    <p aria-live="polite">Showing: <strong>{{ summary }}</strong></p>
    <p class="sp-note">Specimen only: size bands are illustrative, not the store's catalogue.</p>
  </div>
</template>

<style scoped>
.matrix { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin-bottom: 0.75rem; }
.cell { padding: 0.5rem; border: 1px solid var(--ds-border); font-family: var(--font-mono); font-size: 0.7rem; color: var(--ds-text-muted); overflow-wrap: anywhere; }
.cell.on { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }
</style>
