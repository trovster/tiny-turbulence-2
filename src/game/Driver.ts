import type { Hazard } from './Course'
import { PLANE } from './Plane'
import type { Drive, Plane } from './Plane'
import { clamp } from './Space'
import { wrap } from './Track'
import type { RacingLine } from './Track'

const WIDE = PLANE.half * 2, LONG = 9
/** How the rivals fly: how far ahead they aim (m, and s), how sharply they steer, and how much of the turn and the brakes they plan on. */
const STYLE = { reach: 9, look: 0.36, gain: 2.7, grip: 0.95, brakes: 0.72 }

/** The fastest round a curve of 1 / radius with this much grip. */
export const fastest = (grip: number, curve: number) => curve > 1e-4 ? Math.min(150, Math.sqrt(grip / curve)) : 150

/** Flies one plane round the racing line: slows for corners, pulls out to pass, gives way to geese, and boosts down the straights. */
export class Driver {
  readonly plane: Plane
  private line: RacingLine
  /** The fastest it should go at each point, so that there's always room to slow down. */
  private limits: Float32Array
  /** 0 keeps out of the way, 1 doesn't move over for anyone. */
  nerve = 0.5
  /** Multiplies its speed in the corners. */
  pace = 1
  private aside = 0

  constructor(plane: Plane, line: RacingLine) {
    this.plane = plane; this.line = line
    const n = line.curve.length, { step } = line.track
    this.limits = line.curve.map(k => fastest(plane.grip * STYLE.grip, k))
    for (let i = 2 * n - 1; i >= 0; i--) this.limits[i % n] = Math.min(this.limits[i % n], Math.sqrt(this.limits[(i + 1) % n] ** 2 + 2 * PLANE.brake * STYLE.brakes * step))
  }
  /** The slowest it will have to be going within `ahead` metres. */
  private slowest(ahead: number) { let v = 150; for (let d = 0; d < ahead; d += 6) v = Math.min(v, this.limits[this.line.track.index(this.plane.s + d)]); return v }

  drive(dt: number, others: readonly Plane[], hazards: readonly Hazard[] = []): Drive {
    const { plane, line } = this, { track } = line, aim = plane.s + STYLE.reach + plane.v * STYLE.look, half = track.half - 6
    if (plane.grounded) return { steer: 0, throttle: 1, brake: 0, boost: 0 }
    const want = line.offset[track.index(aim)]
    let limit = this.limits[track.index(plane.s + plane.v * 0.12)] * this.pace, shift = 0
    // Pull out to pass a slower plane ahead and get out of its rough air, or sit behind it if there's no room.
    for (const o of others) {
      if (o === plane || o.grounded) continue
      const gap = track.gap(plane.s, o.s)
      if (gap <= 0 || gap > 30 + Math.max(0, plane.v - o.v) * 1.6 || o.v > plane.v + 3) continue
      if (Math.abs(o.d - (want + shift)) < WIDE + 0.6) {
        const side = o.d > 3 ? -1 : o.d < -3 ? 1 : plane.d >= o.d ? 1 : -1
        shift = clamp(o.d + side * (WIDE + 1.4), -half, half) - want
      }
      if (gap < LONG + 3 && Math.abs(o.d - plane.d) < WIDE - 1) limit = Math.min(limit, Math.max(20, o.v * (0.96 + this.nerve * 0.05)))
    }
    // Go behind anything that's crossing.
    for (const h of hazards) {
      const gap = track.gap(plane.s, h.s), room = h.r + PLANE.half + 1.5
      if (gap > -4 && gap < 95 && Math.abs(h.d - want - shift) < room) { const a = clamp(h.d - h.going * room, -half, half), b = clamp(h.d + h.going * room, -half, half); shift = (Math.abs(a - h.d) > room - 2 ? a : b) - want }
    }
    this.aside += clamp(shift - this.aside, -17 * dt, 17 * dt)
    let target = clamp(want + this.aside, -half, half)
    // Leave room for a plane alongside: a polite pilot a lot, and a rude one a coat of paint.
    const space = WIDE + 1.4 - this.nerve * 1.2
    for (const o of others) if (o !== plane && !o.grounded && Math.abs(track.gap(plane.s, o.s)) < LONG) target = o.d > plane.d ? Math.min(target, o.d - space) : Math.max(target, o.d + space)
    target = clamp(target, -half, half)

    const p = track.beside(aim, target), turn = wrap(Math.atan2(p.x - plane.x, p.z - plane.z) - plane.way)
    const over = plane.v - limit, clear = this.slowest(30 + plane.v * 1.1) > plane.v + 5
    const boost = clear && over < -3 && Math.abs(turn) < 0.16 && (plane.boosting ? plane.charge > 0 : plane.charge > 0.8 - this.nerve * 0.45) ? 1 : 0
    return { steer: clamp(-turn * STYLE.gain, -1, 1), throttle: over < 0 ? clamp(0.3 - over * 0.4, 0, 1) : 0, brake: over > 1.5 ? 1 : 0, boost }
  }
}
