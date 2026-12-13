import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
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

/**
 * Original character: a plush workshop apprentice who, on click, seals into the
 * "Millwright" rig (porthole helmet, saw-disc crest, twin forearm saws).
 */
const MORPH_TIME = 0.32
const SPARKS = 36
const PUFFS = 10
const HEAD_R = 0.39

function paintFace(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = 'round'

  for (const x of [78, 178]) {
    ctx.fillStyle = '#3b2540'
    ctx.beginPath()
    ctx.ellipse(x, 112, 17, 23, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x + 6, 103, 6, 0, Math.PI * 2)
    ctx.fill()
    // Stitched brow.
    ctx.strokeStyle = '#5a2f4f'
    ctx.lineWidth = 6
    ctx.setLineDash([9, 7])
    ctx.beginPath()
    ctx.moveTo(x - 20, 76)
    ctx.quadraticCurveTo(x, 66, x + 20, 76)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(226, 104, 112, 0.38)'
    ctx.beginPath()
    ctx.ellipse(x + (x < 128 ? -14 : 14), 148, 19, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Small gap-toothed smile.
  ctx.fillStyle = '#6d2436'
  ctx.beginPath()
  ctx.moveTo(98, 156)
  ctx.quadraticCurveTo(128, 162, 158, 156)
  ctx.quadraticCurveTo(128, 200, 98, 156)
  ctx.fill()
  ctx.fillStyle = '#fff8ec'
  ctx.fillRect(113, 159, 12, 11)
  ctx.fillRect(131, 159, 12, 11)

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

  const skin = felt('#e9b996')
  const hair = felt('#6e2f5c', 0.95)
  const coat = felt('#d8a22b')
  const denim = felt('#2d3a66')
  const boot = felt('#5b3326')
  const thread = felt('#f3e6c8')
  const brass = metal('#c99a3e', 0.7, 0.3)
  const enamel = metal('#2546a8')
  const iron = metal('#2b2a31', 0.65, 0.45)
  const steel = metal('#cfd3da', 0.85, 0.25)
  const glow = own(new MeshBasicMaterial({ color: '#b9ffd2', toneMapped: false }))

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

  // ── Shared body ────────────────────────────────────────────────
  add(rig, sphere, coat, [0, -0.17, 0], [0.29, 0.35, 0.23])
  add(rig, sphere, denim, [0, -0.36, 0], [0.285, 0.2, 0.235])
  add(rig, box, denim, [0, -0.19, 0.215], [0.27, 0.24, 0.035])
  for (const s of [-1, 1]) {
    add(rig, box, denim, [s * 0.13, -0.02, 0.21], [0.05, 0.17, 0.03], [-0.25, 0, s * 0.12])
    add(rig, sphere, brass, [s * 0.11, -0.09, 0.245], [0.028, 0.028, 0.015])
    add(rig, limb, denim, [s * 0.14, -0.6, 0], [0.11, 0.1, 0.11])
    add(rig, sphere, boot, [s * 0.15, -0.8, 0.05], [0.135, 0.1, 0.18])
  }
  // Seam stitches down the bib and along its pocket.
  for (let i = 0; i < 5; i++) {
    add(rig, box, thread, [-0.08 + i * 0.04, -0.23, 0.236], [0.022, 0.008, 0.004])
    add(rig, box, thread, [0, -0.44 + i * 0.03, 0.233 - i * 0.001], [0.008, 0.018, 0.004])
  }
  add(rig, ring, coat, [0, 0.11, 0], [0.19, 0.19, 0.19], [Math.PI / 2, 0, 0])

  // Chest winder: yanked forward and spun during the change.
  const winder = new Group()
  winder.position.set(0, -0.08, 0.25)
  rig.add(winder)
  add(winder, cylinder, brass, [0, 0, 0], [0.018, 0.07, 0.018], [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) add(winder, ring, steel, [s * 0.038, 0, 0.045], [0.036, 0.036, 0.036])

  const arms = [-1, 1].map((s) => {
    const arm = new Group()
    arm.position.set(s * 0.27, -0.03, 0)
    arm.rotation.z = s * 0.55
    rig.add(arm)
    add(arm, limb, coat, [0, -0.17, 0], [0.085, 0.085, 0.085])
    add(arm, ring, thread, [0, -0.28, 0], [0.085, 0.085, 0.045], [Math.PI / 2, 0, 0])
    const hand = add(arm, sphere, skin, [0, -0.36, 0], [0.085, 0.09, 0.08])
    return { arm, hand, side: s }
  })

  // ── Plush head ─────────────────────────────────────────────────
  const plushHead = new Group()
  plushHead.position.y = 0.45
  rig.add(plushHead)
  add(plushHead, sphere, skin, [0, 0, 0], [HEAD_R, HEAD_R * 0.94, HEAD_R * 0.92])
  const faceMat = own(
    new MeshStandardMaterial({ map: own(paintFace()), transparent: true, roughness: 0.9, depthWrite: false }),
  )
  const faceGeo = own(new SphereGeometry(1, 32, 24, Math.PI / 2 - 0.85, 1.7, 0.8, 1.6))
  add(plushHead, faceGeo, faceMat, [0, 0, 0], [HEAD_R * 1.006, HEAD_R * 0.946, HEAD_R * 0.926])
  for (const s of [-1, 1]) add(plushHead, sphere, skin, [s * 0.38, -0.03, 0], [0.06, 0.08, 0.05])
  add(plushHead, sphere, skin, [0, -0.045, 0.362], [0.035, 0.028, 0.025])

  // Curly mop: overlapping felt pom-poms plus two tied buns.
  const curls = 46
  for (let i = 0; i < curls; i++) {
    const y = 1 - (i / curls) * 1.15
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const a = i * 2.39996
    const x = Math.cos(a) * r
    const z = Math.sin(a) * r
    if (z > 0.35 && y < 0.62) continue
    const size = 0.095 + (i % 3) * 0.014
    add(plushHead, sphere, hair, [x * 0.37, y * 0.35 + 0.02, z * 0.34 - 0.02], [size, size, size])
  }
  for (const s of [-1, 1]) {
    add(plushHead, sphere, hair, [s * 0.31, 0.32, -0.05], [0.135, 0.135, 0.135])
    add(plushHead, ring, coat, [s * 0.26, 0.27, -0.045], [0.08, 0.08, 0.08], [Math.PI / 2, -s * 0.7, 0])
  }
  // Goggles pushed up on the forehead.
  for (const s of [-1, 1]) {
    add(plushHead, ring, brass, [s * 0.11, 0.23, 0.33], [0.085, 0.085, 0.14], [-0.55, s * 0.28, 0])
    add(plushHead, sphere, enamel, [s * 0.11, 0.23, 0.325], [0.075, 0.075, 0.025], [-0.55, s * 0.28, 0])
  }
  add(plushHead, box, boot, [0, 0.235, 0.345], [0.06, 0.025, 0.025])

  // ── Millwright form ────────────────────────────────────────────
  const rigHead = new Group()
  rigHead.position.y = 0.45
  rig.add(rigHead)
  add(rigHead, sphere, enamel, [0, 0, 0], [0.4, 0.39, 0.37])
  add(rigHead, cylinder, brass, [0, -0.32, 0], [0.29, 0.09, 0.27])
  add(rigHead, cylinder, iron, [0, -0.01, 0.34], [0.2, 0.09, 0.2], [Math.PI / 2, 0, 0])
  add(rigHead, ring, brass, [0, -0.01, 0.39], [0.2, 0.2, 0.2])
  add(rigHead, sphere, glow, [0, -0.01, 0.385], [0.155, 0.155, 0.035])
  add(rigHead, box, iron, [0, -0.01, 0.425], [0.025, 0.32, 0.015])
  add(rigHead, box, iron, [0, -0.01, 0.425], [0.32, 0.025, 0.015])
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    add(rigHead, sphere, steel, [Math.cos(a) * 0.235, Math.sin(a) * 0.235 - 0.01, 0.34], [0.022, 0.022, 0.022])
  }
  for (const s of [-1, 1]) {
    add(rigHead, cylinder, brass, [s * 0.4, -0.02, 0], [0.11, 0.09, 0.11], [0, 0, Math.PI / 2])
    add(rigHead, cylinder, iron, [s * 0.33, 0.21, -0.18], [0.045, 0.3, 0.045], [-0.35, 0, -s * 0.35])
  }

  type Saw = { spin: Group; speed: number }
  const saws: Saw[] = []
  const matrix = new Matrix4()
  const quat = new Quaternion()
  const vec = new Vector3()
  const size = new Vector3()
  const forward = new Vector3(0, 0, 1)

  /** Circular blade in the XY plane with hooked teeth; spins about Z. */
  function makeSaw(parent: Object3D, radius: number, speed: number): Group {
    const mount = new Group()
    const spin = new Group()
    mount.add(spin)
    parent.add(mount)
    add(spin, cylinder, steel, [0, 0, 0], [radius, 0.028, radius], [Math.PI / 2, 0, 0])
    add(spin, cylinder, brass, [0, 0, 0], [radius * 0.34, 0.06, radius * 0.34], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      add(spin, box, iron, [Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62, 0], [radius * 0.34, 0.025, 0.036], [0, 0, a + 0.5])
    }
    const count = 18
    const teeth = own(new InstancedMesh(cone, steel, count))
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      quat.setFromAxisAngle(forward, a - Math.PI / 2 - 0.5)
      vec.set(Math.cos(a) * radius * 1.07, Math.sin(a) * radius * 1.07, 0)
      size.set(radius * 0.11, radius * 0.28, 0.02)
      teeth.setMatrixAt(i, matrix.compose(vec, quat, size))
    }
    spin.add(teeth)
    saws.push({ spin, speed })
    return mount
  }

  const crest = makeSaw(rigHead, 0.23, -9)
  crest.position.set(0, 0.41, 0.02)
  crest.rotation.y = Math.PI / 2 - 0.45

  const gear = arms.map(({ arm, side }) => {
    const unit = new Group()
    arm.add(unit)
    add(unit, cylinder, enamel, [0, -0.27, 0], [0.11, 0.2, 0.11])
    add(unit, ring, brass, [0, -0.17, 0], [0.11, 0.11, 0.09], [Math.PI / 2, 0, 0])
    add(unit, box, iron, [0, -0.41, 0], [0.07, 0.14, 0.07])
    const saw = makeSaw(unit, 0.16, side * 14)
    saw.position.set(0, -0.52, 0.02)
    saw.rotation.y = -side * 0.35
    return unit
  })

  const armor = new Group()
  rig.add(armor)
  add(armor, sphere, enamel, [0, -0.13, 0.13], [0.23, 0.2, 0.13])
  add(armor, ring, brass, [0, -0.33, 0], [0.265, 0.22, 0.2], [Math.PI / 2, 0, 0])

  // ── Sparks and steam (pooled instances) ────────────────────────
  const sparkMat = own(
    new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  )
  const puffMat = own(new MeshBasicMaterial({ color: '#e7e1ee', transparent: true, depthWrite: false }))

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
  const gold = new Color('#ffd45a')
  const pink = new Color('#ff5f8f')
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
  let idleSpark = 0
  const chest = new Vector3(0, 0.05, 0.3)

  function show(next: boolean): void {
    shown = next
    plushHead.visible = !next
    rigHead.visible = armor.visible = next
    for (const unit of gear) unit.visible = next
    for (const { hand } of arms) hand.visible = !next
  }
  show(false)

  return {
    id: 'anime',
    group,
    update(time: number, dt: number, state: WorldModelFrameState): void {
      // Accept seconds or milliseconds.
      const step = Math.min(dt > 1 ? dt / 1000 : dt, 0.05)
      const t = time > 1000 ? time / 1000 : time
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

      winder.position.z = 0.25 + yank * 0.16
      winder.rotation.z = morph >= 0 ? morph * 30 : 0
      rig.scale.set(scaleXZ, scaleY, scaleXZ)

      const follow = 1 - Math.exp(-step * 8)
      const aimX = state.hovered && !reduced ? state.pointerX * 0.45 : 0
      const aimY = state.hovered && !reduced ? state.pointerY * 0.15 : 0
      group.rotation.y += (aimX - group.rotation.y) * follow
      group.rotation.x += (aimY - group.rotation.x) * follow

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
        for (const saw of saws) saw.spin.rotation.z += saw.speed * boost * step
        idleSpark -= step
        if (idleSpark <= 0) {
          idleSpark = 0.35 + Math.random() * 0.6
          const unit = gear[Math.random() < 0.5 ? 0 : 1]
          unit.updateWorldMatrix(true, false)
          group.updateWorldMatrix(true, false)
          vec.set(0, -0.68, 0)
          group.worldToLocal(unit.localToWorld(vec))
          const origin = vec.clone()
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
