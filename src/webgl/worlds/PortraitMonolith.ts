import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Line, LineBasicMaterial,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, Points, PointsMaterial,
  SRGBColorSpace, TextureLoader, Vector3,
} from 'three'
import type { WorldModelController } from './types'

export const PORTRAIT_URL = '/portraits/childhood-cutout.webp'

type Point = readonly [number, number, number]

const FACE: readonly Point[] = [
  [-0.41, -1.15, 0.28], [0.38, -1.18, 0.30], [0.54, -0.96, 0.36],
  [0.51, 0.94, 0.32], [0.26, 1.25, 0.26], [-0.38, 1.19, 0.31], [-0.51, 0.87, 0.37],
]
const RIDGE: readonly Point[] = [
  [-0.58, -1.29, -0.04], [0.47, -1.32, -0.09], [0.72, -1.00, -0.16],
  [0.68, 0.99, -0.12], [0.33, 1.37, -0.23], [-0.52, 1.29, -0.12], [-0.66, 0.87, -0.05],
]
const BACK: Point[] = RIDGE.map(([x, y, z]) => [x * 0.82, y * 0.97, z - 0.31])

const FISSURES: readonly (readonly Point[])[] = [
  [[-0.46, 1.14, 0.03], [-0.29, 0.86, -0.05], [-0.43, 0.52, -0.12], [-0.34, 0.21, -0.02], [-0.5, -0.18, -0.10]],
  [[-0.43, 0.52, -0.12], [-0.17, 0.32, -0.17], [0.09, 0.39, -0.2], [0.31, 0.19, -0.19]],
  [[0.36, 1.16, -0.13], [0.49, 0.74, -0.03], [0.37, 0.4, 0.01], [0.48, 0.09, 0.02], [0.43, -0.44, -0.11]],
  [[0.52, -0.1, 0.16], [0.42, -0.32, 0.16], [0.44, -0.64, 0.18], [0.29, -0.86, 0.20]],
  [[-0.46, -1.15, 0.19], [-0.35, -0.82, 0.19], [-0.45, -0.6, 0.20], [-0.39, -0.29, 0.16]],
  [[-0.47, -0.96, -0.19], [-0.22, -0.74, -0.17], [-0.02, -0.82, -0.21], [0.24, -0.66, -0.18], [0.52, -0.89, -0.18]],
]

export function createPortraitMonolith(onReady: () => void): WorldModelController<'portrait'> {
  const group = new Group()
  group.name = 'world-portrait-monolith'
  const resources: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(resource: T): T => {
    resources.push(resource)
    return resource
  }

  const facets = (triangles: readonly (readonly Point[])[]) => {
    const geometry = track(new BufferGeometry())
    geometry.setAttribute('position', new Float32BufferAttribute(triangles.flat(2), 3))
    geometry.computeVertexNormals()
    return geometry
  }

  const side = track(new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.19, metalness: 0.18, clearcoat: 1,
    clearcoatRoughness: 0.12, transparent: true, depthWrite: false,
  }))
  const rear = track(new MeshPhysicalMaterial({
    roughness: 0.29, clearcoat: 0.8, side: DoubleSide, transparent: true, depthWrite: false,
  }))
  const front = track(new MeshPhysicalMaterial({
    roughness: 0.12, clearcoat: 1, ior: 1.48, transparent: true, depthWrite: false,
  }))

  const flank: Point[][] = []
  const reverse: Point[][] = []
  const window: Point[][] = []
  for (let i = 0; i < FACE.length; i++) {
    const next = (i + 1) % FACE.length
    flank.push(
      [FACE[i], RIDGE[i], RIDGE[next]], [FACE[i], RIDGE[next], FACE[next]],
      [RIDGE[i], BACK[i], BACK[next]], [RIDGE[i], BACK[next], RIDGE[next]],
    )
    reverse.push([[0, 0, -0.55], BACK[next], BACK[i]])
    window.push([[0.02, 0.12, 0.365], FACE[i], FACE[next]])
  }

  const sides = facets(flank)
  const sideColors = new Float32BufferAttribute(new Float32Array(flank.length * 9), 3)
  sides.setAttribute('color', sideColors)
  const rearMesh = new Mesh(facets(reverse), rear)
  const sideMesh = new Mesh(sides, side)
  const frontMesh = new Mesh(facets(window), front)
  rearMesh.renderOrder = 0
  sideMesh.renderOrder = 1
  frontMesh.renderOrder = 4
  group.add(rearMesh, sideMesh, frontMesh)

  const innerFissure = track(new LineBasicMaterial({ transparent: true, depthWrite: false }))
  const outerFissure = track(new LineBasicMaterial({ transparent: true, depthWrite: false }))
  for (const [i, points] of FISSURES.entries()) {
    const geometry = track(new BufferGeometry().setFromPoints(points.map(([x, y, z]) => new Vector3(x, y, z))))
    const seam = new Line(geometry, i === 3 || i === 4 ? outerFissure : innerFissure)
    seam.renderOrder = 2
    group.add(seam)
  }

  const cloud: number[] = []
  for (let i = 0; i < 140; i++) {
    const x = Math.sin(i * 19.7) * (0.32 + (i % 9) * 0.025)
    const y = Math.cos(i * 31.7) * (0.28 + (i % 11) * 0.085)
    cloud.push(x, y, -0.15 + Math.sin(i * 7.1) * 0.17)
  }
  const frostGeometry = track(new BufferGeometry())
  frostGeometry.setAttribute('position', new Float32BufferAttribute(cloud, 3))
  const frost = track(new PointsMaterial({ size: 0.018, transparent: true, depthWrite: false }))
  const inclusions = new Points(frostGeometry, frost)
  inclusions.renderOrder = 2
  group.add(inclusions)

  const rimMaterial = track(new LineBasicMaterial({ transparent: true, depthWrite: false }))
  const rim = new Line(track(new BufferGeometry().setFromPoints(
    [...FACE, FACE[0]].map(([x, y, z]) => new Vector3(x, y, z + 0.001)),
  )), rimMaterial)
  rim.renderOrder = 5
  group.add(rim)

  let disposed = false
  const photo = new Mesh(
    track(new PlaneGeometry(1, 1)),
    track(new MeshBasicMaterial({ alphaTest: 0.12, side: DoubleSide, toneMapped: false })),
  )
  photo.visible = false
  photo.position.set(0, -0.06, 0.13)
  group.add(photo)
  const texture = track(new TextureLoader().load(PORTRAIT_URL, loaded => {
    if (disposed) return
    const image = loaded.image as HTMLImageElement
    const aspect = image.width / image.height
    const height = Math.min(2.1, 0.94 / aspect)
    photo.scale.set(height * aspect, height, 1)
    photo.position.y = -1.04 + height / 2
    photo.visible = true
    onReady()
  }))
  texture.colorSpace = SRGBColorSpace
  photo.material.map = texture

  const tint = new Color()
  let pitch = 0.03
  let yaw = -0.27
  return {
    id: 'portrait',
    group,
    setIceTheme(ice) {
      rear.color.set(ice ? '#75aec9' : '#0b0712')
      rear.opacity = ice ? 0.64 : 0.98
      for (const m of [side, rear, front]) {
        m.clearcoat = ice ? 1 : 0.35
        m.specularIntensity = ice ? 1 : 0.35
      }
      for (const [m, base] of [[side, 0.19], [rear, 0.29], [front, 0.12]] as const) {
        m.roughness = ice ? base : Math.max(base, 0.4)
      }
      side.opacity = ice ? 0.68 : 0.95
      front.color.set(ice ? '#8dcde7' : '#140b20')
      front.opacity = ice ? 0.17 : 0.26
      innerFissure.color.set(ice ? '#e9f8ff' : '#4c2a78')
      innerFissure.opacity = ice ? 0.72 : 0.42
      outerFissure.color.set(ice ? '#eafbff' : '#643a99')
      outerFissure.opacity = ice ? 0.56 : 0.48
      rimMaterial.color.set(ice ? '#e9faff' : '#5b378a')
      rimMaterial.opacity = ice ? 0.82 : 0.52
      frost.color.set(ice ? '#edfaff' : '#6b449e')
      frost.opacity = ice ? 0.55 : 0.22

      const palette = ice
        ? ['#b6e2f5', '#75bad9', '#3d7da7', '#659bb7', '#e3f8ff']
        : ['#120a1c', '#1c0f2b', '#09060e', '#160d24', '#241438']
      for (let i = 0; i < flank.length; i++) {
        tint.set(palette[(i + Math.floor(i / 4)) % palette.length])
        for (let j = 0; j < 3; j++) sideColors.setXYZ(i * 3 + j, tint.r, tint.g, tint.b)
      }
      sideColors.needsUpdate = true
    },
    update(time, dt, state) {
      const follow = state.hovered && !state.reducedMotion
      const ease = state.reducedMotion ? 1 : 1 - Math.exp(-9 * dt)
      pitch += ((0.03 - (follow ? state.pointerY * 0.19 : 0)) - pitch) * ease
      yaw += ((-0.27 + (follow ? state.pointerX * 0.24 : 0)) - yaw) * ease
      group.rotation.set(pitch, yaw, -0.035)
      group.position.y = state.reducedMotion ? 0 : Math.sin(time * 0.8) * 0.025
    },
    dispose() {
      disposed = true
      for (const resource of resources) resource.dispose()
      group.clear()
    },
  }
}
