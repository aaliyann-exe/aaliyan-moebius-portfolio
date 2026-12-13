<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { destroyMasterTicker, initMasterTicker } from '@/composables/useMasterTicker'
import { PROFILE } from '@/data/portfolio'

onMounted(initMasterTicker)
onUnmounted(destroyMasterTicker)
</script>

<template>
  <main class="grid min-h-dvh place-content-center gap-3 px-6">
    <h1 class="font-display text-4xl">{{ PROFILE.fullName }}</h1>
    <p class="text-muted">{{ PROFILE.headline }}</p>
  </main>
</template>
