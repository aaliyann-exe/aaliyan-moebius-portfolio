import {
  DirectionalLight,
  HemisphereLight,
  Light,
  MathUtils,
  type Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { createCoffeeModel } from './CoffeeModel'
import { createDonutModel } from './DonutModel'
import { createPerfumeModel } from './PerfumeModel'
import { createPlushModel } from './PlushModel'
import { createPortraitMonolith } from './PortraitMonolith'
import { createTntModel } from './TntModel'
import { FIRE_SURFACE, ICE_SURFACE, observeIceTheme } from '../theme'
import type { World3DId, WorldModelController, WorldModelFrameState } from './types'

/** narrow lens: near-orthographic, no visible perspective distortion */
const FOV = 22
/** viewport / slot size, leaving room for mist, spills and debris. Shared by all so the transmission target never resizes. */
const PAD = 2.4
/** world units that map onto one slot, and the model's vertical centre */
type SceneId = World3DId | 'portrait'
const FIT: Record<SceneId, { extent: number; y: number }> = {
  portrait: { extent: 2.78, y: 0 },
  perfumes: { extent: 2.1, y: 0.04 },
  coffee: { extent: 2.6, y: 0.18 },
  blender: { extent: 2, y: 0 },
  minecraft: { extent: 2.2, y: 0 },
  anime: { extent: 2.15, y: 0.05 },
}

interface Entry {
  model: WorldModelController<SceneId>
  /** one scene per model, each with its own copy of the rig */
  scene: Scene
  camera: PerspectiveCamera
  rect: { cx: number; cy: number; size: number }
  state: WorldModelFrameState
}

function studio(scene: Scene): (ice: boolean) => void {
  const key = new DirectionalLight('#e5c07b', 2.7)
  key.position.set(-2.5, 3, 4)
  const fill = new DirectionalLight('#4a5270', 1.1)
  fill.position.set(3, 0.2, 2.5)
  const rim = new DirectionalLight('#ff6a45', 3.2)
  rim.position.set(2.2, 1.6, -2.6)
  const sky = new HemisphereLight('#d8d2e0', '#121016', 0.9)
  scene.add(sky, key, fill, rim)
  return ice => {
    key.color.set(ice ? '#eef8ff' : '#e5c07b')
    fill.color.set(ice ? '#8eb5d4' : '#4a5270')
    rim.color.set(ice ? '#64c7fb' : '#ff6a45')
    sky.color.set(ice ? '#dceeff' : '#d8d2e0')
    sky.groundColor.set(ice ? '#566d86' : '#121016')
  }
}

/** the donut ships its own flat lights; drop them so it shares the rig */
function unlight(root: Object3D): void {
  const lights: Object3D[] = []
  root.traverse((node) => { if (node instanceof Light) lights.push(node) })
  for (const light of lights) light.removeFromParent()
}

const nextTask = () => new Promise<void>((resolve) => { setTimeout(resolve) })

export class PersonalWorldsScene {
  private readonly renderer: WebGLRenderer
  private stopTheme: () => void = () => {}
  private readonly entries = new Map<SceneId, Entry>()
  private observer: IntersectionObserver | null = null
  private visible = false
  private renderEntries: Entry[] = []
  private height = 0
  private readonly maxDpr: number

  /** throws when no WebGL context is available; call load() before rendering */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly onExplode?: () => void, lite = false, private readonly onPortraitReady = () => {}) {
    this.maxDpr = lite ? 1.25 : 1.5
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !lite })
    // reading shader logs back stalls the GPU; keep it for development
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.renderer.autoClear = false
    // glass and ice refract a half-size copy of the scene; the slots are too small to show it
    this.renderer.transmissionResolutionScale = 0.5
  }

  /** Builds and compiles one toy per task, so the page keeps scrolling while they load. */
  async load(): Promise<void> {
    const builders: Array<() => WorldModelController<SceneId>> = [
      () => createPortraitMonolith(this.onPortraitReady), createPerfumeModel, createCoffeeModel,
      createDonutModel, () => createTntModel(this.onExplode), createPlushModel,
    ]
    const models: WorldModelController<SceneId>[] = []
    const studios: Array<(ice: boolean) => void> = []
    for (const build of builders) {
      await nextTask()
      const model = build()
      models.push(model)
      const { extent, y } = FIT[model.id]
      const scene = new Scene()
      unlight(model.group)
      studios.push(studio(scene))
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
    this.renderEntries = Array.from(this.entries.values())
    this.observer = new IntersectionObserver(entries => {
      this.visible = entries[entries.length - 1].isIntersecting
    })
    this.observer.observe(this.canvas)
    let previousTheme: boolean | undefined
    this.stopTheme = observeIceTheme(ice => {
      if (ice === previousTheme) return
      previousTheme = ice
      this.renderer.setClearColor(ice ? ICE_SURFACE : FIRE_SURFACE, 0)
      for (const update of studios) update(ice)
      for (const model of models) model.setIceTheme?.(ice)
    })
    const r = this.renderer
    for (const { scene, camera } of this.renderEntries) {
      await r.compileAsync(scene, camera)
      await nextTask()
      // one tiny draw uploads textures and builds the refraction pass before the toy is on screen
      r.setViewport(0, 0, 2, 2)
      r.render(scene, camera)
    }
    r.clear()
  }

  get isLost(): boolean { return this.renderer.getContext().isContextLost() }

  /** slot centre and edge in CSS px, relative to the canvas top-left */
  setSlotRect(id: SceneId, cx: number, cy: number, size: number): void {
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

  setHovered(id: SceneId | null, px = 0, py = 0): void {
    for (const { model, state } of this.renderEntries) {
      const key = model.id
      state.hovered = key === id
      state.pointerX = key === id ? MathUtils.clamp(px, -1, 1) : 0
      state.pointerY = key === id ? MathUtils.clamp(py, -1, 1) : 0
    }
  }

  resize(w: number, h: number): void {
    this.height = h
    this.renderer.setDrawingBufferSize(w, h, Math.min(this.maxDpr, window.devicePixelRatio || 1))
  }

  render(time: number, dt: number, reducedMotion: boolean): void {
    if (!this.visible || document.hidden) {
      // The owner restores saved toy state with zero-time updates during preload.
      if (dt === 0 && reducedMotion) {
        for (const { model, state, rect } of this.renderEntries) {
          state.reducedMotion = true
          if (rect.size) model.update(time, 0, state)
        }
      }
      return
    }
    const r = this.renderer
    r.setScissorTest(false)
    r.clear()
    r.setScissorTest(true)
    for (const { model, scene, camera, rect, state } of this.renderEntries) {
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
    this.stopTheme()
    for (const { model, scene } of this.entries.values()) {
      model.dispose()
      scene.clear()
    }
    this.observer?.disconnect()
    this.renderEntries.length = 0
    this.entries.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
