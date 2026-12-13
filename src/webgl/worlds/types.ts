import type { Group } from 'three'

export type World3DId = 'perfumes' | 'coffee' | 'blender' | 'minecraft' | 'anime'

export interface WorldModelFrameState {
  hovered: boolean
  /** -1..1 local pointer offset inside slot */
  pointerX: number
  pointerY: number
  reducedMotion: boolean
}

export interface WorldModelController {
  readonly id: World3DId
  readonly group: Group
  update(time: number, dt: number, state: WorldModelFrameState): void
  onClick?(): void
  onHoldChange?(holding: boolean): void
  dispose(): void
}
