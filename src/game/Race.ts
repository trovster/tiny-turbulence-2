import { AWAY, Hazard } from './Course'
import type { Course } from './Course'
import { Driver } from './Driver'
import { COAST, Plane, PLANE, PLANES } from './Plane'
import type { Drive, PlaneDef } from './Plane'
import { racingLine } from './Track'
import type { Track } from './Track'

export type Manners = 'polite' | 'pushy' | 'rude'
/** `power` is a rival's engine, and `pace` its speed in the corners, both as a share of what the player's plane can do. */
export const MANNERS: { id: Manners; name: string; power: number; pace: number; nerve: number; waits: number }[] = [
  { id: 'polite', name: 'Polite', power: 0.8, pace: 0.82, nerve: 0, waits: 0.2 },
  { id: 'pushy', name: 'Pushy', power: 0.9, pace: 0.91, nerve: 0.5, waits: 0.07 },
  { id: 'rude', name: 'Rude', power: 0.955, pace: 0.96, nerve: 1, waits: 0 },
]
/** The regulars, from the front of the grid to the back. */
export const RIVALS = [
  { name: 'Marjorie', plane: 2, colour: 0x8d5bd1, number: 21 }, { name: 'Tunde', plane: 0, colour: 0xf27fb2, number: 8 }, { name: 'Clive', plane: 3, colour: 0xf2ead8, number: 42 },
  { name: 'Priya', plane: 1, colour: 0xf08a2c, number: 13 }, { name: 'Baz', plane: 0, colour: 0x9fd13f, number: 90 },
]
/** What a rival has instead when the player has picked the same. */
const SPARE = { colour: 0x5d6b7d, number: 11 }
const COUNTDOWN = 3.6

export class Racer {
  readonly name: string
  readonly colour: number
  readonly number: number
  readonly plane: Plane
  readonly driver: Driver
  /** Distance raced past the start line (m): negative on the grid. */
  distance = 0
  laps: number[] = []
  /** When it finished (s), or 0. */
  finish = 0
  /** For getting unstuck: the furthest it has been, and for how long it has got no further. */
  best = -Infinity; stalled = 0
  constructor(name: string, colour: number, number: number, plane: Plane, driver: Driver) { this.name = name; this.colour = colour; this.number = number; this.plane = plane; this.driver = driver }
}
export interface Options { manners: number; plane?: PlaneDef; colour?: number; number?: number; /** The computer flies the player's plane as well: the title screen and the tests. */ auto?: boolean; laps?: number }

export class Race {
  readonly course: Course
  readonly track: Track
  readonly racers: Racer[]
  readonly hazards: Hazard[]
  readonly manners: number
  readonly laps: number
  readonly auto: boolean
  countdown = COUNTDOWN
  /** Since the start, and since the planes lined up (s). */
  time = 0; clock = 0

  constructor(course: Course, { manners, plane = PLANES[0], colour: paint = plane.colour, number: own = plane.number, auto = false, laps }: Options) {
    const { track } = this.course = course
    this.track = track; this.manners = manners; this.auto = auto; this.laps = laps ?? track.def.laps
    for (const c of course.cones) c.hit = AWAY
    for (const b of course.balloons) b.popped = AWAY
    this.hazards = track.def.hazards.map(h => new Hazard(track, h))
    const line = racingLine(track), { power, pace, nerve } = MANNERS[manners]
    this.racers = [{ name: 'You', colour: paint, number: own, def: plane }, ...RIVALS.map(r => ({ name: r.name, colour: r.colour === paint ? SPARE.colour : r.colour, number: r.number === own ? SPARE.number : r.number, def: PLANES[r.plane] }))].map(({ name, colour, number, def }, i) => {
      const p = new Plane(course, def), driver = new Driver(p, line), racer = new Racer(name, colour, number, p, driver)
      if (i) { // the front of the grid is a little quicker than the back, which spreads them out
        const skill = 1.012 - 0.012 * (i - 1)
        p.power = power * skill; driver.pace = pace * skill; driver.nerve = nerve
      }
      p.perch = i ? (i % 2 ? 1 : -1) * (0.5 + i * 0.22) : 0
      const at = grid(i ? i - 1 : RIVALS.length)
      p.reset(at.s, at.d); racer.distance = at.s
      return racer
    })
  }
  get player() { return this.racers[0] }
  /** Which lap the player is on, from 1. */
  get lap() { return Math.min(this.laps, this.player.laps.length + 1) }
  get bestLap() { return this.player.laps.length ? Math.min(...this.player.laps) : 0 }
  /** Everyone in race order. */
  get order() { return [...this.racers].sort((a, b) => (a.finish || Infinity) - (b.finish || Infinity) || b.distance - a.distance) }
  get place() { return this.order.indexOf(this.player) + 1 }

  /** Puts a plane back in the middle of the course, in the air and pointing the right way. */
  recover(racer = this.player) {
    const { plane } = racer, busy = (d: number) => this.racers.some(r => r !== racer && Math.abs(this.track.gap(plane.s, r.plane.s)) < 14 && Math.abs(r.plane.d - d) < PLANE.half * 2)
    plane.reset(plane.s, [0, -9, 9].find(d => !busy(d)) ?? 0, true)
    racer.stalled = 0
  }

  step(dt: number, input: Drive = COAST) {
    this.clock += dt
    for (const h of this.hazards) h.update(this.clock)
    if (this.countdown > 0) { this.countdown = Math.max(0, this.countdown - dt); return }
    this.time += dt
    const planes = this.racers.map(r => r.plane), { power, waits } = MANNERS[this.manners]
    this.racers.forEach((r, i) => {
      if (i && waits && !this.auto) { // a kind rival a long way ahead eases off
        const ahead = Math.max(0, Math.min(1, (r.distance - this.player.distance - 35) / 130))
        r.plane.power = power * (1.012 - 0.012 * (i - 1)) * (1 - waits * ahead)
      }
      const auto = i > 0 || this.auto || r.finish > 0, drive = auto ? r.driver.drive(dt, planes, this.hazards) : input
      if (r.finish) { drive.throttle *= 0.5; drive.boost = 0 }
      this.draught(r.plane, planes, dt)
      const before = r.plane.s
      r.plane.step(dt, drive, this.clock, this.hazards)
      this.count(r, before)
      if (r.plane.stray > 70) this.recover(r) // over the horizon
      if (!auto) return
      if (r.distance > r.best + 1) { r.best = r.distance; r.stalled = 0 } else if ((r.stalled += dt) > 3) this.recover(r)
    })
    this.bump()
  }
  private count(r: Racer, before: number) {
    r.distance += this.track.gap(before, r.plane.s)
    if (r.finish || r.distance < (r.laps.length + 1) * this.track.length) return
    r.laps.push(this.time - r.laps.reduce((a, b) => a + b, 0))
    if (r.laps.length >= this.laps) r.finish = this.time
  }
  /** Right behind another plane there's less wind, and more boost. */
  private draught(plane: Plane, planes: Plane[], dt: number) {
    const { reach, fill } = PLANE.tow
    let tow = 0
    for (const o of planes) {
      const gap = o === plane ? 0 : this.track.gap(plane.s, o.s)
      if (gap > 6 && gap < reach && !plane.grounded && !o.grounded) tow = Math.max(tow, Math.min(1, (1 - gap / reach) * 1.7) * Math.max(0, 1 - Math.max(0, Math.abs(o.d - plane.d) - 2) / 4) * o.def.wake)
    }
    plane.tow += (tow - plane.tow) * Math.min(1, dt * 4)
    plane.charge = Math.min(1, plane.charge + plane.tow * fill * dt)
  }
  /** Each plane is a circle. They shove each other sideways, and one hops over the other. */
  private bump() {
    const wide = PLANE.half * 2
    for (let i = 1; i < this.racers.length; i++) for (let j = 0; j < i; j++) {
      const a = this.racers[i].plane, b = this.racers[j].plane, dx = a.x - b.x, dz = a.z - b.z
      if (Math.abs(dx) > wide || Math.abs(dz) > wide || Math.abs(a.y - b.y) > 4.5) continue
      const gap = Math.hypot(dx, dz) || 1e-6, deep = wide - gap
      if (deep <= 0) continue
      const nx = dx / gap, nz = dz / gap, before = [a.s, b.s], [ax, az] = a.velocity, [bx, bz] = b.velocity, closing = Math.max(0, (bx - ax) * nx + (bz - az) * nz) * 1.3, share = b.def.mass / (a.def.mass + b.def.mass), k = closing * share, l = closing * (1 - share), hop = Math.min(3, closing * 0.14) * (a.y > b.y ? 1 : -1)
      a.knock(nx * deep * share, nz * deep * share, nx * k, nz * k, hop * share); b.knock(-nx * deep * (1 - share), -nz * deep * (1 - share), -nx * l, -nz * l, -hop * (1 - share))
      this.count(this.racers[i], before[0]); this.count(this.racers[j], before[1])
    }
  }
}
/** Pairs, staggered, behind the line. Slot 0 is the front. */
export const grid = (slot: number) => ({ s: -9 - slot * 9.6, d: slot % 2 ? 7.4 : -7.4 })

/** Winning earns the star for that difficulty and every easier one. */
export const starsFor = (place: number, manners: number) => MANNERS.map((_, i) => place === 1 && i <= manners)
export const ordinal = (n: number) => n + (['', 'st', 'nd', 'rd'][n] ?? 'th')
