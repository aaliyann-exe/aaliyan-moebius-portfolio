import {
  AmbientLight, CanvasTexture, DirectionalLight, HemisphereLight, LinearFilter, MathUtils, Mesh,
  PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
  type Material, type Texture, type WebGLRenderTarget,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { PROFILE } from '@/data/portfolio'
import { makeThinkPad, screenHeight, screenWidth } from './ThinkPadT16Model'
import { FIRE_SURFACE, ICE_SURFACE, isIceTheme, observeIceTheme } from './theme'

const { degToRad, lerp, smoothstep } = MathUtils

const PREVIEW = { fire: '/projects/this-site-fire.webp', ice: '/projects/this-site-ice.webp' }

/** Weak / touch GPUs: smaller terminal texture, no MSAA, lower DPR cap. */
export function isWeakGpu(): boolean {
  try {
    return matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
  } catch { return false }
}
const WEAK = isWeakGpu()
const TEX_W = WEAK ? 960 : 1280
const TEX_H = WEAK ? 600 : 800
const TEX_SCALE = TEX_W / 1280
const REDRAW_GAP = 1 / 18

const PROMPT = 'aaliyan@t16:~$ '
const WRAP = 68
export type TerminalEffect = 'hire' | 'loop' | null

function heroDisplay() {
  const canvas = document.createElement('canvas')
  canvas.width = TEX_W
  canvas.height = TEX_H
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(TEX_SCALE, TEX_SCALE) // draw in 1280x800 logical units
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.minFilter = LinearFilter
  map.generateMipmaps = false
  let preview: HTMLImageElement | null = null
  let previewFor = ''
  let dirty = true
  let alive = true
  let lastFrame = -Infinity
  let lastPhase = -1
  let typed = ''
  let log: string[] = []
  let live = false
  // Visible part of the canvas once the panel covers the viewport.
  const view = { x: 0, y: 0, w: 1280, h: 800 }
  function loadPreview(ice: boolean) {
    const want = ice ? PREVIEW.ice : PREVIEW.fire
    if (want === previewFor) return
    previewFor = want
    preview = null
    dirty = true
    const shot = new Image()
    shot.decoding = 'async'
    shot.onload = () => {
      if (!alive || previewFor !== want) return
      preview = shot
      dirty = true
    }
    shot.src = want
  }

  function resizeView() {
    const hero = document.querySelector<HTMLElement>('[data-loop-clone] > :first-child')
    const frame = hero?.getBoundingClientRect()
    const fw = frame?.width || innerWidth, fh = frame?.height || innerHeight
    const scale = Math.min(1280 / fw, 800 / fh)
    view.w = fw * scale
    view.h = fh * scale
    view.x = (1280 - view.w) / 2
    view.y = (800 - view.h) / 2
    dirty = false
  }

  function drawPreview() {
    if (!preview) return
    const scale = Math.max(1280 / preview.naturalWidth, 800 / preview.naturalHeight)
    const w = preview.naturalWidth * scale, h = preview.naturalHeight * scale
    ctx.globalAlpha = 1
    ctx.drawImage(preview, (1280 - w) / 2, (800 - h) / 2, w, h)
  }

  // Mini-OS window, bottom left: scrollback above a live prompt.
  function drawTerminal(time: number) {
    const w = Math.min(760, view.w - 80), h = log.length ? 204 : 72
    const x = view.x + 56, y = view.y + view.h - h - 14
    ctx.fillStyle = live || typed || log.length ? '#08080a' : '#08080ab8'
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = live ? '#ff6a45' : '#f3f1ec24'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    ctx.font = '17px ui-monospace, "Cascadia Mono", Consolas, monospace'
    ctx.textBaseline = 'alphabetic'
    const inner = w - 28
    const columns = Math.max(8, Math.floor(inner / ctx.measureText('0').width))
    const start = Math.max(0, log.length - 6)
    for (let i = 0; i < Math.max(1, log.length - start); i++) {
      const row = log[start + i] ?? (live ? "KEYBOARD LIVE \u00b7 TYPE 'help'" : "click the deck or just type \u00b7 'help'")
      ctx.fillStyle = row.startsWith(PROMPT) ? '#9a989e' : log.length ? '#f3f1ec' : '#e5c07b'
      ctx.fillText(row, x + 14, y + (log.length ? 30 : 27) + i * 24, inner)
    }
    const line = y + h - (log.length ? 18 : 16)
    ctx.fillStyle = '#ff6a45'
    ctx.fillText(PROMPT, x + 14, line)
    const at = x + 14 + ctx.measureText(PROMPT).width
    const shown = typed.slice(-Math.max(1, columns - PROMPT.length - 1))
    ctx.fillStyle = '#f3f1ec'
    ctx.fillText(shown, at, line)
    if (Math.floor(time * 2) % 2 === 0) ctx.fillRect(at + ctx.measureText(shown).width + 2, line - 15, 9, 19)
  }

  function tick(time: number, visible: boolean) {
    const phase = Math.floor(time * 2) % 2 // cursor blink
    const forced = lastFrame === -Infinity
    if (!dirty && !forced && (!visible || phase === lastPhase || (time >= lastFrame && time - lastFrame < REDRAW_GAP))) return
    lastFrame = time
    lastPhase = phase
    if (dirty) resizeView()
    if (preview) drawPreview()
    else {
      ctx.fillStyle = previewFor === PREVIEW.ice ? '#f4f8fc' : '#08070d'
      ctx.fillRect(0, 0, 1280, 800)
    }
    drawTerminal(time)
    ctx.textBaseline = 'alphabetic'
    map.needsUpdate = true
  }

  function print(line: string) {
    // wrap to the terminal width so long answers stay readable
    let row = ''
    for (const word of line.split(' ')) {
      const next = row ? `${row} ${word}` : word
      if (row && next.length > WRAP) { log.push(row); row = word } else row = next
    }
    log.push(row)
  }

  function run(): TerminalEffect {
    const said = typed.trim()
    log.push(`${PROMPT}${typed}`)
    typed = ''
    const command = said.toLowerCase()
    let effect: TerminalEffect = null
    if (command === 'clear') log = []
    else if (command === 'help') print('whoami \u00b7 work \u00b7 stack \u00b7 hire \u00b7 clear \u00b7 loop')
    else if (command === 'whoami') print('Aaliyan Amjad \u2014 Software Engineer @ Sideline Tech \u00b7 BS CS @ Air Univ.')
    else if (command === 'work') print('Roadmap \u00b7 Zeen Crochet \u00b7 Alluring Rugs \u00b7 Ruggedyann \u00b7 World Life \u00b7 This Site')
    else if (command === 'stack') print('Vue 3 \u00b7 TypeScript \u00b7 Three.js \u00b7 GLSL \u00b7 Tailwind v4 \u00b7 Python')
    else if (command === 'hire') { print(PROFILE.email); effect = 'hire' }
    else if (command === 'loop') { print('warping to Act I\u2026'); effect = 'loop' }
    else if (command) print(`cmd not found: ${said} (try 'help')`)
    log = log.slice(-6)
    return effect
  }

  function type(label: string): TerminalEffect {
    let effect: TerminalEffect = null
    if (label === 'Back') typed = typed.slice(0, -1)
    else if (label === 'Esc') typed = ''
    else if (label === 'Enter' || label === 'Ent') effect = run()
    else if (label === 'Space') { if (typed) typed += ' ' }
    else if (label.length === 1 && !'\u2756\u2191\u2193\u2190\u2192'.includes(label)) typed += label === '\u2019' ? "'" : label.toLowerCase()
    typed = typed.slice(-64)
    lastFrame = -Infinity
    return effect
  }

  /** Appends to the last line once the clipboard write settles. */
  function note(suffix: string) {
    if (log.length) log[log.length - 1] += ` ${suffix}`
    lastFrame = -Infinity
  }

  function focus(on: boolean) {
    if (live === on) return
    live = on
    lastFrame = -Infinity
  }

  loadPreview(isIceTheme())
  tick(0, true)
  return {
    map, tick, type, note, focus, setTheme: loadPreview,
    get empty() { return !typed },
    resize() { dirty = true },
    dispose() { alive = false; preview = null; map.dispose() },
  }
}

const nextTask = () => new Promise<void>((resolve) => { setTimeout(resolve) })

export class ThinkPadT16Scene {
  private readonly world = new Scene()
  private readonly camera = new PerspectiveCamera(33, 1, 0.04, 80)
  private readonly renderer: WebGLRenderer
  private readonly stopTheme: () => void
  private env: WebGLRenderTarget | null = null
  private ice = false
  private readonly artwork: ReturnType<typeof heroDisplay>
  private readonly model: ReturnType<typeof makeThinkPad>
  private readonly center = new Vector3()
  private readonly normal = new Vector3()
  private readonly eye = new Vector3()
  private readonly front = new Vector3()
  private readonly target = new Vector3()
  private tiltX = 0
  private tiltY = 0
  private readonly ray = new Raycaster()
  private readonly ndc = new Vector2()
  private typable = false
  private opened = 0
  private ready = false
  private disposed = false
  private readonly tip = new Vector3()
  /** Per-sticker hover springs: h is 0 (rest) .. 1 (lifted); the target is 1 while hovered. */
  private readonly lift: { h: number, v: number, goal: number }[] = []
  private frierenAt = -1
  /** TrackPoint in canvas px, plus lid travel 0..1; refreshed by render(). */
  readonly nub = { x: 0, y: 0, visible: false }
  private viewW = 1
  private viewH = 1

  constructor(private readonly canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: !WEAK })
    // reading shader logs back stalls the GPU; keep it for development
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.artwork = heroDisplay()
    this.model = makeThinkPad(this.artwork.map)
    const ambient = new AmbientLight(0xffefe2, 0.7)
    const sky = new HemisphereLight(0xfff2e6, 0x1c1b24, 0.45)
    this.world.add(this.model.base, ambient, sky)
    const key = new DirectionalLight(0xffeee2, 1.45)
    key.position.set(-3, 6, 4)
    const rim = new DirectionalLight(0xe1e7f4, 1.1)
    rim.position.set(3, 4, -4)
    const edge = new PointLight(0xff6a45, 5, 12)
    edge.position.set(-4, 1.4, -2)
    this.world.add(key, rim, edge)
    this.frierenAt = this.model.stickers.findIndex(m => m.userData.stickerId === 'frieren')
    this.model.stickers.forEach(() => this.lift.push({ h: 0, v: 0, goal: 0 }))
    this.resize()
    this.stopTheme = observeIceTheme(ice => {
      this.ice = ice
      this.renderer.setClearColor(ice ? ICE_SURFACE : FIRE_SURFACE, 0)
      // Ice: less flat fill, harder key and a cool back rim so the silver edges catch light.
      ambient.color.setHex(ice ? 0xe1f0ff : 0xffefe2)
      ambient.intensity = ice ? 0.45 : 0.7
      sky.color.setHex(ice ? 0xf4f8fc : 0xfff2e6)
      sky.groundColor.setHex(ice ? 0x3a4b5e : 0x1c1b24)
      sky.intensity = ice ? 0.35 : 0.45
      key.color.setHex(ice ? 0xf6fbff : 0xffeee2)
      key.intensity = ice ? 1.7 : 1.45
      rim.color.setHex(ice ? 0xd6e6ff : 0xe1e7f4)
      rim.intensity = ice ? 2.2 : 1.1
      edge.color.setHex(ice ? 0x59bfff : 0xff6a45)
      this.model.setIce(ice)
      this.artwork.setTheme(ice)
    })
  }

  /** Finishes the heavy setup in separate tasks; render() draws nothing until it is done. */
  async prepare() {
    await nextTask()
    if (this.disposed) return
    // Neutral studio probe for the Ice silver finishes (weighted to zero in Fire).
    const pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.env = pmrem.fromScene(room, 0.04)
    room.dispose()
    pmrem.dispose()
    this.model.setEnvironment(this.env.texture)
    await nextTask()
    if (this.disposed) return
    await this.renderer.compileAsync(this.world, this.camera)
    await nextTask()
    if (this.disposed) return
    this.ready = true
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight)
    this.viewW = w
    this.viewH = h
    this.renderer.setDrawingBufferSize(w, h, Math.min(WEAK ? 1.25 : 1.5, devicePixelRatio || 1))
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.artwork.resize()
  }

  /** True while the deck is open enough, and still in frame, to be used. */
  get interactive() { return this.typable }

  /** 0..1 lid travel on the last render. */
  get openProgress() { return this.opened }

  get promptEmpty() { return this.artwork.empty }

  /** Key under the pointer (canvas NDC), or null. */
  pick(x: number, y: number): number | null {
    if (!this.typable) return null
    this.ray.setFromCamera(this.ndc.set(x, y), this.camera)
    return this.model.keys.hit(this.ray, this.model.lid)
  }

  /** Sticker index under the pointer (canvas NDC), or -1. Lid geometry in front of a sticker hides it. */
  stickerAt(x: number, y: number): number {
    this.ray.setFromCamera(this.ndc.set(x, y), this.camera)
    const found = this.ray.intersectObject(this.model.lid, true)[0]
    return found ? this.model.stickers.indexOf(found.object as Mesh) : -1
  }

  /** Lifts the sticker at `index` (or none for -1); the rest spring home. */
  hoverSticker(index: number) {
    this.lift.forEach((s, i) => { s.goal = i === index ? 1 : 0 })
  }

  hover(key: number | null): string {
    this.model.keys.hover(key)
    return key === null ? '' : this.model.keys.label(key)
  }

  press(key: number, hold = false): { label: string, effect: TerminalEffect } {
    const label = this.model.keys.label(key)
    this.model.keys.press(key, hold)
    return { label, effect: this.artwork.type(label) }
  }

  /** Cap indices for a legend; a legend can appear twice (Shift, digits). */
  keysFor(legend: string): number[] { return this.model.keys.find(legend) }

  release(key: number) { this.model.keys.release(key) }

  releaseAll() { this.model.keys.releaseAll() }

  focusTerminal(on: boolean) { this.artwork.focus(on) }

  note(suffix: string) { this.artwork.note(suffix) }

  /** `charge` 0..1 lights the TrackPoint as the conduit pulse lands. */
  ignite(charge: number) { this.model.nubGlow.emissiveIntensity = 0.25 + charge * 2.2 }

  render(progress: number, time: number, dt: number, nx: number, ny: number) {
    const opening = smoothstep(progress, 0, 0.32)
    const orbit = smoothstep(progress, 0.32, 0.68)
    const zoom = smoothstep(progress, 0.68, 0.96)
    const { base, lid, display, backlight, screen } = this.model
    lid.rotation.x = degToRad(90 - lerp(4, 108, opening))
    base.position.set(lerp(-0.52, 0, opening), lerp(-0.65, 0, opening), 0)
    base.updateMatrixWorld(true)
    display.color.setScalar(lerp(0.008, 1, opening))
    // crisp white spill needs more drive to read against the brighter Ice deck
    backlight.emissiveIntensity = opening * (this.ice ? 0.85 : 0.48)
    this.artwork.tick(time, opening > 0.02)
    this.opened = opening
    this.typable = opening > 0.25 && zoom < 0.6
    this.model.keys.update(dt)
    this.updateStickers(dt)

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
    this.camera.updateMatrixWorld()
    this.model.tip.getWorldPosition(this.tip).project(this.camera)
    this.nub.x = (this.tip.x + 1) / 2 * this.viewW
    this.nub.y = (1 - this.tip.y) / 2 * this.viewH
    this.nub.visible = this.tip.z > -1 && this.tip.z < 1
    if (this.ready) this.renderer.render(this.world, this.camera)
  }

  private updateStickers(dtMs: number) {
    const step = Math.min(dtMs, 48) / 1000
    this.model.stickers.forEach((mesh, i) => {
      const s = this.lift[i]
      if (!s || (s.goal === s.h && s.v === 0)) return
      // slightly under-damped spring, integrated in three sub-steps
      for (let n = 0; n < 3; n++) {
        s.v += (240 * (s.goal - s.h) - 24 * s.v) * step / 3
        s.h += s.v * step / 3
      }
      if (Math.abs(s.goal - s.h) < 0.0005 && Math.abs(s.v) < 0.005) { s.h = s.goal; s.v = 0 }
      const { restPosition, restScale, hoverScale } = mesh.userData
      // the lid's outward face is local -Z
      mesh.position.copy(restPosition).z -= 0.085 * s.h
      mesh.scale.copy(restScale).multiplyScalar(1 + (hoverScale ?? 0.14) * s.h)
      if (i === this.frierenAt) this.model.setFrierenLook(Math.min(1, Math.max(0, s.h)))
    })
  }

  dispose() {
    this.disposed = true
    this.stopTheme()
    this.model.disposeStickers()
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
    this.env?.dispose()
    this.world.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
