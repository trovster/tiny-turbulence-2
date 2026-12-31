import type { Balloon, Cone, Course, Hazard } from './Course'
import { CONE, SIZE } from './Course'
import { clamp } from './Space'
import type { Pose } from './Space'
import { wrap } from './Track'
import type { Track } from './Track'

/** steer goes from −1 (left) to 1 (right), and the rest from 0 to 1. */
export interface Drive { steer: number; throttle: number; brake: number; boost: number }
export const COAST: Drive = { steer: 0, throttle: 0, brake: 0, boost: 0 }

/** What every plane shares. Speeds are in m/s, and pulls in m/s². */
export const PLANE = {
  top: 52,
  /** Left alone, and with the brake on, as shares of the top speed. A plane can't stop in mid-air. */
  cruise: 0.62, slow: 0.42,
  accel: 17, brake: 21, coast: 6,
  /** The most it holds in a turn, and how fast its nose can come round (rad/s). */
  corner: 44, turn: 1.5,
  /** Leaves the ground at this speed, and then climbs to this height (m). */
  lift: 29, high: 14,
  /** Half its size, for bumping into others (m). */
  half: 3.7,
  /** More push and more speed. A full tank lasts `lasts` seconds. */
  boost: { push: 26, top: 1.24, lasts: 2.3 },
  /** The rough air behind another plane: how far back it reaches (m), what it takes off the top speed, and how hard it rocks the wings (rad/s²). */
  wash: { reach: 46, top: 0.1, rock: 14 },
  /** What the closest pass of a cone puts in the tank, and how close it has to be to count (m). */
  shave: { fill: 0.32, near: 16 },
  /** Outside the cones the wind is against you: the top speed there, how hard it blows you back (m/s), and how much for each metre further out. */
  wind: { top: 0.66, push: 5, more: 0.55, most: 24 },
}
const G = 13 // sets how far it banks for a turn
export type Model = 'airmail' | 'twice' | 'noise' | 'seat'
/** top, accel and corner are shares of the standard plane. mass: who gives way in a bump. agile: how quickly it banks. span: half its wings (m). wake: how rough it is to fly behind. */
export interface PlaneDef { id: Model; name: string; note: string; colour: number; number: number; top: number; accel: number; corner: number; mass: number; agile: number; span: number; wake: number }
export const PLANES: PlaneDef[] = [
  { id: 'airmail', name: 'Airmail', note: 'No parcels this time. It feels very light', colour: 0xdf3b30, number: 1, top: 0.99, accel: 1.1, corner: 1.02, mass: 0.9, agile: 1, span: 5.3, wake: 1 },
  { id: 'twice', name: 'Two for One', note: 'Twice the wings, and turns on a sixpence', colour: 0xffc23d, number: 22, top: 0.96, accel: 1.2, corner: 1.14, mass: 0.75, agile: 1.25, span: 4.9, wake: 0.9 },
  { id: 'noise', name: 'Noise Complaint', note: 'Gone before the neighbours can write in', colour: 0x3f7fd0, number: 99, top: 1.05, accel: 0.98, corner: 0.92, mass: 1, agile: 1.05, span: 4.3, wake: 1 },
  { id: 'seat', name: 'Seat 34B', note: 'Moves for nobody. Snacks are extra', colour: 0x2fb5b0, number: 34, top: 1.02, accel: 0.86, corner: 0.985, mass: 2.4, agile: 0.8, span: 6.2, wake: 1.5 },
]
/** What the hangar has in stock. */
export const PAINTS: [name: string, colour: number][] = [
  ['Post box', 0xdf3b30], ['Marmalade', 0xf08a2c], ['Custard', 0xffc23d], ['Racing green', 0x2f7d55],
  ['Lagoon', 0x2fb5b0], ['Council blue', 0x3f7fd0], ['Plum', 0x8d5bd1], ['Flamingo', 0xf27fb2],
]

/**
 * An arcade racing plane. It turns because it banks, and it can only hold so much of a turn, so going in too fast runs wide.
 * It keeps to one height by itself: up and down is only for taking off, and for being bumped.
 */
export class Plane implements Pose {
  readonly track: Track
  readonly course: Course
  readonly def: PlaneDef
  x = 0; z = 0; y = 0
  /** Where the nose points, and which way it's going. */
  yaw = 0; way = 0
  v = 0
  /** On the course: how far round (m), how far right of the middle (m), and the angle from its direction. */
  s = 0; d = 0; angle = 0
  /** Banked to the right is above 0. Nose up is above 0. */
  roll = 0; pitch = 0; vy = 0
  steer = 0; throttle = 0
  grounded = true
  boosting = false
  /** The boost tank, 0 to 1. */
  charge = 0
  /** How deep it is in the rough air behind another plane: 0 to 1, or more behind an airliner. The race works this out. */
  wash = 0
  /** How far outside the cones it is (m). */
  stray = 0
  /** A little higher or lower than the rest, so that wings pass over each other (m). */
  perch = 0
  /** Seconds left of spinning round in a tornado. */
  dizzy = 0
  /** Since the game last looked: the hardest knock (m/s), the closest shave (0 to 1), a cone cut inside or flown into, popped balloons, and whatever crossed its path. */
  hit = 0; shave = 0; missed = false; struck?: Cone; popped: Balloon[] = []; met?: Hazard
  /** Just left the ground. */
  up = false
  /** Every cone passed closely, and how long it has been in the air with the boost on (s). */
  shaves = 0; burned = 0
  /** Share of the standard power: how rivals are made slower. */
  power = 1
  /** Nothing else can be flown into until then (s). */
  private safe = 0
  private rollRate = 0; private px = 0; private pz = 0
  private was = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0 }

  constructor(course: Course, def: PlaneDef) { this.course = course; this.track = course.track; this.def = def }
  /** On the grid, or already flying. */
  reset(s: number, d: number, flying = false) {
    const p = this.track.beside(s, d)
    Object.assign(this, { x: p.x, z: p.z, y: flying ? PLANE.high + this.perch : 0, yaw: p.yaw, way: p.yaw, v: flying ? this.top * PLANE.cruise : 0, grounded: !flying, steer: 0, throttle: 0, boosting: false, roll: 0, rollRate: 0, pitch: 0, vy: 0, px: 0, pz: 0, dizzy: 0, wash: 0, hit: 0, s: this.track.lap(s) })
    this.settle(); this.keep()
  }
  get top() { return PLANE.top * this.def.top * this.power }
  get grip() { return PLANE.corner * this.def.corner }
  /** How far its wings reach across the course (m). Banking makes it narrower, which is how to squeeze past a cone. */
  get reach() { return 1.3 + (this.def.span - 1.3) * 0.8 * Math.abs(Math.cos(this.roll)) }
  private keep() { const { x, y, z, yaw, roll, pitch } = this; this.was = { x, y, z, yaw, roll, pitch } }
  /** `t` of the way through the last step, for drawing. */
  between(t: number) {
    const { was } = this, mix = (a: number, b: number) => a + (b - a) * t
    return { x: mix(was.x, this.x), y: mix(was.y, this.y), z: mix(was.z, this.z), yaw: was.yaw + wrap(this.yaw - was.yaw) * t, roll: mix(was.roll, this.roll), pitch: mix(was.pitch, this.pitch) }
  }

  step(dt: number, drive: Drive, time: number, hazards: readonly Hazard[] = []) {
    this.keep()
    this.steer = drive.steer; this.throttle = drive.throttle
    if (this.grounded) this.taxi(dt, drive); else this.fly(dt, drive)
    // Bumps wear off quickly.
    this.x += (Math.sin(this.way) * this.v + this.px) * dt; this.z += (Math.cos(this.way) * this.v + this.pz) * dt
    this.px *= Math.exp(-3.2 * dt); this.pz *= Math.exp(-3.2 * dt)
    const before = this.s
    this.settle()
    if (this.grounded) return
    this.breeze(dt); this.cones(before, time); this.balloons(time); this.others(dt, hazards, time)
  }
  private taxi(dt: number, { steer, throttle, brake }: Drive) {
    const { def } = this
    if (throttle > 0 && !brake) this.v += PLANE.accel * 0.56 * def.accel * (0.6 + 0.4 * this.power) * throttle * dt
    else this.v = Math.max(0, this.v - (brake ? 12 : 4) * dt)
    this.yaw = wrap(this.yaw - steer * 0.5 * Math.min(1, this.v / 12) * dt - this.angle * Math.min(1, dt * 1.6)); this.way = this.yaw
    this.roll += (-steer * this.v * 0.004 + Math.sin(this.s * 1.3) * Math.min(1, this.v / 10) * 0.014 - this.roll) * Math.min(1, dt * 10)
    this.y = 0
    if (this.v > PLANE.lift * 0.8) this.pitch += 0.4 * dt
    if (this.v < PLANE.lift) return
    this.grounded = false; this.vy = 1.5; this.up = true
  }
  private fly(dt: number, { steer, throttle, brake, boost }: Drive) {
    const { def } = this, spun = this.dizzy > 0
    this.dizzy = Math.max(0, this.dizzy - dt)
    this.boosting = boost > 0 && this.charge > 0 && !spun
    if (this.boosting) { this.charge = Math.max(0, this.charge - dt / PLANE.boost.lasts); this.burned += dt }
    const full = this.top * (this.boosting ? PLANE.boost.top : 1) * (1 - PLANE.wash.top * this.wash) * (this.stray > 1 ? PLANE.wind.top : 1)
    const aim = brake ? this.top * PLANE.slow : this.boosting ? full : full * (PLANE.cruise + (1 - PLANE.cruise) * throttle)
    if (this.v < aim) this.v = Math.min(aim, this.v + (PLANE.accel * def.accel * (0.55 + 0.45 * this.power) * 1.5 * Math.max(0.06, 1 - (this.v / (full * 1.03)) ** 2) + (this.boosting ? PLANE.boost.push * Math.max(0, 1 - this.v / full) * 2 : 0)) * dt)
    else this.v = Math.max(aim, this.v - (brake ? PLANE.brake : this.stray > 1 ? 17 : PLANE.coast) * dt)

    // It banks first, and that is what turns it.
    const rate = Math.min(PLANE.turn * def.corner, this.grip / Math.max(this.v, 8)), bank = Math.atan(steer * rate * this.v / G)
    this.rollRate += ((bank - this.roll) * 88 * def.agile - this.rollRate * 15.5 * Math.sqrt(def.agile)) * dt
    this.rollRate += PLANE.wash.rock * this.wash * (Math.sin(this.s * 0.31) + Math.sin(this.s * 0.53)) * dt
    this.roll += this.rollRate * dt
    const turn = Math.tan(clamp(this.roll, -1.36, 1.36)) * G / Math.max(this.v, 8)
    this.yaw = wrap(this.yaw - clamp(turn, -rate * 1.1, rate * 1.1) * dt - (spun ? 7 * dt : 0))
    if (!spun) this.way = wrap(this.way + wrap(this.yaw - this.way) * Math.min(1, dt * 9))
    this.v -= this.v * Math.abs(turn) * 0.05 * dt // turning costs a little
    // With nobody steering, the wind lines it up with the course again.
    if (!steer && Math.abs(this.angle) < 0.7) this.yaw = wrap(this.yaw - this.angle * 0.7 * dt)

    const up = PLANE.high + this.perch + Math.sin(this.s * 0.045 + this.perch * 2) * 0.35 - Math.abs(this.roll) * 0.7 - this.y, vy = clamp(up * 1.7, -6, 6.4)
    this.vy += (vy - this.vy) * Math.min(1, dt * 3.4); this.y = Math.max(0.2, this.y + this.vy * dt)
    this.pitch += (clamp(this.vy * 0.05 + (this.boosting ? 0.03 : 0), -0.3, 0.34) - this.pitch) * Math.min(1, dt * 6)
  }
  /** Works out where on the course it is. */
  settle() { const at = this.track.locate(this.x, this.z, this.s); this.s = at.s; this.d = at.d; this.angle = wrap(this.yaw - at.frame.yaw); this.stray = Math.max(0, Math.abs(at.d) - this.track.half) }
  /** Wind blows round the course like a river. Anywhere else it blows you back in: harder the further out you are, and it brings your nose round too. */
  private breeze(dt: number) {
    if (!this.stray) return
    const side = Math.sign(this.d), push = Math.min(PLANE.wind.most, PLANE.wind.push + this.stray * PLANE.wind.more), f = this.track.at(this.s)
    this.x += Math.cos(f.yaw) * side * push * dt; this.z -= Math.sin(f.yaw) * side * push * dt
    // `out` is how far it points away from the course: above 0 is further out.
    const out = -Math.sin(this.angle) * side
    if (out > -0.35 || Math.cos(this.angle) < 0) this.yaw = wrap(this.yaw + side * Math.min(1.5, 0.35 + this.stray * 0.09) * (out + 0.45) * dt)
    this.settle()
  }
  private cones(before: number, time: number) {
    const moved = this.track.gap(before, this.s)
    for (const c of this.course.cones) {
      const to = this.track.gap(before, c.s)
      if (Math.abs(to) > 9) continue
      const dx = this.x - c.x, dz = this.z - c.z, away = Math.hypot(dx, dz) || 1e-6
      if (away < this.reach + CONE.wide * 0.45 && time - c.hit > 0.7) { // they're only cloth and air, but there's a lot of it
        c.hit = time; c.dx = Math.sin(this.way); c.dz = Math.cos(this.way); this.struck = c; this.hit = Math.max(this.hit, 7)
        this.v *= 0.74; this.charge = Math.max(0, this.charge - 0.35); this.px += dx / away * 13; this.pz += dz / away * 13
        continue
      }
      if (!(to > 0 && to <= moved)) continue // not going past it in this step
      const room = (c.d - this.d) * c.side
      if (room < 0 ? c.bend && room > -26 : false) { this.missed = true; this.charge = Math.max(0, this.charge - 0.5) }
      else if (time - c.hit > 0.9 && room > 0 && room < PLANE.shave.near) {
        const near = clamp(1 - (room - 4) / (PLANE.shave.near - 4), 0, 1)
        this.charge = Math.min(1, this.charge + PLANE.shave.fill * (0.25 + 0.75 * near)); this.shave = Math.max(this.shave, 0.2 + 0.8 * near); if (near > 0.35) this.shaves++
      }
    }
  }
  private balloons(time: number) {
    if (Math.abs(this.d) + this.def.span < this.track.half - 1) return
    for (const b of this.course.balloons) {
      if (Math.abs(b.x - this.x) > 8 || Math.abs(b.z - this.z) > 8 || time - b.popped < 9) continue
      const dx = b.x - this.x, dz = b.z - this.z, f = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), side = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)
      if (Math.abs(f) > 4.4 || Math.abs(side) > this.reach + 0.6) continue
      b.popped = time; this.popped.push(b); this.v *= 0.94
    }
  }
  private others(dt: number, hazards: readonly Hazard[], time: number) {
    for (const h of hazards) {
      const dx = this.x - h.x, dz = this.z - h.z, away = Math.hypot(dx, dz) || 1e-6
      if (h.kind === 'tornado' && away < 30) { const pull = (1 - away / 30) * 26; this.x += (-dx * 0.45 - dz * 0.9) / away * pull * dt; this.z += (-dz * 0.45 + dx * 0.9) / away * pull * dt }
      if (away > SIZE[h.kind] + PLANE.half * 0.6 || time < this.safe) continue
      this.met = h; h.hit = time; this.safe = time + 1.5
      if (h.kind === 'tornado') { this.dizzy = 0.9; this.v *= 0.72; this.vy = 9; this.px += dx / away * 20; this.pz += dz / away * 20 }
      else if (h.kind === 'geese') { this.v *= 0.86; this.hit = Math.max(this.hit, 3) }
      else { this.v *= 0.72; this.hit = Math.max(this.hit, 8); this.px += dx / away * 24; this.pz += dz / away * 24 }
    }
  }
  /** A bump from another plane: moved apart by (px, pz), and pushed by (vx, vz). */
  knock(px: number, pz: number, vx: number, vz: number, up: number) {
    this.x += px; this.z += pz; this.px += vx; this.pz += vz; this.vy += up; this.rollRate += up * 0.8
    this.hit = Math.max(this.hit, Math.hypot(vx, vz)); this.settle()
  }
  /** Its real speed, bumps included. */
  get velocity(): [number, number] { return [Math.sin(this.way) * this.v + this.px, Math.cos(this.way) * this.v + this.pz] }
}
