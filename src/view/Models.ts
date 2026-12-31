import { BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, SRGBColorSpace, SphereGeometry } from 'three'
import type { Material } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PLANE } from '../game/Plane'
import type { Model, Plane, PlaneDef } from '../game/Plane'
import { BLACK, BODY, CHROME, Kit, pair } from './Kit'
import type { Section, Skin, Slice, V } from './Kit'
import { CREAM, DARK, RED, STEEL, WHITE, YELLOW } from './Scenery'
import { Batch, flat } from './Shapes'
import type { Colour } from './Shapes'

const LEATHER = 0x7d4a2c, SKY = 0xa9d6de, SKIN = 0xf0b48a, ALLOY = 0xa9b1b8, NAVY = 0x27356b
const PAINT: Skin = ['paint', BODY], PALE: Skin = ['trim', CREAM], TIP: Skin = ['trim', YELLOW]
/** The middle of a plane, which it rolls about (m above its wheels). */
export const MIDDLE = 1.4

/** 7 is painted as 07. */
export const digits = (n: number) => String(n).padStart(2, '0')
const numbers = new Map<number, CanvasTexture>() // ponytail: never freed, 100 small pictures at the very most
/** A white roundel with a number on it. */
function roundel(n: number) {
  const known = numbers.get(n)
  if (known) return known
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, map = new CanvasTexture(canvas)
  canvas.width = canvas.height = 256; map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  const draw = () => {
    ctx.clearRect(0, 0, 256, 256); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, 7); ctx.fill()
    ctx.fillStyle = '#161d3d'; ctx.font = 'italic 900 176px Barlow, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(digits(n), 122, 190); map.needsUpdate = true
  }
  draw(); void document.fonts.load('italic 900 176px Barlow').then(draw)
  numbers.set(n, map)
  return map
}

/** A wheel on its side, from `x` outwards. */
const tyre = (k: Kit, x: number, y: number, z: number, r: number, wide: number) => { k.trim.cylinder(BLACK, r, wide, { x: x + wide / 2, y, z, rz: Math.PI / 2 }, 16); k.shine.cylinder(YELLOW, r * 0.45, wide + 0.03, { x: x + wide / 2 + 0.015, y, z, rz: Math.PI / 2 }, 12) }
/** A propeller and its nose, turning about the place it's drawn from. */
function propeller(r: number, colour: Colour, tip: Colour) {
  const k = new Kit()
  for (const s of [-1, 1]) k.soft(k.trim, colour, 0.27, r - 0.32, 0.07, { y: s * (r - 0.32) / 2, ry: s * 0.4 }, 0.03).soft(k.trim, tip, 0.27, 0.34, 0.07, { y: s * (r - 0.16), ry: s * 0.4 }, 0.03)
  k.loft(k.shine, YELLOW, [{ z: -0.12, y: 0, w: 0.32, h: 0.32 }, { z: 0.16, y: 0, w: 0.27, h: 0.27 }, { z: 0.46, y: 0, w: 0.04, h: 0.04 }], false, 16)
  return k
}

/** Something that turns or folds away, about the place it's drawn from. */
interface Part { k: Kit; y: number; z: number; /** How far round the blades reach, for the blur (m). */ r?: number }
interface Parts { body: Kit; crew: Kit; prop?: Part; /** Wheels that fold away in the air. */ gear?: Kit; /** Where the flames come out on the boost. */ pipes: [x: number, y: number, z: number, r: number][] }
const BUILD: Record<Model, () => Parts> = {
  // The little red plane from the first game, with its parcels taken off and its stripes washed.
  airmail() {
    const k = new Kit(), crew = new Kit()
    const body: Slice[] = [{ z: -4.4, y: 1.74, w: 0.13, h: 0.24 }, { z: -3, y: 1.62, w: 0.42, h: 0.5 }, { z: -0.9, y: 1.42, w: 0.9, h: 0.92 }, { z: 1.2, y: 1.34, w: 1, h: 1 }, { z: 2.7, y: 1.3, w: 0.95, h: 0.94 }, { z: 3.6, y: 1.3, w: 0.86, h: 0.85 }]
    const wing: Section[] = [[0.4, 0.98, 1.62, 2.4, 0.34], [3.9, 1.12, 1.25, 1.7, 0.24], [4.9, 1.17, 1, 1.2, 0.17], [5.3, 1.2, 0.62, 0.55, 0.1]], tail: Section[] = [[0.1, 1.78, -2.95, 1.35, 0.2], [1.6, 1.8, -3.2, 1.05, 0.15], [2.1, 1.81, -3.45, 0.6, 0.09]]
    k.loft(k.paint, BODY, body)
    k.loft(k.shine, YELLOW, [{ z: 3.3, y: 1.3, w: 0.9, h: 0.89 }, { z: 3.62, y: 1.3, w: 0.95, h: 0.94 }, { z: 4, y: 1.3, w: 0.8, h: 0.79 }, { z: 4.12, y: 1.3, w: 0.64, h: 0.63 }]).loft(k.trim, BLACK, [{ z: 4.08, y: 1.3, w: 0.5, h: 0.5 }, { z: 4.15, y: 1.3, w: 0.46, h: 0.46 }])
    k.stripe(PALE, body, [-1.4, 3.25], [-0.1, 0.2]) // and round the back, the edge of an airmail envelope
    for (let i = 0; i < 9; i++) k.stripe(['trim', [WHITE, NAVY, WHITE, RED][i % 4]], body, [-3.7 + i * 0.25, -3.45 + i * 0.25], [-0.4, 0.86])
    k.wing(wing, [[PALE, 3], [PAINT, 3.6], [PALE, 4.2], [TIP, 5.3]]).wing(tail, [[PALE, 1.5], [TIP, 2.1]])
    k.plate(k.paint, BODY, 0, 0.17, [[-2.5, 2], [-3.45, 3.3], [-4.25, 3.3], [-4.4, 1.7], [-3.6, 1.7]]).plate(k.trim, CREAM, 0, 0.175, [[-3.45, 3.3], [-3.72, 3.66], [-4.27, 3.66], [-4.25, 3.3]])
    pair(s => { k.rod([s * 0.7, 0.95, 0.9], [s * 1.35, 0.45, 0.8], 0.09, k.shine, STEEL); tyre(k, s * 1.42, 0.42, 0.8, 0.42, 0.28); k.loft(k.paint, BODY, [{ z: 0.1, x: s * 1.42, y: 0.55, w: 0.05, h: 0.08 }, { z: 0.6, x: s * 1.42, y: 0.62, w: 0.24, h: 0.26 }, { z: 1.1, x: s * 1.42, y: 0.6, w: 0.22, h: 0.24 }, { z: 1.36, x: s * 1.42, y: 0.52, w: 0.05, h: 0.08 }], false, 12) })
    k.soft(k.trim, DARK, 0.12, 0.34, 0.34, { y: 1.35, z: -4.1 }, 0.05)
    for (const s of [-1, 1]) k.drum(k.shine, CHROME, 0.1, 0.9, { x: s * 0.72, y: 0.72, z: 2.75 }, 10)
    // The cabin, with somebody from the post office in it.
    k.loft(k.glass, SKY, [{ z: -0.75, y: 2.05, w: 0.5, h: 0.2, p: 2.6 }, { z: -0.1, y: 2.2, w: 0.72, h: 0.7, p: 2.8 }, { z: 0.8, y: 2.2, w: 0.74, h: 0.76, p: 2.8 }, { z: 1.75, y: 2, w: 0.6, h: 0.26, p: 2.4 }])
    k.soft(k.paint, BODY, 0.95, 0.08, 1.05, { y: 2.95, z: 0.32 }, 0.035)
    for (const [z, y, u, v] of [[-0.12, 2.92, -0.62, 2.1], [0.82, 2.92, 1.62, 2.1]]) pair(s => k.rod([s * 0.44, y, z], [s * 0.6, v, u], 0.035, k.shine, CREAM))
    const [x, y, z] = crew.sitter(NAVY, NAVY, { y: 1.62, z: 0.1 }, [[-0.15, 1.95, 0.62], [0.15, 1.95, 0.62]])
    crew.ball(crew.trim, SKIN, 0.2, { x, y, z }).drum(crew.trim, NAVY, 0.22, 0.12, { x, y: y + 0.16, z, rx: Math.PI / 2 }, 14, 0.25).soft(crew.trim, BLACK, 0.3, 0.03, 0.18, { x, y: y + 0.11, z: z + 0.22 }, 0.01)
    k.onWing(wing, 2, 0.38, 0.72).onWing(wing, -2, 0.38, 0.72).onSides(body, 0.2, 1.36, 0.42)
    return { body: k, crew, prop: { k: propeller(1.34, CREAM, RED), y: 1.3, z: 4.2, r: 1.34 }, pipes: [[-0.72, 0.72, 2.28, 0.13], [0.72, 0.72, 2.28, 0.13]] }
  },
  // Two wings, one scarf.
  twice() {
    const k = new Kit(), crew = new Kit()
    const body: Slice[] = [{ z: -3.9, y: 1.7, w: 0.08, h: 0.3 }, { z: -2.4, y: 1.6, w: 0.36, h: 0.5 }, { z: -0.8, y: 1.5, w: 0.6, h: 0.68 }, { z: 1, y: 1.46, w: 0.68, h: 0.72 }, { z: 2.5, y: 1.46, w: 0.72, h: 0.72 }]
    const low: Section[] = [[0.3, 1, 1.15, 1.5, 0.2], [3.9, 1.18, 1.05, 1.45, 0.18], [4.45, 1.21, 0.75, 0.8, 0.1]], high: Section[] = [[0, 3, 1.75, 1.6, 0.22], [4.2, 3.12, 1.7, 1.6, 0.2], [4.75, 3.14, 1.45, 1.1, 0.14], [4.95, 3.15, 1.15, 0.5, 0.08]], tail: Section[] = [[0.05, 1.86, -2.55, 1.25, 0.14], [1.4, 1.86, -2.8, 1, 0.12], [1.8, 1.86, -3.05, 0.55, 0.08]]
    k.loft(k.paint, BODY, body).stripe(PALE, body, [-3.3, 2.3], [-0.12, 0.16])
    // A round engine, with its cylinders out in the wind.
    k.drum(k.shine, STEEL, 0.62, 0.5, { y: 1.46, z: 2.72 }).drum(k.shine, ALLOY, 0.3, 0.3, { y: 1.46, z: 3.05 }, 14, 0.2)
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.sin(a), y = Math.cos(a); k.soft(k.shine, DARK, 0.26, 0.42, 0.3, { x: x * 0.72, y: 1.46 + y * 0.72, z: 2.74, rz: -a }, 0.05).soft(k.shine, CHROME, 0.2, 0.1, 0.24, { x: x * 0.95, y: 1.46 + y * 0.95, z: 2.74, rz: -a }, 0.03) }
    k.wing(low, [[PALE, 2.9], [PAINT, 3.5], [PALE, 4.45]]).wing(high, [[PAINT, 3.3], [PALE, 3.9], [PAINT, 4.95]]).wing(tail, [[PALE, 1.8]])
    k.plate(k.paint, BODY, 0, 0.13, [[-2.6, 2], [-3.1, 2.95], [-3.7, 3.05], [-4.15, 2.7], [-4.15, 1.75], [-3.7, 1.6]])
    pair(s => {
      for (const z of [0.85, -0.05]) k.rod([s * 3.2, 1.2, z], [s * 3.2, 3.02, z + 0.62], 0.055, k.trim, CREAM)
      k.rod([s * 0.5, 2.05, 1.1], [s * 0.72, 2.96, 1.5], 0.045, k.trim, CREAM).rod([s * 0.5, 2.05, 0.55], [s * 0.72, 2.96, 0.5], 0.045, k.trim, CREAM)
      k.rod([s * 0.75, 2.95, 1.1], [s * 3.15, 1.22, 0.4], 0.014).rod([s * 0.6, 1.12, 0.4], [s * 3.15, 3, 1.05], 0.014) // the wires
      k.rod([s * 0.4, 0.9, 1.2], [s * 0.95, 0.42, 1.25], 0.06, k.trim, CREAM).rod([s * 0.4, 0.9, 0.5], [s * 0.95, 0.42, 1.25], 0.05, k.trim, CREAM); tyre(k, s * 1.05, 0.44, 1.25, 0.44, 0.2)
    })
    k.rod([-1, 0.44, 1.25], [1, 0.44, 1.25], 0.045, k.shine, STEEL).rod([0, 1.25, -3.3], [0, 0.95, -3.7], 0.05, k.shine, STEEL)
    k.pipe(k.shine, ALLOY, [[0.62, 1.02, 2.5], [0.74, 0.92, 1.9], [0.74, 0.92, 1.1]], 0.085).pipe(k.shine, ALLOY, [[-0.62, 1.02, 2.5], [-0.74, 0.92, 1.9], [-0.74, 0.92, 1.1]], 0.085)
    // An open cockpit, just behind the top wing.
    k.ring(k.trim, LEATHER, 0.44, 0.075, { y: 2.16, z: -0.75, rx: Math.PI / 2 - 0.03 }).drum(k.trim, BLACK, 0.42, 0.04, { y: 2.14, z: -0.75, rx: Math.PI / 2 - 0.03 }, 20)
    k.loft(k.glass, SKY, [{ z: -0.28, y: 2.36, w: 0.34, h: 0.26 }, { z: -0.1, y: 2.24, w: 0.26, h: 0.14 }, { z: 0.06, y: 2.14, w: 0.08, h: 0.03 }])
    const [x, y, z] = crew.sitter(LEATHER, 0x9a6038, { y: 1.72, z: -0.85 }, [[-0.1, 2.02, -0.5], [0.1, 2.02, -0.5]])
    crew.ball(crew.trim, SKIN, 0.21, { x, y, z }).ball(crew.trim, LEATHER, 0.235, { x, y: y + 0.03, z: z - 0.035 })
    pair(s => crew.drum(crew.shine, CHROME, 0.085, 0.07, { x: x + s * 0.09, y: y + 0.07, z: z + 0.21 }, 12).drum(crew.shine, 0x33475c, 0.062, 0.08, { x: x + s * 0.09, y: y + 0.07, z: z + 0.212 }, 12))
    crew.ring(crew.trim, RED, 0.17, 0.075, { x, y: y - 0.2, z, rx: Math.PI / 2 }, 14)
    for (let i = 0; i < 5; i++) crew.soft(crew.trim, i % 2 ? WHITE : RED, 0.26, 0.05, 0.36, { x: x + Math.sin(i * 1.3) * 0.07 + 0.08, y: y - 0.14 + Math.sin(i * 1.5) * 0.07, z: z - 0.32 - i * 0.33, rx: Math.cos(i * 1.5) * 0.25 }, 0.02) // the scarf
    k.onWing(high, 2.2, 0.95, 0.66).onWing(high, -2.2, 0.95, 0.66).onSides(body, 0.4, 1.46, 0.4)
    return { body: k, crew, prop: { k: propeller(1.3, 0x8a5a34, YELLOW), y: 1.46, z: 3.25, r: 1.3 }, pipes: [[-0.74, 0.92, 1.05, 0.12], [0.74, 0.92, 1.05, 0.12]] }
  },
  // Mostly engine.
  noise() {
    const k = new Kit(), crew = new Kit(), gear = new Kit()
    const body: Slice[] = [{ z: -4, y: 1.5, w: 0.72, h: 0.66 }, { z: -1.5, y: 1.52, w: 0.95, h: 0.74, p: 2.5 }, { z: 0.6, y: 1.52, w: 0.86, h: 0.74, p: 2.4 }, { z: 2.4, y: 1.5, w: 0.58, h: 0.62 }, { z: 4.4, y: 1.4, w: 0.27, h: 0.28 }, { z: 5.1, y: 1.36, w: 0.12, h: 0.12 }]
    const wing: Section[] = [[0.5, 1.42, 1.9, 5, 0.32], [1.4, 1.41, 0.35, 3.75, 0.27], [3.8, 1.38, -2, 1.75, 0.15], [4.3, 1.37, -2.75, 0.8, 0.08]], tail: Section[] = [[0.6, 1.4, -3.4, 1.5, 0.15], [1.9, 1.4, -4.3, 0.85, 0.1], [2.1, 1.4, -4.6, 0.45, 0.06]]
    k.loft(k.paint, BODY, body).loft(k.shine, YELLOW, [{ z: 4.85, y: 1.37, w: 0.175, h: 0.18 }, { z: 5.3, y: 1.35, w: 0.09, h: 0.09 }, { z: 5.65, y: 1.34, w: 0.02, h: 0.02 }]).stripe(['trim', WHITE], body, [-3.6, 4.2], [0.02, 0.3])
    k.wing(wing, [[PAINT, 2.7], [['trim', WHITE], 3.2], [PAINT, 3.7], [TIP, 4.3]]).wing(tail, [[PAINT, 1.6], [TIP, 2.1]])
    pair(s => {
      k.loft(k.paint, BODY, [{ z: -1.6, x: s * 0.82, y: 1.5, w: 0.36, h: 0.46, p: 3.5 }, { z: 0.4, x: s * 0.92, y: 1.5, w: 0.36, h: 0.48, p: 4 }, { z: 1.3, x: s * 0.92, y: 1.5, w: 0.34, h: 0.46, p: 4 }], false, 20).soft(k.trim, BLACK, 0.52, 0.76, 0.05, { x: s * 0.92, y: 1.5, z: 1.3 }, 0.02)
      const fin: [number, number][] = [[-2.3, 0], [-3.55, 1.7], [-4.35, 1.7], [-4.2, 0]], lean = (z: number, h: number): V => [s * (0.66 + h * 0.3), 1.98 + h, z] // two of them, leaning out
      const [a, b, c, d] = fin.map(([z, h]) => lean(z, h)), at = (p: V, o: number): V => [p[0] + o, p[1], p[2]], g: number[] = []
      for (const [p, q, r] of [[a, b, c], [a, c, d]]) g.push(...at(p, 0.06), ...at(r, 0.06), ...at(q, 0.06), ...at(p, -0.06), ...at(q, -0.06), ...at(r, -0.06))
      for (const [p, q] of [[a, b], [b, c], [c, d]]) g.push(...at(p, 0.06), ...at(q, 0.06), ...at(q, -0.06), ...at(p, 0.06), ...at(q, -0.06), ...at(p, -0.06))
      const f = new BufferGeometry(); f.setAttribute('position', new BufferAttribute(new Float32Array(g), 3)); k.paint.add(f, BODY)
      const t = lean(-3.95, 1.7); k.soft(k.trim, YELLOW, 0.17, 0.2, 0.86, { x: t[0], y: t[1], z: t[2], rz: -s * 0.29 }, 0.04)
      k.drum(k.trim, WHITE, 0.1, 1.5, { x: s * 4.32, y: 1.37, z: -2.9 }, 10).drum(k.trim, RED, 0.1, 0.4, { x: s * 4.32, y: 1.37, z: -1.95 }, 10, 0.02) // fireworks, one hopes
      gear.rod([s * 1.1, 1.3, -1.2], [s * 1.25, 0.4, -1.2], 0.07); tyre(gear, s * 1.36, 0.36, -1.2, 0.36, 0.2)
    })
    gear.rod([0, 1.1, 2.6], [0, 0.32, 2.7], 0.06); tyre(gear, 0, 0.3, 2.7, 0.3, 0.18)
    // Its engine, which is the noise.
    k.drum(k.shine, STEEL, 0.72, 0.5, { y: 1.5, z: -4.2, ry: Math.PI }, 24, 0.66).drum(k.trim, BLACK, 0.56, 0.05, { y: 1.5, z: -4.45 }, 24)
    k.ring(k.trim, YELLOW, 0.71, 0.05, { y: 1.5, z: -4.05 }, 28)
    k.loft(k.glass, SKY, [{ z: -0.2, y: 2.1, w: 0.2, h: 0.1 }, { z: 0.7, y: 2.12, w: 0.44, h: 0.46 }, { z: 1.5, y: 2.05, w: 0.44, h: 0.45 }, { z: 2.7, y: 1.92, w: 0.16, h: 0.12 }])
    const [x, y, z] = crew.sitter(0x4d5a45, 0x6a7860, { y: 1.42, z: 0.85 }, [[-0.12, 1.72, 1.3], [0.12, 1.72, 1.3]])
    crew.ball(crew.shine, WHITE, 0.21, { x, y: y - 0.03, z }).soft(crew.shine, RED, 0.08, 0.03, 0.36, { x, y: y + 0.165, z: z - 0.02 }, 0.01)
    crew.shine.add(new SphereGeometry(0.22, 18, 6, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.36, Math.PI * 0.24), 0x1b2a38, { x, y: y - 0.03, z })
    k.onWing(wing, 1.95, -1.65, 0.62).onWing(wing, -1.95, -1.65, 0.62).onSides(body, 3, 1.44, 0.3)
    return { body: k, crew, gear, pipes: [[0, 1.5, -4.42, 0.46]] }
  },
  // Please return to your seat. All thirty-four of them.
  seat() {
    const k = new Kit(), crew = new Kit(), gear = new Kit()
    const body: Slice[] = [{ z: -5.7, y: 2.5, w: 0.14, h: 0.18 }, { z: -4.2, y: 2.2, w: 0.72, h: 0.72 }, { z: -2.2, y: 1.95, w: 1.22, h: 1.22 }, { z: 3, y: 1.9, w: 1.26, h: 1.26 }, { z: 4.4, y: 1.82, w: 1.02, h: 1.02 }, { z: 5.2, y: 1.72, w: 0.6, h: 0.62 }, { z: 5.55, y: 1.66, w: 0.12, h: 0.14 }]
    const wing: Section[] = [[0.8, 1.3, 2.2, 2.9, 0.4], [2.6, 1.42, 1.2, 2, 0.3], [5.8, 1.68, -0.5, 1.1, 0.17], [6.2, 1.72, -0.85, 0.6, 0.1]], tail: Section[] = [[0.1, 2.5, -4, 1.5, 0.2], [2.2, 2.62, -5, 0.8, 0.13], [2.45, 2.64, -5.25, 0.45, 0.07]]
    k.loft(k.trim, WHITE, body, false, 28).stripe(PAINT, body, [-5.2, 5.1], [-0.72, 0.02], 0.02).stripe(['trim', YELLOW], body, [-5, 5], [0.05, 0.13], 0.018)
    for (let i = 0; i < 12; i++) k.stripe(['shine', 0x33475c], body, [-3 + i * 0.52, -2.72 + i * 0.52], [0.26, 0.5], 0.02)
    k.loft(k.paint, BODY, [{ z: -5.72, y: 2.51, w: 0.16, h: 0.2 }, { z: -4.6, y: 2.29, w: 0.62, h: 0.62 }, { z: -3.5, y: 2.09, w: 0.97, h: 0.97 }]) // its tail is dipped in paint
    k.wing(wing, [[['trim', WHITE], 3.9], [PAINT, 5.3], [TIP, 6.2]]).wing(tail, [[['trim', WHITE], 1.7], [TIP, 2.45]])
    k.plate(k.paint, BODY, 0, 0.2, [[-3.2, 2.9], [-4.7, 4.7], [-5.75, 4.7], [-5.55, 2.6]]).plate(k.trim, YELLOW, 0, 0.21, [[-4.7, 4.7], [-4.92, 4.98], [-5.78, 4.98], [-5.75, 4.7]])
    pair(s => {
      k.plate(k.trim, YELLOW, s * 6.18, 0.1, [[-0.95, 1.7], [-1.35, 2.35], [-1.7, 2.35], [-1.5, 1.7]])
      k.loft(k.paint, BODY, [{ z: 0, x: s * 2.75, y: 0.98, w: 0.34, h: 0.34 }, { z: 0.9, x: s * 2.75, y: 0.98, w: 0.55, h: 0.55 }, { z: 2, x: s * 2.75, y: 0.98, w: 0.58, h: 0.58 }], false, 20).loft(k.shine, CHROME, [{ z: 1.96, x: s * 2.75, y: 0.98, w: 0.585, h: 0.585 }, { z: 2.12, x: s * 2.75, y: 0.98, w: 0.6, h: 0.6 }, { z: 2.26, x: s * 2.75, y: 0.98, w: 0.52, h: 0.52 }], false, 20)
      k.drum(k.trim, BLACK, 0.46, 0.04, { x: s * 2.75, y: 0.98, z: 2.26 }, 20).drum(k.shine, YELLOW, 0.13, 0.2, { x: s * 2.75, y: 0.98, z: 2.32 }, 12, 0.02).drum(k.trim, BLACK, 0.28, 0.06, { x: s * 2.75, y: 0.98, z: -0.01 }, 16)
      gear.rod([s * 1.1, 1.3, -0.4], [s * 1.2, 0.4, -0.4], 0.09); tyre(gear, s * 1.32, 0.4, -0.4, 0.4, 0.26); tyre(gear, s * 1, 0.4, -0.4, 0.4, 0.26)
    })
    gear.rod([0, 0.9, 3.9], [0, 0.34, 4], 0.07); tyre(gear, 0.14, 0.32, 4, 0.32, 0.18); tyre(gear, -0.14, 0.32, 4, 0.32, 0.18)
    for (const [from, to] of [[4.46, 4.7], [4.74, 4.94]]) k.stripe(['shine', 0x1f2d3c], body, [from, to], [0.34, 0.8], 0.025)
    k.onWing(wing, 3.05, -0.05, 0.6).onWing(wing, -3.05, -0.05, 0.6).badge((u, v) => [0.13, 3.95 + v * 0.5, -5.02 - u * 0.5]).badge((u, v) => [-0.13, 3.95 + v * 0.5, -5.02 + u * 0.5])
    return { body: k, crew, gear, pipes: [[-2.75, 0.98, -0.03, 0.27], [2.75, 0.98, -0.03, 0.27]] }
  },
}

function flames(pipes: Parts['pipes']) { const b = new Batch(); for (const [x, y, z, r] of pipes) b.cone(0xfff6cf, r, r * 8, { x, y, z, rx: -Math.PI / 2 }, 9).cone(0xffa52e, r * 1.5, r * 5.4, { x, y, z, rx: -Math.PI / 2 }, 9); return b.geometry() }

type Lot = Record<'paint' | 'trim' | 'shine' | 'glass' | 'lamp', BufferGeometry | undefined>
interface Built { body: Lot; crew: Lot; gear?: Lot; prop?: { lot: Lot; y: number; z: number; r: number }; badges: BufferGeometry; flames: BufferGeometry; pipes: Parts['pipes'] }
/** The shapes of a plane's body, crew, wheels and propeller, as they're drawn. Also for the tests. */
export function shapes(id: Model) {
  const { body, crew, gear, prop, pipes } = BUILD[id]()
  const lot = ({ paint, trim, shine, glass, lamp }: Kit) => Object.fromEntries(Object.entries({ paint, trim, shine, glass, lamp }).map(([name, b]) => { const g = b.geometry(); return [name, g.attributes.position.count ? toCreasedNormals(g, 0.62) : undefined] })) as Lot
  return { pipes, badges: body.badges, body: lot(body), crew: lot(crew), gear: gear && lot(gear), prop: prop && { lot: lot(prop.k), y: prop.y, z: prop.z, r: prop.r ?? 1 } }
}
const built = new Map<Model, Built>() // each plane is only made once; its colour and number are added when it's drawn
function build(id: Model): Built {
  let c = built.get(id)
  if (!c) {
    const { badges: { p, uv }, ...rest } = shapes(id), badges = new BufferGeometry()
    badges.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); badges.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); badges.computeVertexNormals()
    built.set(id, c = { ...rest, badges, flames: flames(rest.pipes) })
  }
  return c
}

const trim = flat(), shine = new MeshPhongMaterial({ vertexColors: true, specular: 0x8a8a8a, shininess: 70 }), glass = new MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 110, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide })
const lamp = new MeshBasicMaterial({ vertexColors: true }), fire = new MeshBasicMaterial({ vertexColors: true }), lift = new Color(0xffffff)
/** Planes are lifted and warmed at night, so that they still stand out. Goes for every plane made after it. */
export const planeMood = (glow: number) => { lift.setRGB(1 + glow * 1.6, 1 + glow * 1.2, 1 + glow * 0.75); for (const m of [trim, shine, glass]) m.color.copy(lift) }

/** A racing plane. It banks about its middle, folds its wheels away, and spits flame on the boost. */
export class PlaneModel {
  readonly root = new Group()
  /** Where its engines are, for the smoke. */
  readonly pipes: Parts['pipes']
  private all = new Group()
  private crew = new Group()
  private gear?: Group
  private prop?: Group
  private blur?: Mesh
  private flames: Mesh
  private own: Material[]
  private spin = 0
  constructor(def: PlaneDef, colour: number, number: number) {
    const c = build(def.id), paint = new MeshPhongMaterial({ vertexColors: true, color: new Color(colour).multiply(lift), specular: 0x6a6a6a, shininess: 55 }), badge = new MeshLambertMaterial({ map: roundel(number), alphaTest: 0.5, color: lift }), skins = { paint, trim, shine, glass, lamp }
    this.own = [paint, badge]; this.pipes = c.pipes
    const add = (g: BufferGeometry, m: Material, to = this.all, cast = true) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = cast; to.add(o); return o }
    const lot = (l: Lot, to: Group) => { for (const [name, g] of Object.entries(l) as [keyof Lot, BufferGeometry | undefined][]) if (g) add(g, skins[name], to, name !== 'glass' && name !== 'lamp') }
    this.root.rotation.order = 'YXZ'; this.root.position.y = MIDDLE; this.all.position.y = -MIDDLE; this.root.add(this.all); this.all.add(this.crew)
    lot(c.body, this.all); lot(c.crew, this.crew)
    if (c.gear) { lot(c.gear, this.gear = new Group()); this.all.add(this.gear) }
    if (c.prop) {
      lot(c.prop.lot, this.prop = new Group()); this.prop.position.set(0, c.prop.y, c.prop.z); this.all.add(this.prop)
      const haze = new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.2, depthWrite: false }); this.own.push(haze)
      this.blur = add(disc(c.prop.r), haze, this.all, false); this.blur.position.copy(this.prop.position)
    }
    add(c.badges, badge, this.all, false).receiveShadow = true
    this.flames = add(c.flames, fire, this.all, false); this.flames.visible = false
  }
  update(p: Plane, dt: number, t = 1) {
    const at = p.between(t)
    this.root.position.set(at.x, at.y + MIDDLE, at.z); this.root.rotation.set(-at.pitch, at.yaw, at.roll)
    this.crew.rotation.z = p.grounded ? 0 : p.steer * 0.05
    if (this.gear) { const up = Math.min(1, Math.max(0, at.y - 1.5) / 3); this.gear.visible = up < 1; this.gear.position.y = up * 0.9 }
    this.flames.visible = p.boosting; if (p.boosting) this.flames.scale.setZ(1 + 0.3 * Math.random())
    this.turn(dt, 9 + 30 * Math.max(p.throttle, p.v / PLANE.top * 0.6))
  }
  turn(dt: number, speed: number) {
    if (this.prop) this.prop.rotation.z = this.spin += dt * speed
    if (this.blur) (this.blur.material as MeshBasicMaterial).opacity = 0.06 + Math.min(1, speed / 40) * 0.2
  }
  dispose() { for (const m of this.own) m.dispose() } // the shapes are shared, and stay
}
const discs = new Map<number, BufferGeometry>()
/** The blur of a propeller. */
const disc = (r: number) => { let g = discs.get(r); if (!g) discs.set(r, g = new CylinderGeometry(r, r, 0.03, 24).rotateX(Math.PI / 2)); return g }
