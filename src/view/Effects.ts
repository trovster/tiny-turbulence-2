import { AdditiveBlending, CanvasTexture, Color, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { Material, Object3D } from 'three'
import { ahead, seeded } from '../game/Space'
import type { Point, Pose } from '../game/Space'
import { Batch, flat } from './Shapes'

const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), axis = new Vector3(), UP = new Vector3(0, 1, 0)
const wrap = (v: number, size: number) => ((v % size) + size) % size

/** Chunky round puffs: smoke, dust, leaves and splinters. */
const PUFFS = 480
export class Puffs {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial({ flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.12 }), PUFFS)
  private list = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 0, fall: 0 }))
  private next = 0
  private colour = new Color()
  constructor() { this.mesh.frustumCulled = false; this.mesh.castShadow = true; for (let i = 0; i < PUFFS; i++) this.mesh.setColorAt(i, this.colour.set(0xffffff)); this.update(0) }
  add(x: number, y: number, z: number, colour: number, size: number, life: number, vx = 0, vy = 0.6, vz = 0, fall = 0) {
    const i = this.next; this.next = (i + 1) % PUFFS
    Object.assign(this.list[i], { x, y, z, vx, vy, vz, age: 0, life, size, fall })
    this.mesh.setColorAt(i, this.colour.set(colour)); this.mesh.instanceColor!.needsUpdate = true
  }
  burst(x: number, y: number, z: number, colours: number[], n: number, size: number, speed: number, fall = 9) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8); this.add(x, y, z, colours[i % colours.length], size * (0.5 + Math.random()), 0.5 + Math.random() * 0.5, Math.cos(a) * v, 1 + Math.random() * speed * 0.7, Math.sin(a) * v, fall) }
  }
  update(dt: number) {
    this.list.forEach((o, i) => {
      o.age += dt
      const t = o.age / o.life
      if (t < 1) { o.x += o.vx * dt; o.y = Math.max(0.05, o.y + o.vy * dt); o.z += o.vz * dt; o.vy -= o.fall * dt; if (!o.fall) { o.vx *= 1 - 2 * dt; o.vz *= 1 - 2 * dt } }
      const r = t < 1 ? o.size * (o.fall ? 1 - t * 0.7 : Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.18))) : 0
      this.mesh.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.identity(), s.setScalar(r)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A picture made from a brightness (0 to 1) for each point (0 to 1 across and down), added to whatever it is drawn over. */
function glow(w: number, h: number, colour: number, level: (u: number, v: number) => number) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, image = ctx.createImageData(w, h)
  canvas.width = w; canvas.height = h
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = level((x + 0.5) / w, (y + 0.5) / h) * 255; image.data.set([v, v, v, 255], (y * w + x) * 4) }
  ctx.putImageData(image, 0, 0)
  return new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false })
}
/** A round pool of light. */
export const pool = (colour: number) => glow(128, 128, colour, (u, v) => 0.8 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 1.8)
/** The plane's landing light, on the ground in front of it. */
export function searchlight(reach = 46) {
  const material = glow(128, 256, 0xffe2a4, (u, v) => { const far = 1 - v, across = Math.abs(u - 0.5) / (0.03 + far * 0.24); return Math.min(1, 0.36 * Math.exp(-across * across) * (1 - far) ** 1.3 * Math.min(1, far * 8)) })
  const m = new Mesh(new PlaneGeometry(reach * 0.9, reach).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.2, reach / 2 + 3), material)
  m.renderOrder = 4
  return m
}
/** Lettering that lies flat. */
export function words(text: string, colour: string, width: number, x: number, z: number, { y = 0.13, ry = 0, opacity = 1 } = {}) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  const m = new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }))
  m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 1
  return m
}

/** Anything that fills the air: streaks that show the wind, rain or snow. Each piece goes round and round a box that follows the camera. */
export class Weather {
  readonly mesh: InstancedMesh
  private list: { x: number; y: number; z: number; k: number }[]
  private kind: 'wind' | 'rain' | 'snow'
  private gone = { x: 0, y: 0, z: 0 }
  constructor(kind: 'wind' | 'rain' | 'snow') {
    const n = { wind: 46, rain: 420, snow: 420 }[kind], rand = seeded(77)
    this.kind = kind
    const shape = kind === 'snow' ? new IcosahedronGeometry(0.2, 0) : kind === 'rain' ? new Batch().box(0xffffff, 0.07, 0.07, 2.6, { y: -0.03 }).geometry() : new Batch().box(0xffffff, 0.16, 0.05, 1, { y: 0 }).geometry()
    this.mesh = new InstancedMesh(shape, new MeshBasicMaterial({ color: kind === 'rain' ? 0xc8dcf0 : 0xffffff, transparent: true, opacity: { wind: 0.5, rain: 0.42, snow: 0.95 }[kind], depthWrite: false }), n)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
    this.list = Array.from({ length: n }, () => ({ x: rand(), y: rand(), z: rand(), k: rand() }))
  }
  update(dt: number, wind: Point, focus: Point, reach: number) {
    const { kind, gone, mesh } = this, size = reach * 2, v = Math.hypot(wind.x, wind.z), down = { wind: 0, rain: 46, snow: 5 }[kind], quick = { wind: 2.4, rain: 1.6, snow: 1.2 }[kind], TOP = 34
    gone.x += wind.x * quick * dt; gone.z += wind.z * quick * dt; gone.y += down * dt
    if (kind === 'snow') q.identity(); else q.setFromUnitVectors(axis.set(0, 0, 1), p.set(wind.x * quick, -down, wind.z * quick).normalize())
    this.list.forEach((o, i) => {
      const x = focus.x - reach + wrap(o.x * size + gone.x - focus.x + reach, size), z = focus.z - reach + wrap(o.z * size + gone.z - focus.z + reach, size), y = kind === 'wind' ? 4 + o.y * 14 : wrap(o.y * TOP - gone.y * (0.8 + o.k * 0.4), TOP)
      if (kind === 'wind') { const t = wrap(gone.x * 0.02 + gone.z * 0.017 + performance.now() / 2600 + o.k, 1); s.set(1, 1, (2 + v * 1.1) * Math.sin(Math.PI * t) ** 2 + 0.001) } else s.setScalar(kind === 'snow' ? 0.6 + o.k * 0.9 : 1)
      mesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s))
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

/** Small clouds. They keep off the course, so that nothing is hidden when it matters. */
const CLOUDS = 18
export class Clouds {
  readonly mesh: InstancedMesh
  private list: { x: number; z: number; big: number; ry: number }[]
  private gone = { x: 0, z: 0 }
  private room: (x: number, z: number) => number
  /** room: how far a place is outside the course (m). */
  constructor(room: (x: number, z: number) => number) {
    const b = new Batch(), rand = seeded(31)
    this.room = room
    for (const [x, y, z, r] of [[0, 0, 0, 3.4], [3.4, -0.3, 0.6, 2.6], [-3.3, -0.4, -0.3, 2.7], [1.4, -0.2, -2.1, 2.3], [-1.5, -0.1, 2, 2.4], [5.6, -0.8, 0.2, 1.6], [-5.4, -0.8, 0.5, 1.7]]) b.blob(0xffffff, r, { x, y, z, sy: 0.62 }, 1)
    this.mesh = new InstancedMesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9, emissive: 0xffffff, emissiveIntensity: 0.18 }), CLOUDS)
    this.mesh.frustumCulled = false; this.mesh.castShadow = true
    this.list = Array.from({ length: CLOUDS }, (_, i) => ({ x: (i % 6 + rand()) * 180, z: (Math.floor(i / 6) + rand()) * 280, big: 0.9 + rand() * 0.9, ry: rand() * 3 }))
  }
  mood(light: number) { (this.mesh.material as MeshLambertMaterial).color.setScalar(light) }
  update(dt: number, wind: Point) {
    this.gone.x += wind.x * 0.5 * dt; this.gone.z += wind.z * 0.5 * dt
    this.list.forEach((o, i) => {
      const x = wrap(o.x + this.gone.x, 1080) - 140, z = wrap(o.z + this.gone.z, 840) - 130, big = Math.max(0.001, Math.min(1, (this.room(x, z) - 12) / 24))
      this.mesh.setMatrixAt(i, m4.compose(p.set(x, 21, z), q.setFromAxisAngle(UP, o.ry), s.setScalar(o.big * big)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A tornado, made of puffs going round: thin at the bottom and wide at the top. */
const SWIRL = 84
export class Funnel {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial({ color: 0xd5dce4, transparent: true, opacity: 0.86, emissive: 0xffffff, emissiveIntensity: 0.1 }), SWIRL)
  constructor() { this.mesh.frustumCulled = false; this.mesh.castShadow = true; for (let i = 0; i < SWIRL; i++) this.mesh.setColorAt(i, new Color().setScalar(0.62 + (i * 7 % 10) * 0.045)) }
  update(t: Point, time: number) {
    for (let i = 0; i < SWIRL; i++) {
      const k = i / SWIRL, dust = i % 9 === 0, h = dust ? 0.6 : k * 26, r = dust ? 5 + (i % 4) : 1 + k ** 1.5 * 8.4, a = -time * (dust ? 3 : 6.5 - k * 2.6) + i * 2.4, bend = Math.sin(time * 1.7 + k * 3) * 2.2 * k
      this.mesh.setMatrixAt(i, m4.compose(p.set(t.x + Math.cos(a) * r + bend, h, t.z + Math.sin(a) * r), q.setFromAxisAngle(UP, a), s.set(dust ? 0.6 : 0.9 + k * 2.6, dust ? 0.6 : 0.6 + k * 0.7, dust ? 0.6 : 0.9 + k * 1.4)))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A flock in a V, flapping. A plane sends them all ways. */
const BIRDS = 11
export class Birds {
  readonly mesh: InstancedMesh
  constructor() {
    const b = new Batch()
    b.blob(0xffffff, 0.34, { sz: 2.3 }).cone(0xe9a02a, 0.12, 0.5, { z: 0.7, rx: Math.PI / 2 }, 5).box(0xe4e7ea, 0.4, 0.06, 0.6, { z: -0.95 })
    for (const k of [-1, 1]) b.prism(0xf4f6f7, k > 0 ? [[0.05, -0.35], [1.2, 0], [1.2, 0.46], [0.05, 0.42]] : [[-0.05, 0.42], [-1.2, 0.46], [-1.2, 0], [-0.05, -0.35]], 0.08, { rz: k * 0.45 }).prism(0x6d7884, k > 0 ? [[0, 0], [1.5, -0.66], [0.9, 0.2], [0, 0.46]] : [[0, 0.46], [-0.9, 0.2], [-1.5, -0.66], [0, 0]], 0.08, { x: k * 1.08, y: 0.5, rz: k * -0.12 })
    this.mesh = new InstancedMesh(b.geometry(), flat(), BIRDS); this.mesh.frustumCulled = false; this.mesh.castShadow = true
  }
  update(f: Pose & { y: number; /** Seconds until they're back together, from 9. */ scattered: number }, time: number) {
    const away = f.scattered > 0 ? Math.min((9 - f.scattered) * 15, f.scattered * 9, 46) : 0
    for (let i = 0; i < BIRDS; i++) {
      const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1, a = i * 2.4, spot = ahead(f, 3 - rank * 1.9, side * rank * 1.7), x = spot.x + Math.cos(a) * away, z = spot.z + Math.sin(a) * away, flap = Math.sin(time * (away ? 22 : 10) + i * 1.3)
      q.setFromAxisAngle(UP, away > 4 && f.scattered > 4 ? Math.PI / 2 - a : f.yaw)
      this.mesh.setMatrixAt(i, m4.compose(p.set(x, f.y + Math.sin(time * 1.3 + i) * 0.5 + away * 0.1, z), q, s.set(1, 0.65 + flap * 0.6, 1)))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
export function dispose(o: Object3D) { o.traverse(m => { if (m instanceof Mesh) { m.geometry.dispose(); for (const x of [m.material].flat() as (Material & { map?: { dispose(): void } })[]) { x.map?.dispose(); x.dispose() } } }) }
