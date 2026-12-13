import {
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { createCoffeeModel } from './CoffeeModel'
import { createDonutModel } from './DonutModel'
import { createPerfumeModel } from './PerfumeModel'
import { createPlushModel } from './PlushModel'
import { createTntModel } from './TntModel'
import type { World3DId, WorldModelController, WorldModelFrameState } from './types'

/** narrow lens: near-orthographic, no visible perspective distortion */
const FOV = 22
/** viewport / slot size, leaving room for mist, spills and debris. Shared by all so the transmission target never resizes. */
const PAD = 2.4
/** world units that map onto one slot, and the model's vertical centre */
const FIT: Record<World3DId, { extent: number; y: number }> = {
  perfumes: { extent: 2.1, y: 0.04 },
  coffee: { extent: 2.6, y: 0.18 },
  blender: { extent: 2, y: 0 },
  minecraft: { extent: 2.2, y: 0 },
  anime: { extent: 2.15, y: 0.05 },
}

interface Entry {
  model: WorldModelController
  /** one scene per model: the donut ships its own lights, which must not leak onto the others */
  scene: Scene
  camera: PerspectiveCamera
  rect: { cx: number; cy: number; size: number }
  state: WorldModelFrameState
}

function studio(scene: Scene): void {
  const key = new DirectionalLight('#fff1de', 2.2)
  key.position.set(-2.5, 3, 4)
  const fill = new DirectionalLight('#cfe0ff', 0.8)
  fill.position.set(3, 0.5, 2.5)
  const rim = new DirectionalLight('#ffb59a', 1.8)
  rim.position.set(1.5, 2, -3)
  scene.add(new HemisphereLight('#eef4ff', '#2a1c18', 1.1), key, fill, rim)
}

export class PersonalWorldsScene {
  private readonly renderer: WebGLRenderer
  private readonly entries = new Map<World3DId, Entry>()
  private height = 0

  /** throws when no WebGL context is available */
  constructor(canvas: HTMLCanvasElement, onExplode?: () => void) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.autoClear = false

    const models = [createPerfumeModel(), createCoffeeModel(), createDonutModel(), createTntModel(onExplode), createPlushModel()]
    for (const model of models) {
      const { extent, y } = FIT[model.id]
      const scene = new Scene()
      if (model.id !== 'blender') studio(scene)
      scene.add(model.group)
      const distance = (extent * PAD) / 2 / Math.tan(MathUtils.degToRad(FOV / 2))
      const camera = new PerspectiveCamera(FOV, 1, 0.1, distance + 10)
      camera.position.set(0, y, distance)
      this.entries.set(model.id, {
        model,
        scene,
        camera,
        rect: { cx: 0, cy: 0, size: 0 },
        state: { hovered: false, pointerX: 0, pointerY: 0, reducedMotion: false },
      })
    }
  }

  /** slot centre and edge in CSS px, relative to the canvas top-left */
  setSlotRect(id: World3DId, cx: number, cy: number, size: number): void {
    const rect = this.entries.get(id)?.rect
    if (!rect) return
    rect.cx = cx
    rect.cy = cy
    rect.size = size
  }

  triggerClick(id: World3DId): void {
    this.entries.get(id)?.model.onClick?.()
  }

  setHold(id: World3DId, holding: boolean): void {
    this.entries.get(id)?.model.onHoldChange?.(holding)
  }

  setHovered(id: World3DId | null, px = 0, py = 0): void {
    for (const [key, { state }] of this.entries) {
      state.hovered = key === id
      state.pointerX = key === id ? MathUtils.clamp(px, -1, 1) : 0
      state.pointerY = key === id ? MathUtils.clamp(py, -1, 1) : 0
    }
  }

  resize(w: number, h: number): void {
    this.height = h
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setSize(w, h, false)
  }

  render(time: number, dt: number, reducedMotion: boolean): void {
    const r = this.renderer
    r.setScissorTest(false)
    r.clear()
    r.setScissorTest(true)
    for (const { model, scene, camera, rect, state } of this.entries.values()) {
      if (!rect.size) continue
      state.reducedMotion = reducedMotion
      model.update(time, dt, state)
      const size = Math.round(rect.size * PAD)
      const x = rect.cx - size / 2
      const y = this.height - rect.cy - size / 2
      r.setViewport(x, y, size, size)
      r.setScissor(x, y, size, size)
      r.clearDepth()
      r.render(scene, camera)
    }
  }

  dispose(): void {
    for (const { model, scene } of this.entries.values()) {
      model.dispose()
      scene.clear()
    }
    this.entries.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
