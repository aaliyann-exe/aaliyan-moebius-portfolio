import {
  AmbientLight,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three'
import type { WorldModelController, WorldModelFrameState } from './types'

const R = 0.55
const TUBE = 0.3
const Z_SQUASH = 0.85
const QUARTER = Math.PI / 2
const RODS_PER_QUARTER = 11
const DOTS_PER_QUARTER = 7
const CRUMB_POOL = 100
const CRUMBS_PER_BITE = 25
const SPRINKLES = ['#ffffff', '#e8388a', '#35b5a6', '#f7d85c']

/** Shared by every quarter seam, so neighbours interlock and an exposed end reads as a bite. */
const scallop = (v: number) => 0.075 * Math.abs(Math.sin(v * 3)) - 0.035

/** Point on the (squashed) torus: u around the ring, v around the tube (+z = top). */
function torusPoint(u: number, v: number, r: number, out = new Vector3()): Vector3 {
  const d = R + r * Math.cos(v)
  return out.set(d * Math.cos(u), d * Math.sin(u), r * Math.sin(v) * Z_SQUASH)
}

function torusNormal(u: number, v: number, out = new Vector3()): Vector3 {
  return out.set(Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v) / Z_SQUASH).normalize()
}

type Sample = (s: number, t: number, pos: Vector3, normal: Vector3, color: Color) => void

function gridGeometry(segS: number, segT: number, sample: Sample): BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const index: number[] = []
  const p = new Vector3()
  const n = new Vector3()
  const c = new Color()
  for (let i = 0; i <= segS; i++) {
    for (let j = 0; j <= segT; j++) {
      sample(i / segS, j / segT, p, n, c)
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < segS; i++) {
    for (let j = 0; j < segT; j++) {
      const a = i * (segT + 1) + j
      const b = a + segT + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(index)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function elasticOut(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((Math.PI * 2) / 3)) + 1
}

interface Quarter {
  group: Group
  startCap: Mesh
  endCap: Mesh
}

export function createDonutModel(): WorldModelController {
  const group = new Group()
  const tilt = new Group()
  const body = new Group()
  tilt.add(body)
  group.add(tilt)

  // Lights are scoped to the group so the model reads correctly on an unlit stage.
  const key = new DirectionalLight('#fff4ec', 1.5)
  key.position.set(-1.5, 2, 3)
  group.add(new AmbientLight('#ffffff', 1.25), key)

  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item)
    return item
  }
  const rand = seeded(1337)

  const doughMat = track(new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide }))
  const icingMat = track(new MeshPhysicalMaterial({
    color: '#4a2419', roughness: 0.27, clearcoat: 0.68, clearcoatRoughness: 0.18, side: DoubleSide,
  }))
  const sprinkleMat = track(new MeshStandardMaterial({ roughness: 0.4 }))
  const crumbMat = track(new MeshStandardMaterial({ roughness: 0.7 }))
  const rodGeo = track(new CapsuleGeometry(0.014, 0.055, 2, 6))
  const dotGeo = track(new SphereGeometry(0.019, 8, 6))

  const doughColor = new Color('#e3b579')
  const ringColor = new Color('#f0d3a5')
  const crumbA = new Color('#f7dfb4')
  const crumbB = new Color('#dca662')

  const capGeometry = (end: number, facing: 1 | -1) =>
    track(
      gridGeometry(6, 28, (rho, t, pos, normal, color) => {
        const v = t * Math.PI * 2
        const crater = rho < 1 ? (rand() - 0.5) * 0.05 : 0
        const u = end + scallop(v) * rho + crater
        torusPoint(u, v, TUBE * rho, pos)
        normal.set(-Math.sin(end), Math.cos(end), 0).multiplyScalar(facing)
        color.copy(rand() > 0.8 ? crumbB : crumbA)
        if (rho === 1) color.copy(doughColor)
      }),
    )

  const matrix = new Matrix4()
  const quat = new Quaternion()
  const up = new Vector3(0, 1, 0)
  const unit = new Vector3(1, 1, 1)
  const pos = new Vector3()
  const dir = new Vector3()
  const normal = new Vector3()

  const quarters: Quarter[] = Array.from({ length: 4 }, (_, q) => {
    const a0 = q * QUARTER
    const quarter = new Group()

    const dough = track(
      gridGeometry(32, 28, (s, t, p, n, c) => {
        const v = t * Math.PI * 2
        const u = a0 + s * QUARTER + scallop(v)
        torusPoint(u, v, TUBE, p)
        torusNormal(u, v, n)
        const equator = Math.max(0, 1 - Math.abs(Math.sin(v + 0.1)) * 2.6)
        c.copy(doughColor).lerp(ringColor, equator)
      }),
    )

    const icing = track(
      gridGeometry(48, 20, (s, t, p, n, c) => {
        const base = a0 + s * QUARTER
        const outer = 0.3 + 0.17 * Math.sin(base * 12) + 0.08 * Math.sin(base * 20 + 1)
        const inner = Math.PI - 0.55 - 0.14 * Math.sin(base * 8 + 2)
        const v = outer + (inner - outer) * t
        const u = base + scallop(v)
        const lip = Math.min(1, Math.sin(Math.PI * t) * 3.5)
        torusPoint(u, v, TUBE + 0.006 + 0.026 * lip, p)
        torusNormal(u, v, n)
        c.set('#ffffff')
      }),
    )

    const startCap = new Mesh(capGeometry(a0, -1), doughMat)
    const endCap = new Mesh(capGeometry(a0 + QUARTER, 1), doughMat)

    const rods = track(new InstancedMesh(rodGeo, sprinkleMat, RODS_PER_QUARTER))
    const dots = track(new InstancedMesh(dotGeo, sprinkleMat, DOTS_PER_QUARTER))
    for (const mesh of [rods, dots]) {
      for (let i = 0; i < mesh.count; i++) {
        const v = 0.6 + rand() * 1.75
        const u = a0 + ((i + 0.2 + rand() * 0.6) / mesh.count) * QUARTER + scallop(v)
        torusPoint(u, v, TUBE + 0.042, pos)
        torusNormal(u, v, normal)
        const angle = rand() * Math.PI
        // Random direction in the tangent plane.
        dir.set(-Math.sin(u), Math.cos(u), 0).applyAxisAngle(normal, angle)
        quat.setFromUnitVectors(up, dir.normalize())
        mesh.setMatrixAt(i, matrix.compose(pos, quat, unit))
        mesh.setColorAt(i, new Color(SPRINKLES[Math.floor(rand() * SPRINKLES.length)]))
      }
    }

    quarter.add(new Mesh(dough, doughMat), new Mesh(icing, icingMat), startCap, endCap, rods, dots)
    body.add(quarter)
    return { group: quarter, startCap, endCap }
  })

  const crumbs = track(
    new InstancedMesh(track(new IcosahedronGeometry(0.034, 0)), crumbMat, CRUMB_POOL),
  )
  crumbs.frustumCulled = false
  const particles = Array.from({ length: CRUMB_POOL }, () => ({
    life: 0,
    size: 1,
    p: new Vector3(),
    v: new Vector3(),
  }))
  const hidden = new Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < CRUMB_POOL; i++) {
    crumbs.setMatrixAt(i, hidden)
    crumbs.setColorAt(i, new Color(['#f89cb8', '#f48fb1', '#e3b579', '#f0d3a5'][i % 4]))
  }
  group.add(crumbs)

  let bites = 0
  let cursor = 0
  let recoil = 0
  let waiting = 0
  let pop = 1
  let reduced = false

  tilt.rotation.x = -0.6

  function refresh(): void {
    quarters.forEach((quarter, q) => {
      quarter.group.visible = q >= bites
      quarter.startCap.visible = bites > 0 && (q + 3) % 4 < bites
      quarter.endCap.visible = bites > 0 && (q + 1) % 4 < bites
    })
  }
  refresh()

  function burst(q: number): void {
    tilt.updateMatrix()
    body.updateMatrix()
    for (let i = 0; i < CRUMBS_PER_BITE; i++) {
      const particle = particles[cursor]
      cursor = (cursor + 1) % CRUMB_POOL
      const u = q * QUARTER + Math.random() * QUARTER
      torusPoint(u, Math.random() * Math.PI, TUBE, particle.p)
      particle.p.applyMatrix4(body.matrix).applyMatrix4(tilt.matrix)
      particle.v.set(
        particle.p.x * (0.6 + Math.random()) + (Math.random() - 0.5) * 0.8,
        particle.p.y * (0.6 + Math.random()) + 0.4 + Math.random(),
        0.2 + Math.random() * 0.9,
      )
      particle.life = 0.6 + Math.random() * 0.4
      particle.size = 0.6 + Math.random() * 0.9
    }
  }

  return {
    id: 'blender',
    group,
    setIceTheme(ice) {
      icingMat.color.set(ice ? '#fffaf3' : '#4a2419')
      icingMat.roughness = ice ? 0.21 : 0.27
    },
    onClick() {
      if (bites >= 4) return
      if (!reduced) {
        burst(bites)
        recoil = 1
      }
      bites++
      refresh()
      if (bites === 4) waiting = 0.9
    },
    update(time: number, dt: number, state: WorldModelFrameState) {
      // Accept seconds or milliseconds; clamp long frames.
      const step = Math.min(dt > 1 ? dt / 1000 : dt, 0.05)
      reduced = state.reducedMotion

      if (waiting > 0) {
        waiting -= step
        if (waiting <= 0) {
          bites = 0
          pop = 0
          refresh()
        }
      }
      pop = Math.min(1, pop + step / (reduced ? 0.15 : 0.7))
      recoil = Math.max(0, recoil - step * 4)

      const px = reduced ? 0 : state.pointerX
      const py = reduced ? 0 : state.pointerY
      const ease = 1 - Math.exp(-step * 8)
      tilt.rotation.x += (-0.6 + py * 0.35 - tilt.rotation.x) * ease
      tilt.rotation.y += (px * 0.4 - tilt.rotation.y) * ease

      const shake = recoil * Math.sin(recoil * 18)
      const scale = Math.max(0.001, reduced ? pop : elasticOut(pop))
      body.scale.set(scale * (1 + shake * 0.07), scale * (1 - shake * 0.07), scale)
      body.rotation.z = shake * 0.12 + (reduced ? 0 : Math.sin(time * 0.6) * 0.05)

      let dirty = false
      for (let i = 0; i < CRUMB_POOL; i++) {
        const particle = particles[i]
        if (particle.life <= 0) continue
        dirty = true
        particle.life -= step
        particle.v.y -= 4.5 * step
        particle.p.addScaledVector(particle.v, step)
        const size = particle.life > 0 ? particle.size * Math.min(1, particle.life * 3) : 0
        quat.setFromAxisAngle(up, particle.life * 9 + i)
        crumbs.setMatrixAt(i, matrix.compose(particle.p, quat, dir.setScalar(size)))
      }
      if (dirty) crumbs.instanceMatrix.needsUpdate = true
    },
    dispose() {
      disposables.forEach((item) => item.dispose())
      disposables.length = 0
      key.dispose()
      group.clear()
    },
  }
}
