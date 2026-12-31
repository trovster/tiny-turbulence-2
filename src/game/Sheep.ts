import { ahead, bearing, far } from './Space'
import type { Point, Pose } from './Space'

/** How far away they hear a horn (m), and how fast they bolt and wander home (m/s). */
const HEARS = 75, BOLTS = 15, WANDERS = 1.6

/** One sheep. free: whether it can stand somewhere, which keeps it in its field. */
export interface Sheep extends Pose { home: Point; mid: Point; free: (p: Point) => boolean; /** Seconds of running left. */ fright: number; v: number; /** How far it has run, for its legs. */ gone: number }

/** Every sheep on the map. They stand about until somebody sounds a horn, run for it, and wander back. It never changes the race. */
export class Flock {
  readonly sheep: Sheep[]
  constructor(spots: readonly (Pose & Pick<Sheep, 'mid' | 'free'>)[]) { this.sheep = spots.filter(s => s.free(s)).map(s => ({ ...s, home: { x: s.x, z: s.z }, fright: 0, v: 0, gone: 0 })) }
  /** Away from the noise, and away from each other. */
  honk(at: Point) {
    this.sheep.forEach((s, i) => {
      if (s.fright || far(s, at) > HEARS) return
      const a = bearing(at, s), b = bearing(s.mid, s)
      s.yaw = Math.atan2(Math.sin(a) + Math.sin(b) * 1.3, Math.cos(a) + Math.cos(b) * 1.3); s.fright = 2 + i % 4 * 0.3
    })
  }
  step(dt: number) {
    for (const s of this.sheep) {
      const back = far(s, s.home)
      s.fright = Math.max(0, s.fright - dt); s.v = s.fright ? BOLTS * Math.min(1, s.fright) : 0
      if (!s.fright && back > 1) { s.v = WANDERS; s.yaw = bearing(s, s.home) }
      if (!s.v) continue
      // Round whatever is in the way: a hedge, a tree or a pond.
      const turn = (s.fright ? [0, 0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI] : [0]).find(t => s.free(ahead({ ...s, yaw: s.yaw + t }, 1.5)))
      if (turn === undefined) { s.v = 0; continue }
      s.yaw += turn; Object.assign(s, ahead(s, s.v * dt)); s.gone += s.v * dt
    }
  }
}
