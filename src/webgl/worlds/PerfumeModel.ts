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
const POOL = 160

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
  life: number
  max: number
  size: number
  pos: Vector3
  vel: Vector3
}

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
  const gradient = track(canvasTexture(4, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#b9acd6')
    g.addColorStop(0.35, '#b2aad4')
    g.addColorStop(1, '#78a7c7')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 4, 256)
  }))
  const liquidGeometry = slab(0.8, -0.68, 0.29, 0.26, 0.08, 0.13, 0.03)
  planarUV(liquidGeometry, 0.8, -0.68, 0.29)
  add(root, liquidGeometry, new MeshPhysicalMaterial({
    map: gradient, roughness: 0.15, clearcoat: 1, envMap: env, envMapIntensity: 0.45,
  }))

  // thick ice-blue base
  add(root, slab(0.91, BOTTOM + 0.012, -0.67, 0.36, 0.03, 0.17, 0.045), new MeshPhysicalMaterial({
    color: '#6fa9cc', roughness: 0.05, metalness: 0.15, clearcoat: 1, envMap: env, envMapIntensity: 0.9,
  }))

  // glass shell; depthWrite off so the tube and label inside/on it still draw
  add(root, slab(WIDTH, BOTTOM, TOP, DEPTH, 0.14, 0.22, 0.06), new MeshPhysicalMaterial({
    color: '#eef4ff', roughness: 0.02, transmission: 0.95, thickness: 0.22, ior: 1.48,
    attenuationColor: new Color('#a9c6ee'), attenuationDistance: 0.9, clearcoat: 1,
    clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.1, transparent: true, depthWrite: false,
  }))
  // faint inner wall keeps the glass edge visible on a light page
  add(root, slab(WIDTH - 0.015, BOTTOM + 0.008, TOP - 0.008, DEPTH - 0.02, 0.14, 0.22, 0.055), new MeshBasicMaterial({
    color: '#6f7fa8', transparent: true, opacity: 0.28, side: BackSide, depthWrite: false,
  }))

  const dipCurve = new CatmullRomCurve3([
    new Vector3(0, 0.43, 0.15), new Vector3(0.005, 0.15, 0.152),
    new Vector3(0.035, -0.25, 0.152), new Vector3(0.105, -0.63, 0.148),
  ])
  add(root, new TubeGeometry(dipCurve, 48, 0.006, 8), new MeshPhysicalMaterial({
    color: '#eef0fa', roughness: 0.2, transparent: true, opacity: 0.7, envMap: env,
  })).renderOrder = 2

  // frosted front typography (canvas px = world * 500, origin at bottle top)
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
    ctx.fillText('I C E', 237, 375)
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
  const white = track(new MeshPhysicalMaterial({
    color: '#f1f0ec', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.6,
  }))
  add(cap, new CylinderGeometry(0.142, 0.162, 0.215, 64), white).position.y = 0.59
  const coil = track(ropeCoil(0.176, 0.036))
  for (let i = 0; i < 3; i++) {
    const ring = add(cap, coil, white)
    ring.position.y = 0.722 + i * 0.066
    ring.rotation.y = i * 1.7
  }
  add(cap, new CylinderGeometry(0.16, 0.16, 0.03, 48), white).position.y = 0.885
  // loose rope end looped on the front of the collar
  const tail = new CatmullRomCurve3([
    new Vector3(-0.14, 0.69, 0.11), new Vector3(-0.09, 0.61, 0.142), new Vector3(0.01, 0.585, 0.162),
    new Vector3(0.035, 0.62, 0.162), new Vector3(-0.03, 0.635, 0.158), new Vector3(-0.085, 0.69, 0.152),
  ])
  add(cap, new TubeGeometry(tail, 48, 0.011, 10), white)

  // mist: one instanced, camera-facing quad per particle
  const offsets = new InstancedBufferAttribute(new Float32Array(POOL * 3), 3).setUsage(DynamicDrawUsage)
  const sizes = new InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(DynamicDrawUsage)
  const alphas = new InstancedBufferAttribute(new Float32Array(POOL), 1).setUsage(DynamicDrawUsage)
  const colors = new InstancedBufferAttribute(new Float32Array(POOL * 3), 3)
  const palette = ['#8fcdf5', '#b39ee8', '#cfeaff', '#a7b4f0'].map((hex) => new Color(hex))
  for (let i = 0; i < POOL; i++) {
    const c = palette[i % palette.length]
    colors.setXYZ(i, c.r, c.g, c.b)
  }
  const quad = track(new PlaneGeometry(1, 1))
  const mistGeometry = track(new InstancedBufferGeometry())
  mistGeometry.index = quad.index
  mistGeometry.setAttribute('position', quad.getAttribute('position'))
  mistGeometry.setAttribute('uv', quad.getAttribute('uv'))
  mistGeometry.setAttribute('offset', offsets)
  mistGeometry.setAttribute('size', sizes)
  mistGeometry.setAttribute('alpha', alphas)
  mistGeometry.setAttribute('tint', colors)
  mistGeometry.instanceCount = POOL
  const mist = new Mesh(mistGeometry, track(new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 offset;
      attribute vec3 tint;
      attribute float size;
      attribute float alpha;
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vTint = tint;
        vAlpha = alpha;
        vec4 mv = modelViewMatrix * vec4(offset, 1.0);
        mv.xy += position.xy * size * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vTint;
      varying float vAlpha;
      void main() {
        float a = smoothstep(0.5, 0.08, length(vUv - 0.5)) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vTint, a);
        #include <colorspace_fragment>
      }`,
  })))
  mist.frustumCulled = false
  mist.renderOrder = 4
  mist.visible = false
  group.add(mist)

  const particles: Mist[] = Array.from({ length: POOL }, () => ({
    life: 0, max: 1, size: 0, pos: new Vector3(), vel: new Vector3(),
  }))
  const nozzle = new Vector3()
  let cursor = 0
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

  const spray = (): void => {
    nozzle.set(0.05, 0.62, 0.18).applyEuler(root.rotation).add(root.position)
    const count = reduced ? 14 : 52
    for (let i = 0; i < count; i++) {
      const p = particles[cursor]
      cursor = (cursor + 1) % POOL
      p.max = 0.8 + Math.random() * 0.8
      p.life = p.max
      p.size = 0.03 + Math.random() * 0.055
      p.pos.copy(nozzle)
      const speed = (reduced ? 0.6 : 1) * (0.7 + Math.random() * 1.5)
      p.vel.set(0.8 + Math.random() * 0.45, 0.2 + (Math.random() - 0.4) * 0.8, 0.3 + (Math.random() - 0.5) * 0.6)
        .multiplyScalar(speed)
    }
    mist.visible = true
  }

  return {
    id: 'perfumes',
    group,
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
      let alive = false
      const drag = Math.exp(-2.3 * d)
      for (let i = 0; i < POOL; i++) {
        const p = particles[i]
        p.life = Math.max(0, p.life - d)
        if (p.life === 0) {
          alphas.setX(i, 0)
          continue
        }
        alive = true
        p.vel.multiplyScalar(drag)
        p.vel.y -= 0.55 * d
        p.pos.addScaledVector(p.vel, d)
        const k = p.life / p.max
        offsets.setXYZ(i, p.pos.x, p.pos.y, p.pos.z)
        sizes.setX(i, p.size * (1 + (1 - k) * 1.6))
        alphas.setX(i, Math.min(1, k * 1.4) * 0.85)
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
