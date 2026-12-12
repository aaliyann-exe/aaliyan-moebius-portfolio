import * as THREE from 'three'
import type { MasterTicker, Tick } from '../composables/useMasterTicker'
import { volumes } from '../data/portfolio'
import { folioPlateFragment, folioPlateVertex } from './shaders/folioPlate.glsl'
import { paperReliefFragment, paperReliefVertex } from './shaders/paperRelief.glsl'

interface StageOptions {
  themeMix?: number
  focusedVolume?: number | null
  pointerX?: number
  pointerY?: number
}

export interface PressStageHandle {
  update(opts: StageOptions): void
  setWireframe(enabled: boolean): void
  dispose(): void
}

const inactive: PressStageHandle = { update() {}, setWireframe() {}, dispose() {} }
const { clamp, lerp, euclideanModulo } = THREE.MathUtils

// The rail rises and descends once per revolution, closing in all three axes.
function railPoint(t: number, radius: number) {
  const angle = 2 * Math.PI * t
  const rise = 0.9 * Math.sin(angle) + 0.5 * Math.sin(2 * angle)
  return new THREE.Vector3(radius * Math.sin(angle), rise, radius * Math.cos(angle))
}

function closedRail(radius: number) {
  const points = Array.from({ length: 12 }, (_, i) => railPoint(i / 12, radius))
  return new THREE.CatmullRomCurve3(points, true)
}

export function mountPressStage(host: HTMLElement, subscribe: MasterTicker['subscribe']): PressStageHandle {
  const canvas = document.createElement('canvas')
  let renderer: THREE.WebGLRenderer
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!context) return inactive
    renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true })
  } catch {
    return inactive
  }

  canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none'
  host.appendChild(canvas)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 24)
  const cameraRail = closedRail(2.8)
  const gazeRail = closedRail(7.6)
  const gaze = new THREE.Vector3()
  const facingMatrix = new THREE.Matrix4()
  const facing = new THREE.Quaternion()
  const pointerTarget = new THREE.Vector2()
  let theme = 0
  let focused: number | null = null
  let dirty = true
  let disposed = false
  let lost = false
  let still = false
  let firstDraw = true
  let width = host.clientWidth
  let height = host.clientHeight
  let resizePending = true

  const shared = {
    uPaper: { value: new THREE.Color('#F4EFE6') },
    uRaised: { value: new THREE.Color('#FAF7F1') },
    uInkRoom: { value: new THREE.Color('#141210') },
    uInkRaised: { value: new THREE.Color('#1E1B18') },
    uThemeMix: { value: 0 },
    uProof: { value: false },
    uPointer: { value: new THREE.Vector2() },
    uTime: { value: 0 },
  }
  const plateGeometry = new THREE.PlaneGeometry(2.6, 3.35, 36, 44)
  const velocity = { value: 0 }
  const plates = volumes.map((volume, index) => {
    const focus = { value: 0 }
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...shared, uScrollVelocity: velocity, uFocus: focus, uIndex: { value: index },
        uStamp: { value: new THREE.Color('#B33619') }, uEmber: { value: new THREE.Color('#F06443') },
      },
      vertexShader: folioPlateVertex, fragmentShader: folioPlateFragment,
    })
    const mesh = new THREE.Mesh(plateGeometry, material)
    mesh.name = `VOL. ${volume.number}`
    mesh.position.copy(railPoint((index + 0.5) / volumes.length, 7.6))
    mesh.lookAt(0, mesh.position.y + 0.2, 0)
    mesh.rotateY(index % 2 ? 0.29 : -0.29)
    mesh.rotateZ(index % 2 ? 0.045 : -0.045)
    scene.add(mesh)
    return { mesh, rest: mesh.quaternion.clone(), focus }
  })

  const depthReady = { value: 0 }
  const depth = new THREE.TextureLoader().load('/images/portraits/aaliyan-seated-depth.png', () => {
    if (disposed) return
    depthReady.value = 1
    dirty = true
  }, undefined, () => { /* The plain relief stays visible. */ })
  const reliefGeometry = new THREE.PlaneGeometry(3.8, 3.8 * 1400 / 1187, 48, 64)
  const reliefMaterial = new THREE.ShaderMaterial({
    uniforms: { ...shared, uDepth: { value: depth }, uHasDepth: depthReady },
    vertexShader: paperReliefVertex, fragmentShader: paperReliefFragment,
    transparent: true, depthWrite: false,
  })
  const relief = new THREE.Mesh(reliefGeometry, reliefMaterial)
  relief.position.set(-1.05, -0.18, 8.5)
  relief.rotation.y = Math.PI
  scene.add(relief)

  const observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    width = Math.round(entry.contentRect.width)
    height = Math.round(entry.contentRect.height)
    resizePending = true
  })
  observer.observe(host)

  function draw(tick: Tick) {
    if (disposed || lost || document.hidden || width <= 0 || height <= 0) return
    const dpr = Math.min(window.devicePixelRatio, 2)
    if (resizePending || dpr !== renderer.getPixelRatio()) {
      renderer.setDrawingBufferSize(width, height, dpr)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      resizePending = false
      dirty = true
    }
    if (still && tick.prefersReducedMotion && !dirty) return
    still = tick.prefersReducedMotion
    const t = still ? 0 : euclideanModulo(tick.loopProgress, 1)
    cameraRail.getPoint(t, camera.position)
    gazeRail.getPoint(t, gaze)
    camera.lookAt(gaze)

    const dt = clamp(tick.deltaMs * 0.001, 0, 0.05)
    const blend = still ? 1 : 1 - Math.exp(-16 * dt)
    shared.uTime.value = still ? 0 : shared.uTime.value + dt
    shared.uThemeMix.value = firstDraw ? theme : lerp(shared.uThemeMix.value, theme, blend)
    if (still) shared.uPointer.value.set(0, 0)
    else shared.uPointer.value.lerp(pointerTarget, blend)
    velocity.value = lerp(velocity.value, still ? 0 : Math.tanh(tick.velocity / 40), blend)
    plates.forEach(({ mesh, rest, focus }, index) => {
      focus.value = lerp(focus.value, index === focused ? 1 : 0, blend)
      facingMatrix.lookAt(camera.position, mesh.position, camera.up)
      facing.setFromRotationMatrix(facingMatrix)
      mesh.quaternion.slerpQuaternions(rest, facing, focus.value)
    })
    renderer.render(scene, camera)
    firstDraw = false
    dirty = false
  }

  function visibilityChanged() { dirty = true }
  function contextLost(event: Event) {
    event.preventDefault()
    lost = true
    canvas.style.visibility = 'hidden'
  }
  function contextRestored() {
    lost = false
    resizePending = true
    canvas.style.visibility = ''
  }
  document.addEventListener('visibilitychange', visibilityChanged)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  const unsubscribe = subscribe(draw)

  return {
    update({ themeMix, focusedVolume, pointerX, pointerY }) {
      if (themeMix !== undefined) theme = clamp(themeMix, 0, 1)
      if (focusedVolume !== undefined) focused = focusedVolume
      if (pointerX !== undefined) pointerTarget.x = clamp(pointerX, -1, 1)
      if (pointerY !== undefined) pointerTarget.y = clamp(pointerY, -1, 1)
      if (themeMix !== undefined || focusedVolume !== undefined) dirty = true
    },
    setWireframe(enabled) {
      shared.uProof.value = enabled
      for (const { mesh } of plates) mesh.material.wireframe = enabled
      reliefMaterial.wireframe = enabled
      dirty = true
    },
    dispose() {
      if (disposed) return
      disposed = true
      unsubscribe()
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibilityChanged)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      for (const { mesh } of plates) mesh.material.dispose()
      plateGeometry.dispose()
      reliefGeometry.dispose()
      reliefMaterial.dispose()
      depth.dispose()
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
