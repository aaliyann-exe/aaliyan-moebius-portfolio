<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const swatches = [
  { name: 'Vermilion weave', yarn: 'var(--ds-accent)' },
  { name: 'Espresso weave', yarn: 'var(--ds-text)' },
  { name: 'Taupe weave', yarn: 'var(--ds-text-muted)' },
] as const
const chosen = ref(0)
const swatch = computed(() => swatches[chosen.value]!)
const wanted = ref('')
const inputId = useId()
</script>

<template>
  <div>
    <div class="sp-row" role="group" aria-label="Swatch">
      <button v-for="(s, i) in swatches" :key="s.name" type="button" class="sp-btn" :aria-pressed="chosen === i" @click="chosen = i">
        <span class="chip weave" :style="{ '--yarn': s.yarn }" aria-hidden="true" />
        {{ s.name }}
      </button>
    </div>
    <div class="card">
      <div class="weave sample" :style="{ '--yarn': swatch.yarn }" aria-hidden="true" />
      <div class="order">
        <label class="sp-field" :for="inputId">What do you want made?</label>
        <input :id="inputId" v-model="wanted" class="sp-input" type="text" maxlength="80" autocomplete="off">
        <p aria-live="polite">{{ wanted.trim() || 'Nothing written yet.' }} <span class="sp-note">({{ swatch.name }})</span></p>
      </div>
    </div>
    <p class="sp-note">Specimen only: swatches are not Zeen Crochet's catalogue and nothing is sent.</p>
  </div>
</template>

<style scoped>
.weave { background-color: var(--ds-surface); background-image: repeating-linear-gradient(45deg, var(--yarn) 0 4px, transparent 4px 8px), repeating-linear-gradient(-45deg, var(--yarn) 0 2px, transparent 2px 8px); }
.chip { display: inline-block; width: 1.25rem; height: 1.25rem; margin-right: 0.5rem; vertical-align: middle; border: 1px solid var(--ds-surface); }
.card { display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 0.75rem; }
.sample { flex: 1 1 8rem; min-height: 8rem; border: 1px solid var(--ds-text-muted); }
.order { display: grid; flex: 3 1 14rem; min-width: 0; gap: 0.5rem; align-content: start; overflow-wrap: anywhere; }
</style>
