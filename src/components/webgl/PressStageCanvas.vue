<script setup lang="ts">
import { markRaw, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import { useMasterTicker } from '../../composables/useMasterTicker'
import { mountPressStage, type PressStageHandle } from '../../webgl/PressStageController'

const props = withDefaults(defineProps<{
  themeMix?: number
  focusedVolume?: number | null
  wireframe?: boolean
}>(), { themeMix: 0, focusedVolume: null, wireframe: false })

const host = shallowRef<HTMLElement | null>(null)
const stage = shallowRef<PressStageHandle | null>(null)

function updatePlate() {
  stage.value?.update({ themeMix: props.themeMix, focusedVolume: props.focusedVolume })
}

function movePointer(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  stage.value?.update({
    pointerX: 2 * event.clientX / window.innerWidth - 1,
    pointerY: 1 - 2 * event.clientY / window.innerHeight,
  })
}

watch(() => [props.themeMix, props.focusedVolume], updatePlate)
watch(() => props.wireframe, enabled => stage.value?.setWireframe(enabled))

onMounted(() => {
  if (!host.value) return
  stage.value = markRaw(mountPressStage(host.value, useMasterTicker().subscribe))
  updatePlate()
  stage.value.setWireframe(props.wireframe)
  window.addEventListener('pointermove', movePointer, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('pointermove', movePointer)
  stage.value?.dispose()
  stage.value = null
})
</script>

<template>
  <div ref="host" class="fixed inset-0 pointer-events-none z-0" aria-hidden="true" />
</template>
