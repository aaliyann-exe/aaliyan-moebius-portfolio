<script setup lang="ts">
import { identity } from './data/portfolio'
</script>

<template>
  <main id="cover" class="paper-grain min-h-dvh p-6">
    <h1>{{ identity.fullName }}</h1>
    <p>{{ identity.headline }}</p>
  </main>
</template>
