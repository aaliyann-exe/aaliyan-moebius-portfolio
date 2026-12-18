import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Shape,
  TubeGeometry,
  Vector2,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import type { WorldModelController, WorldModelFrameState } from './types'

const MORPH_TIME = 0.32
const SPARKS = 36
const PUFFS = 10


function paintFace(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  ctx.scale(4, 4)
  ctx.lineCap = 'round'
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(128 + side * 59, 125 + side * 3)
    ctx.scale(side, 1)
    ctx.beginPath()
    ctx.moveTo(-34, 5)
    ctx.bezierCurveTo(-23, -20, 9, -29, 35, -15)
    ctx.bezierCurveTo(33, 9, 11, 26, -34, 5)
    ctx.closePath()
    ctx.fillStyle = '#fffaf3'
    ctx.fill()
    ctx.save()
    ctx.clip()
    oval(-3, 3, 18, 19, '#362020')
    oval(-3, 3, 15, 16, '#7c2f1a')
    oval(-4, 4, 7, 9, '#241a1a')
    oval(-8, -4, 3, 3, '#fffaf3')
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(-34, 5)
    ctx.bezierCurveTo(-20, -23, 13, -30, 39, -19)
    ctx.lineTo(34, -10)
    ctx.quadraticCurveTo(5, -31, -34, 5)
    ctx.fillStyle = '#32231e'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-29, -26)
    ctx.quadraticCurveTo(5, -46, 28, -34)
    ctx.strokeStyle = '#7a5032'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()
  }
  oval(129, 151, 2.4, 2, '#68402e')
  ctx.beginPath()
  ctx.moveTo(83, 170)
  ctx.quadraticCurveTo(128, 180, 171, 164)
  ctx.bezierCurveTo(154, 221, 106, 229, 83, 170)
  ctx.closePath()
  ctx.fillStyle = '#472227'
  ctx.fill()
  ctx.clip()
  oval(134, 205, 29, 15, '#c76b6e')
  ctx.fillStyle = '#fff8ea'
  for (let i = 0; i < 7; i++) {
    const x = 82 + i * 13
    const y = 174 + 3 * Math.sin(i * 0.7) - i * 0.8
    ctx.beginPath()
    ctx.moveTo(x, y - 7)
    ctx.lineTo(x + 6, y + (i % 3 === 0 ? 9 : 5))
    ctx.lineTo(x + 15, y - 7)
    ctx.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function createPlushModel(): WorldModelController {
  const owned = new Set<{ dispose(): void }>()
  const own = <T extends { dispose(): void }>(item: T): T => {
    owned.add(item)
    return item
  }

  const felt = (color: string, roughness = 0.9) => own(new MeshStandardMaterial({ color, roughness }))
  const metal = (color: string, metalness = 0.55, roughness = 0.35) =>
    own(new MeshStandardMaterial({ color, metalness, roughness }))

  const skin = felt('#f1d4b5')

  const sphere = own(new SphereGeometry(1, 28, 20))
  const box = own(new BoxGeometry(1, 1, 1))
  const cone = own(new ConeGeometry(1, 1, 8))
  const cylinder = own(new CylinderGeometry(1, 1, 1, 28))
  const limb = own(new CapsuleGeometry(1, 1.6, 8, 16))
  const ring = own(new TorusGeometry(1, 0.14, 10, 32))

  type V3 = [number, number, number]
  function add(parent: Object3D, geo: BufferGeometry, mat: Material, pos: V3, scale: V3, rot?: V3): Mesh {
    const mesh = new Mesh(geo, mat)
    mesh.position.set(...pos)
    mesh.scale.set(...scale)
    if (rot) mesh.rotation.set(...rot)
    parent.add(mesh)
    return mesh
  }

  const group = new Group()
  const rig = new Group()
  group.add(rig)

  const shirt = felt('#f0eee6')
  const tie = felt('#2f3136')
  const pants = felt('#31343a')
  const belt = felt('#6d4635')
  const silver = metal('#a9adb5')
  const shoe = felt('#f3ede8')
  const sole = felt('#d9535b')
  const blond = felt('#dfa75c')
  const honey = felt('#cc9349')
  const orange = metal('#ff9c47', 0.15, 0.63)
  const chin = metal('#f58634', 0.18, 0.6)
  const iron = felt('#242428')
  const steel = metal('#a3a8b0', 0.55)
  const tooth = felt('#fff8eb')
  const sawTooth = metal('#e3e7eb', 0.45)
  const tongue = felt('#c9383c')

  // XY silhouettes with a softened sewn edge. Coordinates also serve as side profiles.
  function silhouette(points: number[][], depth: number, bevel = 0.008) {
    const outline = new Shape()
    outline.moveTo(points[0][0], points[0][1])
    for (const [x, y] of points.slice(1)) outline.lineTo(x, y)
    outline.closePath()
    const geo = own(new ExtrudeGeometry(outline, {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3,
    }))
    return geo.translate(0, 0, -depth / 2)
  }
  const unit: V3 = [1, 1, 1]
  add(rig, sphere, shirt, [0, -0.23, 0], [0.265, 0.296, 0.195])
  add(rig, sphere, pants, [0, -0.46, 0], [0.257, 0.158, 0.18])
  add(rig, cylinder, belt, [0, -0.429, 0], [0.242, 0.064, 0.173])
  add(rig, box, silver, [0, -0.429, 0.171], [0.083, 0.055, 0.018])
  add(rig, box, belt, [0.005, -0.429, 0.183], [0.052, 0.031, 0.008])
  const collar = silhouette([[-0.064, 0.032], [0.054, 0.019], [0.027, -0.066]], 0.012)
  for (const s of [-1, 1]) {
    add(rig, collar, shirt, [s * 0.076, -0.064, 0.153], [s, 1, 1], [-0.39, s * 0.19, 0])
    add(rig, limb, pants, [s * 0.141, -0.631, 0], [0.117, 0.097, 0.117], [0, 0, s * 0.14])
    const foot: V3 = [s * 0.168, -0.837, 0.05]
    add(rig, sphere, sole, foot, [0.139, 0.054, 0.191])
    add(rig, sphere, shoe, [foot[0], -0.795, foot[2]], [0.134, 0.082, 0.184])
    for (const z of [0.10, 0.145]) add(rig, box, sole, [foot[0], -0.718 - (z - 0.1) * 0.21, z], [0.087, 0.016, 0.014])
  }
  const tieShape = silhouette([[0, 0], [0.025, -0.025], [0.015, -0.057],
    [0.038, -0.241], [0, -0.284], [-0.035, -0.248], [-0.015, -0.057], [-0.025, -0.025]], 0.013)
  add(rig, tieShape, tie, [0, -0.056, 0.184], unit, [-0.09, 0, -0.045])

  const cord = add(rig, cylinder, belt, [0.091, -0.19, 0.204], [0.01, 0.055, 0.01], [Math.PI / 2, 0, 0])
  const winder = add(rig, ring, silver, [0.091, -0.22, 0.23], [0.038, 0.044, 0.038])
  const arms = [-1, 1].map((s) => {
    const arm = new Group()
    arm.position.set(s * 0.235, -0.115, 0)
    arm.rotation.z = s * 0.55
    rig.add(arm)
    add(arm, limb, skin, [0, -0.193, 0], [0.071, 0.083, 0.07])
    add(arm, limb, shirt, [0, -0.052, 0], [0.091, 0.063, 0.09])
    add(arm, cylinder, shirt, [0, -0.115, 0], [0.095, 0.052, 0.094])
    const hand = add(arm, sphere, skin, [0, -0.312, 0.016], [0.082, 0.085, 0.078])
    return { arm, hand, side: s }
  })

  const plushHead = new Group()
  plushHead.position.y = 0.40
  rig.add(plushHead)
  const headScale: V3 = [0.448, 0.427, 0.35]
  add(plushHead, sphere, skin, [0, 0, 0], headScale)
  const faceMat = own(new MeshStandardMaterial({
    map: own(paintFace()), transparent: true, depthWrite: false, roughness: 0.9,
    polygonOffset: true, polygonOffsetFactor: -2,
  }))
  const faceGeo = own(new SphereGeometry(1, 48, 32, Math.PI / 2 - 1.04, 2.08, 0.7, 1.93))
  add(plushHead, faceGeo, faceMat, [0, 0, 0], [0.451, 0.43, 0.353])
  for (const s of [-1, 1]) add(plushHead, sphere, skin, [s * 0.425, -0.04, 0.015], [0.067, 0.09, 0.056])
  add(plushHead, sphere, honey, [0, 0.065, -0.097], [0.466, 0.396, 0.333])
  add(plushHead, sphere, blond, [0, 0.205, -0.01], [0.447, 0.278, 0.34])
  // Broad locks curl from the scalp into fine, off-centre tips.
  const lock = silhouette([[-0.098, 0.086], [-0.049, 0.127], [0.032, 0.117],
    [0.093, 0.056], [0.078, -0.045], [0.027, -0.141], [-0.076, -0.234],
    [-0.044, -0.122], [-0.069, -0.034]], 0.037)
  // Round the cloth across each lock and sweep its root back into the crown.
  const vertices = lock.getAttribute('position')
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i)
    const y = vertices.getY(i)
    vertices.setZ(i, vertices.getZ(i) + 0.027 - 2.4 * x * x - 2.3 * Math.max(0, y) ** 2)
  }
  lock.computeVertexNormals()
  for (let i = 0; i < 12; i++) {
    const a = 1.05 + i * (Math.PI * 2 - 2.1) / 11
    add(plushHead, lock, i % 3 ? blond : honey,
      [0.438 * Math.sin(a), 0.107 + 0.029 * Math.cos(3 * a), 0.322 * Math.cos(a) - 0.055],
      [1.14, 1.14, 1], [-0.40, a, 0.21])
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.308
    add(plushHead, lock, i === -2 ? honey : blond,
      [0.438 * Math.sin(a), 0.22 - 0.045 * Math.abs(i) / 3, 0.322 * Math.cos(a)],
      [1.04, i === 0 ? 1.23 : 0.93 + 0.07 * Math.cos(i * 3), 1], [-0.38, a, 0.10 - i * 0.09])
  }
  for (const s of [-1, 1]) add(plushHead, lock, blond, [s * 0.042, 0.427, -0.02],
    [0.52, 0.57, 0.72], [0, 0, s * 2.29])

  const rigHead = new Group()
  rigHead.position.y = 0.394
  rig.add(rigHead)
  const profile = (points: number[][], width: number, mat: Material, bevel: number) =>
    add(rigHead, silhouette(points, width, bevel), mat, [0, 0, 0], unit, [0, -Math.PI / 2, 0])
  profile([[-0.36, -0.22], [-0.405, 0.08], [-0.33, 0.265], [-0.12, 0.31], [0.02, -0.18]], 0.47, iron, 0.038)
  profile([[-0.3, 0.01], [-0.31, 0.20], [-0.21, 0.315], [0.045, 0.35],
    [0.256, 0.26], [0.423, 0.083], [0.45, 0.012]], 0.55, orange, 0.042)
  profile([[-0.22, -0.245], [-0.17, -0.013], [0.17, -0.021], [0.13, -0.23]], 0.47, iron, 0.035)
  profile([[-0.26, -0.20], [0.38, -0.248], [0.411, -0.31], [0.20, -0.338], [-0.19, -0.284]], 0.49, chin, 0.029)
  for (const s of [-1, 1]) {
    add(rigHead, sphere, iron, [s * 0.263, -0.117, -0.138], [0.056, 0.161, 0.187])
    for (let i = 0; i < 4; i++) {
      add(rigHead, limb, iron, [s * 0.318, 0.068, -0.15 + i * 0.07],
        [0.009, 0.043 - i * 0.004, 0.012], [-0.55, 0, 0])
    }
  }
  const handle = own(new TubeGeometry(new CatmullRomCurve3([
    new Vector3(0, 0.28, 0.20), new Vector3(0, 0.444, 0.153),
    new Vector3(0, 0.456, -0.17), new Vector3(0, 0.407, -0.296), new Vector3(0, 0.195, -0.265),
  ]), 32, 0.045, 10, false))
  add(rigHead, handle, iron, [0, 0, 0], unit)
  const fang = silhouette([[-0.5, 0], [0.5, 0], [0.06, -1]], 0.28, 0.035)
  for (const upper of [true, false]) {
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + Math.PI * i / 10
      const height = 0.082 + 0.035 * Math.abs(Math.sin(i * 2))
      add(rigHead, fang, tooth,
        [0.262 * Math.sin(a), upper ? 0.002 : -0.25, 0.072 + (upper ? 0.373 : 0.308) * Math.cos(a)],
        [0.086, upper ? height : -height * 0.82, 0.081], [0, a, 0])
    }
  }
  const tongueCurve = new CatmullRomCurve3([
    new Vector3(0, -0.19, 0.15), new Vector3(-0.019, -0.168, 0.39),
    new Vector3(-0.09, -0.146, 0.49), new Vector3(-0.174, -0.10, 0.57),
  ])
  add(rigHead, own(new TubeGeometry(tongueCurve, 24, 0.052, 12, false)), tongue, [0, -0.072, 0], [1, 0.52, 1])
  add(rigHead, sphere, tongue, [-0.174, -0.124, 0.57], [0.05, 0.027, 0.053])

  const matrix = new Matrix4()
  const quat = new Quaternion()
  const vec = new Vector3()
  const size = new Vector3()
  const forward = new Vector3(0, 0, 1)
  const saws: Array<(distance: number) => void> = []
  function makeSaw(parent: Group, halfLength: number, radius: number, count: number) {
    const mount = new Group()
    parent.add(mount)
    const path = new Shape()
    path.moveTo(-halfLength, -radius)
    path.lineTo(halfLength, -radius)
    path.absarc(halfLength, 0, radius, -Math.PI / 2, Math.PI / 2, false)
    path.lineTo(-halfLength, radius)
    path.absarc(-halfLength, 0, radius, Math.PI / 2, 3 * Math.PI / 2, false)
    const bar = own(new ExtrudeGeometry(path, { depth: 0.026, bevelEnabled: false, curveSegments: 16 }))
    bar.translate(0, 0, -0.013)
    add(mount, bar, iron, [0, 0, 0], unit)
    add(mount, bar, steel, [0, 0, 0], [0.974, 0.90, 1.22])
    const teeth = own(new InstancedMesh(cone, sawTooth, count))
    mount.add(teeth)
    const perimeter = 4 * halfLength + 2 * Math.PI * radius
    const samples = path.getSpacedPoints(256)
    const point = new Vector2()
    let phase = 0
    function advance(distance: number) {
      phase = (phase + distance / perimeter) % 1
      for (let i = 0; i < count; i++) {
        const u = ((phase + i / count) % 1) * (samples.length - 1)
        const index = Math.floor(u)
        const from = samples[index]
        const to = samples[index + 1]
        point.lerpVectors(from, to, u - index)
        const angle = Math.atan2(to.y - from.y, to.x - from.x)
        vec.set(point.x + Math.sin(angle) * 0.007, point.y - Math.cos(angle) * 0.007, 0)
        quat.setFromAxisAngle(forward, angle - Math.PI + 0.35)
        size.set(perimeter / count * 0.48, radius * 0.40, 0.019)
        teeth.setMatrixAt(i, matrix.compose(vec, quat, size))
      }
      teeth.instanceMatrix.needsUpdate = true
    }
    advance(0)
    teeth.frustumCulled = false
    saws.push(advance)
    return mount
  }
  const crest = makeSaw(rigHead, 0.29, 0.12, 26)
  crest.position.set(0, 0.254, 0.478)
  crest.rotation.order = 'YXZ'
  crest.rotation.set(0, -Math.PI / 2, 0.24)
  const gear = arms.map(({ arm, side }) => {
    const unit = new Group()
    arm.add(unit)
    add(unit, limb, chin, [0, -0.267, 0], [0.085, 0.062, 0.085])
    const saw = makeSaw(unit, 0.141, 0.078, 20)
    saw.position.set(0, -0.437, 0.066)
    saw.rotation.set(-0.27, side * 0.37, -Math.PI / 2)
    return unit
  })

  const sparkMat = own(
    new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  )
  const puffMat = own(new MeshBasicMaterial({ color: '#fffaf5', transparent: true, depthWrite: false }))

  function makePool(mat: Material, count: number) {
    const mesh = own(new InstancedMesh(sphere, mat, count))
    mesh.frustumCulled = false
    group.add(mesh)
    const bits = Array.from({ length: count }, () => ({
      p: new Vector3(),
      v: new Vector3(),
      life: 0,
      max: 1,
      size: 0,
    }))
    return { mesh, bits, next: 0 }
  }
  type Pool = ReturnType<typeof makePool>

  const sparks = makePool(sparkMat, SPARKS)
  const puffs = makePool(puffMat, PUFFS)
  const gold = new Color('#ff983f')
  const pink = new Color('#cd3043')
  for (let i = 0; i < SPARKS; i++) sparks.mesh.setColorAt(i, i % 3 ? gold : pink)

  function emit(pool: Pool, origin: Vector3, speed: number, radius: number, life: number): void {
    const bit = pool.bits[pool.next]
    pool.next = (pool.next + 1) % pool.bits.length
    bit.p.copy(origin)
    bit.v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.3).normalize()
    bit.v.multiplyScalar(speed * (0.5 + Math.random()))
    bit.max = bit.life = life * (0.7 + Math.random() * 0.6)
    bit.size = radius
  }

  function animatePool(pool: Pool, step: number, gravity: number, grow: number): void {
    let alive = false
    pool.bits.forEach((bit, i) => {
      let s = 0
      if (bit.life > 0) {
        bit.life -= step
        bit.v.y -= gravity * step
        bit.p.addScaledVector(bit.v, step)
        const k = Math.max(0, bit.life / bit.max)
        // Sparks shrink out; steam swells, then collapses.
        s = bit.size * (grow ? (1 + grow * (1 - k)) * Math.min(1, k * 2.5) : k)
        alive = true
      }
      quat.identity()
      pool.mesh.setMatrixAt(i, matrix.compose(bit.p, quat, size.setScalar(s)))
    })
    pool.mesh.instanceMatrix.needsUpdate = true
    pool.mesh.visible = alive
  }

  function clearPool(pool: Pool): void {
    for (const bit of pool.bits) bit.life = 0
    pool.mesh.visible = false
  }
  clearPool(sparks)
  clearPool(puffs)

  // ── State ──────────────────────────────────────────────────────
  let machine = false
  let shown = false
  let morph = -1
  let burst = false
  let reduced = false
  let t = 0
  let idleSpark = 0
  const chest = new Vector3(0.091, -0.20, 0.30)

  function show(next: boolean): void {
    shown = next
    plushHead.visible = !next
    rigHead.visible = next
    for (const unit of gear) unit.visible = next
    for (const { hand } of arms) hand.visible = !next
  }
  show(false)

  return {
    id: 'anime',
    group,
    update(_time: number, dt: number, state: WorldModelFrameState): void {
      // Accept seconds or milliseconds.
      const step = Math.max(0, dt > 1 ? dt / 1000 : dt)
      if (!state.reducedMotion) t += step
      reduced = state.reducedMotion

      let scaleY = 1
      let scaleXZ = 1
      let yank = 0
      if (morph >= 0) {
        morph += step
        const k = Math.min(1, morph / MORPH_TIME)
        if (reduced || k >= 0.4) {
          if (shown !== machine) show(machine)
          if (!burst && !reduced) {
            burst = true
            for (let i = 0; i < SPARKS; i++) emit(sparks, chest, 2.2, 0.028, 0.45)
            for (let i = 0; i < PUFFS; i++) emit(puffs, chest, 0.8, 0.09, 0.55)
          }
        }
        if (!reduced) {
          yank = Math.sin(Math.min(1, k / 0.5) * Math.PI)
          // Squash on anticipation, then a damped overshoot.
          const wave =
            k < 0.4
              ? -Math.sin((k / 0.4) * (Math.PI / 2)) * 0.16
              : Math.cos(((k - 0.4) / 0.6) * Math.PI * 2.5) * (1 - k) * 0.3
          scaleY = 1 + wave
          scaleXZ = 1 - wave * 0.6
        }
        if (k >= 1 || reduced) morph = -1
      }

      winder.position.z = 0.23 + yank * 0.16
      cord.scale.y = 0.055 + yank * 0.16
      cord.position.z = 0.204 + yank * 0.08
      winder.rotation.z = morph >= 0 ? morph * 30 : 0
      rig.scale.set(scaleXZ, scaleY, scaleXZ)

      const follow = reduced ? 1 : 1 - Math.exp(-step * 8)
      const aimX = state.hovered && !reduced ? state.pointerX * 0.45 : 0
      const aimY = state.hovered && !reduced ? state.pointerY * 0.15 : 0
      group.rotation.y += (aimX - group.rotation.y) * follow
      group.rotation.x += (aimY - group.rotation.x) * follow

      // Chainsaw Man faces the viewer head-on; the plush keeps its slight idle turn.
      rig.rotation.y = shown ? 0 : -0.08
      const rev = shown && !reduced
      rig.position.x = rev ? Math.sin(t * 83) * 0.004 : 0
      rig.position.y = reduced ? 0 : Math.sin(t * 1.6) * 0.02 + (rev ? Math.sin(t * 97) * 0.003 : 0)
      plushHead.rotation.z = reduced ? 0 : Math.sin(t * 1.1) * 0.045
      for (const { arm, side } of arms) {
        arm.rotation.z = side * (0.55 + (shown ? 0.3 : 0) + (reduced ? 0 : Math.sin(t * 1.6 + side) * 0.05))
        arm.rotation.x = shown ? -0.35 : 0
      }

      if (rev) {
        const boost = state.hovered ? 1.8 : 1
        for (const advance of saws) advance(0.85 * boost * step)
        idleSpark -= step
        if (idleSpark <= 0) {
          idleSpark = 0.35 + Math.random() * 0.6
          const unit = gear[Math.random() < 0.5 ? 0 : 1]
          unit.updateWorldMatrix(true, false)
          group.updateWorldMatrix(true, false)
          vec.set(0, -0.68, 0)
          group.worldToLocal(unit.localToWorld(vec))
          const origin = vec
          for (let i = 0; i < 4; i++) emit(sparks, origin, 1.1, 0.018, 0.3)
        }
      }

      if (reduced) {
        clearPool(sparks)
        clearPool(puffs)
      } else {
        animatePool(sparks, step, 4, 0)
        animatePool(puffs, step, -0.6, 1.2)
      }
    },
    onClick(): void {
      machine = !machine
      morph = 0
      burst = false
    },
    dispose(): void {
      for (const item of owned) item.dispose()
      owned.clear()
      group.clear()
    },
  }
}
