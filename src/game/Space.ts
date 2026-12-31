/** On the map, in metres: x goes east and z south. A yaw of 0 faces south, and turning right lowers it. */
export interface Point { x: number; z: number }
export interface Pose extends Point { yaw: number }

export const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v))
export const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** The same angle, between −π and π. */
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** The way from one place to another. */
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
/** A place this far ahead, and this far to the left. */
export const ahead = (p: Pose, d: number, left = 0): Point => ({ x: p.x + Math.sin(p.yaw) * d + Math.cos(p.yaw) * left, z: p.z + Math.cos(p.yaw) * d - Math.sin(p.yaw) * left })
/** Where a place is as seen from a pose: how far ahead, and how far to the left. */
export const seen = (p: Pose, at: Point) => { const dx = at.x - p.x, dz = at.z - p.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw); return { ahead: dx * s + dz * c, left: dx * c - dz * s } }
/** How far it is from a line between two places. */
export const beside = (p: Point, a: Point, b: Point) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) }
export const nearLine = (p: Point, line: readonly Point[]) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, beside(p, line[i - 1], line[i])); return d }

export const seeded = (seed: number) => () => { // Park-Miller
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Smooth noise, 0 to 1. */
export function noise(x: number, z: number) {
  const c = Math.floor(x), r = Math.floor(z), u = x - c, v = z - r, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
  return (hash(c, r) * (1 - a) + hash(c + 1, r) * a) * (1 - b) + (hash(c, r + 1) * (1 - a) + hash(c + 1, r + 1) * a) * b
}
