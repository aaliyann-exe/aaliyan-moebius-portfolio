import {
  BufferAttribute, BufferGeometry, Color, FramebufferTexture, InstancedMesh, LinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, Points, RGBFormat, RingGeometry, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderer,
} from 'three'
import type { ContinuumState, FormationName } from '@/composables/useMasterTicker'
import { attractor, formationNames, generateFormations, pose } from './formations'
import {
  chargeFragment, chargeVertex, fragmentShader, heatHazeFragment, heatHazeVertex, ringFragment, ringVertex, vertexShader,
} from './shaders'
import { FIRE_SURFACE, ICE_SURFACE, isIceTheme, observeIceTheme } from './theme'

const fullCount = 6_144
const lowCount = 1_536
const fireSurface = new Color(FIRE_SURFACE).convertLinearToSRGB()
const iceSurface = new Color(ICE_SURFACE).convertLinearToSRGB()
const isLowTier = () => (navigator.hardwareConcurrency || 8) <= 4 || window.matchMedia('(pointer: coarse)').matches
const isWeakDevice = () => {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return isLowTier() || (!!memory && memory <= 4)
}
const halfFov = Math.tan(20 * Math.PI / 180)
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

const isWaveVisible = (wave: Vector4) => wave.w > 0 && wave.z < 1.65

function createUniforms() {
  return {
    weights: { value: new Float32Array(attractor(0)) },
    ice: { value: Number(isIceTheme()) }, drift: { value: 0 }, warmth: { value: 0 },
    clockTime: { value: 0 }, scrollSpeed: { value: 0 }, cameraDistance: { value: pose(0) },
    aspectScale: { value: 1 }, pixelRatio: { value: 1 }, viewHeight: { value: 1 },
    halfView: { value: new Vector2() },
    turbulence: { value: 1 }, vortex: { value: 0 }, radius: { value: 1 }, presence: { value: 0 },
    cursor: { value: new Vector2() }, wake: { value: new Vector2() }, velocity: { value: new Vector2() },
    well: { value: new Vector2() }, holding: { value: false },
    charge: { value: 0 }, spin: { value: 0 }, stillGlow: { value: 0 },
    waves: { value: Array.from({ length: 3 }, () => new Vector4(0, 0, 4, 0)) },
    releaseHold: { value: Array.from({ length: 3 }, () => new Vector2()) },
  }
}

// This controller is kept raw by its Vue owner. Three objects never enter the reactive graph.
export class ParticleContinuumEngine {
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(40, 1, 0.1, 50)
  private readonly geometry = new BufferGeometry()
  private readonly uniforms = createUniforms()
  private readonly material = new ShaderMaterial({
    uniforms: this.uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, depthTest: false,
  })
  private readonly renderer: WebGLRenderer
  private readonly lowTier = isLowTier()
  private readonly rings = new InstancedMesh(new RingGeometry(0.9, 1, 120), new ShaderMaterial({
    uniforms: this.uniforms, vertexShader: ringVertex, fragmentShader: ringFragment,
    transparent: true, depthWrite: false, depthTest: false,
  }), 3)
  private readonly hazeScene = new Scene()
  private readonly hazeFrame = { value: null as FramebufferTexture | null }
  private readonly haze = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { ...this.uniforms, sceneColor: this.hazeFrame },
    vertexShader: heatHazeVertex, fragmentShader: heatHazeFragment,
    depthWrite: false, depthTest: false, toneMapped: false,
  }))
  private readonly bufferSize = new Vector2()
  private readonly core = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: this.uniforms, vertexShader: chargeVertex, fragmentShader: chargeFragment,
    transparent: true, depthWrite: false, depthTest: false,
  }))
  private readonly clearColor = new Color()
  private iceTarget = this.uniforms.ice.value
  private stopTheme?: () => void
  private stillGlowTime = 0
  private readonly blend = new Float32Array(6)
  private readonly previousWeights = new Float32Array(6)
  private readonly target = new Vector2()
  private readonly movement = new Vector2()
  private readonly waveOrigins = Array.from({ length: 3 }, () => new Vector2())
  private override: FormationName | null = null
  private transition = 1
  private tracking = false
  private lastSeq: number
  private waveIndex = 0
  actStops?: number[]
  private dirty = true
  private staticPose = false
  private readonly weak = isWeakDevice()
  private dprCap = this.weak ? 1.0 : 1.25
  private slowSeconds = 0
  private dprSampleMs = 0
  private frameMs = 0
  private sampleMs = 0
  private indexOverride: FormationName | null = null
  private warmthTarget = 0

  constructor(private readonly canvas: HTMLCanvasElement, context: WebGL2RenderingContext, state: ContinuumState) {
    this.renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: false })
    // reading shader logs back stalls the GPU; keep it for development
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.lastSeq = state.particleControls.shockwaveSeq
    try {
      this.renderer.setClearColor(this.iceTarget ? ICE_SURFACE : FIRE_SURFACE)
      const { positions, grains } = generateFormations(this.lowTier ? lowCount : fullCount)
      positions.forEach((data, i) => {
        this.geometry.setAttribute(i === 0 ? 'position' : formationNames[i], new BufferAttribute(data, 3))
      })
      this.geometry.setAttribute('grain', new BufferAttribute(grains, 4))
      const points = new Points(this.geometry, this.material)
      points.frustumCulled = false
      this.rings.frustumCulled = false
      this.haze.frustumCulled = false
      this.core.frustumCulled = false
      points.renderOrder = 2
      this.scene.add(points, this.rings, this.core)
      this.hazeScene.add(this.haze)
      this.resize()
      this.stopTheme = observeIceTheme(ice => { this.iceTarget = Number(ice) })
    } catch (error) {
      this.dispose()
      throw error
    }
  }

  resize() {
    const width = Math.max(1, this.canvas.clientWidth)
    const height = Math.max(1, this.canvas.clientHeight)
    const dpr = Math.min(window.devicePixelRatio || 1, this.dprCap)
    this.renderer.setDrawingBufferSize(width, height, dpr)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.uniforms.aspectScale.value = this.camera.aspect / 1.6
    this.uniforms.pixelRatio.value = dpr
    this.uniforms.viewHeight.value = height
    this.dirty = true
  }

  /** index into formationNames; null hands control back to the shared state */
  setFormationOverride(index: number | null) {
    const next = index === null ? null : formationNames[index] ?? null
    if (next === this.indexOverride) return
    this.indexOverride = next
    this.dirty = true
  }

  /** -1 (gold) .. 1 (vermilion); 0 is neutral */
  setWarmthBias(bias: number) {
    this.warmthTarget = Number.isFinite(bias) ? Math.max(-1, Math.min(1, bias)) : 0
    this.dirty = true
  }

  private updateTheme(dt: number, reducedMotion: boolean) {
    const theme = this.uniforms.ice
    if (theme.value === this.iceTarget) return
    theme.value += (this.iceTarget - theme.value) * damp(7, dt)
    if (reducedMotion || Math.abs(this.iceTarget - theme.value) < 0.001) theme.value = this.iceTarget
    this.clearColor.copy(fireSurface).lerp(iceSurface, theme.value).convertSRGBToLinear()
    this.renderer.setClearColor(this.clearColor)
    this.dirty = true
  }

  private updateFormation(state: ContinuumState, dt: number) {
    const forced = this.indexOverride ?? state.particleControls.formationOverride
    const weights = this.uniforms.weights.value
    if (this.override !== forced) {
      this.previousWeights.set(weights)
      this.transition = 0
      this.override = forced
    }
    this.transition = Math.min(1, this.transition + dt / 0.48)
    const t = this.transition * this.transition * (3 - 2 * this.transition)
    const target = attractor(state.scrollProgress, this.blend, this.actStops)
    for (let i = 0; i < weights.length; i++) {
      const w = forced === null ? target[i] : Number(formationNames[i] === forced)
      weights[i] = this.transition === 1 ? w : this.previousWeights[i] * (1 - t) + w * t
    }
  }

  private project(target: Vector2 | Vector4, nx: number, ny: number) {
    const height = this.uniforms.cameraDistance.value * halfFov
    target.x = nx * height * this.camera.aspect
    target.y = ny * height
  }

  private updatePhysics(state: ContinuumState, dt: number) {
    const u = this.uniforms
    const controls = state.particleControls
    u.clockTime.value += dt
    u.drift.value += dt * (0.68 - u.ice.value * 0.98)
    u.radius.value = 1.12 * Math.max(0, controls.repulsionRadius)
    u.turbulence.value = Math.max(0, controls.turbulence)
    u.vortex.value = controls.vortexStrength
    // Lenis can report a non-finite velocity before the acts establish a scroll extent.
    const speed = Number.isFinite(state.scrollVelocity) ? Math.tanh(state.scrollVelocity / 38) : 0
    u.scrollSpeed.value += (speed - u.scrollSpeed.value) * damp(12, dt)
    u.presence.value += (Number(state.pointer.active) - u.presence.value) * damp(18, dt)

    if (state.pointer.active) {
      this.project(this.target, state.pointer.nx, state.pointer.ny)
      if (!this.tracking) {
        u.wake.value.copy(this.target)
        u.cursor.value.copy(this.target)
        u.velocity.value.set(0, 0)
      }
    }
    this.tracking = state.pointer.active
    this.movement.copy(this.target).sub(u.cursor.value)
      .multiplyScalar(1 / Math.max(dt, 1 / 240)).clampLength(0, 22)
    u.velocity.value.lerp(this.movement, damp(10, dt))
    u.cursor.value.copy(this.target)
    u.wake.value.lerp(this.target, damp(5, dt))

    const halfHeight = u.cameraDistance.value * halfFov
    u.halfView.value.set(halfHeight * this.camera.aspect, halfHeight)
    if (controls.shockwaveSeq !== this.lastSeq) {
      const wave = u.waves.value[this.waveIndex]
      this.waveOrigins[this.waveIndex].set(controls.shockwaveOrigin.x, controls.shockwaveOrigin.y)
      wave.z = 0
      wave.w = controls.shockwavePower
      u.releaseHold.value[this.waveIndex].set(u.spin.value, controls.blackholeActive ? 0 : u.charge.value)
      this.waveIndex = (this.waveIndex + 1) % u.waves.value.length
      this.lastSeq = controls.shockwaveSeq
    }
    for (let i = 0; i < u.waves.value.length; i++) {
      const wave = u.waves.value[i]
      if (!isWaveVisible(wave)) continue
      wave.z += dt
      const origin = this.waveOrigins[i]
      this.project(wave, origin.x, origin.y)
    }
    u.holding.value = controls.blackholeActive
    u.charge.value = u.holding.value ? controls.blackholeStrength : 0
    if (u.holding.value) {
      this.project(u.well.value, controls.blackholeOrigin.x, controls.blackholeOrigin.y)
      const speed = 3.0 + 3.0 * u.charge.value + u.ice.value * 6.0
      u.spin.value += dt * speed
    } else {
      u.spin.value = 0
    }
  }

  private resetPose() {
    const u = this.uniforms
    u.weights.value.set(attractor(0, this.blend))
    if (this.indexOverride) formationNames.forEach((name, i) => { u.weights.value[i] = Number(name === this.indexOverride) })
    u.clockTime.value = u.drift.value = u.presence.value = u.scrollSpeed.value = u.vortex.value = 0
    u.turbulence.value = 1
    u.holding.value = false
    u.charge.value = u.spin.value = 0
    for (const wave of u.waves.value) wave.z = 4
    this.tracking = false
    this.override = null
    this.transition = 1
  }

  private renderHeatHaze() {
    const { x: width, y: height } = this.renderer.getDrawingBufferSize(this.bufferSize)
    let frame = this.hazeFrame.value
    if (!frame || frame.image.width !== width || frame.image.height !== height) {
      frame?.dispose()
      frame = new FramebufferTexture(width, height)
      frame.format = RGBFormat
      frame.internalFormat = 'RGB8'
      frame.minFilter = frame.magFilter = LinearFilter
      this.hazeFrame.value = frame
    }
    this.renderer.copyFramebufferToTexture(frame)
    this.renderer.autoClear = false
    try {
      this.renderer.render(this.hazeScene, this.camera)
    } finally {
      this.renderer.autoClear = true
    }
  }

  /** `frameMs` is the display's frame time; it differs from `deltaMs` when the caller skips frames. */
  tick(state: ContinuumState, deltaMs: number, frameMs = deltaMs) {
    if (document.hidden) return
    const controls = state.particleControls
    const fixed = state.isReducedMotion
    const dt = Math.max(0, Math.min(deltaMs / 1000, 0.064))
    this.updateTheme(dt, fixed)
    const capacity = this.lowTier ? lowCount : fullCount
    const count = this.iceTarget ? Math.round(capacity * 0.4) : capacity
    if (fixed !== this.staticPose || this.geometry.drawRange.count !== count) this.dirty = true
    this.staticPose = fixed
    if (this.geometry.drawRange.count !== count) this.geometry.setDrawRange(0, count)
    if (controls.particleCount !== count) controls.particleCount = count
    if (fixed || controls.paused) {
      if (controls.fps) controls.fps = 0
      this.frameMs = this.sampleMs = this.dprSampleMs = 0
      if (fixed && !controls.paused && this.lastSeq !== controls.shockwaveSeq) this.stillGlowTime = 0.24
      if (controls.paused) this.stillGlowTime = 0
      const glow = this.uniforms.stillGlow
      this.stillGlowTime = Math.max(0, this.stillGlowTime - dt)
      if (glow.value !== this.stillGlowTime / 0.24) this.dirty = true
      glow.value = this.stillGlowTime / 0.24
      this.lastSeq = controls.shockwaveSeq
      if (!this.dirty) return
      if (fixed) {
        this.resetPose()
        this.uniforms.cameraDistance.value = pose(this.uniforms.weights.value)
        this.project(this.uniforms.well.value, controls.shockwaveOrigin.x, controls.shockwaveOrigin.y)
      }
      this.uniforms.warmth.value = this.warmthTarget
    } else {
      this.stillGlowTime = this.uniforms.stillGlow.value = 0
      this.updateFormation(state, dt)
      const warmth = this.uniforms.warmth
      warmth.value += (this.warmthTarget - warmth.value) * damp(1.5, dt)
      this.uniforms.cameraDistance.value = pose(this.uniforms.weights.value)
      this.updatePhysics(state, dt)
      if (frameMs > 0 && frameMs <= 250) {
        this.frameMs = this.frameMs ? this.frameMs + (frameMs - this.frameMs) * damp(3, dt) : frameMs
        this.dprSampleMs += deltaMs
        if (this.dprSampleMs >= 1000) {
          this.dprSampleMs = 0
          const peak = Math.min(this.weak ? 1.0 : 1.25, window.devicePixelRatio || 1)
          const current = Math.min(this.dprCap, peak)
          // Weak tier: rolling FPS < 35 for 2s drops DPR to 1.0 and never climbs back.
          this.slowSeconds = this.weak && this.frameMs > 1000 / 35 ? this.slowSeconds + 1 : 0
          const next = this.weak ? (this.slowSeconds >= 2 ? Math.min(current, 1) : current) : this.frameMs > 22 ? Math.max(Math.min(1, peak), current - 0.125)
            : this.frameMs < 18 ? Math.min(peak, current + 0.125) : current
          if (this.weak && next < current) this.slowSeconds = 0
          if (next !== current) {
            this.dprCap = next
            this.resize()
          }
        }
        this.sampleMs += deltaMs
        if (this.sampleMs >= 250) {
          controls.fps = Math.round(1000 / this.frameMs)
          this.sampleMs = 0
        }
      }
    }
    this.camera.position.z = this.uniforms.cameraDistance.value
    const { waves, releaseHold, ice } = this.uniforms
    // Fire: held releases draw the flame circle, ordinary clicks refract as heat haze. Ice: every wave is a breeze ring.
    this.rings.visible = waves.value.some((wave, i) => isWaveVisible(wave) && (ice.value > 0 || releaseHold.value[i].y > 0))
    this.core.visible = this.uniforms.charge.value > 0 || this.uniforms.stillGlow.value > 0
    this.core.renderOrder = ice.value > 0.5 ? 3 : 1
    this.renderer.render(this.scene, this.camera)
    if (ice.value < 1 && waves.value.some((wave, i) => isWaveVisible(wave) && releaseHold.value[i].y <= 0)) {
      this.renderHeatHaze()
    }
    this.dirty = false
  }

  dispose() {
    this.stopTheme?.()
    this.scene.clear()
    this.geometry.dispose()
    this.material.dispose()
    this.rings.geometry.dispose()
    this.rings.material.dispose()
    this.rings.dispose()
    this.hazeScene.clear()
    this.haze.geometry.dispose()
    this.haze.material.dispose()
    this.hazeFrame.value?.dispose()
    this.core.geometry.dispose()
    this.core.material.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
