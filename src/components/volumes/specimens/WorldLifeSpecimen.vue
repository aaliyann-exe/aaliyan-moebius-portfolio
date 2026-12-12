<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

const pages = ['Home', 'Open House', 'Programs', 'Contact', 'Extracurriculars'] as const
</script>

<template>
  <div>
    <p>An accredited private high school in Ontario: the five pages I built.</p>
    <TabsRoot default-value="Home">
      <TabsList class="sp-row" aria-label="Pages built">
        <TabsTrigger v-for="p in pages" :key="p" :value="p" class="sp-btn">{{ p }}</TabsTrigger>
      </TabsList>
      <TabsContent v-for="(p, i) in pages" :key="p" :value="p" class="sheet">
        <p class="name">{{ p }}</p>
        <p class="sp-note">Page {{ i + 1 }} of {{ pages.length }} · World Life Education Centre</p>
      </TabsContent>
    </TabsRoot>
  </div>
</template>

<style scoped>
.sheet { padding: 2rem 1rem; border: 1px solid var(--ds-border); border-top: 3px solid var(--ds-accent); background: var(--ds-surface); }
.name { font-family: var(--font-display); font-size: 2rem; line-height: 1.1; overflow-wrap: anywhere; }
</style>
