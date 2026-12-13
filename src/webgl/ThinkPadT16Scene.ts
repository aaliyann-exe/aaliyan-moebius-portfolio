import {
  AmbientLight, CanvasTexture, DirectionalLight, LinearFilter, MathUtils, Mesh,
  PerspectiveCamera, PointLight, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
  type Material, type Texture,
} from 'three'
import { PORTRAITS, PROFILE } from '@/data/portfolio'
import { makeThinkPad, screenHeight, screenWidth } from './ThinkPadT16Model'

const { degToRad, lerp, smoothstep } = MathUtils

function heroDisplay() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 800
  const artwork = canvas.cloneNode() as HTMLCanvasElement
  const ctx = canvas.getContext('2d', { alpha: false })!
  const ink = artwork.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.minFilter = LinearFilter
  map.generateMipmaps = false
  const portrait = new Image()
  let dirty = true
  let alive = true
  let lastFrame = -Infinity
  const font = getComputedStyle(document.documentElement).getPropertyValue('--ds-font-display').trim() || 'Georgia, serif'
  portrait.onload = () => { dirty = true }
  portrait.src = PORTRAITS.standing.webp
  void document.fonts.ready.then(() => { if (alive) dirty = true })

  function drawArtwork() {
    ink.clearRect(0, 0, 1280, 800)
    const hero = document.querySelector<HTMLElement>('[data-loop-clone] > :first-child')
    const frame = hero?.getBoundingClientRect()
    const scale = frame?.width && frame.height ? Math.min(1280/frame.width, 800/frame.height) : 1
    const dx = (1280 - (frame?.width ?? 1280)*scale)/2
    const dy = (800 - (frame?.height ?? 800)*scale)/2
    const left = (x: number) => dx + (x - (frame?.left ?? 0))*scale
    const top = (y: number) => dy + (y - (frame?.top ?? 0))*scale
    const glow = ink.createRadialGradient(923, 445, 12, 923, 445, 340)
    glow.addColorStop(0, '#ff6a4521')
    glow.addColorStop(1, '#e5c07b00')
    ink.fillStyle = glow
    ink.fillRect(572, 96, 700, 704)
    if (portrait.complete && portrait.naturalWidth) {
      const box = hero?.querySelector('picture img')?.getBoundingClientRect()
      const ratio = portrait.naturalWidth / portrait.naturalHeight
      const height = box ? Math.min(box.height, box.width / ratio) * scale : 702
      const width = height * ratio
      ink.drawImage(portrait, (box ? left(box.left + box.width/2) : 960) - width/2,
        (box ? top(box.bottom) : 800) - height, width, height)
    }
    ink.fillStyle = '#f3f1ec'
    // Measure the live opening once per layout/font change, including each wrapped word.
    const titleWords = hero?.querySelectorAll<HTMLElement>('.glyph-word')
    if (titleWords?.length) {
      for (const word of titleWords) {
        const box = word.getBoundingClientRect(), style = getComputedStyle(word)
        const size = parseFloat(style.fontSize)*scale
        const label = word.textContent?.trim().toUpperCase() ?? ''
        ink.font = `${style.fontWeight} ${size}px ${style.fontFamily}`
        ink.letterSpacing = `${(parseFloat(style.letterSpacing) || 0)*scale}px`
        ink.fillText(label, left(box.left), top(box.top + box.height/2) + size*0.34, box.width*scale)
      }
    } else {
      ink.font = `420 132px ${font}`
      PROFILE.fullName.toUpperCase().split(' ').forEach((word, i) => ink.fillText(word, 68, 202+i*134))
    }
    ink.letterSpacing = '0px'
    const copy = [PROFILE.headline, PROFILE.standing, PROFILE.role]
    const lines = hero ? Array.from(hero.querySelectorAll('p')) : []
    copy.forEach((line, i) => {
      const el = lines.find(item => item.textContent?.trim() === line)
      const box = el?.getBoundingClientRect(), style = el && getComputedStyle(el)
      const size = style ? parseFloat(style.fontSize)*scale : i ? 15 : 26
      ink.font = `${size}px ${style?.fontFamily ?? (i ? 'sans-serif' : font)}`
      ink.fillStyle = style?.color ?? '#f3f1ec'
      ink.fillText(line, box ? left(box.left) : 70, box ? top(box.top+box.height/2)+size*0.34 : 709+i*29)
    })
    ink.fillStyle = '#57504a'
    ink.fillRect(68, 54, 1144, 1)
    dirty = false
  }
  function tick(time: number) {
    if (!dirty && time >= lastFrame && time - lastFrame < 1/15) return
    lastFrame = time
    if (dirty) drawArtwork()
    ctx.fillStyle = '#08080a'
    ctx.fillRect(0, 0, 1280, 800)
    for (let i = 0; i < 164; i++) {
      const angle = i * 2.39996 + time * 0.012
      const radius = 64 + (i * 93 % 350)
      const x = 849 + Math.cos(angle) * radius * 1.68
      const y = 414 + Math.sin(angle) * radius * 0.64 + (x-849)*0.16
      ctx.fillStyle = i % 3 ? '#ff6a4547' : '#e5c07b75'
      ctx.fillRect(x, y, i % 5 ? 1.5 : 2.5, 1.5)
    }
    ctx.drawImage(artwork, 0, 0)
    map.needsUpdate = true
  }
  tick(0)
  return { map, tick, resize() { dirty = true }, dispose() { alive = false; portrait.onload = null; map.dispose() } }
}

export class ThinkPadT16Scene {
  private readonly world = new Scene()
  private readonly camera = new PerspectiveCamera(33, 1, 0.04, 80)
  private readonly renderer: WebGLRenderer
  private readonly artwork: ReturnType<typeof heroDisplay>
  private readonly model: ReturnType<typeof makeThinkPad>
  private readonly center = new Vector3()
  private readonly normal = new Vector3()
  private readonly eye = new Vector3()
  private readonly front = new Vector3()
  private readonly target = new Vector3()
  private tiltX = 0
  private tiltY = 0

  constructor(private readonly canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    this.renderer.setClearColor(0x08080a, 0)
    this.artwork = heroDisplay()
    this.model = makeThinkPad(this.artwork.map)
    this.world.add(this.model.base, new AmbientLight(0xffefe2, 0.92))
    const key = new DirectionalLight(0xffeee2, 2.1)
    key.position.set(-3, 6, 4)
    const rim = new DirectionalLight(0xe1e7f4, 2.6)
    rim.position.set(3, 4, -4)
    const edge = new PointLight(0xff6a45, 15, 12)
    edge.position.set(-4, 1.4, -2)
    this.world.add(key, rim, edge)
    this.resize()
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight)
    this.renderer.setDrawingBufferSize(w, h, Math.min(2, devicePixelRatio || 1))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.artwork.resize()
  }

  render(progress: number, time: number, dt: number, nx: number, ny: number) {
    const opening = smoothstep(progress, 0, 0.32)
    const orbit = smoothstep(progress, 0.32, 0.68)
    const zoom = smoothstep(progress, 0.68, 0.96)
    const { base, lid, display, backlight, screen } = this.model
    lid.rotation.x = degToRad(90 - lerp(4, 108, opening))
    base.position.set(lerp(-0.52, 0, opening), lerp(-0.65, 0, opening), 0)
    base.updateMatrixWorld(true)
    display.color.setScalar(lerp(0.008, 1, opening))
    backlight.emissiveIntensity = opening * 0.48
    this.artwork.tick(time)

    const damp = 1 - Math.exp(-Math.min(dt, 100) * 0.009)
    this.tiltX = lerp(this.tiltX, nx, damp)
    this.tiltY = lerp(this.tiltY, ny, damp)
    const parallax = Math.sin(Math.PI * orbit)
    const yaw = degToRad(lerp(-32, 0, orbit) + 6 * this.tiltX * parallax)
    const pitch = degToRad(lerp(27, 18, orbit) + 6 * this.tiltY * parallax)
    const halfFov = Math.tan(degToRad(this.camera.fov / 2))
    const distance = Math.max(7.4, 9.1 / this.camera.aspect) / (2 * halfFov)
    screen.getWorldPosition(this.center)
    screen.getWorldDirection(this.normal)
    this.target.set(0, lerp(0.35, 1.35, opening), -0.45).lerp(this.center, orbit)
    this.eye.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(distance).add(this.target)
    // Cover both viewport dimensions with the panel, including ultrawide and portrait windows.
    const fill = Math.min(screenHeight, screenWidth / this.camera.aspect) / (2 * halfFov)
    this.front.copy(this.normal).multiplyScalar(fill * 0.998).add(this.center)
    this.camera.position.copy(this.eye).lerp(this.front, zoom)
    this.camera.lookAt(this.target)
    this.renderer.render(this.world, this.camera)
  }

  dispose() {
    const materials = new Set<Material>()
    const maps = new Set<Texture>()
    this.world.traverse(object => {
      if (!(object instanceof Mesh)) return
      object.geometry.dispose()
      if ('dispose' in object && typeof object.dispose === 'function') object.dispose()
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) materials.add(mat)
    })
    for (const mat of materials) {
      const map = (mat as Material & { map?: Texture }).map
      if (map && map !== this.artwork.map) maps.add(map)
      mat.dispose()
    }
    for (const map of maps) map.dispose()
    this.artwork.dispose()
    this.world.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
