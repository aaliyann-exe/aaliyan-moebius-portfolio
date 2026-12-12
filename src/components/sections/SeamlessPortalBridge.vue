<script setup lang="ts">
import { computed, onMounted, onUnmounted, useTemplateRef } from 'vue'
import { useMasterTicker } from '../../composables/useMasterTicker'

const props = defineProps<{ isInfinite: boolean; prefersReducedMotion: boolean }>()
const active = computed(() => props.isInfinite && !props.prefersReducedMotion)

const bridge = useTemplateRef<HTMLElement>('bridge')
const sheet = useTemplateRef<HTMLElement>('sheet')
let off: (() => void) | undefined

onMounted(() => {
  off = useMasterTicker().subscribe(() => {
    if (!bridge.value || !sheet.value) return
    const rect = bridge.value.getBoundingClientRect()
    const vh = window.innerHeight
    // 0 as the bridge enters the viewport, 1 once it has scrolled fully past the fold.
    const p = Math.max(0, Math.min(1, (vh - rect.top) / rect.height))
    const open = Math.min(1, p / 0.85)
    sheet.value.style.clipPath = `inset(0 ${(1 - open) * 8}% ${(1 - open) * 100}% ${(1 - open) * 8}%)`
  })
})
onUnmounted(() => off?.())
</script>

<template>
  <template v-if="active">
    <!-- Dark backing matches the Colophon so the unfurl starts without a seam. -->
    <div ref="bridge" data-theme="dark" class="h-[140dvh]">
      <div ref="sheet" data-theme="light" class="paper-grain flex h-full items-center justify-center px-5 text-center">
        <p class="data-type text-text-muted">CONTINUE SCROLLING TO LOOP BACK TO COVER ↻</p>
      </div>
    </div>
    <div class="h-dvh overflow-hidden">
      <slot name="loop-clone" />
    </div>
  </template>
</template>
