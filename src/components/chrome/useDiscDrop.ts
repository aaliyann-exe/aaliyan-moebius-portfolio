import { reactive, ref, type Ref } from 'vue'
import { TRACKS } from './lofiEngine'

const DISC_MIME = 'application/x-music-disc'
const DRAG_SLOP = 6

interface DiscDropOptions {
  stage: Ref<HTMLElement | null>
  /** discs cannot be picked up while the site's own audio file is playing */
  locked: () => boolean
  onHover: (active: boolean) => void
  onDisc: (index: number) => void
  onFile: (file: File) => void
}

/** everything that can land on the turntable: discs dragged by pointer, sleeve captions and local files */
export function useDiscDrop({ stage, locked, onHover, onDisc, onFile }: DiscDropOptions) {
  const drag = reactive({ index: -1, pointer: -1, active: false, x: 0, y: 0, startX: 0, startY: 0 })
  const dropHover = ref(false)
  let suppressClick = false

  function setHover(active: boolean) {
    dropHover.value = active
    onHover(active)
  }

  /* pointer drag: mouse, pen and touch */
  function overStage(x: number, y: number) {
    const box = stage.value?.getBoundingClientRect()
    return Boolean(box) && x >= box!.left && x <= box!.right && y >= box!.top && y <= box!.bottom
  }

  function resetDrag() {
    drag.index = -1
    drag.pointer = -1
    drag.active = false
    setHover(false)
  }

  function onDiscDown(event: PointerEvent, index: number) {
    if (!event.isPrimary || event.button !== 0 || locked()) return
    suppressClick = false
    Object.assign(drag, { index, pointer: event.pointerId, active: false, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY })
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function onDiscMove(event: PointerEvent) {
    if (event.pointerId !== drag.pointer) return
    drag.x = event.clientX
    drag.y = event.clientY
    if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < DRAG_SLOP) return
    drag.active = true
    setHover(overStage(drag.x, drag.y))
  }

  function onDiscUp(event: PointerEvent) {
    if (event.pointerId !== drag.pointer) return
    if (drag.active) {
      // the click that follows a drag must not load the disc
      suppressClick = true
      if (overStage(event.clientX, event.clientY)) onDisc(drag.index)
    }
    resetDrag()
  }

  function onDiscClick(index: number) {
    if (suppressClick) suppressClick = false
    else onDisc(index)
  }

  /* native drag and drop: sleeve captions and local files */
  const accepts = (event: DragEvent) =>
    Boolean(event.dataTransfer?.types.some((type) => type === 'Files' || type === DISC_MIME))

  function onCaptionDrag(event: DragEvent, index: number) {
    event.dataTransfer?.setData(DISC_MIME, String(index))
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
  }

  function onStageDragOver(event: DragEvent) {
    if (!accepts(event)) return
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer!.dropEffect = 'copy'
    if (!dropHover.value) setHover(true)
  }

  function onStageDragLeave(event: DragEvent) {
    if (!stage.value?.contains(event.relatedTarget as Node | null)) setHover(false)
  }

  function onStageDrop(event: DragEvent) {
    if (!accepts(event)) return
    event.preventDefault()
    event.stopPropagation()
    setHover(false)
    const file = event.dataTransfer!.files[0]
    if (file) return onFile(file)
    const index = Number.parseInt(event.dataTransfer!.getData(DISC_MIME), 10)
    if (TRACKS[index]) onDisc(index)
  }

  /** a file dropped beside the turntable must not navigate away from the page */
  function swallowFiles(event: DragEvent) {
    if (!accepts(event)) return
    event.preventDefault()
    if (event.type === 'dragover') event.dataTransfer!.dropEffect = 'none'
  }

  return {
    drag, dropHover, setHover, resetDrag, onDiscDown, onDiscMove, onDiscUp, onDiscClick,
    onCaptionDrag, onStageDragOver, onStageDragLeave, onStageDrop, swallowFiles,
  }
}
