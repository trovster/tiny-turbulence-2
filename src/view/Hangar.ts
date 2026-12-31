import { CircleGeometry, Color, CylinderGeometry, DirectionalLight, HemisphereLight, Mesh, PerspectiveCamera, PlaneGeometry, RingGeometry, Scene, ShadowMaterial } from 'three'
import type { WebGLRenderer } from 'three'
import { PLANES } from '../game/Plane'
import { MIDDLE, planeMood, PlaneModel } from './Models'
import { Batch, flat, shade } from './Shapes'

const RED = 0xdf3b30, CREAM = 0xf3ead6, INK = 0x161d3d, WOOD = 0xb48a5c, WALL = 0x41549f, TABLE = 6.8
const HALF = Math.tan(15 * Math.PI / 180) // half of the camera's 30 degrees

/** A turntable with a striped edge. Each piece meets the next exactly, so that nothing overlaps. */
export function turntable() {
  const b = new Batch(), n = 40, inner = TABLE - 0.5, slice = Math.PI * 2 / n
  for (let i = 0; i < n; i++) {
    const colour = i % 2 ? RED : 0xffffff, from = i * slice
    b.add(new CylinderGeometry(TABLE, TABLE, 0.2, 4, 1, true, from, slice), colour, { y: -0.1 }).add(new RingGeometry(inner, TABLE, 4, 1, from - Math.PI / 2, slice).rotateX(-Math.PI / 2), colour)
    b.add(new CircleGeometry(inner, 4, from - Math.PI / 2, slice).rotateX(-Math.PI / 2), shade(0x8791bb, 0.94 + (i % 4) * 0.035))
  }
  return b.mesh()
}
/** The hangar behind the big turntable. */
export function shed() {
  const b = new Batch(), wall = -13
  b.box(0x34437f, 120, 0.1, 70, { y: -0.4 })
  for (let x = -54; x <= 54; x += 6) b.box(0x2d3a70, 0.12, 0.02, 70, { x, y: -0.31 })
  b.box(WALL, 122, 50, 0.6, { y: -0.5, z: wall })
  for (let i = 0; i < 100; i++) b.box(shade(WALL, i % 2 ? 0.9 : 1.05), 0.62, 34, 0.14, { x: (i - 49.5) * 1.2, y: -0.4, z: wall + 0.34 }) // corrugated
  for (let i = 0; i < 100; i++) for (const row of [0, 1]) b.box((i + row) % 2 ? INK : CREAM, 1.1, 1.1, 0.1, { x: (i - 49.5) * 1.1, y: 9.6 + row * 1.1, z: wall + 0.5 }) // a chequered frieze
  for (const [s, c] of [[-1, RED], [1, 0x2f7fe0]]) { // two of the big cones, at half the size, waiting for a race
    for (let i = 0; i < 6; i++) b.cylinder(i % 2 ? CREAM : c, 1.9 - i * 0.3, 1.5, { x: s * 13.4, y: -0.4 + i * 1.5, z: wall + 3 }, 18, 1.9 - (i + 1) * 0.3)
    b.cylinder(0xffbe3d, 2.3, 0.4, { x: s * 13.4, y: -0.4, z: wall + 3 }, 18, 2)
    for (let i = 0; i < 5; i++) b.blob(s < 0 ? 0xff5a3c : 0x3d90ff, 0.9, { x: s * (17.4 + (i % 3) * 1.5), y: 6.4 + (i * 1.7) % 3.4, z: wall + 2.4 + (i % 2), sy: 1.18 }, 2).box(CREAM, 0.05, 6.4 + (i * 1.7) % 3.4, 0.05, { x: s * (17.4 + (i % 3) * 1.5), y: -0.6, z: wall + 2.4 + (i % 2) })
    b.cylinder(0x8d8680, 0.9, 0.5, { x: s * 18.8, y: -0.4, z: wall + 2.8 }, 14) // what they're tied to
  }
  for (const x of [-7.6, 7.6]) { // shelves of paint
    for (const y of [1.2, 3.4, 5.6]) { b.box(WOOD, 6, 0.18, 1.2, { x, y, z: wall + 1.1 }); for (let i = 0; i < 6; i++) b.cylinder([RED, 0xffbe3d, 0x4fb0c9, 0x2f7d55, 0x8d5bd1, 0xf27fb2][(i + Math.round(y)) % 6], 0.34, 0.76, { x: x - 2.4 + i * 0.96, y: y + 0.18, z: wall + 1.1 }, 12).cylinder(0xc9ced2, 0.36, 0.08, { x: x - 2.4 + i * 0.96, y: y + 0.94, z: wall + 1.1 }, 12) }
    for (const s of [-3, 3]) b.box(WOOD, 0.2, 6.6, 1.2, { x: x + s, y: -0.4, z: wall + 1.1 })
  }
  for (const [x, z, c] of [[10.6, wall + 4.6, 0x3f7fc1], [9.2, wall + 3.4, RED], [-10.4, wall + 4.2, 0x2f9d5b]]) b.cylinder(c, 0.8, 2.1, { x, y: -0.4, z }, 16).cylinder(shade(c, 0.8), 0.83, 0.14, { x, y: 0.2, z }, 16).cylinder(shade(c, 0.8), 0.83, 0.14, { x, y: 0.95, z }, 16)
  for (const [x, y, z, s] of [[-9, -0.4, wall + 4.4, 1.5], [-8.8, 1.1, wall + 4.4, 1.1]]) b.box(0xc79a62, s, s, s, { x, y, z, ry: y * 0.3 }).box(0xffbe3d, s * 1.02, s * 1.01, s * 0.24, { x, y, z, ry: y * 0.3 }) // left over from the first game
  return b.mesh(flat())
}

/** The hangar: the chosen plane on a big turntable, and all four in the little windows of their cards. One canvas draws the lot. */
export class Showroom {
  private scene = new Scene()
  private camera = new PerspectiveCamera(30, 1, 1, 240)
  private side = new PerspectiveCamera(9, 1, 5, 260)
  private table = turntable()
  private set = shed()
  private floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.3 }))
  private planes: PlaneModel[] = []
  private looks: string[] = []
  private back = new Color(WALL)
  private plain = new Color(0x5a72c4)
  /** Which way the turntable is facing. */
  angle = 0.7
  constructor() {
    const sun = new DirectionalLight(0xfff0d8, 3.1)
    sun.position.set(-8, 16, 11); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.normalBias = 0.02
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 17, bottom: -17, near: 1, far: 66 })
    const rim = new DirectionalLight(0xffd0a8, 1.1); rim.position.set(7, 4, -6)
    this.floor.receiveShadow = true
    this.scene.add(sun, rim, new HemisphereLight(0xe8ecf8, 0x5a68a0, 1.7), this.table, this.set, this.floor)
  }
  /** Gets the graphics card ready, so that it opens at once. */
  async warm(renderer: WebGLRenderer) { await renderer.compileAsync(this.scene, this.camera) }
  /** Colours and numbers are one for each plane. Only what has changed is made again. */
  dress(colours: number[], numbers: number[]) {
    planeMood(0)
    PLANES.forEach((def, i) => {
      const look = `${colours[i]} ${numbers[i]}`
      if (this.looks[i] === look) return
      this.planes[i]?.root.removeFromParent(); this.planes[i]?.dispose()
      this.looks[i] = look; this.planes[i] = new PlaneModel(def, colours[i], numbers[i]); this.planes[i].root.position.y = MIDDLE; this.scene.add(this.planes[i].root)
    })
  }
  /** Fits the turntable into a box on the page, given in CSS pixels from the top left of the canvas. */
  private aim(w: number, h: number, box: { x: number; y: number; w: number; h: number }, tilt: number) {
    const c = this.camera, scale = Math.min(box.w / (TABLE * 2 + 0.3), box.h / (TABLE * 2 * Math.sin(tilt) + 5.4)), far = h / (2 * HALF * scale)
    c.aspect = w / h; c.position.set(0, Math.sin(tilt) * far + 1.9, Math.cos(tilt) * far); c.lookAt(0, 1.9, 0)
    c.setViewOffset(w, h, w / 2 - box.x - box.w / 2, h / 2 - box.y - box.h / 2, w, h)
  }
  /** Three-quarters on, from above, with room for the name underneath. */
  private profile(w: number, h: number) {
    const c = this.side, wide = Math.max(12.6, 8.6 * w / h), tall = wide * h / w, far = tall / (2 * Math.tan(4.5 * Math.PI / 180)), mid = 1.7 - tall * 0.12
    c.aspect = w / h; c.position.set(0, mid + far * 0.42, far * 0.91); c.lookAt(0, mid, 0); c.updateProjectionMatrix()
  }
  render(renderer: WebGLRenderer, canvas: HTMLCanvasElement, stage: Element, windows: Element[], chosen: number, dt: number) {
    const o = canvas.getBoundingClientRect(), w = o.width, h = o.height, place = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } }
    this.angle += dt * 0.55
    const show = (i: number, big: boolean) => { this.planes.forEach((c, k) => { c.root.visible = k === i; c.root.rotation.y = big ? this.angle : 0.72; c.turn(dt / this.planes.length, 9) }); this.table.rotation.y = this.angle; this.set.visible = this.table.visible = big; this.floor.visible = !big; this.scene.background = big ? this.back : this.plain }
    show(chosen, true); this.aim(w, h, place(stage), 0.36)
    renderer.render(this.scene, this.camera)
    renderer.setScissorTest(true)
    windows.forEach((el, i) => {
      const r = place(el)
      if (r.w < 2 || r.h < 2) return
      show(i, false); this.profile(r.w, r.h)
      renderer.setViewport(r.x, h - r.y - r.h, r.w, r.h); renderer.setScissor(r.x, h - r.y - r.h, r.w, r.h)
      renderer.render(this.scene, this.side)
    })
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h)
  }
}
