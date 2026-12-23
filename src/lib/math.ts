export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const clamp01 = (value: number) => clamp(value, 0, 1)
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t
/** Hermite ease between 0 and 1; input outside that range is clamped */
export const smoothstep = (value: number) => {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}
/** remainder that stays positive for negative input */
export const mod = (value: number, count: number) => ((value % count) + count) % count
