import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Shape, ShapeGeometry, Vector3 } from 'three'
import type { Material } from 'three'

export type Colour = number | Color
export interface Place { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
export const flat = () => new MeshLambertMaterial({ vertexColors: true })

/** How much snow has fallen, 0 to 1, on everything made with snowy(). */
export const snow = { value: 0 }
/** Like flat(), but snow settles on whatever faces up: thick on fields, roofs and trees, thin on the lanes and strips, which lie just above the ground. */
export const snowy = () => {
  const m = flat()
  m.onBeforeCompile = s => {
    s.uniforms.snow = snow
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float snow; varying float vSnow; varying vec2 vSpot;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSnow = snow * smoothstep(0.3, 0.75, objectNormal.y) * (position.y > 0.02 && position.y < 0.12 ? 0.4 : 0.86); vSpot = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSnow; varying vec2 vSpot;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float drift = sin(vSpot.x * 0.23 + sin(vSpot.y * 0.31) * 1.7) * sin(vSpot.y * 0.29 + sin(vSpot.x * 0.17) * 2.1) + 0.35 * sin(vSpot.x * 1.3 + vSpot.y * 0.5 + sin(vSpot.y * 0.9) * 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 1.0), clamp(vSnow * (1.0 + drift * 0.2), 0.0, 1.0));`)
  }
  return m
}

/** Lighter (above 1) or darker (below 1). */
export const shade = (colour: Colour, by: number) => new Color(colour).multiplyScalar(by)

const at = new Vector3(), turn = new Quaternion(), angles = new Euler(), size = new Vector3(), one = new Matrix4(), two = new Matrix4(), tint = new Color()
const matrix = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 }: Place, out: Matrix4) =>
  out.compose(at.set(x, y, z), turn.setFromEuler(angles.set(rx, ry, rz, 'YXZ')), size.set(sx, sy, sz))
/** The corners of every triangle in a shape, kept for shapes that are used again. */
const known = new WeakMap<BufferGeometry, ArrayLike<number>>()
const corners = (g: BufferGeometry) => { let p = known.get(g); if (!p) known.set(g, p = (g.index ? g.toNonIndexed() : g).attributes.position.array); return p }

const BOX = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
const round = new Map<string, BufferGeometry>()
const cached = (key: string, make: () => BufferGeometry) => { let g = round.get(key); if (!g) round.set(key, g = make()); return g }

/**
 * Collects simple flat-shaded, coloured shapes and merges them, so a whole village costs one draw call.
 * Sizes are in metres and `y` is the bottom of a shape. `offset` moves everything added after it is set.
 */
export class Batch {
  private pos: number[] = []
  private col: number[] = []
  offset?: Place
  add(source: BufferGeometry, colour: Colour, place: Place = {}) {
    const p = corners(source), { r, g, b } = tint.set(colour)
    matrix(place, one)
    if (this.offset) one.premultiply(matrix(this.offset, two))
    const e = one.elements
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2]
      this.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); this.col.push(r, g, b)
    }
    return this
  }
  box(colour: Colour, w: number, h: number, d: number, place: Place = {}) { return this.add(BOX, colour, { ...place, sx: w, sy: h, sz: d }) }
  /** A box whose top is smaller than its bottom: bonnets, cabs, hipped roofs. */
  taper(colour: Colour, w: number, h: number, d: number, tw: number, td: number, place: Place = {}) {
    const g = BOX.clone(), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const top = p.getY(i) > 0.5; p.setXYZ(i, p.getX(i) * (top ? tw : w), p.getY(i) * h, p.getZ(i) * (top ? td : d)) }
    return this.add(g, colour, place)
  }
  cylinder(colour: Colour, r: number, h: number, place: Place = {}, sides = 10, top = r) {
    return this.add(cached(`c${r},${top},${h},${sides}`, () => new CylinderGeometry(top, r, h, sides).translate(0, h / 2, 0)), colour, place)
  }
  cone(colour: Colour, r: number, h: number, place: Place = {}, sides = 8) {
    return this.add(cached(`k${r},${h},${sides}`, () => new ConeGeometry(r, h, sides).translate(0, h / 2, 0)), colour, place)
  }
  blob(colour: Colour, r: number, place: Place = {}, detail = 1) { return this.add(cached(`i${detail}`, () => new IcosahedronGeometry(1, detail)), colour, { ...place, sx: r * (place.sx ?? 1), sy: r * (place.sy ?? 1), sz: r * (place.sz ?? 1) }) }
  /** Loose triangles, as x, y and z for every corner. */
  tris(colour: Colour, corners: number[]) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3)); return this.add(g, colour) }
  /** A flat rectangle lying on the ground. */
  quad(colour: Colour, w: number, d: number, x: number, z: number, y = 0, ry = 0) {
    return this.poly(colour, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], { x, y, z, ry })
  }
  /** A flat polygon lying on the ground, as [x, z] corners. */
  poly(colour: Colour, corners: [number, number][], place: Place = {}) {
    const shape = new Shape()
    corners.forEach(([x, z], i) => i ? shape.lineTo(x, -z) : shape.moveTo(x, -z))
    return this.add(new ShapeGeometry(shape).rotateX(-Math.PI / 2), colour, place)
  }
  disc(colour: Colour, r: number, x: number, z: number, y = 0, sides = 14) {
    return this.poly(colour, Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * Math.PI * 2) * r, Math.sin(i / sides * Math.PI * 2) * r]), { x, y, z })
  }
  /** A pitched roof with its ridge along x: `w` long, `d` deep, `h` high. */
  gable(colour: Colour, end: Colour, w: number, h: number, d: number, place: Place = {}) {
    const x = w / 2, z = d / 2, g = new BufferGeometry(), e = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0, x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0]), 3))
    e.setAttribute('position', new BufferAttribute(new Float32Array([x, 0, z, x, 0, -z, x, h, 0, -x, 0, -z, -x, 0, z, -x, h, 0]), 3))
    return this.add(g, colour, place).add(e, end, place)
  }
  /** A solid with any outline, given as [x, z] corners going round from +x towards +z. `top` shrinks the upper face, `cap` colours it. */
  prism(colour: Colour, corners: [number, number][], h: number, place: Place = {}, top = 1, cap: Colour = colour) {
    const side: number[] = [], lid: number[] = []
    corners.forEach(([x, z], i) => {
      const [u, w] = corners[(i + 1) % corners.length]
      side.push(x, 0, z, x * top, h, z * top, u, 0, w, u, 0, w, x * top, h, z * top, u * top, h, w * top)
      lid.push(0, h, 0, u * top, h, w * top, x * top, h, z * top)
    })
    const g = new BufferGeometry(), l = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(side), 3)); l.setAttribute('position', new BufferAttribute(new Float32Array(lid), 3))
    return this.add(g, colour, place).add(l, cap, place)
  }
  /** A flat band on the ground between two lines of [x, z] points. */
  band(colour: Colour, a: [number, number][], b: [number, number][], y: number) {
    const pos: number[] = [], tri = (p: [number, number], q: [number, number], r: [number, number]) => { // always facing up
      if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0) [q, r] = [r, q]
      pos.push(p[0], y, p[1], q[0], y, q[1], r[0], y, r[1])
    }
    for (let i = 1; i < a.length; i++) { tri(a[i - 1], b[i - 1], b[i]); tri(a[i - 1], b[i], a[i]) }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    return this.add(g, colour)
  }
  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3))
    this.pos = []; this.col = []
    g.computeVertexNormals() // nothing is shared between faces, so these are flat
    return g
  }
  mesh(material: Material = flat(), cast = true) {
    const m = new Mesh(this.geometry(), material)
    m.castShadow = cast; m.receiveShadow = true
    return m
  }
}

/** Splits what is drawn into squares of the map, so only the fields in view are sent to the screen. */
export class Grid {
  private cells = new Map<string, Batch>()
  readonly size: number
  constructor(size = 48) { this.size = size }
  at(x: number, z: number) {
    const key = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`
    let b = this.cells.get(key)
    if (!b) this.cells.set(key, b = new Batch())
    b.offset = { x, z }
    return b
  }
  /** Like at(), but turned as well, for whole models. */
  put(p: { x: number; z: number }, ry = 0, y = 0) {
    const b = this.at(p.x, p.z)
    b.offset = { x: p.x, y, z: p.z, ry }
    return b
  }
  meshes(material: Material = flat(), cast = true) { return [...this.cells.values()].map(b => b.mesh(material, cast)) }
}
