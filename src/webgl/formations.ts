import type { FormationName } from '@/composables/useMasterTicker'
import { ACTS } from '@/data/portfolio'

export const formationNames: readonly FormationName[] = [
  'nebula', 'filaments', 'constellations', 'frequency', 'timeline', 'aperture',
]

const anchors = formationNames.map((_, index) =>
  Float32Array.from(formationNames, (_, slot) => Number(slot === index)),
)
// Hero, work, philosophy, stack, worlds, about, contact, opening.
const sequence = [0, 2, 1, 3, 5, 4, 5, 0]
const boundaries = [...ACTS.slice(1).map(act => act.scrollStart), 0.94]
const distance = [10, 9.7, 10.4, 9.85, 10.2, 9.5]

export function attractor(progress: number, mix = new Float32Array(6), stops = boundaries): Float32Array {
  const p = Math.max(0, Math.min(1, progress))
  for (let i = 0; i < stops.length; i++) {
    const shoulder = Math.min(0.024, (stops[i] - (stops[i - 1] ?? 0)) / 2,
      ((stops[i + 1] ?? 1) - stops[i]) / 2)
    const start = stops[i] - shoulder
    if (p <= start) return anchors[sequence[i]]
    if (p < start + 2 * shoulder) {
      const t = (p - start) / (2 * shoulder)
      const eased = t * t * t * (t * (t * 6 - 15) + 10)
      mix.fill(0)
      mix[sequence[i]] = 1 - eased
      mix[sequence[i + 1]] = eased
      return mix
    }
  }
  return anchors[0]
}

export function pose(progress: number | Float32Array): number {
  const weights = typeof progress === 'number' ? attractor(progress) : progress
  return distance.reduce((total, z, i) => total + z * weights[i], 0)
}

const tau = 2 * Math.PI
const nodes = [
  [-4.15, 1.85, -0.4], [3.65, 0.75, 0.9], [-2.9, -2.15, 0.2],
  [1.75, -2.4, -1.1], [5.75, -1.65, -1.4], [0.3, 2.85, -1.8],
]

// Coordinates are authored in a 16:10 frame. The GPU adapts the layout to the viewport.
export function generateFormations(count: number) {
  let seed = 0x5ac3201
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const signed = () => random() * 2 - 1
  const positions = formationNames.map(() => new Float32Array(count * 3))
  const grains = new Float32Array(count * 4)
  const [nebula, streams, clusters, lattice, helix, portal] = positions

  for (let i = 0; i < count; i++) {
    const offset = i * 3
    const gOffset = i * 4
    const angle = random() * tau
    const c = Math.cos(angle), s = Math.sin(angle)
    const scatter = (signed() + signed() + signed()) / 3
    const depth = signed()
    const grain = random()
    grains[gOffset] = grain
    grains[gOffset + 1] = random()
    grains[gOffset + 2] = random()
    grains[gOffset + 3] = random()

    // Broad ascending lanes leave room for the foreground text.
    const altitude = signed() * 4.8
    const laneX = signed() * 8.4
    nebula[offset] = laneX + 0.62 * Math.sin(altitude * 0.52 + laneX)
    nebula[offset + 1] = altitude
    nebula[offset + 2] = depth * 2.4 - 0.7

    const x = signed() * 7.5, lane = i % 13
    const course = lane * 0.51 - 3.1
    streams[offset] = x
    streams[offset + 1] = course + 0.49 * Math.sin(x * 0.68 + lane * 0.72) + x * (lane % 3 - 1) * 0.18 + scatter * 0.22
    streams[offset + 2] = depth * 0.42 + Math.cos(lane) * 1.45

    const node = nodes[i % nodes.length]
    const orbit = 0.67 + (i % 4) * 0.28
    const along = signed(), edge = signed() > 0 ? 1 : -1
    const edge2 = signed() > 0 ? 1 : -1
    const axis = Math.floor(random() * 3)
    const bx = axis === 0 ? along : edge
    const by = axis === 1 ? along : axis === 0 ? edge : edge2
    const bz = axis === 2 ? along : edge2
    const orbital = grain > 0.6
    clusters[offset] = node[0] + (orbital ? orbit * c * 1.48 : bx * 0.88 + bz * 0.38) + signed() * 0.046
    clusters[offset + 1] = node[1] + (orbital ? orbit * (s * 0.48 + c * 0.33) : by * 0.86 + bz * 0.27) + signed() * 0.046
    clusters[offset + 2] = node[2] + (orbital ? orbit * s : bz * 0.84) + signed() * 0.046

    const row = i % 39
    const z = (row / 38 - 0.5) * 4.8
    lattice[offset] = x
    lattice[offset + 1] = z * 0.55 + 0.87 * Math.sin(x * 0.96 + z * 0.81) + 0.30 * Math.cos(x * 1.8 - z) + scatter * 0.07
    lattice[offset + 2] = z

    const y = signed() * 4.8
    const winding = y * 1.72 + (i % 3) * tau / 3 + scatter * 0.27
    const side = grain < 0.24 ? -1 : 1
    helix[offset] = side * (3.65 + 0.34 * Math.sin(y * 0.87)) + Math.cos(winding) * (0.84 + scatter * 0.29)
    helix[offset + 1] = y
    helix[offset + 2] = Math.sin(winding) * 1.25 + scatter * 0.22

    const throat = random() ** 1.7
    const rim = 1.16 + throat * 2.75 + scatter * (0.06 + throat * 0.14)
    const twist = grain < 0.73
      ? (i % 9) * tau / 9 + throat * 3.9 + scatter * (0.11 + throat * 0.24)
      : angle + throat * 2.65
    portal[offset] = Math.cos(twist) * rim + 0.5 * throat
    portal[offset + 1] = Math.sin(twist) * rim * 0.76 + Math.cos(twist) * rim * 0.21
    portal[offset + 2] = -2.6 + Math.sqrt(throat) * 4 + scatter * 0.18

    // Distant motes persist across every transformation, anchoring the moving foreground.
    if (i % 5 === 0) {
      const fx = signed() * 9.8
      const fy = signed() * 6.4
      const fz = -1.9 - random() * 4
      for (let f = 0; f < positions.length; f++) {
        const field = positions[f]
        field[offset] = fx
        field[offset + 1] = fy
        field[offset + 2] = fz
      }
    }
  }
  return { positions, grains }
}
