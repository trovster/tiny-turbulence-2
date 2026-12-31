import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './Shapes'
import type { Colour, Place } from './Shapes'

// The hangar's tools, from the boatyard in Tiny Tide 2.
export const CHROME = 0xd3d8dd, BLACK = 0x15161a
export const BODY = 0xffffff // in the painted parts, white is whatever colour the plane is
export type V = [x: number, y: number, z: number]
type Line = (t: number) => number
/** What something is made of, and its colour. */
export type Skin = [on: 'paint' | 'trim' | 'shine', colour: Colour]
export const pair = (f: (side: number) => void) => { f(-1); f(1) }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
const solid = (p: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); return g }
/** A smooth line through some points that never overshoots them. */
function line(keys: [at: number, value: number][]): Line {
  const n = keys.length, d = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]))
  const m = keys.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))
  return at => {
    if (at <= keys[0][0]) return keys[0][1]
    if (at >= keys[n - 1][0]) return keys[n - 1][1]
    const i = keys.findIndex(([x]) => x > at) - 1, w = keys[i + 1][0] - keys[i][0], t = (at - keys[i][0]) / w, u = 1 - t
    return keys[i][1] * (1 + 2 * t) * u * u + m[i] * w * t * u * u + keys[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * w * t * t * u
  }
}
/** One slice of a simple shape: where its middle is, half its width and height, and how square it is. */
export interface Slice { z: number; x?: number; y: number; w: number; h: number; p?: number }

/** One section across a wing: how far out it is, its height, where its front edge is, how long it is and how thick. */
export type Section = [x: number, y: number, front: number, long: number, thick: number]
/** Round the edge of a section: back from the front, and up from its middle. */
const PROFILE: [number, number][] = [[0, 0], [0.04, 0.3], [0.16, 0.52], [0.38, 0.58], [0.7, 0.34], [1, 0.05], [1, -0.05], [0.7, -0.16], [0.38, -0.3], [0.16, -0.32], [0.04, -0.2]]
const top = (u: number) => { const i = Math.max(1, Math.min(5, PROFILE.findIndex(p => p[0] >= u))), [a, b] = PROFILE[i - 1], [c, d] = PROFILE[i]; return b + (d - b) * Math.max(0, Math.min(1, (u - a) / (c - a))) }
/** A wing's section anywhere along it. */
function at(sections: Section[], x: number): Section {
  const i = Math.max(1, sections.findIndex(s => s[0] >= x)), a = sections[i - 1], b = sections[i], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0] || 1)))
  return a.map((v, k) => k ? mix(v, b[k], t) : x) as Section
}
/** The right side of a loft, at a share of half its height or at a height. */
function along(slices: Slice[]) {
  const keys = (f: (s: Slice) => number) => line(slices.map(s => [s.z, f(s)])), X = keys(s => s.x ?? 0), Y = keys(s => s.y), W = keys(s => s.w), H = keys(s => s.h), P = keys(s => s.p ?? 2)
  return (z: number, v: number, lift: number, y?: number): V => { const h = H(z), k = y === undefined ? v : Math.max(-0.98, Math.min(0.98, (y - Y(z)) / h)), p = P(z); return [X(z) + W(z) * (1 - Math.abs(k) ** p) ** (1 / p) + lift, Y(z) + k * h, z] }
}

/** Everything that goes into a plane, or a part of one, sorted by what it's made of. */
export class Kit {
  /** Painted, matt, shiny, see-through, and lit up. */
  paint = new Batch(); trim = new Batch(); shine = new Batch(); glass = new Batch(); lamp = new Batch()
  badges: { p: number[]; uv: number[] } = { p: [], uv: [] }
  /** A smooth shape through some slices, closed at both ends. `both` makes one on each side of the plane. */
  loft(b: Batch, colour: Colour, slices: Slice[], both = false, n = 22) {
    const keys = (f: (s: Slice) => number) => line(slices.map(s => [s.z, f(s)])), x = keys(s => s.x ?? 0), y = keys(s => s.y), w = keys(s => s.w), h = keys(s => s.h), p = keys(s => s.p ?? 2)
    const z0 = slices[0].z, z1 = slices[slices.length - 1].z, count = Math.max(6, Math.ceil((z1 - z0) / 0.1))
    const rings = steps(z0, z1, count).map(z => Array.from({ length: n }, (_, i): V => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / p(z); return [x(z) + Math.sign(c) * Math.abs(c) ** e * w(z), y(z) + Math.sign(s) * Math.abs(s) ** e * h(z), z] }))
    const middle = (r: V[]): V => [r.reduce((t, q) => t + q[0], 0) / n, r.reduce((t, q) => t + q[1], 0) / n, r[0][2]], out: number[] = [], tri = (q: V, r: V, s: V) => { out.push(...q, ...r, ...s); if (both) out.push(-q[0], q[1], q[2], -s[0], s[1], s[2], -r[0], r[1], r[2]) }
    const a = middle(rings[0]), c = middle(rings[count])
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(a, rings[0][j], rings[0][i]); tri(c, rings[count][i], rings[count][j]); for (let k = 0; k < count; k++) { tri(rings[k][i], rings[k][j], rings[k + 1][j]); tri(rings[k][i], rings[k + 1][j], rings[k + 1][i]) } }
    b.add(solid(out), colour); return this
  }
  /**
   * A wing in panels of different colours, from the root out, through some sections. Its top is curved, like a real one.
   * `panels` are [what it's made of, how far out it ends]. `both` makes one on each side.
   */
  wing(sections: Section[], panels: [Skin, number][], both = true) {
    let from = sections[0][0]
    for (const [[on, colour], to] of panels) {
      const out: number[] = [], cut = [from, ...sections.map(s => s[0]).filter(x => x > from && x < to), to].map(x => at(sections, x)), n = PROFILE.length
      const rows = cut.map(([x, y, z, long, thick]) => PROFILE.map(([u, v]): V => [x, y + v * thick, z - u * long])), tri = (p: V, q: V, r: V) => { out.push(...p, ...q, ...r); if (both) out.push(-p[0], p[1], p[2], -r[0], r[1], r[2], -q[0], q[1], q[2]) }
      for (let k = 1; k < rows.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rows[k - 1], b = rows[k]; tri(a[i], b[j], a[j]); tri(a[i], b[i], b[j]) }
      const end = rows[rows.length - 1], root = rows[0]
      for (let i = 1; i < n - 1; i++) { tri(end[0], end[i + 1], end[i]); tri(root[0], root[i], root[i + 1]) }
      this[on].add(solid(out), colour); from = to
    }
    return this
  }
  /** A flat plate standing up along the plane, on both sides if x isn't 0, through [z, y] corners. */
  plate(b: Batch, colour: Colour, x: number, thick: number, corners: [number, number][]) {
    const out: number[] = [], n = corners.length, area = corners.reduce((t, [z, y], i) => { const [u, v] = corners[(i + 1) % n]; return t + z * v - u * y }, 0), c = area < 0 ? corners : [...corners].reverse()
    for (const s of x ? [-1, 1] : [1]) {
      const at = ([z, y]: [number, number], o: number): V => [s * x + o * thick / 2, y, z]
      for (let i = 1; i < n - 1; i++) { out.push(...at(c[0], 1), ...at(c[i], 1), ...at(c[i + 1], 1)); out.push(...at(c[0], -1), ...at(c[i + 1], -1), ...at(c[i], -1)) }
      for (let i = 0; i < n; i++) { const p = c[i], q = c[(i + 1) % n]; out.push(...at(p, 1), ...at(p, -1), ...at(q, -1), ...at(p, 1), ...at(q, -1), ...at(q, 1)) }
    }
    b.add(solid(out), colour); return this
  }
  /** A bent pipe through some points. */
  pipe(b: Batch, colour: Colour, path: V[], r: number, sides = 8, fine = 6) { b.add(new TubeGeometry(new CatmullRomCurve3(path.map(p => new Vector3(...p))), path.length * fine, r, sides), colour); return this }
  /** A box with soft edges. Its `y` is the middle, unlike Batch's boxes. */
  soft(b: Batch, colour: Colour, w: number, h: number, d: number, place: Place = {}, r = Math.min(w, h, d) * 0.32) { b.add(new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.2 ? 1 : 2, r), colour, place); return this }
  ring(b: Batch, colour: Colour, r: number, thick: number, place: Place = {}, fine = 24) { b.add(new TorusGeometry(r, thick, 8, fine), colour, place); return this }
  ball(b: Batch, colour: Colour, r: number, place: Place = {}) { b.add(r < 0.1 ? new SphereGeometry(r, 8, 6) : new SphereGeometry(r, 16, 11), colour, place); return this }
  /** A straight pipe from one place to another. */
  rod(a: V, b: V, r: number, to = this.shine, colour: Colour = CHROME) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], flat = Math.hypot(x, z), l = Math.hypot(flat, y)
    to.add(new CylinderGeometry(r, r, l, 8).translate(0, l / 2, 0), colour, { x: a[0], y: a[1], z: a[2], ry: Math.atan2(x, z), rx: Math.atan2(flat, y) }); return this
  }
  /** A round thing lying along the plane, its middle at `z`: exhausts, tanks, drums. */
  drum(b: Batch, colour: Colour, r: number, l: number, place: Place, sides = 16, tip = r) { b.add(new CylinderGeometry(tip, r, l, sides).rotateX(Math.PI / 2), colour, place); return this }

  /** A stripe along both sides of a loft: from one end to the other, and between two heights, as shares of half its own. */
  stripe([on, colour]: Skin, slices: Slice[], [from, to]: [number, number], [low, high]: [number, number], lift = 0.014) {
    const side = along(slices), rows = steps(from, to, Math.max(2, Math.ceil((to - from) / 0.2))).map(z => steps(low, high, 4).map((v): V => side(z, v, lift))), out: number[] = []
    for (let k = 1; k < rows.length; k++) for (let i = 1; i < 5; i++) { const [a, b, c, d] = [rows[k - 1][i - 1], rows[k][i - 1], rows[k][i], rows[k - 1][i]]; for (const [p, q, r] of [[a, c, b], [a, d, c]]) out.push(...p, ...q, ...r, -p[0], p[1], p[2], -r[0], r[1], r[2], -q[0], q[1], q[2]) }
    this[on].add(solid(out), colour); return this
  }
  /** A white circle for the number, on any surface: u goes right and v goes up, from −1 to 1. */
  badge(at: (u: number, v: number) => V) {
    const { p, uv } = this.badges, n = 8
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { p.push(...at(a / n * 2 - 1, b / n * 2 - 1)); uv.push(a / n, b / n) }
    return this
  }
  /** Lying on a wing, to be read from behind. */
  onWing(sections: Section[], x: number, z: number, r: number) { return this.badge((u, v) => { const w = x - u * r, d = z + v * r, [, y, front, long, thick] = at(sections, Math.abs(w)); return [w, y + top((front - d) / long) * thick + 0.02, d] }) }
  /** On both sides of a loft. */
  onSides(slices: Slice[], z: number, y: number, r: number) { const side = along(slices); pair(s => this.badge((u, v) => { const p = side(z - s * u * r, 0, 0.022, y + v * r); return [s * p[0], p[1], p[2]] })); return this }

  /** Somebody sitting down, holding on to something at `hands`. Their head goes on afterwards, at the place it returns. */
  sitter(suit: Colour, jacket: Colour, { x = 0, y = 0, z = 0 }: Place, hands: [V, V], skin: Colour = 0xf0b48a): V {
    this.soft(this.trim, suit, 0.46, 0.6, 0.28, { x, y: y + 0.34, z, rx: -0.08 }, 0.1).soft(this.trim, jacket, 0.52, 0.46, 0.36, { x, y: y + 0.38, z, rx: -0.08 }, 0.1).soft(this.trim, 0x26272d, 0.56, 0.06, 0.41, { x, y: y + 0.27, z, rx: -0.08 }, 0.02).soft(this.shine, CHROME, 0.08, 0.075, 0.05, { x, y: y + 0.27, z: z + 0.2 }, 0.01)
    pair(s => {
      const hand = hands[s > 0 ? 1 : 0], elbow: V = [x + s * 0.36, y + 0.3, z + 0.2]
      this.rod([x + s * 0.27, y + 0.54, z], elbow, 0.075, this.trim, suit).ball(this.trim, suit, 0.078, { x: elbow[0], y: elbow[1], z: elbow[2] }).ball(this.trim, suit, 0.095, { x: x + s * 0.26, y: y + 0.55, z }).rod(elbow, hand, 0.06, this.trim, suit).ball(this.trim, skin, 0.07, { x: hand[0], y: hand[1], z: hand[2] })
      this.rod([x + s * 0.13, y + 0.1, z], [x + s * 0.16, y + 0.14, z + 0.5], 0.1, this.trim, suit).rod([x + s * 0.16, y + 0.14, z + 0.5], [x + s * 0.17, y - 0.26, z + 0.66], 0.08, this.trim, suit).soft(this.trim, 0x26272d, 0.15, 0.1, 0.28, { x: x + s * 0.17, y: y - 0.3, z: z + 0.72 }, 0.04)
    })
    this.rod([x, y + 0.6, z], [x, y + 0.74, z + 0.01], 0.08, this.trim, skin)
    return [x, y + 0.88, z + 0.03]
  }
}
