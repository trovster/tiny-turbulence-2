import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from 'three'
import { CONE } from '../game/Course'
import type { Balloon, Cone, Course, Hazard } from '../game/Course'
import type { HazardKind } from '../game/Courses'
import { PLANE } from '../game/Plane'
import { seeded } from '../game/Space'
import type { Point } from '../game/Space'
import type { Track } from '../game/Track'
import { Birds, Funnel } from './Effects'
import { CREAM, DARK, RED, STEEL, WOOD, YELLOW } from './Scenery'
import { Batch, flat, shade } from './Shapes'
import type { Colour } from './Shapes'
import { sleigh } from './Sleigh'

/** Red is on the left of the course and blue is on the right: the cones, their smoke and the balloons. */
export const LEFT = 0xf0532d, RIGHT = 0x2f7fe0
const SMOKE = [0xff4b2e, 0x2f8cff]
const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), axis = new Vector3(), top = new Vector3(), UP = new Vector3(0, 1, 0)
const own = (side: number) => side < 0 ? 0 : 1
const many = (b: Batch, n: number, m = flat()) => { const o = new InstancedMesh(b.geometry(), m, Math.max(1, n)); o.count = n; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; return o }

/** One of the big windsocks, stood on its wide end. */
export function cone(colour: Colour) {
  const b = new Batch(), n = 8, r = (t: number) => CONE.wide * (1 - t) + 0.36 * t
  for (let i = 0; i < n; i++) b.cylinder(i % 2 && i < n - 1 ? CREAM : colour, r(i / n), CONE.high / n, { y: i * CONE.high / n }, 18, r((i + 1) / n))
  b.cylinder(YELLOW, 0.5, 0.5, { y: CONE.high - 0.3 }, 12).cylinder(YELLOW, CONE.wide + 0.5, 0.5, {}, 18, CONE.wide + 0.2)
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.blob(0xc9b48a, 0.8, { x: Math.cos(a) * 3.7, y: 0.3, z: Math.sin(a) * 3.7, sy: 0.6 }, 0) } // sandbags
  return b
}
/** Every cone, and the smoke that blows out of the top of it, on round the course. */
const PER = 13, LIFE = 3.6
class Cones {
  readonly meshes: InstancedMesh[]
  private smoke: InstancedMesh
  private paint = flat()
  private sides: Cone[][]
  private flow: { x: number; z: number }[]
  private cones: Cone[]
  constructor({ track, cones }: Course) {
    const rand = seeded(5), tint = new Color()
    this.cones = cones; this.sides = [cones.filter(c => c.side < 0), cones.filter(c => c.side > 0)]
    this.smoke = many(new Batch().blob(0xffffff, 1), cones.length * PER, new MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.06 })); this.smoke.receiveShadow = false
    this.flow = cones.map(c => { const { yaw } = track.at(c.s), out = c.side * 0.5; return { x: Math.sin(yaw) * 0.85 - Math.cos(yaw) * out, z: Math.cos(yaw) * 0.85 + Math.sin(yaw) * out } })
    cones.forEach((c, i) => { for (let k = 0; k < PER; k++) this.smoke.setColorAt(i * PER + k, tint.set(SMOKE[own(c.side)]).lerp(new Color(0xffffff), rand() * 0.28)) })
    this.meshes = [...[LEFT, RIGHT].map((c, i) => many(cone(c), this.sides[i].length, this.paint)), this.smoke]
  }
  mood(glow: number) { this.paint.color.setRGB(1 + glow * 1.5, 1 + glow * 1.3, 1 + glow * 1.1); (this.smoke.material as MeshLambertMaterial).color.setScalar(1 + glow * 1.6) }
  /** How far it's leaning, and which way: a plane sets it swinging. */
  private lean(c: Cone, time: number) { const t = time - c.hit; return t < 5 ? 0.55 * Math.exp(-1.1 * t) * Math.cos(6 * t) * Math.min(1, t * 9) : 0 }
  update(time: number, focus: Point) {
    this.sides.forEach((list, i) => {
      list.forEach((c, k) => { const a = this.lean(c, time) + Math.sin(time * 1.3 + c.x) * 0.012; this.meshes[i].setMatrixAt(k, m4.compose(p.set(c.x, 0, c.z), q.setFromAxisAngle(axis.set(c.dz || 1, 0, -c.dx).normalize(), a), s.setScalar(1))) })
      this.meshes[i].instanceMatrix.needsUpdate = true
    })
    this.cones.forEach((c, i) => {
      const f = this.flow[i], near = Math.hypot(c.x - focus.x, c.z - focus.z) < 330
      top.set(0, CONE.high, 0).applyAxisAngle(axis.set(c.dz || 1, 0, -c.dx).normalize(), this.lean(c, time))
      for (let k = 0; k < PER; k++) {
        const age = near ? (time / LIFE + k / PER + i * 0.37) % 1 : 1, wave = Math.sin(age * 9 - time * 1.4 + i) * age * 1.8, r = (0.4 + 2.8 * Math.sqrt(age)) * Math.min(1, (1 - age) * 3.2)
        this.smoke.setMatrixAt(i * PER + k, m4.compose(p.set(c.x + top.x + f.x * age * 30 - f.z * wave, top.y + 0.6 + age * 5.5 + Math.sin(k * 2.4) * age, c.z + top.z + f.z * age * 30 + f.x * wave), q.setFromAxisAngle(UP, k), s.setScalar(Math.max(0.001, r))))
      }
    })
    this.smoke.instanceMatrix.needsUpdate = true
  }
}

/** The little ones on strings, along both edges. They come back after a while. */
class Balloons {
  readonly mesh: InstancedMesh
  private list: Balloon[]
  constructor(list: Balloon[]) {
    const b = new Batch().box(CREAM, 0.09, 12.6, 0.09).blob(0xffffff, 1.35, { y: 13.9, sy: 1.18 }, 2).cone(0xe0e0e0, 0.34, 0.5, { y: 12.1 }, 6).box(0x9a9a9a, 0.7, 0.35, 0.7)
    this.list = list; this.mesh = many(b, list.length); list.forEach((o, i) => this.mesh.setColorAt(i, new Color([0xff5a3c, 0x3d90ff][own(o.side)])))
  }
  mood(glow: number) { (this.mesh.material as MeshLambertMaterial).color.setScalar(1 + glow * 1.7) }
  update(time: number) {
    this.list.forEach((o, i) => {
      const t = time - o.popped, k = t < 8 ? 0.001 : Math.min(1, (t - 8) * 1.4), a = time * 1.1 + i * 1.7
      this.mesh.setMatrixAt(i, m4.compose(p.set(o.x, 0, o.z), q.setFromAxisAngle(axis.set(Math.cos(a), 0, Math.sin(a * 0.8)).normalize(), 0.05), s.set(k, k, k)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** The wind: streaks that race round between the cones, and others outside them that blow back in. */
const STREAKS = 84, LONG = 300
class Breeze {
  readonly mesh = new InstancedMesh(new Batch().box(0xffffff, 0.2, 0.05, 1).geometry(), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, depthWrite: false }), STREAKS)
  private list = Array.from({ length: STREAKS }, (_, i) => { const r = seeded(i * 131 + 9); r(); return { s: r(), d: r() * 2 - 1, y: r(), k: r() } })
  private track: Track
  constructor(track: Track) { this.track = track; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6 }
  /** at: how far round the course the camera is. */
  update(time: number, at: number) {
    const { track } = this, { half } = track
    this.list.forEach((o, i) => {
      const inside = i % 3 > 0, t = (time * 0.55 + o.k) % 1, fade = Math.sin(Math.PI * t) ** 2
      if (inside) {
        const go = o.s * LONG + time * 74, f = track.beside(at - 70 + (go - at) % LONG + ((go - at) % LONG < 0 ? LONG : 0), o.d * (half - 2))
        m4.compose(p.set(f.x, 4 + o.y * 17, f.z), q.setFromAxisAngle(UP, f.yaw), s.set(1, 1, 0.001 + 13 * fade))
      } else {
        const side = Math.sign(o.d), f = track.beside(at - 60 + o.s * LONG * 0.8, side * (half + 46 - t * 40)), yaw = f.yaw + side * 1.25
        m4.compose(p.set(f.x, 8 + o.y * 10, f.z), q.setFromAxisAngle(UP, yaw), s.set(1, 1, 0.001 + 9 * fade))
      }
      this.mesh.setMatrixAt(i, m4)
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A hot air balloon, its middle at the height the planes fly. */
export function hotAir(b: Batch, colour: Colour, other: Colour = CREAM) {
  const rows = [[-6.6, 1.5], [-5, 3], [-2.6, 5], [0, 6.1], [2.8, 6], [5, 4.8], [6.6, 2.6], [7.2, 0.01]], y = 2.4, n = 14
  for (let k = 1; k < rows.length; k++) for (let i = 0; i < n; i++) { const [h, r] = rows[k - 1], [g, w] = rows[k], a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2, tint = k === 3 || k === 4 ? shade(YELLOW, i % 2 ? 0.96 : 1) : i % 2 ? colour : other, at = (e: number, u: number, v: number): [number, number] => [Math.cos(e) * u, Math.sin(e) * v]
    const pane = (u: number, v: number, lo: number, hi: number) => { const [x0, z0] = at(a, u, u), [x1, z1] = at(c, u, u), [x2, z2] = at(c, v, v), [x3, z3] = at(a, v, v); return [x0, lo, z0, x3, hi, z3, x2, hi, z2, x0, lo, z0, x2, hi, z2, x1, lo, z1] }
    b.tris(tint, pane(r, w, h + y, g + y)) }
  for (const u of [-0.8, 0.8]) for (const v of [-0.8, 0.8]) b.box(DARK, 0.07, 2.2, 0.07, { x: u, y: -6.3, z: v })
  b.box(WOOD, 2, 1.5, 2, { y: -7.7 }).box(shade(WOOD, 0.7), 2.16, 0.24, 2.16, { y: -6.3 }).box(0xffc061, 0.4, 0.7, 0.4, { y: -4.7 })
  for (const [x, c] of [[-0.45, RED], [0.45, 0x3f7fd0]]) b.cylinder(c, 0.3, 0.9, { x, y: -6.6 }, 7).blob(0xf0b48a, 0.27, { x, y: -5.5 })
  return b
}
/** Slow, large, and in the way. */
function airship() {
  const b = new Batch(), n = 14, rows = Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [-11 + t * 22, 3.9 * Math.sin(Math.PI * Math.min(0.995, t * 0.94 + 0.05)) ** 0.62] })
  for (let k = 1; k < rows.length; k++) for (let i = 0; i < n; i++) { const [h, r] = rows[k - 1], [g, w] = rows[k], a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2, v = (e: number, u: number, z: number) => [Math.cos(e) * u, Math.sin(e) * u, z]; b.tris(k === 3 || k === 8 ? RED : i % 2 ? 0xf6efe0 : 0xe6dcc6, [...v(a, r, h), ...v(c, r, h), ...v(c, w, g), ...v(a, r, h), ...v(c, w, g), ...v(a, w, g)]) }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.box(RED, i % 2 ? 0.3 : 3.6, i % 2 ? 3.6 : 0.3, 3.6, { x: Math.cos(a) * 3, y: Math.sin(a) * 3 - (i % 2 ? 1.8 : 0), z: -8.8 }) }
  b.taper(STEEL, 1.7, 1.4, 5.4, 2, 6, { y: -5, z: 1 }).box(0xffd98a, 1.9, 0.5, 5, { y: -4.5, z: 1 })
  for (const e of [-1, 1]) b.cylinder(DARK, 0.5, 1.6, { x: e * 2.2, y: -3.4, z: -2.2, rx: Math.PI / 2 }, 9).cylinder(YELLOW, 1, 0.08, { x: e * 2.2, y: -3.4, z: -2.4, rx: Math.PI / 2 }, 12)
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) b.blob([RED, YELLOW, 0x4fb0c9][i % 3], 0.24, { x: e * 3.95, y: -0.2, z: -5 + i * 1.3 }, 0) // fairy lights
  return b
}
/** Whatever crosses the course, bobbing about at the height the planes fly. */
class Crossing {
  readonly root = new Group()
  hazard: Hazard
  private birds?: Birds
  private funnel?: Funnel
  constructor(h: Hazard, paint: MeshLambertMaterial) {
    const solid: Partial<Record<HazardKind, () => Batch>> = { balloon: () => hotAir(new Batch(), 0x8d5bd1), airship, sleigh }, make = solid[h.kind]
    this.hazard = h; this.root.rotation.order = 'YXZ'
    if (h.kind === 'geese') this.root.add((this.birds = new Birds()).mesh)
    else if (h.kind === 'tornado') this.root.add((this.funnel = new Funnel()).mesh)
    else if (make) { const m = make().mesh(paint); if (h.kind === 'sleigh') { m.scale.setScalar(0.62); m.position.y = -2 } this.root.add(m) }
  }
  update(time: number) {
    const h = this.hazard, since = time - h.hit
    if (this.birds) this.birds.update({ x: h.x, z: h.z, yaw: h.yaw, y: PLANE.high, scattered: since < 9 ? 9 - since : 0 }, time)
    else if (this.funnel) this.funnel.update(h, time)
    else { this.root.position.set(h.x, PLANE.high + Math.sin(time * 1.1) * 0.6, h.z); this.root.rotation.set(0, h.yaw, since < 4 ? Math.exp(-since) * Math.sin(since * 7) * 0.35 : Math.sin(time * 0.8) * 0.03) }
  }
}

/** Everything in the air that shows the way round, or gets in it. */
export class Marks {
  readonly root = new Group()
  private cones: Cones; private balloons: Balloons; private breeze: Breeze; private crossings: Crossing[]
  private paint = flat()
  constructor(course: Course, hazards: readonly Hazard[]) {
    this.cones = new Cones(course); this.balloons = new Balloons(course.balloons); this.breeze = new Breeze(course.track); this.crossings = hazards.map(h => new Crossing(h, this.paint))
    this.root.add(...this.cones.meshes, this.balloons.mesh, this.breeze.mesh, ...this.crossings.map(c => c.root))
  }
  /** The hazards start again with every race. */
  meet(hazards: readonly Hazard[]) { this.crossings.forEach((c, i) => { c.hazard = hazards[i] }) }
  mood(glow: number) { this.cones.mood(glow); this.balloons.mood(glow); this.paint.color.setScalar(1 + glow * 1.5) }
  update(time: number, focus: Point, at: number) { this.cones.update(time, focus); this.balloons.update(time); this.breeze.update(time, at); for (const c of this.crossings) c.update(time) }
}
