import { clamp } from './Space'
import type { CourseDef } from './Courses'

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/**
 * The course at one point. `yaw` is the way it goes: forward is (sin, cos) in (x, z), and right of that is (-cos, sin).
 * Curvature is 1 / radius, and positive to the right, like every sideways distance.
 */
export interface Frame { x: number; z: number; yaw: number; curve: number }
/** A corner as driven: where it starts and ends (m), and its inside, 1 for right and -1 for left. */
export interface Bend { from: number; to: number; side: 1 | -1; radius: number }
interface Piece { s: number; length: number; x: number; z: number; yaw: number; curve: number }

/** The middle of the course, as exact straight lines and arcs, measured from the start line. */
export class Track {
  readonly def: CourseDef
  readonly length: number
  readonly half: number
  readonly bends: Bend[] = []
  /** Evenly spaced points round the lap, `step` apart. */
  readonly points: Frame[]
  readonly step: number

  constructor(def: CourseDef) {
    this.def = def; this.half = def.half
    const n = def.corners.length, at = (i: number) => def.corners[(i + n) % n]
    const way = def.corners.map(([x, z], i) => { const [u, w] = at(i + 1); return { yaw: Math.atan2(u - x, w - z), length: Math.hypot(u - x, w - z) } })
    // How far each corner's arc starts before the corner itself.
    const cut = def.corners.map(([, , r], i) => r * Math.tan(Math.abs(wrap(way[i].yaw - way[(i + n - 1) % n].yaw)) / 2))
    const pieces: Piece[] = []
    let s = -(def.start - cut[0])
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i), { yaw, length } = way[i], next = (i + 1) % n, straight = length - cut[i] - cut[next]
      if (straight < 0) throw new Error(`${def.name}: corners ${i} and ${next} overlap by ${(-straight).toFixed(1)} m`)
      const sx = Math.sin(yaw), cz = Math.cos(yaw)
      pieces.push({ s, length: straight, x: x + sx * cut[i], z: z + cz * cut[i], yaw, curve: 0 }); s += straight
      const turn = -wrap(way[next].yaw - yaw), r = at(next)[2], side = Math.sign(turn) as 1 | -1, arc = Math.abs(turn) * r
      pieces.push({ s, length: arc, x: x + sx * (length - cut[next]), z: z + cz * (length - cut[next]), yaw, curve: side / r })
      this.bends.push({ from: s, to: s + arc, side, radius: r }); s += arc
    }
    this.length = s - pieces[0].s
    const count = Math.round(this.length / 16) * 16 // the racing line is found at 1/16 of the detail, then 1/8, and so on
    this.step = this.length / count
    this.points = Array.from({ length: count }, (_, i) => {
      let d = i * this.step
      if (d > s) d -= this.length
      return along(pieces.findLast(p => p.s <= d + 1e-9)!, d)
    })
  }
  /** The nearest of `points`. */
  index(s: number) { const n = this.points.length; return ((Math.round(s / this.step) % n) + n) % n }
  /** Distance round the lap, from 0 up to its length. */
  lap(s: number) { return ((s % this.length) + this.length) % this.length }
  at(s: number): Frame {
    const u = this.lap(s) / this.step, n = this.points.length, i = Math.floor(u) % n, t = u - Math.floor(u), a = this.points[i], b = this.points[(i + 1) % n]
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + wrap(b.yaw - a.yaw) * t, curve: t < 0.5 ? a.curve : b.curve }
  }
  /** A place beside the middle of the course: `d` to the right. */
  beside(s: number, d: number) { const f = this.at(s); return { x: f.x - Math.cos(f.yaw) * d, z: f.z + Math.sin(f.yaw) * d, yaw: f.yaw } }
  /** Where a point is on the course. It only looks near `hint`, so a plane can't jump to the other way round where a course crosses itself. */
  locate(x: number, z: number, hint: number) {
    const n = this.points.length, from = this.index(hint)
    let best = Infinity, near = from
    for (let k = -12; k <= 12; k++) {
      const i = (from + k + n) % n, p = this.points[i], d = (p.x - x) ** 2 + (p.z - z) ** 2
      if (d < best) { best = d; near = i }
    }
    const p = this.points[near], s = near * this.step + clamp((x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw), -this.step, this.step), f = this.at(s)
    return { s: this.lap(s), d: -(x - f.x) * Math.cos(f.yaw) + (z - f.z) * Math.sin(f.yaw), frame: f }
  }
  /** Metres from the middle of the course, anywhere on the lap. */
  distance(x: number, z: number) { let best = Infinity; for (const p of this.points) best = Math.min(best, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(best) }
  /** Shortest way round from one distance to another: ahead is positive. */
  gap(from: number, to: number) { const g = this.lap(to - from); return g > this.length / 2 ? g - this.length : g }
}

function along(p: Piece, s: number) {
  const t = s - p.s, yaw = p.yaw - p.curve * t
  if (!p.curve) return { x: p.x + Math.sin(yaw) * t, z: p.z + Math.cos(yaw) * t, yaw, curve: 0 }
  const r = 1 / p.curve, cx = p.x - Math.cos(p.yaw) * r, cz = p.z + Math.sin(p.yaw) * r
  return { x: cx + Math.cos(yaw) * r, z: cz - Math.sin(yaw) * r, yaw, curve: p.curve }
}

/** The way round that bends least, as metres right of the middle at each point, and how tight it is there. All the rivals share it. */
export interface RacingLine { track: Track; offset: Float32Array; curve: Float32Array }
const lines = new WeakMap<Track, RacingLine>()
/** Runs work that comes in slices all the way to the end. */
export function finish<T>(work: Generator<void, T>) { for (;;) { const r = work.next(); if (r.done) return r.value } }
/** The tightest the racing line gets in each corner, as 1 / radius. */
export const apexes = (line: RacingLine) => line.track.bends.map(b => { let k = 0; for (let s = b.from - 4; s < b.to + 4; s += line.track.step) k = Math.max(k, line.curve[line.track.index(s)]); return k })
export const racingLine = (track: Track) => finish(plot(track))
/** Finds a track's racing line, in slices of a millisecond or so, and remembers it. */
export function* plot(track: Track): Generator<void, RacingLine> {
  const known = lines.get(track)
  if (known) return known
  const { points } = track, n = points.length
  const right = points.map(p => [-Math.cos(p.yaw), Math.sin(p.yaw)])
  const limit = track.half - 6.6 // clear of the cones
  let d = new Float64Array(n), every = 16
  for (; every >= 2; every /= 2) {
    const m = n / every, x = new Float64Array(m), z = new Float64Array(m)
    const place = (j: number) => { const i = j * every; x[j] = points[i].x + right[i][0] * d[i]; z[j] = points[i].z + right[i][1] * d[i] }
    // The middle of every real corner is by the cone. The rest of the line swings out to suit.
    const pins = new Set<number>()
    for (const b of track.bends) if ((b.to - b.from) / b.radius > 0.6) { const j = Math.round(track.index((b.from + b.to) / 2) / every) % m; pins.add(j); d[j * every] = b.side * limit }
    for (let j = 0; j < m; j++) place(j)
    for (let pass = 0; pass < 1500; pass++) { if (pass % 50 === 0) yield; for (let j = 0; j < m; j++) if (!pins.has(j)) { // slide each point sideways to where the bending round it is least
      const a = (j + m - 2) % m, b = (j + m - 1) % m, c = (j + 1) % m, e = (j + 2) % m, i = j * every
      const gx = x[a] - 4 * x[b] + 6 * x[j] - 4 * x[c] + x[e], gz = z[a] - 4 * z[b] + 6 * z[j] - 4 * z[c] + z[e]
      d[i] = clamp(d[i] - (gx * right[i][0] + gz * right[i][1]) / 6, -limit, limit); place(j)
    } }
    const fine = new Float64Array(n) // fill in between for the next pass
    for (let i = 0; i < n; i++) { const j = Math.floor(i / every) * every, t = (i - j) / every; fine[i] = d[j] * (1 - t) + d[(j + every) % n] * t }
    d = fine
  }
  const spot = (i: number) => { const k = (i + n) % n; return [points[k].x + right[k][0] * d[k], points[k].z + right[k][1] * d[k]] }
  const line = { track, offset: Float32Array.from(d), curve: Float32Array.from({ length: n }, (_, i) => { // how far the line turns over 8 m
    const [ax, az] = spot(i - 4), [bx, bz] = spot(i), [cx, cz] = spot(i + 4)
    return Math.abs(wrap(Math.atan2(cx - bx, cz - bz) - Math.atan2(bx - ax, bz - az))) / (Math.hypot(cx - ax, cz - az) / 2)
  }) }
  lines.set(track, line)
  return line
}
