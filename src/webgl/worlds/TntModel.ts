import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { WorldModelController, WorldModelFrameState } from './types'

const SIZE = 1.1
const DEBRIS = 32
const PUFFS = 8
const PRIME_TIME = 0.22
const BOOM_TIME = 1.1
const POP_TIME = 0.7
const BASE_X = 0.52
const BASE_Y = Math.PI / 4

type Face = 'side' | 'top' | 'bottom'

function paintFace(face: Face): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 16
  const ctx = canvas.getContext('2d')!
  const fill = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }

  if (face === 'side') {
    const stick = ['#d63d24', '#b82b18', '#b82b18', '#9c1f0e']
    for (let x = 0; x < 16; x++) fill(stick[x % 4], x, 0, 1, 16)
    fill('#d9d9d9', 0, 5, 16, 6)
    fill('#efefef', 0, 5, 16, 1)
    fill('#a9a9a9', 0, 10, 16, 1)
    const glyphs = { T: ['111', '010', '010', '010', '010'], N: ['10001', '11001', '10101', '10011', '10001'] }
    let x = 1
    for (const letter of [glyphs.T, glyphs.N, glyphs.T]) {
      letter.forEach((row, y) =>
        [...row].forEach((bit, dx) => bit === '1' && fill('#111111', x + dx, 5 + y)),
      )
      x += letter[0].length + 1
    }
  } else {
    for (let cx = 0; cx < 16; cx += 4) {
      for (let cy = 0; cy < 16; cy += 4) {
        fill('#9c1f0e', cx, cy, 4, 4)
        fill('#d63d24', cx, cy, 3, 3)
        fill(face === 'top' ? '#8d8d8d' : '#b82b18', cx + 1, cy + 1, 2, 2)
        fill(face === 'top' ? '#4a4a4a' : '#6e1208', cx + 2, cy + 2)
      }
    }
    if (face === 'top') {
      fill('#5c5c5c', 4, 5, 8, 6)
      fill('#5c5c5c', 5, 4, 6, 8)
      fill('#111111', 5, 6, 5, 4)
      fill('#111111', 6, 5, 3, 6)
      // Fuse trailing toward one corner.
      for (const [x, y] of [[10, 6], [11, 5], [11, 4], [12, 3], [10, 9], [11, 10]]) fill('#111111', x, y)
    }
  }

  const texture = new CanvasTexture(canvas)
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  texture.colorSpace = SRGBColorSpace
  return texture
}

function elasticOut(t: number): number {
  if (t <= 0) return 0
  if (t >= 1) return 1
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((Math.PI * 2) / 3)) + 1
}

export function createTntModel(onExplode?: () => void): WorldModelController {
  const group = new Group()
  const tilt = new Group()
  group.add(tilt)
  tilt.rotation.set(BASE_X, BASE_Y, 0)

  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item)
    return item
  }

  const textures = {
    side: track(paintFace('side')),
    top: track(paintFace('top')),
    bottom: track(paintFace('bottom')),
  }
  // Unlit, with fixed per-face shading as in the block-game look.
  const faceMat = (face: Face, shade: number) =>
    track(
      new MeshBasicMaterial({ map: textures[face], color: new Color().setScalar(shade), toneMapped: false }),
    )
  const sideX = faceMat('side', 0.5)
  const sideZ = faceMat('side', 0.8)
  const blockGeo = track(new BoxGeometry(SIZE, SIZE, SIZE))
  const block = new Mesh(blockGeo, [sideX, sideX, faceMat('top', 1), faceMat('bottom', 0.45), sideZ, sideZ])
  tilt.add(block)

  const whiteMat = track(
    new MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false }),
  )
  const white = new Mesh(blockGeo, whiteMat)
  white.scale.setScalar(1.012)
  white.visible = false
  block.add(white)

  const debris = track(
    new InstancedMesh(
      track(new BoxGeometry(0.19, 0.19, 0.19)),
      track(new MeshBasicMaterial({ toneMapped: false })),
      DEBRIS,
    ),
  )
  debris.frustumCulled = false
  debris.visible = false
  const palette = ['#d63d24', '#b82b18', '#9c1f0e', '#d9d9d9', '#8d8d8d', '#222222']
  const voxels = Array.from({ length: DEBRIS }, (_, i) => {
    debris.setColorAt(i, new Color(palette[i % palette.length]))
    return { p: new Vector3(), v: new Vector3(), axis: new Vector3(), spin: 0, angle: 0 }
  })
  group.add(debris)

  const flashMat = track(
    new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }),
  )
  const flash = new Mesh(track(new SphereGeometry(0.5, 20, 14)), flashMat)
  flash.visible = false
  group.add(flash)

  const smokeMat = track(new MeshBasicMaterial({ color: '#8a8580', transparent: true, depthWrite: false }))
  const smokeGeo = track(new IcosahedronGeometry(0.18, 1))
  const smoke = new Group()
  smoke.visible = false
  const puffs = Array.from({ length: PUFFS }, () => {
    const mesh = new Mesh(smokeGeo, smokeMat)
    smoke.add(mesh)
    return { mesh, dir: new Vector3() }
  })
  group.add(smoke)

  let phase: 'idle' | 'prime' | 'boom' | 'pop' = 'idle'
  let elapsed = 0
  let reduced = false

  const matrix = new Matrix4()
  const quat = new Quaternion()
  const unit = new Vector3()
  const hot = new Color('#fff2c4')
  const orange = new Color('#ff7a18')

  function explode(): void {
    phase = 'boom'
    elapsed = 0
    block.visible = false
    white.visible = false
    if (!reduced) {
      voxels.forEach((voxel, i) => {
        voxel.p
          .set((i % 4) / 3 - 0.5, (Math.floor(i / 4) % 4) / 3 - 0.5, Math.floor(i / 16) - 0.5)
          .multiplyScalar(SIZE * 0.7)
          .applyEuler(tilt.rotation)
        voxel.v
          .copy(voxel.p)
          .multiplyScalar(2.2 + Math.random() * 2)
          .add(unit.set(Math.random() - 0.5, 0.6 + Math.random(), Math.random() - 0.5))
        voxel.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
        voxel.spin = 4 + Math.random() * 10
        voxel.angle = 0
      })
      puffs.forEach(({ mesh, dir }, i) => {
        const a = (i / PUFFS) * Math.PI * 2
        dir.set(Math.cos(a), Math.sin(a) * 0.7 + 0.3, Math.random() - 0.5)
        mesh.position.set(0, 0, 0)
      })
      debris.visible = flash.visible = smoke.visible = true
    }
    onExplode?.()
  }

  function animateBoom(step: number): void {
    voxels.forEach((voxel, i) => {
      voxel.v.y -= 5 * step
      voxel.p.addScaledVector(voxel.v, step)
      voxel.angle += voxel.spin * step
      quat.setFromAxisAngle(voxel.axis, voxel.angle)
      unit.setScalar(Math.max(0, Math.min(1, (BOOM_TIME - elapsed) * 2.5)))
      debris.setMatrixAt(i, matrix.compose(voxel.p, quat, unit))
    })
    debris.instanceMatrix.needsUpdate = true

    const f = Math.min(1, elapsed / 0.35)
    flash.scale.setScalar(0.6 + f * 1.6)
    flashMat.color.copy(hot).lerp(orange, f)
    flashMat.opacity = 1 - f
    flash.visible = f < 1

    const s = Math.min(1, elapsed / BOOM_TIME)
    for (const { mesh, dir } of puffs) {
      mesh.position.copy(dir).multiplyScalar(0.75 * (1 - (1 - s) * (1 - s)))
      mesh.scale.setScalar(1 + s * 1.6)
    }
    smokeMat.opacity = 0.7 * (1 - s)
  }

  return {
    id: 'minecraft',
    group,
    onClick() {
      if (phase !== 'idle') return
      phase = 'prime'
      elapsed = 0
    },
    update(time: number, dt: number, state: WorldModelFrameState) {
      // Accept seconds or milliseconds; clamp long frames.
      const step = Math.min(dt > 1 ? dt / 1000 : dt, 0.05)
      reduced = state.reducedMotion

      const px = reduced ? 0 : state.pointerX
      const py = reduced ? 0 : state.pointerY
      const ease = 1 - Math.exp(-step * 8)
      tilt.rotation.x += (BASE_X + py * 0.3 - tilt.rotation.x) * ease
      tilt.rotation.y += (BASE_Y + px * 0.45 - tilt.rotation.y) * ease
      tilt.position.y = reduced ? 0 : Math.sin(time * 1.4) * (state.hovered ? 0.05 : 0.025)

      if (phase === 'idle') return
      elapsed += step

      if (phase === 'prime') {
        const t = Math.min(1, elapsed / PRIME_TIME)
        if (!reduced) {
          block.scale.setScalar(1 + t * t * 0.28)
          white.visible = true
          whiteMat.opacity = 0.35 + 0.6 * t
        }
        if (t >= 1) explode()
      } else if (phase === 'boom') {
        if (!reduced) animateBoom(step)
        if (elapsed >= BOOM_TIME) {
          phase = 'pop'
          elapsed = 0
          debris.visible = flash.visible = smoke.visible = false
          block.visible = true
          block.scale.setScalar(0.001)
        }
      } else {
        const t = Math.min(1, elapsed / (reduced ? 0.15 : POP_TIME))
        block.scale.setScalar(Math.max(0.001, reduced ? t : elasticOut(t)))
        if (t >= 1) phase = 'idle'
      }
    },
    dispose() {
      disposables.forEach((item) => item.dispose())
      disposables.length = 0
      group.clear()
    },
  }
}
