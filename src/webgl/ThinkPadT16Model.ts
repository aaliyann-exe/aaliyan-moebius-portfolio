import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Group,
  Color, InstancedMesh, Mesh, MeshBasicMaterial, RingGeometry, MeshStandardMaterial, Object3D, PlaneGeometry,
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, RepeatWrapping, SphereGeometry, SRGBColorSpace,
  TextureLoader, type Material, type Raycaster, type Texture,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const solid = (color: number, roughness = 0.72, metalness = 0.12) =>
  new MeshStandardMaterial({ color, roughness, metalness })

function part(parent: Group, geo: BufferGeometry, mat: Material, x: number, y: number, z: number) {
  const mesh = new Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function slab(parent: Group, mat: Material, x: number, y: number, z: number,
  w: number, h: number, d: number, bevel = 0.025) {
  return part(parent, new RoundedBoxGeometry(w, h, d, 2, bevel), mat, x, y, z)
}

function decal(parent: Group, canvas: HTMLCanvasElement, x: number, y: number, z: number, w: number, h: number) {
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return part(parent, new PlaneGeometry(w, h), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }), x, y, z)
}

type Key = [string, number, number, number, number]
const nubX = -2.84 + 6.8 * 0.282
const nubZ = -0.416

function keyboard(base: Group, trackPoint: Group) {
  const keys: Key[] = []
  const pitch = 0.282
  const rows = [
    'Esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Home End Ins Del',
    '~ 1 2 3 4 5 6 7 8 9 0 - = Back:2',
    'Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5',
    'Caps:1.8 A S D F G H J K L ; ’ Enter:2.2',
    'Shift:2.3 Z X C V B N M , . / Shift:2.7',
    'Fn Ctrl Win Alt Space:5.5 Alt Ctrl',
  ]
  const zAt = (row: number) => -1.31 + row * 0.255
  rows.forEach((row, r) => {
    let x = -2.84
    const unit = r === 0 ? pitch * 15 / 17 : pitch
    for (const spec of row.split(' ')) {
      const [legend, units] = spec.split(':')
      const width = Number(units || 1) * unit
      keys.push([legend, x + width / 2, zAt(r), width - 0.027, r === 0 ? 0.16 : 0.224])
      x += width
    }
  })
  const arrowX = 0.97
  keys.push(['↑', arrowX, zAt(5) - 0.066, 0.25, 0.103])
  for (const [i, label] of ['←', '↓', '→'].entries()) {
    keys.push([label, arrowX + (i - 1) * pitch, zAt(5) + 0.066, 0.25, 0.103])
  }
  const pad = [['Num', '/', '*', '-'], ['7', '8', '9', '+'], ['4','5','6'],
    ['1','2','3','Ent'], ['0','','.']]
  pad.forEach((row, r) => row.forEach((label, c) => {
    if (!label) return
    const tall = c === 3 && (r === 1 || r === 3)
    keys.push([label, 1.68 + c * pitch + (label === '0' ? pitch / 2 : 0),
      zAt(r + 1) + (tall ? 0.1275 : 0), label === '0' ? 0.536 : 0.25, tall ? 0.48 : 0.224])
  }))
  const light = solid(0x31221e)
  light.emissive.set(0xffad83)
  const caps = new InstancedMesh(new RoundedBoxGeometry(1, 0.29, 1, 2, 0.10), solid(0x17171c, 0.48), keys.length)
  const sockets = new InstancedMesh(new BoxGeometry(1, 0.012, 1), light, keys.length)
  const matrix = new Object3D()
  const labels = document.createElement('canvas')
  labels.width = 2048
  labels.height = 648
  const ctx = labels.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#e0dcd4'
  // One legend quad per key in a single geometry, so a legend travels with its cap.
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  const group = new Group()
  group.name = 'keysGroup'
  const objects: Object3D[] = []
  keys.forEach(([label, x, z, w, h], i) => {
    matrix.position.set(x, 0.21, z)
    matrix.scale.set(w, 0.20, h)
    matrix.updateMatrix()
    caps.setMatrixAt(i, matrix.matrix)
    matrix.position.y = 0.184
    matrix.scale.set(w + 0.010, 1, h + 0.010)
    matrix.updateMatrix()
    sockets.setMatrixAt(i, matrix.matrix)
    ctx.font = `${label.length > 1 ? 17 : 22}px Arial`
    if (label !== 'Space') ctx.fillText(label, (x + 3) * labels.width / 6, (z + 1.55) * labels.height / 1.9)
    for (const [cx, cz] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const px = x + cx * w / 2, pz = z + cz * h / 2
      positions.push(px, 0.241, pz)
      uvs.push((px + 3) / 6, 1 - (pz + 1.55) / 1.9)
    }
    const v = i * 4
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3)
    const key = new Object3D()
    key.position.set(x, 0.21, z)
    key.scale.set(w, 0.20, h)
    key.userData = { keyLabel: label, baseY: 0.21 }
    objects.push(key)
  })
  const legendGeo = new BufferGeometry()
  legendGeo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  legendGeo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  legendGeo.setIndex(indices)
  const map = new CanvasTexture(labels)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const legends = new Mesh(legendGeo, new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }))
  const glowMat = new MeshBasicMaterial({
    color: 0xff6a45, transparent: true, opacity: 0.3, depthWrite: false,
    blending: AdditiveBlending, toneMapped: false,
  })
  const glow = new Mesh(new PlaneGeometry(1, 1), glowMat)
  glow.rotation.x = -Math.PI / 2
  glow.visible = false
  legends.raycast = () => {}
  glow.raycast = () => {}
  const nubIndex = objects.length
  trackPoint.userData = { keyLabel: 'TrackPoint', baseY: 0 }
  objects.push(trackPoint)
  // One additive rim per held key: a vermilion frame that hugs the cap and travels down with it.
  const rimGeo = new RingGeometry(Math.SQRT1_2 * 0.84, Math.SQRT1_2 * 1.08, 4, 1, Math.PI / 4)
  rimGeo.rotateX(-Math.PI / 2)
  const rimMat = new MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })
  const rims = new InstancedMesh(rimGeo, rimMat, keys.length)
  const tint = new Color()
  const accent = new Color(0xff6a45)
  matrix.scale.set(0, 0, 0)
  matrix.updateMatrix()
  for (let i = 0; i < keys.length; i++) {
    rims.setMatrixAt(i, matrix.matrix)
    rims.setColorAt(i, tint.setRGB(0, 0, 0))
  }
  rimMat.color.set(0xffffff)
  rims.frustumCulled = false
  rims.raycast = () => {}
  group.add(caps, legends, glow, rims, trackPoint, ...objects.slice(0, nubIndex))
  base.add(group, sockets)

  const springs = new Map<number, { y: number, v: number }>()
  const held = new Set<number>()
  const pulses = new Map<number, number>()
  let hovered: number | null = null
  const placeGlow = () => {
    if (hovered === null) return
    const drop = springs.get(hovered)?.y ?? 0
    if (hovered === nubIndex) {
      glow.position.set(nubX, 0.297 + drop, nubZ)
      glow.scale.set(0.15, 0.15, 1)
    } else {
      const [, x, z, w, h] = keys[hovered]
      glow.position.set(x, 0.243 + drop, z)
      glow.scale.set(w * 0.9, h * 0.86, 1)
    }
  }
  const rim = (i: number, y: number, level: number) => {
    if (i === nubIndex) return
    const [, x, z, w, h] = keys[i]
    matrix.position.set(x, 0.247 + y, z)
    matrix.scale.set(level ? w : 0, 1, level ? h : 0)
    matrix.updateMatrix()
    rims.setMatrixAt(i, matrix.matrix)
    rims.setColorAt(i, tint.copy(accent).multiplyScalar(level))
    rims.instanceMatrix.needsUpdate = true
    rims.instanceColor!.needsUpdate = true
  }
  const sink = (i: number, y: number) => {
    const key = objects[i]
    key.position.y = key.userData.baseY + y
    if (i === nubIndex) return
    key.updateMatrix()
    caps.setMatrixAt(i, key.matrix)
    caps.instanceMatrix.needsUpdate = true
    const attr = legendGeo.getAttribute('position')
    for (let v = i * 4; v < i * 4 + 4; v++) attr.setY(v, 0.241 + y)
    attr.needsUpdate = true
  }
  const rig = {
    group,
    /** Nearest key under the ray; anything in `blockers` hides the keys behind it. */
    hit(ray: Raycaster, blockers: Object3D): number | null {
      const found = ray.intersectObjects([group, blockers], true)[0]
      if (!found) return null
      if (found.object === caps) return found.instanceId ?? null
      return found.object.parent === trackPoint ? nubIndex : null
    },
    label: (i: number): string => objects[i].userData.keyLabel,
    hover(i: number | null) {
      hovered = i
      glow.visible = i !== null
      placeGlow()
    },
    /** Indices of every cap carrying this legend (both Shifts, the number row and the pad). */
    find: (legend: string): number[] =>
      objects.flatMap((key, i) => key.userData.keyLabel === legend ? [i] : []),
    /** `hold` keeps the cap down until release(); otherwise it springs straight back. */
    press(i: number, hold = false) {
      springs.set(i, { y: -0.036, v: 0 })
      pulses.set(i, 1)
      if (hold) held.add(i)
      sink(i, -0.036)
      rim(i, -0.036, 1)
    },
    release(i: number) { held.delete(i) },
    releaseAll() { held.clear() },
    update(dtMs: number) {
      if (!springs.size) return
      const step = Math.min(dtMs, 48) / 3000
      for (const [i, s] of springs) {
        const down = held.has(i)
        for (let n = 0; n < 3 && !down; n++) {
          s.v += (-520 * s.y - 26 * s.v) * step
          s.y += s.v * step
        }
        // the flash decays to a steady rim while held, to nothing once released
        const pulse = Math.max(down ? 0.55 : 0, (pulses.get(i) ?? 0) - Math.min(dtMs, 48) / 320)
        pulses.set(i, pulse)
        const done = !down && pulse === 0 && Math.abs(s.y) < 0.0004 && Math.abs(s.v) < 0.01
        sink(i, done ? 0 : s.y)
        rim(i, s.y, done ? 0 : pulse)
        if (done) { springs.delete(i); pulses.delete(i) }
      }
      placeGlow()
    },
  }
  /** Fire: warm vermilion spill. Ice: crisp white backlight, hover glow and press rims. */
  const setIce = (ice: boolean) => {
    light.color.setHex(ice ? 0x1b1e24 : 0x31221e)
    light.emissive.setHex(ice ? 0xffffff : 0xffad83)
    glowMat.color.setHex(ice ? 0xffffff : 0xff6a45)
    glowMat.opacity = ice ? 0.24 : 0.3
    accent.setHex(ice ? 0xf2f7ff : 0xff6a45)
    for (const i of springs.keys()) rim(i, springs.get(i)!.y, pulses.get(i) ?? 0)
  }
  return { light, rig, setIce }
}

// Closed lid as the viewer sees it: u runs left to right, v from the hinge (top) to the front edge.
// Art turned by PI about X faces up out of the shut lid and reads upright from the front.
const lidX = (u: number) => (u - 0.5) * 6.14
const lidY = (v: number) => 0.015 + v * 3.97

// Frieren eye geometry in sticker-frieren.webp pixels (512x306), measured from the source art.
// `aperture` = ellipse the eye can show, `lid` = crisp upper lid strip,
// `travel` = px between the painted iris and its mirror image (2 x its offset from the aperture centre).
// The art looks right; the hover look mirrors each eye inside its aperture so she looks fully left.
const FRIEREN_EYES = [
  { aperture: [243.5, 254, 29, 10.5], lid: [205, 239, 279, 247], travel: 15 },
  { aperture: [358, 247, 24, 10], lid: [329, 234, 390, 241], travel: 7 },
] as const
const FRIEREN_PUSH = 4 // extra px past the mirror, so the irises settle in the far corners

/** Frieren's sticker drawn on an offscreen canvas so her eyes can glide between two looks. */
function frierenTexture(url: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 306
  const ctx = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const art = new Image()
  let ready = false
  let alive = true
  let drawn = -1
  const paint = (t: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.filter = 'contrast(1.08) saturate(1.08) brightness(0.96)'
    ctx.drawImage(art, 0, 0)
    ctx.filter = 'none'
    if (t > 0) {
      for (const { aperture: [cx, cy, rx, ry], lid: [lx, ly, lx1, ly1], travel } of FRIEREN_EYES) {
        const x = Math.floor(cx - rx), y = Math.floor(cy - ry)
        const w = Math.ceil(cx + rx) - x + 1, h = Math.ceil(cy + ry) - y + 1
        // The mirrored eye starts on top of the painted iris and slides to the far corner as it fades in.
        const slide = travel * (1 - t) - FRIEREN_PUSH * t
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
        ctx.clip()
        ctx.globalAlpha = Math.min(1, t * 1.6)
        ctx.translate(2 * cx + slide, 0)
        ctx.scale(-1, 1)
        ctx.drawImage(art, x, y, w, h, x, y, w, h)
        ctx.restore()
        ctx.drawImage(art, lx, ly, lx1 - lx, ly1 - ly, lx, ly, lx1 - lx, ly1 - ly)
      }
    }
    map.needsUpdate = true
  }
  let want = 0
  art.onload = () => { ready = true; paint(want); drawn = want }
  art.src = url
  return {
    map,
    /** Redraws only while the look is actually moving. */
    look(t: number) {
      want = Math.min(1, Math.max(0, t))
      if (!ready || !alive || Math.abs(want - drawn) < 0.003) return
      drawn = want
      paint(want)
    },
    dispose() { alive = false; art.onload = null; map.dispose() },
  }
}

function stickers(lid: Group) {
  const loader = new TextureLoader()
  const specs = [
    ['crumble-red', '/assets/crumble-red.webp', 0.89, 0.88, 0.55, 0.55, 0.14],
    ['crumble-blue', '/assets/crumble-blue.webp', 0.89, 0.15, 0.55, 0.55, 0.14],
    // Frieren is the lid's centrepiece: larger at rest and grows the most under the pointer.
    ['frieren', '/assets/sticker-frieren.webp', 0.45, 0.50, 1.43, 1.43 * 306 / 512, 0.3],
  ] as const
  const meshes: Mesh[] = []
  let frieren: ReturnType<typeof frierenTexture> | null = null
  for (const [id, url, u, v, w, h, grow] of specs) {
    let map: Texture
    if (id === 'frieren') {
      frieren = frierenTexture(url)
      map = frieren.map
    } else {
      map = loader.load(url)
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
    }
    const isFrieren = id === 'frieren'
    const sticker = part(lid, new PlaneGeometry(w, h), new MeshStandardMaterial({
      map, color: isFrieren ? 0xe6e6e6 : 0xffffff, transparent: true, depthWrite: false,
      roughness: isFrieren ? 0.78 : 0.42, metalness: isFrieren ? 0 : 0.04,
      envMapIntensity: isFrieren ? 0.15 : 0.45,
      emissive: 0xffffff, emissiveMap: map, emissiveIntensity: isFrieren ? 0.03 : 0.16,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), lidX(u), lidY(v), -0.066)
    // Turned a half turn in plane to match the lid placement.
    sticker.rotation.set(Math.PI, 0, id === 'frieren' ? 0 : Math.PI)
    sticker.userData = {
      isSticker: true,
      stickerId: id,
      restPosition: sticker.position.clone(),
      restScale: sticker.scale.clone(),
      restRotation: sticker.rotation.clone(),
      hoverScale: grow,
    }
    meshes.push(sticker)
  }
  return {
    meshes,
    setFrierenLook: (t: number) => frieren?.look(t),
    dispose: () => frieren?.dispose(),
  }
}

// Batch rigid hardware by material while keeping the moving lid independent.
function batch(group: Group) {
  const batches = new Map<Material, Mesh<BufferGeometry, Material>[]>()
  for (const child of group.children) {
    if (!(child instanceof Mesh) || child instanceof InstancedMesh || child.material.transparent) continue
    const list = batches.get(child.material) ?? []
    list.push(child)
    batches.set(child.material, list)
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue
    const pieces = meshes.map(mesh => {
      mesh.updateMatrix()
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      return geo.applyMatrix4(mesh.matrix)
    })
    const geometry = mergeGeometries(pieces)
    for (const geo of pieces) geo.dispose()
    if (!geometry) continue
    for (const mesh of meshes) { group.remove(mesh); mesh.geometry.dispose() }
    group.add(new Mesh(geometry, material))
  }
}

/** Fine horizontal grain for the Ice chassis: drives roughness so highlights streak like brushed aluminium. */
function brushedGrain() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ink = canvas.getContext('2d')!
  ink.fillStyle = '#8c8c8c'
  ink.fillRect(0, 0, 512, 256)
  for (let y = 0; y < 256; y++) {
    const n = Math.sin(y * 91.7) * 43758.5453
    const shade = 112 + Math.floor((n - Math.floor(n)) * 64)
    ink.fillStyle = `rgb(${shade},${shade},${shade})`
    ink.globalAlpha = 0.55
    ink.fillRect(0, y, 512, 1)
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.repeat.set(1, 6)
  return map
}

/** Soft elliptical shadow under the base: in Ice it anchors the silver deck on the pale page. */
function contactShadow(base: Group) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ink = canvas.getContext('2d')!
  const fade = ink.createRadialGradient(128, 128, 0, 128, 128, 128)
  fade.addColorStop(0, 'rgba(20,34,54,0.55)')
  fade.addColorStop(0.55, 'rgba(20,34,54,0.32)')
  fade.addColorStop(1, 'rgba(20,34,54,0)')
  ink.fillStyle = fade
  ink.fillRect(0, 0, 256, 256)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const shadow = part(base, new PlaneGeometry(8.4, 5.6), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }), 0, -0.19, 0.08)
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = -1
  shadow.raycast = () => {}
  shadow.visible = false
  return shadow
}

type Finish = [color: number, roughness: number, metalness: number]
const FIRE_FINISH: Record<string, Finish> = {
  shell: [0x111115, 0.65, 0.12], lidShell: [0x111115, 0.65, 0.12], carbon: [0x18181e, 0.57, 0.12],
  inset: [0x28282e, 0.52, 0.12], pad: [0x242428, 0.42, 0.12], rubber: [0x080809, 0.93, 0.12],
  titanium: [0x909096, 0.31, 0.80],
}
// Cool anodised silver: the underside and edges run darker than the top faces so the outline
// always reads against #f4f8fc, while bezel, keys and rubber stay graphite for contrast.
const ICE_FINISH: Record<string, Finish> = {
  shell: [0x7d8794, 0.34, 0.9], lidShell: [0xb4bcc6, 0.3, 0.92], carbon: [0xc2c9d2, 0.32, 0.9],
  inset: [0x9aa3ae, 0.36, 0.85], pad: [0xaeb6c0, 0.24, 0.75], rubber: [0x1a1d22, 0.8, 0.2],
  titanium: [0xdde3ea, 0.2, 1],
}
const BRUSHED = new Set(['lidShell', 'carbon', 'inset'])

export const screenWidth = 5.80
export const screenHeight = screenWidth / 1.6

export function makeThinkPad(screenMap: CanvasTexture) {
  const base = new Group()
  const lid = new Group()
  const carbon = solid(0x18181e, 0.57)
  const shell = solid(0x111115, 0.65)
  const lidShell = solid(0x111115, 0.65)
  const rubber = solid(0x080809, 0.93)
  const titanium = solid(0x909096, 0.31, 0.80)
  const inset = solid(0x28282e, 0.52)
  const pad = solid(0x242428, 0.42)
  const accent = solid(0xff6a45, 0.63)
  const chassis: Record<string, MeshStandardMaterial> = { shell, lidShell, carbon, inset, pad, rubber, titanium }
  const grain = brushedGrain()
  const shadow = contactShadow(base)
  slab(base, shell, 0, -0.012, 0, 6.12, 0.23, 3.95, 0.106)
  slab(base, carbon, 0, 0.105, 0, 6.16, 0.14, 3.98, 0.063)
  slab(base, inset, 0, 0.172, 0.96, 5.89, 0.013, 1.64)
  slab(base, rubber, -0.04, 0.176, -0.66, 5.83, 0.014, 1.69)
  const trackPoint = new Group()
  const { light: backlight, rig: keys, setIce: setKeyboardIce } = keyboard(base, trackPoint)
  for (const x of [-2.48, 2.48]) {
    const hinge = part(base, new CylinderGeometry(0.115, 0.115, 0.56, 24), titanium, x, 0.19, -1.82)
    hinge.rotation.z = Math.PI / 2
    for (const z of [-1.48, 1.49]) slab(base, rubber, x, -0.142, z, 0.63, 0.07, 0.21)
  }
  slab(base, titanium, -0.82, 0.183, 1.02, 2.17, 0.018, 1.22)
  slab(base, pad, -0.82, 0.195, 1.02, 2.14, 0.018, 1.19)
  for (let i = 0; i < 3; i++) {
    const x = -1.55 + i * 0.73
    slab(base, shell, x, 0.207, 0.27, 0.70, 0.063, 0.22)
    if (i !== 1) slab(base, accent, x, 0.238, 0.215, 0.61, 0.006, 0.024)
  }
  const nub = part(trackPoint, new SphereGeometry(0.091, 24, 12), accent, nubX, 0.245, nubZ)
  nub.scale.y = 0.53
  const nubGrain = solid(0xa73221)
  for (let i = 0; i < 26; i++) {
    const r = 0.074 * Math.sqrt(i / 26), a = i * 2.4
    part(trackPoint, new SphereGeometry(0.006, 6, 4), nubGrain, nubX + r * Math.cos(a),
      0.245 + 0.049 * Math.sqrt(1 - (r / 0.091) ** 2), nubZ + r * Math.sin(a))
  }
  batch(trackPoint)
  // Recesses with conductive shells and tongues on the two sidewalls.
  for (const [side, z, length, height] of [[-1,-1.43,0.23,0.076],[-1,-1.03,0.23,0.076],
    [-1,-0.49,0.40,0.105],[-1,0.13,0.36,0.112],[1,0.19,0.36,0.112]]) {
    slab(base, titanium, side*3.061, 0.055, z, 0.045, height+0.029, length+0.036, 0.018)
    slab(base, rubber, side*3.081, 0.055, z, 0.012, height, length, 0.005)
    slab(base, inset, side*3.089, 0.049, z, 0.006, 0.019, length*0.72)
  }
  const jack = part(base, new CircleGeometry(0.060, 20), rubber, -3.083, 0.055, 0.63)
  jack.rotation.y = -Math.PI / 2
  for (let i = 0; i < 17; i++) slab(base, rubber, 3.077, 0.068, -1.52+i*0.068, 0.010, 0.092, 0.034)
  for (let i = 0; i < 38; i++) slab(base, rubber, -1.82+i*0.096, 0.177, -1.62, 0.056, 0.012, 0.024)
  lid.position.set(0, 0.22, -1.82)
  base.add(lid)
  const cy = 2.0
  slab(lid, lidShell, 0, cy, 0, 6.14, 3.97, 0.12, 0.057)
  slab(lid, rubber, 0, cy, 0.060, 6.04, 3.87, 0.033)
  const display = new MeshBasicMaterial({ map: screenMap, toneMapped: false })
  const screen = part(lid, new PlaneGeometry(screenWidth, screenHeight), display, 0, cy, 0.080)
  slab(lid, inset, 0, 3.895, 0.083, 0.45, 0.085, 0.030)
  part(lid, new CircleGeometry(0.029, 20), titanium, -0.05, 3.895, 0.102)
  part(lid, new CircleGeometry(0.020, 20), solid(0x202a37, 0.15), -0.05, 3.895, 0.103)
  slab(lid, shell, 0.053, 3.895, 0.107, 0.085, 0.045, 0.010)
  const badge = document.createElement('canvas')
  badge.width = 512
  badge.height = 120
  const ink = badge.getContext('2d')!
  // Silver lettering on obsidian (Fire), dark graphite lettering on silver (Ice).
  const drawBadge = (ice: boolean) => {
    ink.clearRect(0, 0, badge.width, badge.height)
    ink.shadowBlur = 0
    ink.font = 'italic bold 90px Arial'
    ink.fillStyle = ice ? '#2a3039' : '#a6a6ab'
    ink.fillText('ThinkPad', 8, 99)
    ink.fillStyle = '#ff6a45'
    ink.shadowBlur = 8
    ink.shadowColor = '#ff6a45'
    ink.beginPath()
    ink.arc(119, 39, 8, 0, 2*Math.PI)
    ink.fill()
  }
  drawBadge(false)
  const logo = decal(lid, badge, lidX(0.825), lidY(0.755), -0.064, 1.18, 0.277)
  logo.rotation.set(Math.PI, 0, Math.PI + Math.PI / 6)
  const palmLogo = decal(base, badge, 2.28, 0.185, 1.42, 0.86, 0.202)
  palmLogo.rotation.set(-Math.PI/2, 0, 0.14)
  const decals = stickers(lid)
  batch(base)
  batch(lid)
  // world anchor and emissive for the TrackPoint conduit
  const tip = new Object3D()
  tip.position.set(nubX, 0.296, nubZ)
  base.add(tip)
  const nubGlow = solid(0xff6a45, 0.5)
  nubGlow.emissive.set(0xff6a45)
  nubGlow.emissiveIntensity = 0.25
  trackPoint.traverse(object => { if (object instanceof Mesh && object.material === accent) object.material = nubGlow })
  const badgeMaps = [logo, palmLogo].map(mesh => (mesh.material as MeshBasicMaterial).map!)
  let iceOn: boolean | null = null
  /** Swaps every chassis finish, the keyboard light and the badge ink between Fire and Ice. */
  const setIce = (ice: boolean) => {
    if (ice === iceOn) return
    iceOn = ice
    for (const [name, mat] of Object.entries(chassis)) {
      const [color, roughness, metalness] = (ice ? ICE_FINISH : FIRE_FINISH)[name]
      mat.color.setHex(color)
      mat.roughness = roughness
      mat.metalness = metalness
      mat.envMapIntensity = ice ? 1 : 0
      const map = ice && BRUSHED.has(name) ? grain : null
      if (mat.roughnessMap !== map) { mat.roughnessMap = map; mat.needsUpdate = true }
    }
    shadow.visible = ice
    setKeyboardIce(ice)
    nubGlow.color.setHex(ice ? 0x0284c7 : 0xff6a45)
    nubGlow.emissive.setHex(ice ? 0x38bdf8 : 0xff6a45)
    nubGrain.color.setHex(ice ? 0x0369a1 : 0xa73221)
    accent.color.setHex(ice ? 0x0284c7 : 0xff6a45)
    drawBadge(ice)
    for (const map of badgeMaps) map.needsUpdate = true
  }
  /** Reflection probe for the metal finishes; only weighted in while Ice is on. */
  const setEnvironment = (env: Texture | null) => {
    for (const mat of Object.values(chassis)) {
      mat.envMap = env
      mat.envMapIntensity = iceOn ? 1 : 0
      mat.needsUpdate = true
    }
    for (const sticker of decals.meshes) {
      const mat = sticker.material as MeshStandardMaterial
      mat.envMap = env
      mat.envMapIntensity = sticker.userData.stickerId === 'frieren' ? 0.15 : 0.45
      mat.needsUpdate = true
    }
  }
  return {
    base, lid, screen, display, backlight, keys, tip, nubGlow, setIce, setEnvironment,
    stickers: decals.meshes,
    setFrierenLook: decals.setFrierenLook,
    disposeStickers: () => { decals.dispose(); grain.dispose() },
  }
}
