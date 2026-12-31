import { CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { CONE, STRIP } from '../game/Course'
import type { Course, Hazard } from '../game/Course'
import { DEPTH, WIDTH } from '../game/Courses'
import type { Spot } from '../game/Courses'
import { grid } from '../game/Race'
import { ahead, far, nearLine, noise, seeded } from '../game/Space'
import type { Point, Pose } from '../game/Space'
import { Clouds, dispose, pool, Weather, words } from './Effects'
import type { Mood } from './Light'
import { hotAir, LEFT, Marks, RIGHT } from './Marks'
import { DEEP, follow, Glints, lay, MIDDLE, river as stream, SHALLOW } from './River'
import { Flock } from '../game/Sheep'
import { barn, church, CREAM, DARK, field, GLASS, hedge, house, Kit, mill, RED, ribbon, sails, sheep, STEEL, tree, WHITE, WOOD, YELLOW } from './Scenery'
import { Batch, flat, Grid, shade, snow, snowy } from './Shapes'

/** How far the countryside goes on past the course (m), and how big a field is. */
const MARGIN = 330, FIELD = 66
const INK = 0x161d3d, SHIRTS = [0xdf3b30, 0xffbe3d, 0x4fb0c9, 0xf6f3ea, 0x74b98a, 0xe98a7a, 0x8d5bd1, 0x3f7fd0], STRIPES = [0xdf3b30, 0x3f7fd0, 0x2f9d5b, 0xf07a22, 0x8d5bd1]
const m4 = new Matrix4(), q = new Quaternion(), p3 = new Vector3(), one = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0)

/** A smooth line through some places, with a point every few metres. */
function smooth(spots: Spot[], closed = false, gap = 7): Point[] {
  const c = new CatmullRomCurve3(spots.map(([x, z]) => new Vector3(x, 0, z)), closed, 'centripetal')
  return c.getSpacedPoints(Math.ceil(c.getLength() / gap)).map(({ x, z }) => ({ x, z }))
}
const within = (p: Point, loop: Point[]) => { let is = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) { const a = loop[i], b = loop[j]; if (a.z > p.z !== b.z > p.z && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) is = !is } return is }
const decal = (b: Batch, opacity: number) => { const m = new Mesh(b.geometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity })); m.renderOrder = 1; return m }
interface Peak extends Point { wide: number; high: number }

/** One course: the countryside under it, the strip they take off from, and everybody who has come to watch. */
export class World {
  readonly root = new Group()
  readonly course: Course
  private marks: Marks
  private kit: Kit
  private water = new MeshLambertMaterial({ vertexColors: true })
  private paint = flat()
  private glints: Glints[] = []
  private clouds: Clouds
  private weather?: Weather
  private wind: Point
  private sails: Group[] = []
  private drifters: { mesh: Mesh; x: number; z: number; y: number }[] = []
  private pools: InstancedMesh[] = []
  private crowd?: InstancedMesh
  private people: (Pose & { a: number })[] = []
  readonly flock: Flock
  private sheep: InstancedMesh

  constructor(course: Course, hazards: readonly Hazard[]) {
    const { track } = this.course = course, { def } = track, { scene } = def, kit = this.kit = new Kit(scene.seed * 97 + 13), { rand } = kit, land = new Grid(110), over = new Batch(), wet = new Batch(), icy = def.light === 'snow'
    const off = (x: number, z: number) => { let d = Infinity; for (let i = 0; i < track.points.length; i += 3) d = Math.min(d, (track.points[i].x - x) ** 2 + (track.points[i].z - z) ** 2); return Math.sqrt(d) }
    const lakes = (scene.lakes ?? []).map(l => smooth(l, true)), river = scene.river ? smooth(scene.river) : [], roads = (scene.roads ?? []).map(r => smooth(r))
    // Mountains keep clear of the course, and near it they aren't tall enough to hide it.
    const peaks: Peak[] = (scene.peaks ?? []).flatMap(([x, z, w, h]) => { const wide = Math.min(w, off(x, z) - track.half - 5); return wide < 12 ? [] : [{ x, z, wide, high: Math.min(h * wide / w, 17 + wide * 0.32 + Math.max(0, off(x, z) - track.half - wide - 20) * 0.9) }] })
    const rise = (x: number, z: number) => Math.max(0, ...peaks.map(o => o.high * (1 - Math.hypot(o.x - x, o.z - z) / o.wide) * 0.9))
    const start = track.at(0), strip = (x: number, z: number) => { const dx = x - start.x, dz = z - start.z, s = Math.sin(start.yaw), c = Math.cos(start.yaw); return { along: dx * s + dz * c, left: dx * c - dz * s } }
    const taken: [number, number, number][] = course.cones.map(c => [c.x, c.z, 5.5])
    const dry = (p: Point, room: number) => (!river.length || nearLine(p, river) > room + 5) && lakes.every(l => !within(p, l) && nearLine(p, l) > room + 2)
    const clear = (p: Point, room: number) => {
      const o = strip(p.x, p.z)
      return !(o.along > STRIP.from - 16 - room && o.along < STRIP.to + 16 + room && Math.abs(o.left) < 48 + room) && dry(p, room) && roads.every(r => nearLine(p, r) > room + 3) && taken.every(([x, z, r]) => Math.hypot(x - p.x, z - p.z) > r + room)
    }

    // Fields.
    const graze: ConstructorParameters<typeof Flock>[0][number][] = []
    const cols = Math.ceil((WIDTH + MARGIN * 2) / FIELD), rows = Math.ceil((DEPTH + MARGIN * 2) / FIELD), seed = scene.seed
    const corner = (c: number, r: number): Point => ({ x: -MARGIN + c * FIELD + (noise(c * 1.7 + seed, r * 1.3) - 0.5) * 34, z: -MARGIN + r * FIELD + (noise(c * 1.1, r * 1.9 + seed) - 0.5) * 34 })
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const at = [corner(c, r), corner(c + 1, r), corner(c + 1, r + 1), corner(c, r + 1)], n = noise(c * 7.3 + seed + 0.5, r * 9.1 + 0.5), k = noise(c * 5.1 + 0.3, r * 3.7 + seed + 0.3), crop = n < scene.crops, pick = crop ? k * 0.4199 : 0.42 + k * 0.5799, mid = { x: (at[0].x + at[2].x) / 2, z: (at[0].z + at[2].z) / 2 }
      field(land, at, pick, (c * 5 + r * 3) % 2 === 0)
      const inside = mid.x > -200 && mid.z > -200 && mid.x < WIDTH + 200 && mid.z < DEPTH + 200, roomy = (p: Point) => clear(p, 2) && !rise(p.x, p.z)
      if (!inside) continue
      if (!crop && k > 0.62 && !icy) { const free = (p: Point) => within(p, at) && nearLine(p, [...at, at[0]]) > 2.4 && clear(p, 1) && !rise(p.x, p.z); for (let i = 0; i < 6; i++) graze.push({ x: mid.x + Math.sin(i * 2.4 + c) * (4 + i * 1.9), z: mid.z + Math.cos(i * 2.4 + r) * (3 + i * 1.7), yaw: i * 1.9 + c, mid, free }) }
      else if (crop && k < 0.3) for (let i = 0; i < 6; i++) { const x = mid.x + (i % 3 - 1) * 11, z = mid.z + (Math.floor(i / 3) - 0.5) * 13; if (roomy({ x, z })) kit.solid.put({ x, z }, i + c).cylinder(0xe0bb5c, 1.1, 1.8, { x: -0.9, y: 1.1, rz: -Math.PI / 2 }, 12).cylinder(0xc99f45, 0.6, 1.84, { x: -0.92, y: 1.1, rz: -Math.PI / 2 }, 9) }
      for (const [a, b] of [[at[0], at[1]], [at[0], at[3]]]) if (noise(a.x * 0.31, b.z * 0.27) > 0.34) { // hedges, with gaps for whatever is in the way
        const long = far(a, b), bits = 4, yaw = Math.atan2(b.x - a.x, b.z - a.z)
        for (let i = 0; i < bits; i++) { const t = (i + 0.5) / bits, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (clear({ x, z }, 6) && !rise(x, z) && !scene.villages.some(([u, v, w]) => Math.hypot(u - x, v - z) < w)) hedge(kit, x, z, yaw, long / bits) }
      }
    }
    // Water and lanes, with a bridge wherever they meet.
    const flow = seeded(scene.seed + 82)
    for (const l of lakes) {
      const loop = [...l, l[0]], shore = follow(loop), area = l.reduce((n, p, i) => n + p.x * loop[i + 1].z - loop[i + 1].x * p.z, 0), inwards = Math.sign(-area), some = <T>(list: readonly T[]) => list[Math.floor(flow() * list.length)]
      const spots = Array.from({ length: l.length * 6 }, () => { const a = some(l), b = some(l), t = flow(); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: 1.1 + flow() * 0.4 } }).filter(p => within(p, l) && nearLine(p, loop) > 8)
      ribbon(over, icy ? 0xb8c4e0 : 0xd9c592, loop, 3.6, 0.03); wet.poly(icy ? 0xa9c8e4 : DEEP, l.map(({ x, z }): Spot => [x, z]), { y: 0.05 })
      if (icy) { for (const p of spots) wet.quad(0xc4dcf0, 4 + flow() * 7, 0.5, p.x, p.z, 0.07); continue } // frozen
      lay(wet, MIDDLE, shore, inwards * 2, inwards * 12, 0.06, 3, flow); lay(wet, SHALLOW, shore, 0, inwards * 4.5, 0.07, 1.6, flow); this.glints.push(new Glints(spots, flow))
    }
    if (river.length) this.glints.push(stream(river, 5, { bank: over, water: wet, stones: kit.solid, room: p => roads.every(l => nearLine(p, l) > 4) && taken.every(([x, z, r]) => Math.hypot(x - p.x, z - p.z) > r), rand: flow }))
    for (const l of roads) { ribbon(over, 0xb9a883, l, 2.6, 0.09); ribbon(over, 0x8d8a86, l, 2, 0.1) }
    const bridges: Point[] = []
    for (const l of roads) l.forEach((p, i) => {
      const b = l[i + 1]
      if (!b || !river.length || bridges.some(o => far(o, p) < 40)) return
      for (let k = 0; k < 7; k++) { const at = { x: p.x + (b.x - p.x) * k / 7, z: p.z + (b.z - p.z) * k / 7 }; if (nearLine(at, river) > 0.7) continue; bridges.push(at); const o = kit.solid.put(at, Math.atan2(b.x - p.x, b.z - p.z)); o.box(0xb9b0a2, 5.4, 0.12, 19, { y: 0.02 }).box(0x8d8a86, 4, 0.02, 19, { y: 0.14 }); for (const s of [-1, 1]) o.box(0xa79d8d, 0.5, 1, 19, { x: s * 2.6, y: 0.1 }); break }
    })
    this.mountains(peaks, icy)

    // Buildings: the big ones where they're told, and houses in streets wherever a village has room.
    const lit: Point[] = [], stand = (list: Spot[] | undefined, r: number, make: (at: Pose) => void) => list?.forEach(([x, z]) => { taken.push([x, z, r]); const near = track.points[track.points.reduce((b, p, i) => Math.hypot(p.x - x, p.z - z) < Math.hypot(track.points[b].x - x, track.points[b].z - z) ? i : b, 0)]; make({ x, z, yaw: Math.round(Math.atan2(near.x - x, near.z - z) / 0.78) * 0.78 + 0.2 }) })
    stand(scene.churches, 9, p => church(kit, p)); stand(scene.barns, 10, p => barn(kit, { ...p, look: Math.floor(rand() * 4) }))
    stand(scene.mills, 7, p => { mill(kit, p); const g = new Group(), at = ahead(p, 2.9); g.position.set(at.x, 10.2, at.z); g.rotation.order = 'YXZ'; g.rotation.y = p.yaw; g.add(sails().mesh(this.paint)); this.sails.push(g) })
    for (const [x, z, spread, homes] of scene.villages) {
      const turn = noise(x, z) * 1.2, spots: Pose[] = [], n = Math.ceil(spread / 13)
      for (let r = -n; r <= n; r++) for (let c = -n; c <= n; c++) { const u = c * 12.5 + (r % 2) * 3 + rand() * 2.4, v = r * 13.5 + rand() * 2.4, at = { x: x + u * Math.cos(turn) - v * Math.sin(turn), z: z + u * Math.sin(turn) + v * Math.cos(turn), yaw: -turn + (r % 2 ? Math.PI : 0) + (rand() - 0.5) * 0.16 }; if (Math.hypot(u, v) < spread && clear(at, 5) && rise(at.x, at.z) < 0.2) spots.push(at) }
      spots.sort((a, b) => far(a, { x, z }) * (0.8 + noise(a.x, a.z) * 0.5) - far(b, { x, z }) * (0.8 + noise(b.x, b.z) * 0.5))
      for (const at of spots.slice(0, homes)) { house(kit, at); taken.push([at.x, at.z, 6]); if (rand() < 0.5) { const l = ahead(at, 7, 4); lit.push(l); kit.clean.put(l).cylinder(DARK, 0.08, 3.4, {}, 5).box(0xffe2a0, 0.5, 0.3, 0.5, { y: 3.3 }) } }
    }
    for (const [i, [x, z]] of (scene.balloons ?? []).entries()) {
      const mesh = hotAir(new Batch(), STRIPES[i % 5]).mesh(this.paint); mesh.scale.setScalar(1.1); this.drifters.push({ mesh, x, z, y: 22 + (i * 7) % 13 })
    }
    // Woods in clumps, and a few trees on their own.
    const sprout = (x: number, z: number) => { const y = rise(x, z), p = { x, z }; if (x < -270 || z < -270 || x > WIDTH + 270 || z > DEPTH + 270 || y > 26 || !clear(p, 2.6)) return; tree(kit, { x, z, y: Math.max(0, y - 0.7), yaw: rand() * 6, big: 0.8 + rand() * 0.75, look: icy || y > 9 ? 0 : Math.floor(rand() * 10) }); taken.push([x, z, 1.4]) }
    for (let i = 0; i < scene.woods * 100; i++) { const x = -230 + rand() * (WIDTH + 460), z = -230 + rand() * (DEPTH + 460), n = 9 + rand() * 17; for (let k = 0; k < n; k++) { const a = k * 2.4, r = Math.sqrt(k) * 5; sprout(x + Math.cos(a) * r + rand() * 3, z + Math.sin(a) * r + rand() * 3) } }
    for (let i = 0; i < 190; i++) sprout(-200 + rand() * (WIDTH + 400), -200 + rand() * (DEPTH + 400))

    // Sheep go wherever there's still room.
    this.flock = new Flock(graze); this.sheep = new InstancedMesh(sheep().geometry(), this.paint, Math.max(1, this.flock.sheep.length)); this.sheep.castShadow = true; this.sheep.frustumCulled = false; this.root.add(this.sheep)

    const lamps = this.field(land, start, rand, off)
    this.arrows()
    // Pools of light, for the dark.
    const glow = (colour: number, spots: Point[], wide: number) => { const m = new InstancedMesh(new PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), pool(colour), Math.max(1, spots.length)); m.count = spots.length; m.frustumCulled = false; m.renderOrder = 4; spots.forEach((p, i) => m.setMatrixAt(i, m4.compose(p3.set(p.x, 0.24, p.z), q.identity(), one))); return m }
    this.pools = [glow(0xffc061, [...lit, ...lamps], 13), glow(LEFT, course.cones.filter(c => c.side < 0), 26), glow(RIGHT, course.cones.filter(c => c.side > 0), 26)]
    this.clouds = new Clouds((x, z) => off(x, z) - track.half)
    if (def.light === 'storm' || icy) this.weather = new Weather(icy ? 'snow' : 'rain')
    this.wind = { morning: { x: 3, z: 1.4 }, sunset: { x: 1.6, z: -0.8 }, windy: { x: 8, z: 3 }, storm: { x: 7, z: -4 }, night: { x: 2, z: 1 }, snow: { x: -3, z: 2.4 } }[def.light]
    this.marks = new Marks(course, hazards)
    this.root.add(...land.meshes(snowy(), false), over.mesh(snowy(), false), wet.mesh(this.water, false), ...this.glints.map(g => g.mesh), kit.root(), ...this.sails, ...this.drifters.map(d => d.mesh), ...this.pools, this.clouds.mesh, this.marks.root)
    if (this.weather) this.root.add(this.weather.mesh)
    // The name of the course, mown into the field beside the strip.
    const side = off(...spot(ahead(start, 20, 40))) > off(...spot(ahead(start, 20, -40))) ? 1 : -1, name = ahead(start, 58, side * 37), ry = start.yaw - Math.PI / 2
    void document.fonts.load('italic 900 100px Barlow').then(() => this.root.add(words(def.name.toUpperCase(), icy ? '#3a4a86' : '#ffffff', Math.min(62, def.name.length * 4.4), name.x, name.z, { ry: Math.sin(ry) * side > 9 ? ry + Math.PI : ry, opacity: 0.85 })))
  }

  /** Mountains and hills: rings of rock, greener at the bottom and whiter at the top. */
  private mountains(peaks: Peak[], icy: boolean) {
    for (const [i, { x, z, wide, high }] of peaks.entries()) {
      const b = this.kit.solid.put({ x, z }, i), n = 11, rings = [[1, 0], [0.76, 0.2], [0.5, 0.46], [0.26, 0.74], [0, 1]], at = (k: number, j: number) => { const [r, h] = rings[k], a = (j % n) / n * Math.PI * 2 + k * 0.3, bump = 0.86 + noise((j % n) * 2.7 + i * 9, k * 3.1) * 0.28; return [Math.cos(a) * r * wide * (k ? bump : 1), h * high * (k && k < 4 ? 0.9 + noise(k * 5 + i, (j % n) * 1.9) * 0.2 : 1), Math.sin(a) * r * wide * (k ? bump : 1)] }
      const colours = icy ? [0x7f9a72, 0x8a8f9c, 0x9aa0ae, 0xf4f8ff] : [0x7c9f52, 0x74934e, 0x8c8a70, 0x9a968a]
      for (let k = 1; k < 5; k++) for (let j = 0; j < n; j++) { const c = shade(colours[k - 1], 0.94 + noise(j * 3.3, k * 7 + i) * 0.14), [p, q, r, s] = [at(k - 1, j), at(k - 1, j + 1), at(k, j + 1), at(k, j)]; b.tris(c, k === 4 ? [...p, ...r, ...q] : [...p, ...r, ...q, ...p, ...s, ...r]) }
    }
  }

  /** The airfield: a strip of mown grass, the start line and its banner, and the crowd. Gives back where its lamps are. */
  private field(land: Grid, start: Pose, rand: () => number, off: (x: number, z: number) => number) {
    const { kit, course: { track } } = this, at = ahead(start, 0), b = land.put(at, start.yaw), c = kit.clean.put(at, start.yaw), { from, to, half } = STRIP, long = to - from, mid = (from + to) / 2, bands = Math.round(long / 9), spots: Point[] = []
    b.quad(0x86aa4e, half * 2 + 6, long + 18, 0, mid, 0.022)
    for (let k = 0; k < bands; k++) b.quad(k % 2 ? 0xb4d673 : 0xa2c763, half * 2, long / bands, 0, from + (k + 0.5) * long / bands, 0.1)
    for (const e of [-1, 1]) for (let z = from; z <= to + 0.1; z += long / 14) { c.box(0xfffdf2, 0.6, 0.4, 3, { x: e * (half + 0.6), z }); spots.push(ahead(start, z, e * (half + 0.6))) }
    for (let k = 0; k < 6; k++) { const g = grid(k); c.quad(0xfffdf2, 9, 0.5, -g.d, g.s + 5.4, 0.12).quad(0xfffdf2, 0.5, 4, -g.d - 4.3, g.s + 3.4, 0.12).quad(0xfffdf2, 0.5, 4, -g.d + 4.3, g.s + 3.4, 0.12) } // boxes to wait in
    for (let z = 22; z < to - 6; z += 13) c.quad(0xfffdf2, 0.7, 6, 0, z, 0.12)
    // The line on the ground, and a chequered banner between the first two cones.
    const n = 14, size = half * 2 / n, wide = track.half, m = Math.round(wide * 2 / 2)
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) c.quad((i + k) % 2 ? INK : 0xfffdf2, size, size, (i + 0.5) * size - half, (k - 0.5) * size, 0.13)
    for (let i = 0; i < m; i++) for (let k = 0; k < 2; k++) c.box((i + k) % 2 ? INK : 0xfffdf2, wide * 2 / m, 2, 0.2, { x: (i + 0.5) * wide * 2 / m - wide, y: CONE.high - 5.4 + k * 2, rx: 0 })
    c.box(YELLOW, wide * 2, 0.3, 0.4, { y: CONE.high - 1.4 }).box(YELLOW, wide * 2, 0.3, 0.4, { y: CONE.high - 5.6 })
    // Both sides: a fence, the crowd behind it, and tents and vans behind them.
    const free = (z: number, x: number) => { const p = ahead(start, z, x); return off(p.x, p.z) > Math.abs(x) - 2 }
    for (const e of [-1, 1]) {
      const fence = e * (half + 4)
      for (let z = from; z < to; z += 4) c.box(CREAM, 0.16, 1.1, 0.16, { x: fence, z }).box(CREAM, 0.1, 0.14, 4, { x: fence, y: 0.86, z: z + 2 })
      for (let z = from + 2; z < to - 4; z += 1.15) for (let k = 0; k < 3; k++) {
        const x = e * (half + 5.6 + k * 1.3 + rand() * 0.7), at = ahead(start, z + rand() * 0.6, x)
        if (rand() < 0.3 || Math.abs(z) < 6 && k > 0 || noise(z / 14 + e * 9, k) < 0.24) continue
        this.people.push({ ...at, yaw: start.yaw - e * Math.PI / 2 + (rand() - 0.5) * 0.7, a: rand() * 6 })
      }
      const row: ((b: Batch) => void)[] = [b => marquee(b, kit), b => van(b, kit), b => tent(b, kit), b => car(b, kit), b => car(b, kit)]
      for (let z = from + 8, i = e > 0 ? 0 : 2; z < to - 6; i++) {
        const kind = i % 5, gap = [11, 9, 9, 4.4, 6][kind], x = e * (half + 15)
        z += gap / 2
        if (free(z, x) && Math.abs(z) > 8) { const p = ahead(start, z, x); row[kind](kit.clean.put(p, start.yaw - e * Math.PI / 2)) }
        z += gap / 2
      }
      for (let z = from; z < to - 20; z += 24) bunting(kit.clean.put(at, start.yaw), [e * (half + 10.5), 5, z], [e * (half + 10.5), 5, z + 24], 1.1)
      for (let z = from; z < to; z += 24) c.cylinder(CREAM, 0.1, 5.1, { x: e * (half + 10.5), z }, 6)
    }
    // Somewhere to stand with a clipboard.
    const box = ahead(start, -30, (half + 25) * (free(-30, half + 25) ? 1 : -1)), t = kit.clean.put(box, start.yaw), g = kit.glass.put(box, start.yaw)
    t.taper(CREAM, 6, 7, 6, 4.6, 4.6).box(RED, 6.4, 0.5, 6.4, { y: 7 }).box(CREAM, 6.6, 0.4, 6.6, { y: 9.6 }).cone(RED, 5, 1.6, { y: 10, ry: Math.PI / 4 }, 4).cylinder(STEEL, 0.08, 3.4, { y: 11 }, 5).box(YELLOW, 1.4, 0.8, 0.08, { x: 0.7, y: 13.4 }); g.box(0x7fb4c4, 5.6, 2.1, 5.6, { y: 7.5 })
    const person = new Batch().taper(0xffffff, 0.66, 1.1, 0.5, 0.52, 0.4, { y: 0.3 }).box(0xdddddd, 0.18, 0.8, 0.2, { x: 0.4, y: 1.05, rz: -0.5 }).box(0xdddddd, 0.18, 0.8, 0.2, { x: -0.4, y: 1.05, rz: 0.5 }).blob(0xf6c9a4, 0.31, { y: 1.7 })
    this.crowd = new InstancedMesh(person.geometry(), this.paint, this.people.length); this.crowd.castShadow = true; this.crowd.frustumCulled = false; this.people.forEach((_, i) => this.crowd!.setColorAt(i, new Color(SHIRTS[i * 7 % 8]))); this.root.add(this.crowd)
    return spots.filter((_, i) => i % 2 === 0)
  }
  /** Chevrons on the ground, through every bend. */
  private arrows() {
    const { track } = this.course, b = new Batch()
    for (const { from, to, radius } of track.bends) if ((to - from) / radius > 0.3) for (let s = from - 34; s < to - 4; s += 17) {
      const f = track.beside(s, 0), along = track.gap(0, s)
      if (along > STRIP.from - 8 && along < STRIP.to + 4) continue
      for (const k of [-1, 1]) b.poly(YELLOW, [[0, 4], [k * 4.6, -0.8], [k * 4.6, -4], [0, 0.8]], { x: f.x, y: 0.15, z: f.z, ry: f.yaw })
    }
    this.root.add(decal(b, 0.62))
  }
  meet(hazards: readonly Hazard[]) { this.marks.meet(hazards) }
  mood(m: Mood) {
    const { glow } = m
    snow.value = this.course.track.def.light === 'snow' ? 1 : 0
    this.kit.mood(m.leaves, glow); this.clouds.mood(m.cloud); this.marks.mood(glow)
    this.pools.forEach((p, i) => { p.visible = glow > (i ? 0.9 : 0.5); (p.material as MeshBasicMaterial).opacity = i ? glow * 0.75 : glow })
    this.paint.color.setRGB(1 + glow * 1.3, 1 + glow, 1 + glow * 0.6)
  }
  /** focus: what the camera is looking at, how far it can see, and how far round the course that is. */
  update(dt: number, time: number, focus: Point, reach: number, at: number) {
    for (const g of this.glints) g.update(time, focus, reach)
    this.marks.update(time, at); this.clouds.update(dt, this.wind); this.weather?.update(dt, this.wind, focus, reach)
    for (const g of this.sails) g.rotation.z += dt * (0.4 + Math.hypot(this.wind.x, this.wind.z) * 0.22)
    this.drifters.forEach((d, i) => { d.mesh.position.set(d.x + Math.sin(time * 0.13 + i) * 5, d.y + Math.sin(time * 0.4 + i * 2) * 1.4, d.z + Math.cos(time * 0.11 + i) * 5); d.mesh.rotation.y = i + time * 0.06 })
    this.flock.step(dt); let n = 0
    for (const s of this.flock.sheep) if (far(s, focus) < reach * 2) this.sheep.setMatrixAt(n++, m4.compose(p3.set(s.x, Math.abs(Math.sin(s.gone * 0.8)) * Math.min(1, s.v * 0.12), s.z), q.setFromAxisAngle(UP, s.yaw), one))
    this.sheep.count = n; this.sheep.instanceMatrix.needsUpdate = true
    const { crowd, people } = this
    if (crowd && (crowd.visible = far(focus, people[0]) < 330)) { people.forEach((o, i) => crowd.setMatrixAt(i, m4.compose(p3.set(o.x, Math.max(0, Math.sin(time * 6 + o.a)) * 0.4, o.z), q.setFromAxisAngle(UP, o.yaw + Math.sin(time * 1.4 + o.a) * 0.2), one))); crowd.instanceMatrix.needsUpdate = true }
  }
  dispose() { this.root.removeFromParent(); dispose(this.root) }
}
const spot = ({ x, z }: Point): [number, number] => [x, z]

// --- What people bring to an air race. It all stands on the origin, facing +z. ---
const PENNANTS = [0xdf3b30, 0xffbe3d, 0x4fb0c9, 0x74b98a, 0xf6f3ea]
/** Little flags on a string, from one place to another. */
function bunting(b: Batch, [x0, y0, z0]: number[], [x1, y1, z1]: number[], sag: number) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1)), ry = Math.atan2(x1 - x0, z1 - z0)
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.cone(PENNANTS[i % 5], 0.42, 0.8, { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z: z0 + (z1 - z0) * t, ry, rx: Math.PI }, 3) }
}
function marquee(b: Batch, kit: Kit) {
  const c = kit.pick(STRIPES), w = 8, d = 5.4
  for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(CREAM, 0.14, 2.6, 0.14, { x: s * w / 2, z: t * d / 2 })
  for (let i = 0; i < 8; i++) b.box(i % 2 ? WHITE : c, w / 8, 0.7, d + 0.1, { x: (i - 3.5) * w / 8, y: 2.3 })
  b.taper(c, w + 0.2, 1.8, d + 0.2, 0.7, 0.4, { y: 3 }).box(WOOD, w - 1.4, 1.1, 0.8, { z: d / 2 - 0.5 }).box(YELLOW, 0.8, 0.45, 0.05, { x: 0.4, y: 5.4 }).cylinder(CREAM, 0.06, 1.3, { y: 4.7 }, 5)
}
const wheels = (b: Batch, w: number, at: number[], r: number) => { for (const z of at) for (const s of [-1, 1]) b.cylinder(DARK, r, 0.26, { x: s * w - 0.13, y: r, z, rz: -Math.PI / 2 }, 10) }
/** Ice cream. */
function van(b: Batch, kit: Kit) {
  const c = kit.pick([0xf6b0c4, 0x9fd8dc, 0xf8dc86]), was = b.offset!
  b.offset = { ...was, ry: (was.ry ?? 0) + Math.PI / 2 }
  b.box(CREAM, 2.1, 1.9, 4.6, { y: 0.55 }).box(c, 2.14, 0.7, 4.66, { y: 0.45 }).taper(CREAM, 2, 0.95, 0.9, 1.9, 0.3, { y: 0.55, z: 2.6 }).box(GLASS, 1.8, 0.7, 0.1, { y: 1.5, z: 2.33 }).box(GLASS, 2.16, 0.8, 1.7, { y: 1.35, z: -0.4 }).box(c, 2.3, 0.14, 4.9, { y: 2.45 }); wheels(b, 1, [-1.4, 1.7], 0.4)
  for (let i = 0; i < 6; i++) b.box(i % 2 ? WHITE : RED, 0.8, 0.06, 0.32, { x: -1.4, y: 2.16, z: -1.2 + i * 0.32, rz: 0.3 })
  b.cone(0xd9a05a, 0.4, 1.1, { y: 3.7, z: 0.9, rx: Math.PI }, 9).blob(WHITE, 0.46, { y: 3.8, z: 0.9 }).blob(0xf6b0c4, 0.34, { y: 4.2, z: 0.9 }); b.offset = was
}
function tent(b: Batch, kit: Kit) {
  for (const [x, ry] of [[-2.1, 0.5], [2.1, -0.5]]) { const c = kit.pick([0xf07a22, 0x3f8f86, 0x4f7fc1, 0xb5533f, YELLOW]); b.gable(c, shade(c, 0.6), 3, 1.6, 2.3, { x, ry: ry + Math.PI / 2 }).box(shade(c, 0.45), 0.5, 1, 0.05, { x: x + Math.sin(ry) * 1.53, z: Math.cos(ry) * 1.53, ry }) }
}
function car(b: Batch, kit: Kit) { const c = kit.pick([...SHIRTS, 0xc9ced4, 0x2f3b4a]); b.box(c, 1.8, 0.62, 4, { y: 0.4 }).taper(GLASS, 1.66, 0.6, 2.3, 1.4, 1.5, { y: 1.02, z: -0.2 }).box(c, 1.42, 0.07, 1.5, { y: 1.6, z: -0.2 }).box(0xfff4d6, 1.5, 0.16, 0.06, { y: 0.72, z: 2 }); wheels(b, 0.86, [-1.25, 1.25], 0.36) }
