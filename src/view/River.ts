import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { ahead } from '../game/Space'
import type { Point, Pose } from '../game/Space'
import { shade } from './Shapes'
import type { Batch, Colour, Grid } from './Shapes'

// The water from Tiny Tarmac 2 and 3, made bigger so that it still reads from the air. The same in both Tiny Turbulences.

/** Water by depth: at the edge, further in, and down the middle. */
export const SHALLOW = 0x5fa9ae, MIDDLE = 0x3f8e9c, DEEP = 0x2f7788
const SCALE = 1.7, UP = new Vector3(0, 1, 0), m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3()

/** The same line with a place every few metres, facing the way it goes. */
export function follow(line: readonly Point[], gap = 2.6): Pose[] {
  const at: Point[] = line.flatMap((a, i) => { const b = line[i + 1] ?? a, n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / gap)); return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n })) })
  return at.map((o, i) => { const a = at[Math.max(0, i - 2)], b = at[Math.min(at.length - 1, i + 2)]; return { ...o, yaw: Math.atan2(b.x - a.x, b.z - a.z) } })
}
/** A band along a line, from so many metres to its left to so many more. rough: how far each edge wanders (m). */
export function lay(b: Batch, colour: Colour, line: readonly Pose[], from: number, to: number, y: number, rough: number, rand: () => number) {
  const edge = (left: number) => { let w = 0; return line.map((o): [number, number] => { w = w * 0.6 + (rand() - 0.5) * rough; const { x, z } = ahead(o, 0, left + w); return [x, z] }) }
  b.offset = undefined; b.band(colour, edge(from), edge(to), y)
}
/** Glints on the water. Each grows, drifts downstream and fades, over and over. */
export class Glints {
  readonly mesh: InstancedMesh
  private list: (Pose & { wide: number; long: number; pace: number; from: number })[]
  constructor(spots: readonly Pose[], rand: () => number) {
    this.list = spots.map(o => ({ ...o, wide: (0.1 + rand() * 0.09) * SCALE, long: (1 + rand() * 2.6) * SCALE, pace: 0.22 + rand() * 0.16, from: rand() }))
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshLambertMaterial(), Math.max(1, spots.length)); this.mesh.count = spots.length
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.list.forEach((_, i) => this.mesh.setColorAt(i, new Color(rand() < 0.4 ? 0xe4f6f4 : 0x9fd6d8)))
    this.update(0, { x: 0, z: 0 }, Infinity)
  }
  update(time: number, focus: Point, reach: number) {
    this.list.forEach((o, i) => {
      if (Math.abs(o.x - focus.x) > reach + 20 || Math.abs(o.z - focus.z) > reach + 20) return
      const t = (time * o.pace + o.from) % 1, at = ahead(o, (t - 0.5) * 11 * SCALE)
      this.mesh.setMatrixAt(i, m.compose(p.set(at.x, 0.08, at.z), q.setFromAxisAngle(UP, o.yaw), s.set(o.wide, 1, o.long * Math.sin(Math.PI * t))))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
/** Grass and sand down both sides, water that gets deeper in the middle, and stones and reeds along the edges wherever there's room. */
export function river(line: readonly Point[], half: number, { bank, water, stones, room, rand }: { bank: Batch; water: Batch; stones: Grid; room: (p: Point) => boolean; rand: () => number }) {
  const at = follow(line), k = half / 5.75
  lay(bank, 0x7a9a4a, at, -half - 4 * k, half + 4 * k, 0.03, 2.8 * k, rand); lay(bank, 0xb9a878, at, -half - 1.7 * k, half + 1.7 * k, 0.04, 1.6 * k, rand)
  lay(water, SHALLOW, at, -half, half, 0.05, 1 * k, rand); lay(water, MIDDLE, at, -4 * k, 4 * k, 0.06, 1.5 * k, rand); lay(water, DEEP, at, -1.4 * k, 2.6 * k, 0.07, 2 * k, rand)
  for (const o of at) {
    const spot = ahead(o, rand() * 2, (rand() < 0.5 ? -1 : 1) * (half - 0.5 + rand() * 3.4 * k)), size = (0.3 + rand() ** 2 * 0.9) * k, c = shade(0x7f9a4c, 0.8 + rand() * 0.4), stone = rand() < 0.45
    if (!room(spot)) continue
    const b = stones.put(spot, rand() * 6)
    if (stone) b.blob(shade(0xa3a196, 0.8 + rand() * 0.4), size, { y: size * 0.3, sy: 0.7 }, 0)
    else for (let j = 0, n = 7 + Math.floor(rand() * 4), h = 0.9 + rand() * 0.8; j < n; j++) { const a = j / n * 6.28 + rand(); b.cone(shade(c, 0.8 + rand() * 0.4), 0.13, h, { x: Math.sin(a) * 0.17, z: Math.cos(a) * 0.17, ry: a, rx: 0.5 + rand() * 0.55 }, 3) }
  }
  return new Glints(at.filter((_, i) => i % 3 < 2).map(o => ({ ...ahead(o, 0, (rand() - 0.5) * half * 1.66), yaw: o.yaw })), rand)
}
