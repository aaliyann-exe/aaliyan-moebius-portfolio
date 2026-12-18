import {
  BackSide, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DynamicDrawUsage,
  EquirectangularReflectionMapping, ExtrudeGeometry, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry,
  ShaderMaterial, Shape, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
  type BufferGeometry,
} from 'three'
import type { WorldModelController, WorldModelFrameState } from './types'

const BOTTOM = -0.9
const TOP = 0.42
const WIDTH = 0.95
const DEPTH = 0.42
const POOL = 180

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** Self-contained studio reflections, so chrome and glass read without scene.environment. */
function studioEnv(): CanvasTexture {
  const texture = canvasTexture(256, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.55, '#c9ced8')
    g.addColorStop(1, '#6d7079')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 128)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(40, 20, 24, 70)
    ctx.fillRect(170, 30, 40, 50)
    ctx.fillStyle = '#555a66'
    ctx.fillRect(105, 40, 14, 60)
  })
  texture.mapping = EquirectangularReflectionMapping
  return texture
}

/** Rounded flacon slab spanning y0..y1, centred on x/z. */
function slab(w: number, y0: number, y1: number, depth: number, rTop: number, rBottom: number, bevel: number): ExtrudeGeometry {
  const x = w / 2 - bevel
  const b = y0 + bevel
  const t = y1 - bevel
  const shape = new Shape()
  shape.moveTo(-x + rBottom, b)
  shape.lineTo(x - rBottom, b)
  shape.quadraticCurveTo(x, b, x, b + rBottom)
  shape.lineTo(x, t - rTop)
  shape.quadraticCurveTo(x, t, x - rTop, t)
  shape.lineTo(-x + rTop, t)
  shape.quadraticCurveTo(-x, t, -x, t - rTop)
  shape.lineTo(-x, b + rBottom)
  shape.quadraticCurveTo(-x, b, -x + rBottom, b)
  const core = depth - bevel * 2
  const geometry = new ExtrudeGeometry(shape, {
    depth: core, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 20,
  })
  geometry.translate(0, 0, -core / 2)
  return geometry
}

/** Front-projected UVs so a vertical gradient spans the whole mesh. */
function planarUV(geometry: BufferGeometry, w: number, y0: number, y1: number): void {
  const pos = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, (pos.getY(i) - y0) / (y1 - y0))
}

/** Braided rope coil for the snake cap. */
function ropeCoil(radius: number, tube: number): TorusGeometry {
  const geometry = new TorusGeometry(radius, tube, 16, 240)
  const pos = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    const a = uv.getX(i) * Math.PI * 40
    const v = uv.getY(i) * Math.PI * 5
    const bump = Math.abs(Math.sin(a + v) * Math.sin(a - v)) * 0.009 - 0.004
    pos.setXYZ(i, pos.getX(i) + normal.getX(i) * bump, pos.getY(i) + normal.getY(i) * bump, pos.getZ(i) + normal.getZ(i) * bump)
  }
  geometry.computeVertexNormals()
  geometry.rotateX(Math.PI / 2)
  return geometry
}

interface Mist {
  delay: number
  life: number
  max: number
  size: number
  grow: number
  peak: number
  pos: Vector3
  vel: Vector3
}

/** Fixed per pool slot (in every 20: 2 jet core, 11 vapor, 7 droplets), so partial bursts keep the mix. */
type MistLayer = 'core' | 'vapor' | 'droplet'
const layerOf = (i: number): MistLayer => (i % 20 < 2 ? 'core' : i % 20 < 13 ? 'vapor' : 'droplet')

export function createPerfumeModel(): WorldModelController {
  const owned = new Set<{ dispose(): void }>()
  const track = <T extends { dispose(): void }>(resource: T): T => {
    owned.add(resource)
    return resource
  }

  const group = new Group()
  group.name = 'world-perfume'
  const root = new Group()
  group.add(root)
  const env = track(studioEnv())

  const add = (parent: Group, geometry: BufferGeometry, material: MeshPhysicalMaterial | MeshBasicMaterial): Mesh => {
    const mesh = new Mesh(track(geometry), track(material))
    parent.add(mesh)
    return mesh
  }

  // inner liquid
  const bottleGradient = (ice: boolean) => track(canvasTexture(4, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, ice ? '#b9acd6' : '#f31c45')
    g.addColorStop(0.35, ice ? '#b2aad4' : '#bd1032')
    if (!ice) g.addColorStop(0.72, '#650d26')
    g.addColorStop(1, ice ? '#78a7c7' : '#210e1d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 4, 256)
  }))
  const iceGradient = bottleGradient(true)
  const fireGradient = bottleGradient(false)
  const liquidGeometry = slab(0.8, -0.68, 0.29, 0.26, 0.08, 0.13, 0.03)
  planarUV(liquidGeometry, 0.8, -0.68, 0.29)
  const liquid = new MeshPhysicalMaterial({
    map: iceGradient, roughness: 0.15, clearcoat: 1, envMap: env, envMapIntensity: 0.45,
  })
  add(root, liquidGeometry, liquid)

  // thick ice-blue base
  const base = new MeshPhysicalMaterial({
    color: '#6fa9cc', roughness: 0.05, metalness: 0.15, clearcoat: 1, envMap: env, envMapIntensity: 0.9,
  })
  add(root, slab(0.91, BOTTOM + 0.012, -0.67, 0.36, 0.03, 0.17, 0.045), base)

  // glass shell; depthWrite off so the tube and label inside/on it still draw
  const glass = new MeshPhysicalMaterial({
    color: '#eef4ff', roughness: 0.02, transmission: 0.95, thickness: 0.22, ior: 1.48,
    attenuationColor: new Color('#a9c6ee'), attenuationDistance: 0.9, clearcoat: 1,
    clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.1, transparent: true, depthWrite: false,
  })
  add(root, slab(WIDTH, BOTTOM, TOP, DEPTH, 0.14, 0.22, 0.06), glass)
  // faint inner wall keeps the glass edge visible on a light page
  const backGlass = new MeshBasicMaterial({
    color: '#6f7fa8', transparent: true, opacity: 0.28, side: BackSide, depthWrite: false,
  })
  add(root, slab(WIDTH - 0.015, BOTTOM + 0.008, TOP - 0.008, DEPTH - 0.02, 0.14, 0.22, 0.055), backGlass)

  const dipCurve = new CatmullRomCurve3([
    new Vector3(0, 0.43, 0.15), new Vector3(0.005, 0.15, 0.152),
    new Vector3(0.035, -0.25, 0.152), new Vector3(0.105, -0.63, 0.148),
  ])
  const tube = new MeshPhysicalMaterial({
    color: '#eef0fa', roughness: 0.2, transparent: true, opacity: 0.7, envMap: env,
  })
  add(root, new TubeGeometry(dipCurve, 48, 0.006, 8), tube).renderOrder = 2

  // frosted front typography (canvas px = world * 500, origin at bottle top)
  let iceTheme = true
  const drawLabel = (ctx: CanvasRenderingContext2D): void => {
    ctx.clearRect(0, 0, 475, 660)
    ctx.fillStyle = 'rgba(255,255,255,0.93)'
    ctx.shadowColor = 'rgba(70,70,120,0.35)'
    ctx.shadowBlur = 3
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '62px "Aref Ruqaa", "Traditional Arabic", serif'
    ctx.fillText('هوس', 237, 190)
    ctx.font = '50px Georgia, "Times New Roman", serif'
    ctx.fillText('HAWAS', 237, 245)
    ctx.font = '22px Georgia, "Times New Roman", serif'
    ctx.fillText('For Him', 237, 288)
    ctx.font = '600 32px "Century Gothic", Arial, sans-serif'
    ctx.fillText(iceTheme ? 'I C E' : 'F I R E', 237, 375)
    ctx.font = '36px "Aref Ruqaa", "Traditional Arabic", serif'
    ctx.fillText('الرصاصي', 237, 604)
  }
  const label = track(canvasTexture(475, 660, drawLabel))
  const decal = add(root, new PlaneGeometry(WIDTH, TOP - BOTTOM), new MeshBasicMaterial({
    map: label, transparent: true, depthWrite: false, toneMapped: false,
  }))
  decal.position.set(0, (TOP + BOTTOM) / 2, DEPTH / 2 + 0.004)
  decal.renderOrder = 3

  // atomizer neck
  const chrome = track(new MeshPhysicalMaterial({
    color: '#dfe3ea', metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.2,
  }))
  add(root, new CylinderGeometry(0.11, 0.115, 0.07, 48), chrome).position.y = 0.445
  add(root, new CylinderGeometry(0.128, 0.128, 0.018, 48), chrome).position.y = 0.474

  // coiled-snake cap
  const cap = new Group()
  root.add(cap)
  const capFinish = track(new MeshPhysicalMaterial({
    color: '#f1f0ec', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.6,
  }))
  add(cap, new CylinderGeometry(0.142, 0.162, 0.215, 64), capFinish).position.y = 0.59
  const coil = track(ropeCoil(0.176, 0.036))
  for (let i = 0; i < 3; i++) {
    const ring = add(cap, coil, capFinish)
    ring.position.y = 0.722 + i * 0.066
    ring.rotation.y = i * 1.7
  }
  add(cap, new CylinderGeometry(0.16, 0.16, 0.03, 48), capFinish).position.y = 0.885
  // loose rope end looped on the front of the collar
  const tail = new CatmullRomCurve3([
    new Vector3(-0.14, 0.69, 0.11), new Vector3(-0.09, 0.61, 0.142), new Vector3(0.01, 0.585, 0.162),
    new Vector3(0.035, 0.62, 0.162), new Vector3(-0.03, 0.635, 0.158), new Vector3(-0.085, 0.69, 0.152),
  ])
  add(cap, new TubeGeometry(tail, 48, 0.011, 10), capFinish)

  // aerosol mist: one instanced, camera-facing quad per particle (billowing vapor + fine droplets)
  const offsets = new InstancedBufferAttribute(new Float32Array(POOL * 3), 3).setUsage(DynamicDrawUsage)
  const sizes = new InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(DynamicDrawUsage)
  const alphas = new InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(DynamicDrawUsage)
  const colors = new InstancedBufferAttribute(new Float32Array(POOL * 3), 3)
  const seeds = new InstancedBufferAttribute(new Float32Array(POOL), 1)
  const kinds = new InstancedBufferAttribute(new Float32Array(POOL), 1)
  // frost-blue mist on Ice, warm ruby/crimson mist on Fire
  const mistPalettes = {
    ice: {
      core: new Color('#e6f5ff'),
      vapor: ['#a9d8f7', '#c3b2ee', '#d8effd', '#b7c2f4'].map((hex) => new Color(hex)),
      droplet: ['#6fbcee', '#9f86e0', '#8fd0f7'].map((hex) => new Color(hex)),
    },
    fire: {
      core: new Color('#ffd9d6'),
      vapor: ['#e8566a', '#d23a4f', '#f28a86', '#c92c45'].map((hex) => new Color(hex)),
      droplet: ['#b8122f', '#e3364d', '#ff7266'].map((hex) => new Color(hex)),
    },
  }
  const paintMist = (iceMode: boolean): void => {
    const set = iceMode ? mistPalettes.ice : mistPalettes.fire
    for (let i = 0; i < POOL; i++) {
      const layer = layerOf(i)
      const c = layer === 'core' ? set.core : layer === 'vapor' ? set.vapor[i % set.vapor.length] : set.droplet[i % set.droplet.length]
      colors.setXYZ(i, c.r, c.g, c.b)
    }
    colors.needsUpdate = true
  }
  for (let i = 0; i < POOL; i++) {
    seeds.setX(i, Math.random())
    kinds.setX(i, layerOf(i) === 'droplet' ? 1 : 0)
  }
  paintMist(iceTheme)
  const quad = track(new PlaneGeometry(1, 1))
  const mistGeometry = track(new InstancedBufferGeometry())
  mistGeometry.index = quad.index
  mistGeometry.setAttribute('position', quad.getAttribute('position'))
  mistGeometry.setAttribute('uv', quad.getAttribute('uv'))
  mistGeometry.setAttribute('offset', offsets)
  mistGeometry.setAttribute('size', sizes)
  mistGeometry.setAttribute('alpha', alphas)
  mistGeometry.setAttribute('tint', colors)
  mistGeometry.setAttribute('seed', seeds)
  mistGeometry.setAttribute('kind', kinds)
  mistGeometry.instanceCount = POOL
  const mistMaterial = track(new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 offset;
      attribute vec3 tint;
      attribute float size;
      attribute float alpha;
      attribute float seed;
      attribute float kind;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      varying float vSeed;
      varying float vKind;
      void main() {
        vUv = uv;
        vTint = tint;
        vAlpha = alpha;
        vSeed = seed;
        vKind = kind;
        vec4 mv = modelViewMatrix * vec4(offset, 1.0);
        mv.xy += position.xy * size * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      varying float vSeed;
      varying float vKind;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y);
      }
      float fbm(vec2 p) {
        return noise(p) * 0.57 + noise(p * 2.03) * 0.29 + noise(p * 4.01) * 0.14;
      }
      void main() {
        vec2 p = vUv - 0.5;
        float dist = length(p);
        if (dist > 0.5) discard;
        vec3 color = vTint;
        float a;
        if (vKind < 0.5) {
          // vapor: warp the soft falloff with fBM so every puff gets its own wispy edge
          vec2 q = p * 4.5 + vSeed * 37.0 + vec2(uTime * 0.22, -uTime * 0.16);
          float n = fbm(q + fbm(q * 0.8) * 1.2);
          float soft = smoothstep(0.5, 0.0, dist + (n - 0.5) * 0.34);
          a = soft * smoothstep(0.18, 0.82, n) * 1.7 * smoothstep(0.5, 0.34, dist);
        } else {
          // droplet: crisp bead with an off-centre radial sheen
          a = smoothstep(0.5, 0.3, dist);
          color = mix(color, vec3(1.0), smoothstep(0.26, 0.0, length(p - vec2(-0.09, 0.11))));
        }
        a *= vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(color, a);
        #include <colorspace_fragment>
      }`,
  }))
  const mist = new Mesh(mistGeometry, mistMaterial)
  mist.frustumCulled = false
  mist.renderOrder = 4
  mist.visible = false
  group.add(mist)

  const particles: Mist[] = Array.from({ length: POOL }, () => ({
    delay: 0, life: 0, max: 1, size: 0, grow: 0, peak: 0, pos: new Vector3(), vel: new Vector3(),
  }))
  const nozzle = new Vector3()
  let cursor = 0
  let clock = 0
  let press = 1
  let recoil = 1
  let tiltX = 0
  let tiltY = 0
  let reduced = false
  let disposed = false

  // redraw once webfonts arrive
  void document.fonts?.ready.then(() => {
    if (disposed) return
    const ctx = (label.image as HTMLCanvasElement).getContext('2d')
    if (!ctx) return
    drawLabel(ctx)
    label.needsUpdate = true
  })

  const between = (min: number, max: number): number => min + Math.random() * (max - min)

  const spray = (): void => {
    nozzle.set(0.05, 0.62, 0.18).applyEuler(root.rotation).add(root.position)
    const count = reduced ? 48 : POOL
    for (let i = 0; i < count; i++) {
      const index = cursor
      cursor = (cursor + 1) % POOL
      const p = particles[index]
      const layer = layerOf(index)
      let speed: number
      let cone: number
      // atomized spritz: faint, wide, fine — no dense jet
      if (layer === 'core') {
        p.max = between(0.18, 0.34)
        p.size = between(0.04, 0.06)
        p.grow = between(0.14, 0.24)
        p.peak = between(0.22, 0.34)
        speed = between(0.6, 1.3)
        cone = 0.4
      } else if (layer === 'vapor') {
        p.max = between(1.8, 3)
        p.size = between(0.05, 0.075)
        p.grow = between(0.62, 1.0)
        p.peak = between(0.05, 0.11)
        speed = between(0.9, 2.9)
        cone = 0.95
      } else {
        p.max = between(0.7, 1.5)
        p.size = between(0.007, 0.016)
        p.grow = p.size * 0.85
        p.peak = between(0.32, 0.58)
        speed = between(1.6, 3.4)
        cone = 0.8
      }
      // staggered over the first ~200ms, while the cap is going down
      p.delay = Math.random() * (layer === 'core' ? 0.15 : 0.2)
      p.life = p.max
      // tiny nozzle-orifice jitter so the plume doesn't originate from a single point
      p.pos.set(nozzle.x, nozzle.y + (Math.random() - 0.5) * 0.012, nozzle.z + (Math.random() - 0.5) * 0.012)
      // sample the cone in a disc (sqrt) so particles fill it evenly instead of piling on the axis
      const r = Math.sqrt(Math.random()) * cone * 0.5
      const a = Math.random() * Math.PI * 2
      p.vel.set(1, 0.24 + Math.sin(a) * r, 0.34 + Math.cos(a) * r)
        .multiplyScalar(speed * (reduced ? 0.6 : 1))
    }
    mist.visible = true
  }

  return {
    id: 'perfumes',
    group,
    setIceTheme(ice) {
      iceTheme = ice
      liquid.map = ice ? iceGradient : fireGradient
      base.color.set(ice ? '#6fa9cc' : '#32101f')
      glass.color.set(ice ? '#eef4ff' : '#e85168')
      glass.transmission = ice ? 0.95 : 0.78
      glass.attenuationColor.set(ice ? '#a9c6ee' : '#a40c2d')
      backGlass.color.set(ice ? '#6f7fa8' : '#550e22')
      tube.color.set(ice ? '#eef0fa' : '#572739')
      tube.opacity = ice ? 0.7 : 0.42
      chrome.color.set(ice ? '#dfe3ea' : '#3a333c')
      capFinish.color.set(ice ? '#f1f0ec' : '#201c24')
      capFinish.metalness = ice ? 0 : 0.7
      capFinish.roughness = ice ? 0.34 : 0.23
      paintMist(ice)
      const ctx = (label.image as HTMLCanvasElement).getContext('2d')
      if (ctx) drawLabel(ctx)
      label.needsUpdate = true
    },
    onClick() {
      press = 0
      recoil = 0
      spray()
    },
    update(time: number, dt: number, state: WorldModelFrameState) {
      // accepts seconds or the master ticker's milliseconds
      const d = Math.min(dt > 1 ? dt / 1000 : dt, 0.05)
      reduced = state.reducedMotion

      press = Math.min(1, press + d / 0.26)
      cap.position.y = -0.042 * Math.sin(Math.PI * press)
      recoil = Math.min(1, recoil + d / 0.7)
      const kick = reduced ? 0 : Math.sin(recoil * Math.PI * 3) * (1 - recoil) ** 2

      const ease = 1 - Math.exp(-7 * d)
      const follow = state.hovered && !reduced
      tiltX += ((follow ? -state.pointerY * 0.16 : 0) - tiltX) * ease
      tiltY += ((follow ? state.pointerX * 0.38 : 0) - tiltY) * ease
      root.rotation.set(tiltX, tiltY + (reduced ? 0 : Math.sin(time * 0.6) * 0.1), kick * 0.09)
      root.position.set(-kick * 0.05, reduced ? 0 : Math.sin(time * 1.3) * 0.022, 0)

      if (!mist.visible) return
      clock += d
      mistMaterial.uniforms.uTime.value = reduced ? 0 : clock
      let alive = false
      const vaporDrag = Math.exp(-3.2 * d)
      const dropletDrag = Math.exp(-2.2 * d)
      for (let i = 0; i < POOL; i++) {
        const p = particles[i]
        if (p.delay > 0) {
          p.delay -= d
          alive = true
          alphas.setX(i, 0)
          continue
        }
        p.life = Math.max(0, p.life - d)
        if (p.life === 0) {
          alphas.setX(i, 0)
          continue
        }
        alive = true
        const droplet = layerOf(i) === 'droplet'
        p.vel.multiplyScalar(droplet ? dropletDrag : vaporDrag)
        p.vel.y -= (droplet ? 0.18 : 0.04) * d
        if (!droplet && !reduced) {
          // curl-like swirl: each axis is driven by another axis' position
          const phase = seeds.getX(i) * Math.PI * 2
          p.vel.x += Math.sin(p.pos.y * 7 + clock * 1.7 + phase) * 0.22 * d
          p.vel.y += Math.sin(p.pos.z * 6 + clock * 1.3 + phase * 2) * 0.2 * d
          p.vel.z += Math.sin(p.pos.x * 6 + clock * 1.5 + phase * 3) * 0.22 * d
        }
        p.pos.addScaledVector(p.vel, d)
        const k = p.life / p.max
        const age = 1 - k
        offsets.setXYZ(i, p.pos.x, p.pos.y, p.pos.z)
        sizes.setX(i, p.size + (p.grow - p.size) * (1 - (1 - age) ** 2.4))
        alphas.setX(i, p.peak * Math.min(1, age * p.max / 0.07) * Math.min(1, k * 1.6))
      }
      offsets.needsUpdate = true
      sizes.needsUpdate = true
      alphas.needsUpdate = true
      mist.visible = alive
    },
    dispose() {
      disposed = true
      owned.forEach((resource) => resource.dispose())
      owned.clear()
      group.clear()
    },
  }
}
