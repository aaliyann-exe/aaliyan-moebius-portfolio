import {
  AmbientLight, BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Path, PerspectiveCamera, PointLight, Raycaster, Scene, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer,
  type BufferGeometry, type Intersection, type Material,
} from 'three'

const { clamp, degToRad, lerp } = MathUtils

/** Dark Continuum V2 */
import { FIRE_SURFACE, ICE_SURFACE, observeIceTheme } from './theme'

const C = {
  surface: '#08080A',
  elevated: '#111115',
  interactive: '#18181E',
  border: '#26262E',
  muted: '#9A989E',
  text: '#F3F1EC',
  accent: '#FF6A45',
  gold: '#E5C07B',
} as const

/** 33⅓ rpm in rad/s */
const SPIN = (100 / 3 / 60) * Math.PI * 2
const SWAP_S = 1
const LIFT_END = 0.4
const LIFT_HEIGHT = 1.15
const DISC_Y = 0.08
const ARM_PARKED = degToRad(2)
const ARM_PLAYING = degToRad(-30)

interface DiscArt { index: number; title: string; accent: string; ring: string }

const damp = (from: number, to: number, rate: number, dt: number) => lerp(from, to, 1 - Math.exp(-rate * dt))

function drawDisc(canvas: HTMLCanvasElement, art: DiscArt): void {
  const ctx = canvas.getContext('2d')!
  const size = canvas.width
  const mid = size / 2
  const css = getComputedStyle(document.documentElement)
  const display = css.getPropertyValue('--ds-font-display').trim() || 'Georgia, serif'
  const mono = css.getPropertyValue('--ds-font-mono').trim() || 'monospace'
  const circle = (radius: number) => {
    ctx.beginPath()
    ctx.arc(mid, mid, radius, 0, Math.PI * 2)
  }

  ctx.clearRect(0, 0, size, size)
  ctx.fillStyle = C.surface
  circle(mid)
  ctx.fill()

  ctx.lineWidth = 1
  for (let r = mid * 0.4, i = 0; r < mid * 0.96; r += 4, i++) {
    ctx.strokeStyle = i % 17 === 16 ? C.muted : i % 2 ? C.border : C.interactive
    ctx.globalAlpha = i % 17 === 16 ? 0.35 : 0.85
    circle(r)
    ctx.stroke()
  }
  // two off-centre sheen arcs make the rotation readable
  ctx.strokeStyle = C.text
  ctx.globalAlpha = 0.07
  ctx.lineWidth = mid * 0.5
  for (const start of [-0.5, Math.PI - 0.35]) {
    ctx.beginPath()
    ctx.arc(mid, mid, mid * 0.68, start, start + 0.42)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  ctx.fillStyle = art.accent
  circle(mid * 0.36)
  ctx.fill()
  ctx.strokeStyle = art.ring
  ctx.lineWidth = size * 0.014
  circle(mid * 0.33)
  ctx.stroke()

  ctx.fillStyle = C.surface
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${size * 0.044}px ${display}`
  ctx.fillText(art.title, mid, mid - size * 0.085, size * 0.27)
  ctx.font = `500 ${size * 0.026}px ${mono}`
  ctx.fillText(art.index < 0 ? 'LOCAL FILE' : `SIDE ${String(art.index + 1).padStart(2, '0')}`, mid, mid + size * 0.07)
  ctx.fillText('MUSIC DECK', mid, mid + size * 0.11)
  circle(size * 0.018)
  ctx.fill()
}

function roundedRect(path: Shape, x: number, y: number, w: number, h: number, r: number): void {
  path.moveTo(x + r, y)
  path.lineTo(x + w - r, y)
  path.quadraticCurveTo(x + w, y, x + w, y + r)
  path.lineTo(x + w, y + h - r)
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  path.lineTo(x + r, y + h)
  path.quadraticCurveTo(x, y + h, x, y + h - r)
  path.lineTo(x, y + r)
  path.quadraticCurveTo(x, y, x + r, y)
}

/** slab whose top face sits at `top`, optionally with a round well through it */
function slab(top: number, height: number, material: Material, well = 0): Mesh {
  const shape = new Shape()
  roundedRect(shape, -1.85, -1.75, 4.15, 3.5, 0.22)
  if (well) shape.holes.push(new Path().absarc(0, 0, well, 0, Math.PI * 2, true))
  const bevel = 0.025
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    bevelSegments: 2, curveSegments: 48,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, top - height + bevel, 0)
  return new Mesh(geometry, material)
}

export class MusicDeckScene {
  private readonly world = new Scene()
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 60)
  private readonly renderer: WebGLRenderer
  private readonly platter = new Group()
  private readonly disc = new Group()
  private readonly arm = new Group()
  private readonly armLift = new Group()
  private readonly discCanvas = document.createElement('canvas')
  private readonly discMap: CanvasTexture
  private readonly energyRing: MeshBasicMaterial
  private readonly stopTheme: () => void
  private readonly dropRing: MeshBasicMaterial
  private readonly led: Mesh<BufferGeometry, MeshBasicMaterial>
  private readonly raycaster = new Raycaster()
  private readonly ndc = new Vector2()
  private readonly target = new Vector3(0.2, -0.05, 0.05)

  private readonly hitTargets = [this.platter, this.disc]
  private readonly hits: Intersection[] = []
  private reducedMotion = false
  private playing = false
  private hover = false
  private hoverAmount = 0
  private speed = 0
  private energy = 0
  private pointerX = 0
  private pointerY = 0
  private tiltX = 0
  private tiltY = 0
  private art: DiscArt | null = null
  private swap: { t: number; from: number; next: DiscArt | null } | null = null

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
    // reading shader logs back stalls the GPU; keep it for development
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.renderer.outputColorSpace = SRGBColorSpace

    this.discCanvas.width = this.discCanvas.height = 1024
    this.discMap = new CanvasTexture(this.discCanvas)
    this.discMap.colorSpace = SRGBColorSpace
    this.discMap.anisotropy = this.renderer.capabilities.getMaxAnisotropy()

    const metal = (color: string, metalness: number, roughness: number) =>
      new MeshStandardMaterial({ color, metalness, roughness })
    const anodized = metal(C.interactive, 0.55, 0.42)
    const obsidian = metal(C.elevated, 0.4, 0.5)
    const aluminum = metal(C.muted, 0.75, 0.3)
    const dark = metal(C.border, 0.7, 0.34)
    const glow = (color: string) => new MeshBasicMaterial({ color, transparent: true, depthWrite: false })

    // plinth with a recessed well
    this.world.add(slab(0.08, 0.18, anodized, 1.52), slab(-0.1, 0.28, obsidian))
    const floor = new Mesh(new CircleGeometry(1.52, 72), metal(C.surface, 0.2, 0.8))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.097
    this.world.add(floor)

    this.energyRing = glow(C.accent)
    this.dropRing = glow(C.accent)
    const ring = (radius: number, tube: number, y: number, material: Material) => {
      const mesh = new Mesh(new TorusGeometry(radius, tube, 8, 96), material)
      mesh.rotation.x = Math.PI / 2
      mesh.position.y = y
      this.world.add(mesh)
    }
    ring(1.535, 0.011, 0.084, this.energyRing)
    ring(1.47, 0.035, 0.11, this.dropRing)

    // platter and strobe dots
    const body = new Mesh(new CylinderGeometry(1.42, 1.45, 0.16, 96), dark)
    body.position.y = -0.02
    const strobe = new InstancedMesh(new BoxGeometry(0.035, 0.012, 0.055), aluminum, 72)
    const matrix = new Matrix4()
    for (let i = 0; i < 72; i++) {
      const angle = (i / 72) * Math.PI * 2
      matrix.makeRotationY(angle).setPosition(Math.sin(angle) * 1.37, 0.063, Math.cos(angle) * 1.37)
      strobe.setMatrixAt(i, matrix)
    }
    this.platter.add(body, strobe)
    this.world.add(this.platter)

    // disc
    const vinyl = new Mesh(new CylinderGeometry(1.3, 1.3, 0.036, 96), metal(C.surface, 0.3, 0.35))
    const face = new Mesh(
      new CircleGeometry(1.295, 96),
      new MeshStandardMaterial({ map: this.discMap, metalness: 0.25, roughness: 0.38 }),
    )
    face.rotation.x = -Math.PI / 2
    face.position.y = 0.019
    this.disc.add(vinyl, face)
    this.disc.position.y = DISC_Y
    this.world.add(this.disc)

    const spindle = new Mesh(new CylinderGeometry(0.035, 0.045, 0.22, 20), aluminum)
    spindle.position.y = 0.14
    this.world.add(spindle)

    // tonearm: yaw on `arm`, pitch on `armLift`
    const base = new Mesh(new CylinderGeometry(0.24, 0.27, 0.12, 40), dark)
    base.position.set(1.72, 0.14, -1)
    const post = new Mesh(new CylinderGeometry(0.09, 0.09, 0.22, 24), aluminum)
    post.position.set(1.72, 0.22, -1)
    this.world.add(base, post)

    const tube = new Mesh(new CylinderGeometry(0.03, 0.03, 2.2, 16), aluminum)
    tube.rotation.x = Math.PI / 2
    tube.position.z = 0.68
    const weight = new Mesh(new CylinderGeometry(0.13, 0.13, 0.24, 32), dark)
    weight.rotation.x = Math.PI / 2
    weight.position.z = -0.4
    const shell = new Mesh(new BoxGeometry(0.17, 0.07, 0.29), anodized)
    shell.position.set(0, -0.035, 1.84)
    const stylus = new Mesh(new CylinderGeometry(0.028, 0.006, 0.08, 12), aluminum)
    stylus.position.set(0, -0.105, 1.92)
    this.led = new Mesh(new SphereGeometry(0.037, 16, 12), glow(C.accent))
    this.led.position.set(0, 0.015, 1.89)
    this.armLift.add(tube, weight, shell, stylus, this.led)
    this.arm.add(this.armLift)
    this.arm.position.set(1.72, 0.31, -1)
    this.arm.rotation.y = ARM_PARKED
    this.world.add(this.arm)

    const start = new Mesh(new CylinderGeometry(0.12, 0.12, 0.07, 32), aluminum)
    start.position.set(-1.55, 0.1, 1.46)
    const pitchSlot = new Mesh(new BoxGeometry(0.05, 0.02, 0.95), floor.material)
    pitchSlot.position.set(2.02, 0.083, 0.95)
    const pitchCap = new Mesh(new BoxGeometry(0.2, 0.08, 0.09), aluminum)
    pitchCap.position.set(2.02, 0.12, 0.9)
    this.world.add(start, pitchSlot, pitchCap)

    const ambient = new AmbientLight(C.text, 0.85)
    const key = new DirectionalLight(C.text, 2.4)
    key.position.set(-3, 6, 3)
    const fill = new DirectionalLight(C.gold, 1.1)
    fill.position.set(4, 3, -3)
    const rim = new PointLight(C.accent, 9, 9)
    rim.position.set(-2.6, 1.1, -2)
    this.world.add(ambient, key, fill, rim)

    this.resize()
    this.stopTheme = observeIceTheme(ice => {
      this.renderer.setClearColor(ice ? ICE_SURFACE : FIRE_SURFACE, 0)
      ambient.color.set(ice ? '#e1f0ff' : C.text)
      ambient.intensity = ice ? 1.1 : 0.85
      fill.color.set(ice ? '#b9e4fa' : C.gold)
      rim.color.set(ice ? '#42b9f5' : C.accent)
    })
  }

  resize(): void {
    const w = Math.max(1, this.canvas.clientWidth)
    const h = Math.max(1, this.canvas.clientHeight)
    this.renderer.setDrawingBufferSize(w, h, Math.min(1.5, window.devicePixelRatio || 1))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  setReducedMotion(value: boolean): void { this.reducedMotion = value }
  setPlaying(value: boolean): void { this.playing = value }
  setDropHover(active: boolean): void { this.hover = active }
  setAudioEnergy(energy: number): void { this.energy = clamp(energy, 0, 1) }

  setPointer(nx: number, ny: number): void {
    this.pointerX = clamp(nx, -1, 1)
    this.pointerY = clamp(ny, -1, 1)
  }

  /** `trackIndex` < 0 marks a local file */
  loadDisc(trackIndex: number, labelTitle: string, accentHex: string, ringHex: string = C.gold): void {
    const next: DiscArt = { index: trackIndex, title: labelTitle, accent: accentHex, ring: ringHex }
    const latest = this.swap?.next ?? this.art
    if (latest && latest.index === next.index && latest.title === next.title) return
    if (!this.art || this.reducedMotion) {
      this.swap = null
      this.press(next)
      this.disc.position.set(0, DISC_Y, 0)
      this.disc.rotation.z = 0
      return
    }
    // still lifting: only the pressing changes
    if (this.swap?.next) this.swap.next = next
    else this.swap = { t: 0, from: this.disc.position.y, next }
  }

  private press(art: DiscArt): void {
    this.art = art
    drawDisc(this.discCanvas, art)
    this.discMap.needsUpdate = true
  }

  private animateSwap(dt: number): void {
    const swap = this.swap
    if (!swap) return
    swap.t = Math.min(1, swap.t + dt / SWAP_S)
    const top = DISC_Y + LIFT_HEIGHT
    if (swap.t < LIFT_END) {
      const u = swap.t / LIFT_END
      this.disc.position.y = lerp(swap.from, top, u * u * (3 - 2 * u))
      this.disc.rotation.z = 0.16 * u
      return
    }
    if (swap.next) {
      this.press(swap.next)
      swap.next = null
    }
    const u = (swap.t - LIFT_END) / (1 - LIFT_END)
    const fall = Math.min(1, u / 0.7)
    const settle = u > 0.7 ? Math.sin(((u - 0.7) / 0.3) * Math.PI) * 0.05 * (1 - u) * 3 : 0
    this.disc.position.y = DISC_Y + LIFT_HEIGHT * Math.pow(1 - fall, 3) + settle
    this.disc.rotation.z = 0.16 * Math.pow(1 - fall, 2)
    if (swap.t >= 1) {
      this.disc.position.y = DISC_Y
      this.disc.rotation.z = 0
      this.swap = null
    }
  }

  /** driven by the master ticker; `time` in seconds */
  update(time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000
    const still = this.reducedMotion
    const spinning = this.playing && !this.swap && !still

    this.speed = still ? 0 : damp(this.speed, spinning ? SPIN : 0, spinning ? 2.6 : 1.8, dt)
    this.platter.rotation.y -= this.speed * dt
    this.disc.rotation.y = this.platter.rotation.y
    this.animateSwap(dt)

    this.hoverAmount = still ? Number(this.hover) : damp(this.hoverAmount, Number(this.hover), 12, dt)
    const onDisc = this.playing && !this.swap && !this.hover
    const yaw = onDisc ? ARM_PLAYING : ARM_PARKED
    this.arm.rotation.y = still ? yaw : damp(this.arm.rotation.y, yaw, 4.2, dt)
    const travelling = Math.abs(this.arm.rotation.y - yaw) > 0.035
    const pitch = this.hover ? degToRad(-10) : travelling || this.swap ? degToRad(-4.5) : 0
    this.armLift.rotation.x = still ? pitch : damp(this.armLift.rotation.x, pitch, 9, dt)

    const energy = still || !this.playing ? 0 : this.energy
    this.energyRing.opacity = (this.playing ? 0.3 : 0.1) + energy * 0.7
    this.led.material.opacity = this.playing ? 0.75 + energy * 0.25 : 0.4
    this.led.scale.setScalar(1 + energy * 0.7)
    this.dropRing.opacity = this.hoverAmount * (still ? 1 : 0.85 + Math.sin(time * 6) * 0.15)

    this.tiltX = still ? 0 : damp(this.tiltX, this.pointerX, 3, dt)
    this.tiltY = still ? 0 : damp(this.tiltY, this.pointerY, 3, dt)
    const azimuth = degToRad(this.tiltX * 7)
    const elevation = degToRad(49 - this.tiltY * 4)
    const halfFov = Math.tan(degToRad(this.camera.fov / 2))
    const distance = Math.max(1.6, 2.45 / this.camera.aspect) / halfFov
    this.camera.position
      .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .multiplyScalar(distance)
      .add(this.target)
    this.camera.lookAt(this.target)
    this.renderer.render(this.world, this.camera)
  }

  /** true when the client point is over the platter */
  hitPlatter(clientX: number, clientY: number): boolean {
    const box = this.canvas.getBoundingClientRect()
    if (!box.width || !box.height) return false
    this.ndc.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2)
    this.raycaster.setFromCamera(this.ndc, this.camera)
    this.hits.length = 0
    return this.raycaster.intersectObjects(this.hitTargets, true, this.hits).length > 0
  }

  dispose(): void {
    this.stopTheme()
    const materials = new Set<Material>()
    this.world.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.geometry.dispose()
      if (object instanceof InstancedMesh) object.dispose()
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    })
    for (const material of materials) material.dispose()
    this.discMap.dispose()
    this.world.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
