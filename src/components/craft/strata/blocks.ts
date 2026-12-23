export const TILE = 16
export const ROWS = 12

export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, PLANKS = 4, DIAMOND = 5, TNT = 6, LOG = 7, LEAVES = 8, COAL = 9, BEDROCK = 10
export const NAMES = ['Air', 'Grass', 'Dirt', 'Stone', 'Oak Planks', 'Diamond Ore', 'TNT', 'Oak Log', 'Leaves', 'Coal Ore', 'Bedrock']
export const HARDNESS = [0, 2, 2, 3, 2, 4, 1, 3, 1, 3, Infinity]
export const HOTBAR = [GRASS, DIRT, STONE, PLANKS, DIAMOND, TNT]
/** debris colour per block */
export const COLORS = ['', '#9aa84a', '#8a5640', '#77727c', '#c9935a', '#7bb8d9', '#c2462b', '#6d4a2f', '#5f7d3a', '#2b2830', '#46434d']

/** a fresh side-view world, row by row: rolling grass, ore, one tree and a bedrock floor */
export function generateWorld(cols: number) {
  const world = new Uint8Array(cols * ROWS)
  const surface = (x: number) => 7 + Math.round(Math.sin(x * 0.55) * 0.7)
  const set = (x: number, y: number, block: number) => {
    if (x >= 0 && y >= 0 && x < cols && y < ROWS) world[y * cols + x] = block
  }
  for (let x = 0; x < cols; x++) {
    const top = surface(x)
    for (let y = top; y < ROWS; y++) set(x, y, y === top ? GRASS : y < top + 2 ? DIRT : y === ROWS - 1 ? BEDROCK : STONE)
  }
  for (const [fx, y, ore] of [[0.12, 10, COAL], [0.3, 9, COAL], [0.55, 10, DIAMOND], [0.78, 9, COAL], [0.9, 10, DIAMOND]]) {
    set(Math.floor(cols * fx), y, ore)
  }
  const tx = Math.floor(cols * 0.7)
  const ground = surface(tx)
  for (let y = ground - 3; y < ground; y++) set(tx, y, LOG)
  for (let dx = -2; dx <= 2; dx++) for (let dy = 4; dy <= 5; dy++) if (!(Math.abs(dx) === 2 && dy === 5)) set(tx + dx, ground - dy, LEAVES)
  for (let dx = -1; dx <= 1; dx++) set(tx + dx, ground - 6, LEAVES)
  return world
}

/* ---------- textures: seeded 8x8 speckle, drawn at 2x ---------- */
export function makeTiles(): HTMLCanvasElement[] {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const paint = (base: string[], extra?: (px: (x: number, y: number, c: string) => void) => void) => {
    const c = document.createElement('canvas')
    c.width = c.height = TILE
    const g = c.getContext('2d')!
    const px = (x: number, y: number, color: string) => { g.fillStyle = color; g.fillRect(x * 2, y * 2, 2, 2) }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px(x, y, base[Math.floor(rnd() * base.length)])
    extra?.(px)
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(0, 0, TILE, 1); g.fillRect(0, 0, 1, TILE)
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, TILE - 1, TILE, 1); g.fillRect(TILE - 1, 0, 1, TILE)
    return c
  }
  const soil = ['#8a5640', '#7a4a38', '#96614a']
  const rock = ['#77727c', '#6b6671', '#827d86']
  const gems = (colors: [string, string]) => (px: (x: number, y: number, c: string) => void) => {
    for (const [x, y] of [[1, 2], [5, 1], [3, 5], [6, 5]]) { px(x, y, colors[0]); px(x + 1, y, colors[1]); px(x, y + 1, colors[1]) }
  }
  return [
    document.createElement('canvas'),
    paint(soil, (px) => { for (let x = 0; x < 8; x++) { px(x, 0, '#c8d070'); px(x, 1, '#9aa84a'); if (x % 3 !== 1) px(x, 2, '#7f8f3a') } }),
    paint(soil),
    paint(rock, (px) => { for (let x = 1; x < 5; x++) px(x, 3, '#58535e'); for (let x = 4; x < 7; x++) px(x, 6, '#58535e') }),
    paint(['#c9935a', '#bd8750'], (px) => { for (let x = 0; x < 8; x++) { px(x, 2, '#7d5430'); px(x, 5, '#7d5430') } px(2, 1, '#7d5430'); px(5, 4, '#7d5430'); px(1, 6, '#7d5430') }),
    paint(rock, gems(['#e4f6ff', '#7bb8d9'])),
    paint(['#c2462b', '#b23d25'], (px) => { for (let x = 0; x < 8; x++) { px(x, 3, '#e5c07b'); px(x, 4, '#e5c07b'); px(x, 0, '#5a241a') } for (const x of [1, 3, 5]) px(x, 3, '#2a1a12'); px(4, 1, '#f3f1ec') }),
    paint(['#6d4a2f', '#5d3e27'], (px) => { for (let y = 0; y < 8; y++) { px(2, y, '#43291a'); px(5, y, '#8a6140') } }),
    paint(['#5f7d3a', '#527033', '#71903f'], (px) => { px(2, 2, '#2f4420'); px(5, 4, '#2f4420'); px(3, 6, '#a9bd5c') }),
    paint(rock, gems(['#2b2830', '#141217'])),
    paint(['#2c2a31', '#1b1a1f', '#46434d']),
  ]
}
