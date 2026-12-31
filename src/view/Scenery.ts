import { Group, MeshLambertMaterial } from 'three'
import { seeded } from '../game/Space'
import type { Pose } from '../game/Space'
import { Batch, flat, Grid, shade, snowy } from './Shapes'
import type { Colour, Place } from './Shapes'

/** Where something stands. big: for trees, and look: which sort it is. */
export interface Post extends Pose { y?: number; big?: number; look?: number }
export const DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d, RED = 0xdf3b30, WOOD = 0xb98a57, WHITE = 0xf6f3ea, YELLOW = 0xffbe3d, ORANGE = 0xff8a3c
/** Everything that stands on the ground, sorted by what it's painted with. */
export class Kit {
  readonly solid = new Grid(96)
  /** No snow settles on it, and it's lit up at night: whatever has to be recognised. */
  readonly clean = new Grid(96)
  readonly leaves = new Grid(96)
  readonly glass = new Grid(96)
  readonly rand: () => number
  private paint = { clean: flat(), leaves: snowy(), glass: new MeshLambertMaterial({ vertexColors: true }) }
  constructor(seed = 4711) { this.rand = seeded(seed) }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.rand() * list.length)] }
  root() {
    const g = new Group()
    g.add(...this.solid.meshes(snowy()), ...this.clean.meshes(this.paint.clean), ...this.leaves.meshes(this.paint.leaves), ...this.glass.meshes(this.paint.glass, false))
    return g
  }
  /** glow: 0 by day to 1 at night. */
  mood(leaves: number, glow: number) {
    this.paint.leaves.color.set(leaves); this.paint.clean.color.setRGB(1 + glow * 1.2, 1 + glow * 0.9, 1 + glow * 0.5)
    this.paint.glass.emissive.set(0xffb454); this.paint.glass.emissiveIntensity = glow * 1.1
  }
}

const WINDOW = 0x5f8494, WALLS = [0xf2ead8, 0xe9d3ae, 0xc98a6a, 0xd9c7a6, 0xffffff, 0xe8b98c], ROOFS = [0x5f6d7c, 0xb5533f, 0x8f4a38, 0xa8583f, 0x74685e], DOORS = [0x2f6f9f, 0xc4452f, 0x2f7d5b, 0xe0a030, 0x6b4f8c]
/** A house with a pitched roof, a chimney and a bit of garden. */
export function house(kit: Kit, { x, z, yaw }: Post) {
  const { rand } = kit, w = 5.6, d = 5.2, wall = kit.pick(WALLS), roof = kit.pick(ROOFS), b = kit.solid.put({ x, z }, yaw), g = kit.glass.put({ x, z }, yaw), H = 3 + rand() * 0.8, door = kit.pick(DOORS), rise = 1.8 + rand() * 0.5, f = d / 2
  kit.leaves.put({ x, z }, yaw).quad(0xffffff, 11, 10, 0, 0.6, 0.02)
  b.box(wall, w, H, d).gable(roof, wall, w + 0.3, rise, d + 0.9, { y: H }).box(shade(roof, 0.75), w + 0.3, 0.16, 0.28, { y: H + rise - 0.06 })
  for (let k = 1; k < 4; k++) for (const s of [-1, 1]) b.box(shade(roof, 0.86), w + 0.32, 0.05, 0.08, { y: H + rise * (1 - k / 4) - 0.02, z: s * (d + 0.9) / 2 * k / 4, rx: s * Math.atan2(rise, f + 0.45) })
  const c = (rand() < 0.5 ? -1 : 1) * (w / 2 - 0.7), u = rand() < 0.5 ? -1 : 1
  b.box(0xa8604a, 0.8, 1.4, 0.9, { x: c, y: H + rise - 0.7 }).cylinder(0xd08a5c, 0.17, 0.4, { x: c, y: H + rise + 0.7 }, 7)
  b.box(door, 1, 2.1, 0.14, { x: u * w * 0.26, z: f + 0.02 }).box(0xcdbf9f, 1.2, 0.03, 3, { x: u * w * 0.26, z: f + 1.6 })
  for (const [a, h] of [[-u * w * 0.2, 0.9], [-0.25 * w, H - 1.35], [0.25 * w, H - 1.35]]) { b.box(0xffffff, 1.35, 1.15, 0.12, { x: a, y: h, z: f }); g.box(WINDOW, 1.08, 0.88, 0.18, { x: a, y: h + 0.13, z: f }) }
  for (let i = 0; i < 3; i++) b.blob(kit.pick([RED, YELLOW, 0xe98a9a, WHITE]), 0.26, { x: -u * (0.6 + i * 0.7), y: 0.15, z: f + 0.7 }, 0)
}
export function tree(kit: Kit, { x, y = 0, z, big = 1, look = 0, yaw }: Post) {
  const { rand } = kit, t = kit.solid.put({ x, z }, yaw, y), l = kit.leaves.put({ x, z }, yaw, y)
  t.cylinder(0x7a5a40, 0.24 * big, 1.9 * big, {}, 6)
  if (look % 2 === 0 && look % 5 < 3) for (let i = 0; i < 3; i++) l.cone(shade(0xffffff, 0.72 + i * 0.12 + rand() * 0.06), (1.75 - i * 0.42) * big, 1.9 * big, { y: (1 + i * 1.05) * big, ry: i }, 7)
  else { l.blob(shade(0xffffff, 0.85 + rand() * 0.2), 1.6 * big, { y: 2.6 * big, sy: 0.9 }); l.blob(shade(0xffffff, 1.02 + rand() * 0.14), 1.05 * big, { x: 0.6 * big, y: 3.5 * big, z: 0.3 * big }) }
}
export function hedge(kit: Kit, x: number, z: number, yaw: number, length: number) {
  const { rand } = kit
  kit.leaves.put({ x, z }, yaw).taper(shade(0xffffff, 0.66 + rand() * 0.16), 1.7 + rand() * 0.4, 1.4 + rand() * 0.4, length + 0.5, 1.2, length + 0.1)
}
export function church(kit: Kit, { x, z, yaw }: Post) {
  const b = kit.solid.put({ x, z }, yaw), g = kit.glass.put({ x, z }, yaw), stone = 0xc9bfae, slate = 0x6b7280
  b.box(stone, 9, 4, 5.4, { x: 2.4 }).gable(slate, stone, 9.4, 2.6, 6.2, { x: 2.4, y: 4 }).box(shade(stone, 1.06), 4, 8, 4, { x: -3.8 }).box(shade(stone, 0.85), 4.4, 0.4, 4.4, { x: -3.8, y: 7.8 }).cone(slate, 2.7, 4.4, { x: -3.8, y: 8.2, ry: Math.PI / 4 }, 4).box(YELLOW, 0.12, 1.1, 0.12, { x: -3.8, y: 12.4 }).box(YELLOW, 0.7, 0.12, 0.12, { x: -3.8, y: 13 })
  for (let i = 0; i < 3; i++) g.box(0x7f9fd0, 0.9, 1.9, 0.12, { x: -0.4 + i * 2.6, y: 1.2, z: 2.72 })
  b.cylinder(CREAM, 0.9, 0.1, { x: -3.8, y: 5.6, z: 2, rx: Math.PI / 2 }, 14).box(DARK, 0.1, 0.6, 0.1, { x: -3.8, y: 5.6, z: 2.1 })
  for (let i = 0; i < 9; i++) b.box(shade(stone, 0.8 + i % 3 * 0.1), 0.6, 0.9, 0.2, { x: -2 + i % 5 * 2, z: 5 + Math.floor(i / 5) * 1.8, ry: i })
}
/** Half timbered, with bales outside and a tractor. */
export function barn(kit: Kit, { x, z, yaw, look = 0 }: Post) {
  const b = kit.solid.put({ x, z }, yaw), wall = [0xb04436, 0x8f6a48, 0xb04436, 0x6f7f5a][look % 4], roof = 0x7c4a3a
  b.box(wall, 10, 4.2, 6.6).gable(roof, wall, 10.6, 2.9, 7.8, { y: 4.2 }).box(WHITE, 3.4, 3.2, 0.2, { z: 3.3 }).box(shade(wall, 0.7), 2.9, 2.8, 0.24, { z: 3.32 }).box(WHITE, 0.24, 3.8, 0.26, { y: 0.1, x: 1.3, z: 3.34, rz: 0.82 }).box(WHITE, 0.24, 3.8, 0.26, { y: 0.1, x: -1.3, z: 3.34, rz: -0.82 })
  for (let i = 0; i < 6; i++) b.cylinder(0xe0bb5c, 0.95, 1.5, { x: -8 + i % 3 * 2.2, y: 0.95, z: 5.4 + Math.floor(i / 3) * 2, rz: -Math.PI / 2 }, 12)
  const c = kit.clean.put({ x, z }, yaw)
  c.box(0x3f8f4a, 1, 0.8, 2.6, { x: 4.5, y: 0.7, z: 6 }).box(0x3f8f4a, 1.3, 1.2, 1.2, { x: 4.5, y: 1.2, z: 5.2 }).box(GLASS, 1.34, 0.5, 1, { x: 4.5, y: 1.7, z: 5.2 })
  for (const s of [-1, 1]) c.cylinder(DARK, 0.85, 0.45, { x: 4.5 + s * 0.9 - 0.22, y: 0.85, z: 5.1, rz: -Math.PI / 2 }, 12).cylinder(YELLOW, 0.4, 0.5, { x: 4.5 + s * 0.9 - 0.25, y: 0.85, z: 5.1, rz: -Math.PI / 2 }, 8).cylinder(DARK, 0.45, 0.3, { x: 4.5 + s * 0.7 - 0.15, y: 0.45, z: 7, rz: -Math.PI / 2 }, 10)
}
/** The tower of a windmill. Its sails go round, so World.ts puts them on. */
export function mill(kit: Kit, { x, z, yaw }: Post) {
  const b = kit.solid.put({ x, z }, yaw), g = kit.glass.put({ x, z }, yaw)
  b.cylinder(0xf2ead8, 3.3, 9, {}, 12, 2.2).cylinder(0x6b4a3a, 2.5, 0.5, { y: 9 }, 12).cylinder(0x5f6d7c, 2.3, 2.2, { y: 9.4 }, 12, 0.5).box(0x2f6f9f, 1.2, 2.2, 0.3, { z: 3.2 })
  for (const h of [3.4, 6.4]) g.box(WINDOW, 0.8, 1, 0.3, { y: h, z: 3.1 - h * 0.11 })
}
export function sails() {
  const b = new Batch()
  b.cylinder(DARK, 0.4, 0.9, { rx: Math.PI / 2 }, 8)
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, put = (o: Place, r: number): Place => ({ ...o, x: -Math.sin(a) * r, y: Math.cos(a) * r, z: 0.6, rz: a }); b.box(WOOD, 0.22, 5.8, 0.16, put({}, 0)).box(CREAM, 1.2, 4.4, 0.06, { ...put({}, 1.2), x: -Math.sin(a) * 1.2 + Math.cos(a) * 0.7, y: Math.cos(a) * 1.2 + Math.sin(a) * 0.7 }) }
  return b
}
/** A sheep, facing +z, with its feet on the ground. */
export function sheep(b: Batch, x: number, z: number, ry: number) {
  b.offset = { x, z, ry }
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(DARK, 0.18, 0.6, 0.18, { x: s * 0.3, z: e * 0.46 })
  b.blob(0xffffff, 0.76, { y: 1.02, sz: 1.25, sy: 0.86 }, 0).box(DARK, 0.4, 0.48, 0.56, { y: 1.08, z: 1 }).blob(0xffffff, 0.3, { y: 1.6, z: 0.92 }, 0)
}
/** Someone in a tabard, with an arm in the air. */
export const person = (b: Batch, x: number, z: number, c: Colour) => b.cylinder(0x3a4254, 0.26, 0.8, { x, z }, 7).cylinder(c, 0.34, 0.8, { x, y: 0.75, z }, 7).blob(0xf0b48a, 0.27, { x, y: 1.85, z }).box(c, 0.16, 0.95, 0.16, { x: x + 0.45, y: 1.3, z, rz: -0.5 }).box(DARK, 0.5, 0.12, 0.5, { x, y: 2.06, z })
const GRASS = [0x8fb552, 0x7fa84a, 0x9cc05c, 0x88ae58], CROPS = [0xd9b85a, 0xc9bf66, 0xe3cd48, 0xa9805a, 0xb99a5c, 0xa7bd5a]
/** One field: grass, or a crop in rows. The corners go round. */
export function field(grid: Grid, corners: readonly { x: number; z: number }[], pick: number, along: boolean) {
  const [a, b, c, d] = along ? corners : [corners[1], corners[2], corners[3], corners[0]], mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }
  const crop = pick < 0.42, base = crop ? CROPS[Math.floor(pick / 0.42 * CROPS.length)] : GRASS[Math.floor((pick - 0.42) / 0.58 * GRASS.length)], rows = crop ? 14 : 5, batch = grid.at(mid.x, mid.z)
  batch.offset = undefined
  const mix = (p: { x: number; z: number }, q: { x: number; z: number }, t: number): [number, number] => [p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t]
  for (let i = 0; i < rows; i++) batch.band(shade(base, (crop ? 0.93 : 0.98) + (i % 2) * (crop ? 0.13 : 0.04)), [mix(a, d, i / rows), mix(b, c, i / rows)], [mix(a, d, (i + 1) / rows), mix(b, c, (i + 1) / rows)], 0)
}
/** A lane or a river: a band that follows a line. */
export function ribbon(b: Batch, colour: Colour, line: readonly { x: number; z: number }[], wide: number, y: number) {
  const side = (k: number) => line.map((p, i): [number, number] => { const a = line[Math.max(0, i - 1)], c = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1; return [p.x + (c.z - a.z) / l * wide * k, p.z - (c.x - a.x) / l * wide * k] })
  b.offset = undefined; b.band(colour, side(1), side(-1), y)
}
