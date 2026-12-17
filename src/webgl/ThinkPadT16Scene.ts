import {
  AmbientLight, CanvasTexture, DirectionalLight, HemisphereLight, LinearFilter, MathUtils, Mesh,
  PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
  type Material, type Texture, type WebGLRenderTarget,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ACTS, PORTRAITS, PROFILE } from '@/data/portfolio'
import { makeThinkPad, screenHeight, screenWidth } from './ThinkPadT16Model'
import { FIRE_SURFACE, ICE_SURFACE, observeIceTheme } from './theme'

const { degToRad, lerp, smoothstep } = MathUtils

const TAU = Math.PI * 2
const pkt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit' })

function sprite(rgb: string) {
  const dot = document.createElement('canvas')
  dot.width = dot.height = 24
  const ink = dot.getContext('2d')!
  const fade = ink.createRadialGradient(12, 12, 0, 12, 12, 12)
  fade.addColorStop(0, `rgba(${rgb},1)`)
  fade.addColorStop(0.22, `rgba(${rgb},0.8)`)
  fade.addColorStop(1, `rgba(${rgb},0)`)
  ink.fillStyle = fade
  ink.fillRect(0, 0, 24, 24)
  return dot
}

// Deterministic hash in 0..1, so the nebula is identical on every visit.
const noise = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

// Screenshot shown on the panel until the camera dives in and the live hero mirror takes over.
const PREVIEW = { fire: '/projects/this-site-fire.webp', ice: '/projects/this-site-ice.webp', fallback: '/projects/this-site.webp' }

const PROMPT = 'aaliyan@t16:~$ '
const WRAP = 68
export type TerminalEffect = 'hire' | 'loop' | null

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
  let preview: HTMLImageElement | null = null
  let previewFor = ''
  let mix = 1
  const torso = document.createElement('canvas')
  const gold = sprite('229,192,123'), vermilion = sprite('255,106,69')
  const stars = Array.from({ length: 620 }, (_, i) => ({
    radius: 0.06 + Math.pow(noise(i + 1), 0.7), angle: noise(i + 2.3) * TAU,
    lift: (noise(i + 4.7) - 0.5) * 90, size: i % 23 ? 2.5 + noise(i + 7.1) * 5 : 13,
    speed: 0.012 + noise(i + 9.9) * 0.03, alpha: 0.2 + noise(i + 11.3) * 0.6,
  }))
  const widths = new Float32Array(ACTS.length)
  let navFont = ''
  let navWidth = 0
  let clockSecond = -1
  let clockLabel = ''
  let dirty = true
  let alive = true
  let lastFrame = -Infinity
  let typed = ''
  let log: string[] = []
  let live = false
  // Visible part of the canvas once the panel covers the viewport.
  const view = { x: 0, y: 0, w: 1280, h: 800 }
  const rootStyle = getComputedStyle(document.documentElement)
  const font = rootStyle.getPropertyValue('--ds-font-display').trim() || 'Georgia, serif'
  portrait.onload = () => {
    // Upper torso only, dissolving into the void at the bottom edge.
    const crop = portrait.naturalHeight * 0.52
    torso.width = 600
    torso.height = Math.round(600 * crop / portrait.naturalWidth)
    const pen = torso.getContext('2d')!
    pen.drawImage(portrait, 0, 0, portrait.naturalWidth, crop, 0, 0, torso.width, torso.height)
    pen.globalCompositeOperation = 'destination-in'
    const fade = pen.createLinearGradient(0, 0, 0, torso.height)
    fade.addColorStop(0.62, '#000')
    fade.addColorStop(1, '#0000')
    pen.fillStyle = fade
    pen.fillRect(0, 0, torso.width, torso.height)
    dirty = true
  }
  portrait.src = PORTRAITS.standing.webp

  /** Themed site screenshot; a failed theme shot falls back to the shared one, then to the mirror alone. */
  function loadPreview(ice: boolean) {
    const want = ice ? PREVIEW.ice : PREVIEW.fire
    if (want === previewFor) return
    previewFor = want
    const attempt = (url: string, next?: string) => {
      const shot = new Image()
      shot.decoding = 'async'
      shot.onload = () => {
        if (!alive || previewFor !== want) return
        preview = shot
        lastFrame = -Infinity
      }
      shot.onerror = () => {
        if (!alive || previewFor !== want) return
        if (next) attempt(next)
        else { preview = null; lastFrame = -Infinity }
      }
      shot.src = url
    }
    attempt(want, PREVIEW.fallback)
  }
  void document.fonts.ready.then(() => { if (alive) dirty = true })

  function drawArtwork() {
    ink.clearRect(0, 0, 1280, 800)
    const hero = document.querySelector<HTMLElement>('[data-loop-clone] > :first-child')
    const frame = hero?.getBoundingClientRect()
    const fw = frame?.width || innerWidth, fh = frame?.height || innerHeight
    const scale = Math.min(1280 / fw, 800 / fh)
    view.w = fw * scale
    view.h = fh * scale
    view.x = (1280 - view.w) / 2
    view.y = (800 - view.h) / 2
    const left = (x: number) => view.x + (x - (frame?.left ?? 0)) * scale
    const top = (y: number) => view.y + (y - (frame?.top ?? 0)) * scale

    const figureX = view.x + view.w * (view.w > 700 ? 0.76 : 0.72)
    const glow = ink.createRadialGradient(figureX, view.y + view.h * 0.55, 12, figureX, view.y + view.h * 0.55, 360)
    glow.addColorStop(0, '#ff6a4533')
    glow.addColorStop(0.55, '#e5c07b10')
    glow.addColorStop(1, '#e5c07b00')
    ink.fillStyle = glow
    ink.fillRect(0, 0, 1280, 800)
    if (torso.width && portrait.complete && portrait.naturalWidth) {
      const height = view.h * 0.86
      const width = height * torso.width / torso.height
      ink.shadowColor = '#ff6a4566'
      ink.shadowBlur = 24
      ink.drawImage(torso, figureX - width / 2, view.y + view.h - height, width, height)
      ink.shadowBlur = 0
    }

    ink.fillStyle = '#f3f1ec'
    // Measure the live opening once per layout/font change, including each wrapped word.
    const titleWords = hero?.querySelectorAll<HTMLElement>('.glyph-word')
    if (titleWords?.length) {
      for (const word of titleWords) {
        const box = word.getBoundingClientRect(), style = getComputedStyle(word)
        const size = parseFloat(style.fontSize) * scale
        ink.font = `${style.fontWeight} ${size}px ${style.fontFamily}`
        ink.letterSpacing = `${(parseFloat(style.letterSpacing) || 0) * scale}px`
        ink.fillText(word.textContent?.trim().toUpperCase() ?? '', left(box.left), top(box.top + box.height / 2) + size * 0.34, box.width * scale)
      }
    } else {
      ink.font = `420 132px ${font}`
      PROFILE.fullName.toUpperCase().split(' ').forEach((word, i) => ink.fillText(word, view.x + 80, view.y + 202 + i * 128))
    }
    ink.letterSpacing = '0px'

    const paragraphs = hero ? Array.from(hero.querySelectorAll('p')) : []
    let barTop = Infinity, barBottom = -Infinity, barLeft = 0
    ;[PROFILE.headline, PROFILE.standing, PROFILE.role].forEach((line, i) => {
      const el = paragraphs.find(item => item.textContent?.trim() === line)
      const box = el?.getBoundingClientRect(), style = el && getComputedStyle(el)
      const size = style ? parseFloat(style.fontSize) * scale : i ? 15 : 24
      const x = box ? left(box.left) : view.x + 80
      const y = box ? top(box.top) : view.y + view.h - 190 + i * 30
      const height = box ? box.height * scale : size * 1.4
      ink.font = `${size}px ${style?.fontFamily ?? (i ? 'sans-serif' : font)}`
      ink.fillStyle = style?.color ?? (i === 2 ? '#9a989e' : '#f3f1ec')
      // Wrap inside the measured box, as the DOM paragraph does.
      const limit = box ? box.width * scale + 1 : 480
      const leading = style ? (parseFloat(style.lineHeight) * scale || size * 1.45) : size * 1.45
      let row = '', baseline = y + leading / 2 + size * 0.34
      for (const word of line.split(' ')) {
        const next = row ? `${row} ${word}` : word
        if (row && ink.measureText(next).width > limit) {
          ink.fillText(row, x, baseline)
          row = word
          baseline += leading
        } else row = next
      }
      ink.fillText(row, x, baseline)
      barTop = Math.min(barTop, y)
      barBottom = Math.max(barBottom, y + height)
      barLeft = x - 14
    })
    ink.fillStyle = '#ff6a45'
    ink.fillRect(barLeft, barTop + 3, 2, barBottom - barTop - 6)

    const buttons = hero ? Array.from(hero.querySelectorAll<HTMLElement>('.cta')) : []
    const ctas = buttons.length ? buttons.map(el => {
      const box = el.getBoundingClientRect()
      return { text: el.textContent?.trim() ?? '', x: left(box.left), y: top(box.top), w: box.width * scale, h: box.height * scale }
    }) : [{ text: 'Explore Work', x: view.x + 470, y: view.y + view.h - 140, w: 140, h: 44 }]
    ctas.forEach((cta, i) => {
      ink.beginPath()
      ink.roundRect(cta.x, cta.y, cta.w, cta.h, 2)
      ink.fillStyle = i ? '#111115cc' : '#ff6a45'
      ink.fill()
      ink.fillStyle = i ? '#f3f1ec' : '#08080a'
      ink.font = `600 ${15 * scale}px ${getComputedStyle(document.body).fontFamily}`
      ink.textAlign = 'center'
      ink.fillText(cta.text, cta.x + cta.w / 2, cta.y + cta.h / 2 + 5 * scale)
      ink.textAlign = 'left'
    })
    navFont = `13px ${getComputedStyle(document.body).fontFamily}`
    ctx.font = navFont
    navWidth = -26
    for (let i = 0; i < ACTS.length; i++) {
      widths[i] = ctx.measureText(ACTS[i].label).width
      navWidth += widths[i] + 26
    }
    dirty = false
  }

  function drawStars(time: number) {
    const cx = view.x + view.w * 0.66, cy = view.y + view.h * 0.48
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i]
      const angle = star.angle + time * star.speed
      const x = cx + Math.cos(angle) * star.radius * view.w * 0.46
      const y = cy + Math.sin(angle) * star.radius * view.h * 0.34 + (x - cx) * 0.17 + star.lift
      ctx.globalAlpha = star.alpha * (0.8 + 0.2 * Math.sin(time * 1.4 + i))
      ctx.drawImage(i % 3 ? vermilion : gold, x - star.size / 2, y - star.size / 2, star.size, star.size)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawChrome(time: number) {
    // Signal spine with its travelling pulse.
    const spine = view.x + 30
    ctx.fillStyle = '#f3f1ec1f'
    ctx.fillRect(spine, view.y, 1, view.h)
    const pulse = view.y + 20 + (time * 46 % (view.h - 40))
    ctx.drawImage(vermilion, spine - 9, pulse - 9, 18, 18)

    const x = view.x + 56, y = view.y + 14, w = view.w - 80
    ctx.beginPath()
    ctx.roundRect(x, y, w, 46, 23)
    ctx.fillStyle = '#111115c7'
    ctx.fill()
    ctx.strokeStyle = '#f3f1ec24'
    ctx.stroke()
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#f3f1ec'
    ctx.font = `600 17px ${font}`
    ctx.fillText(PROFILE.shortName.toUpperCase(), x + 22, y + 24)
    ctx.textAlign = 'right'
    ctx.font = '13px ui-monospace, Consolas, monospace'
    ctx.fillStyle = '#9a989e'
    const now = Date.now()
    if (Math.floor(now / 1000) !== clockSecond) {
      clockSecond = Math.floor(now / 1000)
      clockLabel = `${pkt.format(now)} PKT`
    }
    ctx.fillText(clockLabel, x + w - 22, y + 24)
    ctx.textAlign = 'left'
    if (w > 760) {
      ctx.font = navFont
      let at = x + (w - navWidth) / 2
      for (let i = 0; i < ACTS.length; i++) {
        const act = ACTS[i]
        ctx.fillStyle = i ? '#9a989e' : '#f3f1ec'
        ctx.fillText(act.label, at, y + 24)
        if (!i) { ctx.fillStyle = '#ff6a45'; ctx.fillRect(at, y + 35, widths[i], 2) }
        at += widths[i] + 26
      }
    }
    ctx.textBaseline = 'alphabetic'
  }

  /** Cover-fits the site screenshot over the mirror while the camera is still outside the panel. */
  function drawPreview() {
    if (!preview || mix >= 1) return
    const scale = Math.max(1280 / preview.naturalWidth, 800 / preview.naturalHeight)
    const w = preview.naturalWidth * scale, h = preview.naturalHeight * scale
    ctx.globalAlpha = 1 - mix
    ctx.drawImage(preview, (1280 - w) / 2, (800 - h) / 2, w, h)
    ctx.globalAlpha = 1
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

  /**
   * `live` is false while the lid is shut: the panel is black, so nothing needs uploading.
   * `mirror` 0..1 fades from the site screenshot to the live hero mirror as the camera dives in.
   */
  function tick(time: number, live: boolean, mirror = 1) {
    const settled = Math.abs(mirror - mix) < 0.004
    if (!settled) mix = mirror
    if (!dirty && settled && (!live || (time >= lastFrame && time - lastFrame < 1 / 24))) return
    lastFrame = time
    if (dirty) drawArtwork()
    ctx.fillStyle = '#08080a'
    ctx.fillRect(0, 0, 1280, 800)
    if (!preview || mix > 0) {
      drawStars(time)
      ctx.drawImage(artwork, 0, 0)
      drawChrome(time)
    }
    drawPreview()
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
    else if (command === 'stack') print('Vue 3 \u00b7 TypeScript \u00b7 Three.js \u00b7 GLSL \u00b7 GSAP \u00b7 Tailwind v4 \u00b7 Python')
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

  tick(0, true)
  return {
    map, tick, type, note, focus, setTheme: loadPreview,
    get empty() { return !typed },
    resize() { dirty = true },
    dispose() { alive = false; portrait.onload = null; preview = null; map.dispose() },
  }
}

export class ThinkPadT16Scene {
  private readonly world = new Scene()
  private readonly camera = new PerspectiveCamera(33, 1, 0.04, 80)
  private readonly renderer: WebGLRenderer
  private readonly stopTheme: () => void
  private readonly env: WebGLRenderTarget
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
  private readonly tip = new Vector3()
  /** Per-sticker hover springs: h is 0 (rest) .. 1 (lifted); the target is 1 while hovered. */
  private readonly lift: { h: number, v: number, goal: number }[] = []
  private frierenAt = -1
  /** TrackPoint in canvas px, plus lid travel 0..1; refreshed by render(). */
  readonly nub = { x: 0, y: 0, visible: false }

  constructor(private readonly canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    this.artwork = heroDisplay()
    this.model = makeThinkPad(this.artwork.map)
    // Neutral studio probe for the Ice silver finishes (weighted to zero in Fire).
    const pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.env = pmrem.fromScene(room, 0.04)
    room.dispose()
    pmrem.dispose()
    this.model.setEnvironment(this.env.texture)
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

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight)
    this.renderer.setDrawingBufferSize(w, h, Math.min(1.5, devicePixelRatio || 1))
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
    this.artwork.tick(time, opening > 0.02, smoothstep(zoom, 0.1, 0.8))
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
    this.nub.x = (this.tip.x + 1) / 2 * this.canvas.clientWidth
    this.nub.y = (1 - this.tip.y) / 2 * this.canvas.clientHeight
    this.nub.visible = this.tip.z > -1 && this.tip.z < 1
    this.renderer.render(this.world, this.camera)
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
    this.env.dispose()
    this.world.clear()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
