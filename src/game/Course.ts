import type { CourseDef, HazardDef, HazardKind } from './Courses'
import { wrap, Track } from './Track'
import type { Point } from './Space'

/** How high a cone is, and how wide at the bottom (m). The planes go past about halfway up. */
export const CONE = { high: 26, wide: 3.2 }
/** One of the big windsocks. Red smoke is on the left of the course, and blue on the right. */
export interface Cone extends Point { s: number; d: number; side: 1 | -1; /** On the inside of a bend. */ bend: boolean; /** When it was last flown into (s), and which way it was knocked. */ hit: number; dx: number; dz: number }
/** A little balloon on a string. They mark the edges between the cones, and they pop. */
export interface Balloon extends Point { side: 1 | -1; /** When it was popped (s). */ popped: number }
/** Where the strip starts and ends along the course, and half its width (m). */
export const STRIP = { from: -76, to: 92, half: 15 }
const EVERY = 27 // metres between balloons
export const AWAY = -99 // long before the race: never hit

/** Everything that marks a course: the middle line, the cones and the balloons. */
export interface Course { track: Track; cones: Cone[]; balloons: Balloon[] }
const charts = new Map<CourseDef, Course>()
/** Each course is only planned once. */
export const chart = (def: CourseDef) => { let c = charts.get(def); if (!c) charts.set(def, c = plan(def)); return c }
export function plan(def: CourseDef): Course {
  const track = new Track(def), { half, length, bends } = track, cones: Cone[] = [], balloons: Balloon[] = []
  // Where the course crosses itself, neither way round has anything standing in the other.
  const open = (s: number, p: Point) => track.points.every((q, i) => Math.hypot(q.x - p.x, q.z - p.z) > half - 1 || Math.abs(track.gap(s, i * track.step)) < half * 2.6)
  const cone = (s: number, side: 1 | -1, bend: boolean) => { const p = track.beside(s, side * half); if (open(s, p)) cones.push({ x: p.x, z: p.z, s: track.lap(s), d: side * half, side, bend, hit: AWAY, dx: 0, dz: 0 }) }
  const gate = (s: number) => { cone(s, -1, false); cone(s, 1, false) }
  gate(0)
  for (const [i, b] of bends.entries()) {
    const long = b.to - b.from, turn = long / b.radius
    if (turn > 0.3) { const n = Math.max(1, Math.round(long / 46)); for (let k = 0; k < n; k++) cone(b.from + long * (k + 0.5) / n, b.side, true) }
    // Pairs along the straights.
    const next = bends[(i + 1) % bends.length], room = track.lap(next.from - b.to), n = Math.floor(room / 88)
    for (let k = 1; k <= n; k++) { const s = b.to + room * k / (n + 1); if (Math.abs(track.gap(0, s)) > 50) gate(s) }
  }
  for (const side of [-1, 1] as const) for (let k = 0, n = Math.round(length / EVERY); k < n; k++) {
    const s = (k + 0.5) * length / n, p = track.beside(s, side * (half + 0.6)), tight = track.at(s).curve * side
    if (tight > 0 && k % 2 || !open(s, p) || cones.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 13)) continue // the inside of a bend is shorter, so it needs fewer
    balloons.push({ x: p.x, z: p.z, side, popped: AWAY })
  }
  cones.sort((a, b) => a.s - b.s)
  return { track, cones, balloons }
}

/** How big each hazard is (m): what counts as flying into it. */
export const SIZE: Record<HazardKind, number> = { geese: 6, balloon: 6.5, tornado: 7, airship: 7, sleigh: 5.5 }
/** Something that goes to and fro across the course. */
export class Hazard implements Point {
  readonly kind: HazardKind
  readonly s: number
  readonly r: number
  x = 0; z = 0; yaw = 0; d = 0
  /** Which way it's going: 1 is to the right. */
  going: 1 | -1 = 1
  /** When it was last flown into (s). */
  hit = AWAY
  private track: Track; private def: HazardDef
  constructor(track: Track, def: HazardDef) { this.track = track; this.def = def; this.kind = def.kind; this.s = def.at * track.length; this.r = SIZE[def.kind]; this.update(0) }
  update(time: number) {
    const { reach, time: long } = this.def, a = time / long * Math.PI
    this.d = -Math.cos(a) * reach; this.going = Math.sin(a) < 0 ? -1 : 1
    const p = this.track.beside(this.s, this.d)
    this.x = p.x; this.z = p.z
    const want = p.yaw - Math.PI / 2 * this.going, turned = Math.min(1, Math.abs(Math.sin(a)) * 3) // they turn round at the ends
    this.yaw = wrap(want + (1 - turned) * Math.PI / 2 * (Math.cos(a) * this.going > 0 ? -1 : 1))
  }
}
