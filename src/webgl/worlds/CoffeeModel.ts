import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DoubleSide, DynamicDrawUsage, EquirectangularReflectionMapping, Group, InstancedMesh,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Object3D, SphereGeometry,
  Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three'
import type { WorldModelController, WorldModelFrameState } from './types'

/** outer cup wall as [radius, y], bottom to top, with the stepped lower waist */
const PROFILE: readonly (readonly [number, number])[] = [
  [0.335, -0.9], [0.362, -0.875], [0.368, -0.79], [0.385, -0.775], [0.408, -0.55],
  [0.432, -0.525], [0.51, 0.1], [0.578, 0.66], [0.584, 0.68], [0.604, 0.88],
]
const RIM_Y = 0.88
const RIM_R = 0.604
const HOT_SPOUT = new Vector3(0.48, 1.009, 0.19)
const LIQUID_BOTTOM = -0.865
const FULL = 0.74
const DRAINED = -0.08
const MAX_TILT = (58 * Math.PI) / 180
const FLOOR = -1.02
const DROPS = 240
const AZIMUTHS = 64
const ROWS = 18

function radiusAt(y: number): number {
  if (y <= PROFILE[0][1]) return PROFILE[0][0]
  for (let i = 1; i < PROFILE.length; i++) {
    const [r1, y1] = PROFILE[i]
    if (y > y1) continue
    const [r0, y0] = PROFILE[i - 1]
    return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0)
  }
  return RIM_R
}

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

function studioEnv(): CanvasTexture {
  const texture = canvasTexture(256, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.55, '#d6d2cc')
    g.addColorStop(1, '#776d64')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 128)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(36, 20, 26, 72)
    ctx.fillRect(172, 30, 38, 52)
  })
  texture.mapping = EquirectangularReflectionMapping
  return texture
}

/** Lumpy rounded cube; displacement depends on position only, so face seams stay closed. */
function iceGeometry(): BoxGeometry {
  const geometry = new BoxGeometry(1, 1, 1, 6, 6, 6)
  const pos = geometry.getAttribute('position')
  const v = new Vector3()
  const core = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    core.copy(v).clampScalar(-0.32, 0.32)
    v.sub(core).setLength(0.18).add(core)
    v.multiplyScalar(1 + 0.07 * Math.sin(v.x * 9 + v.y * 4) * Math.sin(v.z * 8 - v.y * 6))
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geometry.computeVertexNormals()
  return geometry
}

interface Drop {
  active: boolean
  splash: boolean
  life: number
  size: number
  pos: Vector3
  vel: Vector3
}

interface FallingIce {
  mesh: Mesh
  vel: Vector3
  spin: Vector3
  wait: number
}

export function createCoffeeModel(): WorldModelController {
  const owned = new Set<{ dispose(): void }>()
  const track = <T extends { dispose(): void }>(resource: T): T => {
    owned.add(resource)
    return resource
  }

  const group = new Group()
  group.name = 'world-coffee'
  /** hover / idle */
  const hover = new Group()
  /** hold-to-pour */
  const cup = new Group()
  const coldCup = new Group()
  const hotCup = new Group()
  group.add(hover)
  hover.add(cup)
  cup.add(coldCup, hotCup)
  const env = track(studioEnv())

  // liquid: rebuilt while tilting or draining so its surface stays level
  const vertexCount = AZIMUTHS * (ROWS + 1) + AZIMUTHS + 2
  const liquidGeometry = track(new BufferGeometry())
  const liquidPos = new BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(DynamicDrawUsage)
  const liquidColor = new BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(DynamicDrawUsage)
  liquidGeometry.setAttribute('position', liquidPos)
  liquidGeometry.setAttribute('color', liquidColor)
  const index: number[] = []
  const wall = (a: number, r: number) => a * (ROWS + 1) + r
  const rimStart = AZIMUTHS * (ROWS + 1)
  const centre = rimStart + AZIMUTHS
  for (let a = 0; a < AZIMUTHS; a++) {
    const n = (a + 1) % AZIMUTHS
    for (let r = 0; r < ROWS; r++) {
      index.push(wall(a, r), wall(n, r), wall(a, r + 1), wall(n, r), wall(n, r + 1), wall(a, r + 1))
    }
    index.push(centre, rimStart + a, rimStart + n) // surface
    index.push(centre + 1, wall(n, 0), wall(a, 0)) // floor
  }
  liquidGeometry.setIndex(index)

  const creamTop = new Color('#b6926e')
  const creamBottom = new Color('#8d6746')
  const creamSurface = new Color('#c4a17c')
  const tone = new Color()

  const writeLiquid = (level: number, slope: number): void => {
    for (let a = 0; a < AZIMUTHS; a++) {
      const phi = (a / AZIMUTHS) * Math.PI * 2
      const cos = Math.cos(phi)
      const sin = Math.sin(phi)
      let top = level
      for (let i = 0; i < 4; i++) {
        top = Math.min(RIM_Y - 0.03, Math.max(LIQUID_BOTTOM + 0.02, level + (radiusAt(top) - 0.014) * cos * slope))
      }
      for (let r = 0; r <= ROWS; r++) {
        const y = LIQUID_BOTTOM + (top - LIQUID_BOTTOM) * (r / ROWS)
        const radius = radiusAt(y) - 0.014
        liquidPos.setXYZ(wall(a, r), cos * radius, y, -sin * radius)
        tone.copy(creamBottom).lerp(creamTop, r / ROWS)
        liquidColor.setXYZ(wall(a, r), tone.r, tone.g, tone.b)
      }
      const radius = radiusAt(top) - 0.014
      liquidPos.setXYZ(rimStart + a, cos * radius, top, -sin * radius)
      liquidColor.setXYZ(rimStart + a, creamSurface.r, creamSurface.g, creamSurface.b)
    }
    liquidPos.setXYZ(centre, 0, Math.min(level, RIM_Y - 0.03), 0)
    liquidColor.setXYZ(centre, creamSurface.r, creamSurface.g, creamSurface.b)
    liquidPos.setXYZ(centre + 1, 0, LIQUID_BOTTOM, 0)
    liquidColor.setXYZ(centre + 1, creamBottom.r, creamBottom.g, creamBottom.b)
    liquidPos.needsUpdate = true
    liquidColor.needsUpdate = true
    liquidGeometry.computeVertexNormals()
  }
  writeLiquid(FULL, 0)
  const liquid = new Mesh(liquidGeometry, track(new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.32, clearcoat: 0.5, envMap: env, envMapIntensity: 0.55, side: DoubleSide,
  })))
  liquid.frustumCulled = false
  coldCup.add(liquid)

  // ice
  const iceShape = track(iceGeometry())
  const iceMaterial = track(new MeshPhysicalMaterial({
    color: '#d9b58e', roughness: 0.12, transmission: 0.6, thickness: 0.18, ior: 1.31,
    clearcoat: 1, envMap: env, envMapIntensity: 0.6,
  }))
  const floating = [
    [0.02, 0.06, 0.25], [-0.27, 0.12, 0.22], [0.28, 0.1, 0.23], [-0.1, -0.25, 0.24], [0.18, -0.24, 0.2],
    [-0.32, -0.12, 0.19], [0.36, -0.08, 0.18], [-0.12, 0.31, 0.2], [0.17, 0.3, 0.19],
  ].map(([x, z, size], i) => {
    const mesh = new Mesh(iceShape, iceMaterial)
    mesh.scale.set(size, size * 0.85, size * 0.95)
    mesh.rotation.set(Math.sin(i * 2.3) * 0.5, i * 1.1, Math.cos(i * 1.7) * 0.45)
    coldCup.add(mesh)
    return { mesh, x, z, size, phase: i * 1.9, rx: mesh.rotation.x }
  })

  // clear plastic shell + rolled rim
  const plastic = track(new MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env,
    envMapIntensity: 1.6, transparent: true, opacity: 0.17, side: DoubleSide, depthWrite: false,
  }))
  const shellPoints = [new Vector2(0, -0.875), ...PROFILE.map(([r, y]) => new Vector2(r, y))]
  const shell = new Mesh(track(new LatheGeometry(shellPoints, 80)), plastic)
  shell.renderOrder = 2
  coldCup.add(shell)
  const rimMaterial = track(new MeshPhysicalMaterial({
    color: '#f4f6f8', roughness: 0.06, clearcoat: 1, envMap: env, envMapIntensity: 1.3,
    transparent: true, opacity: 0.62, depthWrite: false,
  }))
  const rings: readonly (readonly [number, number, number])[] = [
    [RIM_R + 0.012, 0.024, RIM_Y], [0.581, 0.005, 0.67], [0.43, 0.006, -0.525], [0.364, 0.008, -0.865],
  ]
  for (const [radius, tube, y] of rings) {
    const geometry = track(new TorusGeometry(radius, tube, 12, 96))
    geometry.rotateX(Math.PI / 2)
    const ring = new Mesh(geometry, rimMaterial)
    ring.position.y = y
    ring.renderOrder = 3
    coldCup.add(ring)
  }

  // curved script lettering wrapped on the front
  const drawLettering = (ctx: CanvasRenderingContext2D): void => {
    ctx.clearRect(0, 0, 1024, 820)
    ctx.save()
    ctx.translate(512, 420)
    ctx.rotate((-15 * Math.PI) / 180)
    ctx.fillStyle = '#fbf7ef'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 700 245px "Segoe Script", "Brush Script MT", cursive'
    ctx.fillText('Tim', -110, -140, 600)
    ctx.fillText('Hortons', 0, 140, 780)
    ctx.restore()
  }
  const lettering = track(canvasTexture(1024, 820, drawLettering))
  const arc = 2
  const script = new Mesh(
    track(new CylinderGeometry(radiusAt(0.4) + 0.005, radiusAt(-0.42) + 0.005, 0.82, 64, 1, true, -arc / 2, arc)),
    track(new MeshBasicMaterial({ map: lettering, transparent: true, depthWrite: false, toneMapped: false })),
  )
  script.position.y = -0.01
  script.renderOrder = 4
  coldCup.add(script)

  const hotBody = track(new MeshPhysicalMaterial({
    color: '#c91426', roughness: 0.43, clearcoat: 0.22, envMap: env, envMapIntensity: 0.4,
  }))
  const lidPlastic = track(new MeshPhysicalMaterial({
    color: '#282022', roughness: 0.29, clearcoat: 0.55, envMap: env, envMapIntensity: 0.65,
  }))
  const hotLathe = (profile: readonly (readonly [number, number])[], material: MeshPhysicalMaterial) => {
    const geometry = track(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 64))
    hotCup.add(new Mesh(geometry, material))
  }
  hotLathe([[0, -0.89], [0.375, -0.89], [0.396, -0.855], [0.585, 0.74], [0, 0.74]], hotBody)
  hotLathe([
    [0, 0.71], [0.59, 0.71], [0.628, 0.745], [0.631, 0.79], [0.598, 0.83],
    [0.563, 0.85], [0.544, 0.96], [0.536, 1.005], [0.496, 1.005],
    [0.475, 0.969], [0.406, 0.948], [0, 0.948],
  ], lidPlastic)

  const openingGeometry = track(new CircleGeometry(1, 24))
  openingGeometry.scale(0.048, 0.086, 1)
  openingGeometry.rotateZ(-0.39)
  openingGeometry.rotateX(-Math.PI / 2)
  const opening = new Mesh(openingGeometry, track(new MeshBasicMaterial({ color: '#0c0809' })))
  opening.position.copy(HOT_SPOUT)
  hotCup.add(opening)
  const hotScript = new Mesh(
    track(new CylinderGeometry(0.56, 0.428, 1.12, 64, 1, true, -1.26, 2.52)),
    script.material,
  )
  hotScript.position.y = -0.09
  hotScript.renderOrder = 4
  hotCup.add(hotScript)

  const vapor = track(canvasTexture(64, 64, ctx => {
    const fog = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
    fog.addColorStop(0, 'rgba(255,245,234,0.85)')
    fog.addColorStop(0.45, 'rgba(255,245,234,0.46)')
    fog.addColorStop(1, 'rgba(255,245,234,0)')
    ctx.fillStyle = fog
    ctx.fillRect(0, 0, 64, 64)
  }))
  const steam = Array.from({ length: 5 }, () => {
    const wisp = new Sprite(track(new SpriteMaterial({ map: vapor, transparent: true, depthWrite: false })))
    wisp.renderOrder = 5
    hotCup.add(wisp)
    return wisp
  })

  // pour stream + splashes
  const coffee = track(new MeshPhysicalMaterial({
    color: '#a2744c', roughness: 0.08, clearcoat: 1, envMap: env, envMapIntensity: 0.9,
  }))
  const dropMesh = track(new InstancedMesh(track(new SphereGeometry(1, 10, 8)), coffee, DROPS))
  dropMesh.instanceMatrix.setUsage(DynamicDrawUsage)
  dropMesh.frustumCulled = false
  dropMesh.visible = false
  group.add(dropMesh)
  const drops: Drop[] = Array.from({ length: DROPS }, () => ({
    active: false, splash: false, life: 0, size: 0, pos: new Vector3(), vel: new Vector3(),
  }))
  const dummy = new Object3D()
  const UP = new Vector3(0, 1, 0)
  const direction = new Vector3()
  const lip = new Vector3()

  const tumbling: FallingIce[] = [0, 1, 2].map((i) => {
    const mesh = new Mesh(iceShape, iceMaterial)
    mesh.scale.setScalar(0.14 + i * 0.018)
    mesh.visible = false
    group.add(mesh)
    return { mesh, vel: new Vector3(), spin: new Vector3(3 + i, 2 - i, 4), wait: 0.15 + i * 0.35 }
  })

  let holding = false
  let angle = 0
  let angularVelocity = 0
  let fill = 1
  let emit = 0
  let cursor = 0
  let tiltX = 0
  let tiltY = 0
  let lastLevel = FULL
  let lastSlope = 0
  let disposed = false
  let iceTheme = true
  hotCup.visible = false

  void document.fonts?.ready.then(() => {
    if (disposed) return
    const ctx = (lettering.image as HTMLCanvasElement).getContext('2d')
    if (!ctx) return
    drawLettering(ctx)
    lettering.needsUpdate = true
  })

  const spawn = (splash: boolean, origin: Vector3): Drop => {
    const p = drops[cursor]
    cursor = (cursor + 1) % DROPS
    p.active = true
    p.splash = splash
    p.pos.copy(origin)
    return p
  }

  const updatePour = (d: number, pouring: boolean, reduced: boolean): void => {
    if (pouring) {
      emit += d * (reduced ? 60 : iceTheme ? 120 : 180)
      while (emit >= 1) {
        emit -= 1
        const p = spawn(false, lip)
        p.pos.x += (Math.random() - 0.5) * 0.025
        p.pos.z += (Math.random() - 0.5) * (iceTheme ? 0.07 : 0.03)
        p.vel.set(0.34 + Math.random() * 0.08, -0.15, (Math.random() - 0.5) * 0.04)
        p.size = 0.026 + Math.random() * 0.016
        p.life = 2
      }
    }

    let alive = false
    for (let i = 0; i < DROPS; i++) {
      const p = drops[i]
      if (p.active) {
        p.vel.y -= 3.6 * d
        p.pos.addScaledVector(p.vel, d)
        p.life -= d
        if (!p.splash && p.pos.y < FLOOR) {
          p.active = false
          if (!reduced && Math.random() < 0.35) {
            const s = spawn(true, p.pos)
            s.pos.y = FLOOR
            s.vel.set((Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 0.7, (Math.random() - 0.5) * 0.8)
            s.size = 0.01 + Math.random() * 0.016
            s.life = 0.45
          }
        }
        if (p.life <= 0 || (p.splash && p.pos.y < FLOOR)) p.active = false
      }
      if (p.active) {
        alive = true
        const speed = p.vel.length()
        dummy.position.copy(p.pos)
        dummy.quaternion.setFromUnitVectors(UP, direction.copy(p.vel).normalize())
        dummy.scale.set(p.size, p.size * (p.splash ? 1 : 1 + speed * 0.9), p.size)
      } else {
        dummy.scale.setScalar(0)
      }
      dummy.updateMatrix()
      dropMesh.setMatrixAt(i, dummy.matrix)
    }
    dropMesh.instanceMatrix.needsUpdate = true
    dropMesh.visible = alive

    tumbling.forEach((ice, i) => {
      if (ice.mesh.visible) {
        ice.vel.y -= 3.6 * d
        ice.mesh.position.addScaledVector(ice.vel, d)
        ice.mesh.rotation.x += ice.spin.x * d
        ice.mesh.rotation.y += ice.spin.y * d
        ice.mesh.rotation.z += ice.spin.z * d
        if (ice.mesh.position.y < FLOOR - 0.3) {
          ice.mesh.visible = false
          ice.wait = 0.5 + i * 0.25
        }
      } else if (iceTheme && pouring && !reduced) {
        ice.wait -= d
        if (ice.wait <= 0) {
          ice.mesh.visible = true
          ice.mesh.position.copy(lip)
          ice.mesh.position.y += 0.06
          ice.vel.set(0.45 + Math.random() * 0.25, 0.25, (Math.random() - 0.5) * 0.35)
        }
      } else {
        ice.wait = 0.15 + i * 0.35
      }
    })
  }

  return {
    id: 'coffee',
    group,
    setIceTheme(ice) {
      iceTheme = ice
      coldCup.visible = ice
      hotCup.visible = !ice
      coffee.color.set(ice ? '#a2744c' : '#68371f')
      for (const drop of drops) drop.active = false
      dropMesh.visible = false
      for (const piece of tumbling) piece.mesh.visible = false
      emit = 0
    },
    onHoldChange(next: boolean) {
      holding = next
    },
    update(time: number, dt: number, state: WorldModelFrameState) {
      // accepts seconds or the master ticker's milliseconds
      const d = Math.min(dt > 1 ? dt / 1000 : dt, 0.05)
      const reduced = state.reducedMotion

      const target = holding ? MAX_TILT : 0
      if (reduced) {
        angle += (target - angle) * (1 - Math.exp(-9 * d))
        angularVelocity = 0
      } else {
        angularVelocity += ((target - angle) * 55 - angularVelocity * 10) * d
        angle += angularVelocity * d
      }
      const k = angle / MAX_TILT
      cup.rotation.z = -angle
      cup.position.set(-0.45 * k, 0.24 * k, 0)

      const pouring = holding && angle > MAX_TILT * 0.72
      if (pouring) fill = Math.max(0, fill - d * 0.28)
      else if (!holding) fill = Math.min(1, fill + d * 0.7)
      const level = DRAINED + (FULL - DRAINED) * fill
      const slope = Math.tan(Math.max(-1.2, Math.min(1.2, angle)))
      if (iceTheme && (Math.abs(level - lastLevel) > 1e-4 || Math.abs(slope - lastSlope) > 1e-4)) {
        writeLiquid(level, slope)
        lastLevel = level
        lastSlope = slope
      }

      if (iceTheme) for (const ice of floating) {
        const bob = reduced ? 0 : Math.sin(time * 1.8 + ice.phase)
        const x = ice.x + 0.08 * k
        const y = Math.min(RIM_Y - 0.06, Math.max(LIQUID_BOTTOM + ice.size, level + x * slope))
        const reach = Math.max(0, radiusAt(y) - ice.size * 0.62)
        const spread = Math.min(1, reach / Math.max(1e-3, Math.hypot(x, ice.z)))
        ice.mesh.position.set(x * spread, y + 0.07 + bob * 0.016, ice.z * spread)
        ice.mesh.rotation.x = ice.rx + bob * 0.06
      }

      const ease = 1 - Math.exp(-7 * d)
      const follow = state.hovered && !reduced && !holding
      tiltX += ((follow ? -state.pointerY * 0.14 : 0) - tiltX) * ease
      tiltY += ((follow ? state.pointerX * 0.35 : 0) - tiltY) * ease
      if (!iceTheme) steam.forEach((wisp, i) => {
        wisp.visible = !reduced && !holding
        if (!wisp.visible) return
        const age = (time * 0.7 + i / steam.length) % 1
        wisp.position.set(
          HOT_SPOUT.x * (1 - age * 0.48) + Math.sin(age * 8 + i) * age * 0.11,
          HOT_SPOUT.y + age * 0.54,
          HOT_SPOUT.z,
        )
        wisp.scale.set(0.10 + age * 0.21, 0.19 + age * 0.31, 1)
        wisp.material.rotation = Math.sin(age * 4 + i) * 0.48
        wisp.material.opacity = Math.sin(Math.PI * age) * 0.24
      })

      // Slight forward pitch exposes the ice or lid above the cup.
      hover.rotation.set((iceTheme ? 0.1 : 0.24) + tiltX, tiltY + (reduced || holding ? 0 : Math.sin(time * 0.55) * 0.09), 0)
      hover.position.y = reduced ? 0 : Math.sin(time * 1.2 + 1) * 0.018

      // pour lip (cup-local +x rim) in group space
      if (iceTheme) lip.set(RIM_R, RIM_Y, 0)
      else lip.copy(HOT_SPOUT)
      lip.applyEuler(cup.rotation).add(cup.position).applyEuler(hover.rotation).add(hover.position)
      updatePour(d, pouring, reduced)
    },
    dispose() {
      disposed = true
      owned.forEach((resource) => resource.dispose())
      owned.clear()
      group.clear()
    },
  }
}
