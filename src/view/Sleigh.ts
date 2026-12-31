import { ExtrudeGeometry, Shape, Vector2 } from 'three'
import { CREAM, DARK, RED, WHITE, YELLOW } from './Scenery'
import { Batch, shade } from './Shapes'
import type { Colour, Place } from './Shapes'

// Father Christmas, on loan from the first game.
type XZ = [number, number]
type XYZ = [number, number, number]
/** A stick from one place to another. */
const rod = (b: Batch, colour: Colour, r: number, [x, y, z]: XYZ, [u, v, w]: XYZ, end = r, sides = 7) => { const l = Math.hypot(u - x, v - y, w - z); return b.cylinder(colour, r, l, { x, y, z, rx: Math.acos((v - y) / l), ry: Math.atan2(u - x, w - z) }, sides, end) }
/** Sticks end to end. */
const bent = (b: Batch, colour: Colour, r: number, points: XYZ[], sides?: number) => { for (let i = 1; i < points.length; i++) { rod(b, colour, r, points[i - 1], points[i], r, sides); b.blob(colour, r, { x: points[i][0], y: points[i][1], z: points[i][2] }, 1) } }
/** A board of any outline, standing along z, its corners given as [along, up]. */
const board = (b: Batch, colour: Colour, corners: XZ[], thick: number, x: number) => b.add(new ExtrudeGeometry(new Shape(corners.map(([z, y]) => new Vector2(z, y))), { depth: thick, bevelEnabled: false }), colour, { x: x + thick / 2, ry: -Math.PI / 2 })

const FUR = 0xfaf8f2, SKIN = 0xf0b98e, GOLD = 0xf5bd3a, STRAP = 0x7c2f24
/** A reindeer at full gallop. leap: which way round its legs are. */
function reindeer(b: Batch, x: number, y: number, z: number, leap: boolean, red: boolean) {
  const coat = leap ? 0x9a6a44 : 0x8a5c3a, dark = shade(coat, 0.72), at = (u: number, v: number, w: number): XYZ => [x + u, y + v, z + w], blob = (c: Colour, r: number, u: number, v: number, w: number, more: Place = {}) => b.blob(c, r, { ...more, x: x + u, y: y + v, z: z + w })
  blob(coat, 0.45, 0, 0, 0, { sz: 1.95, sy: 1.04 }); blob(dark, 0.4, 0, -0.1, 0, { sz: 1.8 }); blob(coat, 0.44, 0, 0.04, -0.5, { sy: 1.05 }); blob(coat, 0.42, 0, 0.06, 0.5, { sy: 1.1 })
  blob(FUR, 0.17, 0, 0.18, -0.98, { sy: 1.3 }); blob(FUR, 0.3, 0, 0.02, 0.78, { sy: 1.25 }) // tail and chest
  rod(b, coat, 0.29, at(0, 0.1, 0.62), at(0, 0.78, 1.1), 0.2, 9); blob(FUR, 0.2, 0, 0.36, 0.98, { sy: 1.4 })
  blob(coat, 0.27, 0, 0.92, 1.2, { sz: 1.3 }); blob(shade(coat, 1.35), 0.18, 0, 0.84, 1.5, { sz: 1.3 }); blob(red ? 0xff2a1c : DARK, red ? 0.17 : 0.09, 0, 0.88, 1.74)
  for (const s of [-1, 1]) {
    blob(DARK, 0.05, s * 0.2, 1.0, 1.36); b.cone(coat, 0.11, 0.34, { x: x + s * 0.22, y: y + 1.02, z: z + 1.06, rz: s * -1.15, rx: -0.2 }, 5)
    bent(b, 0xe9d8b4, 0.055, [at(s * 0.12, 1.1, 1.08), at(s * 0.32, 1.4, 0.86), at(s * 0.56, 1.72, 0.88), at(s * 0.52, 2.06, 1.1)], 5)
    for (const [p, q] of [[[0.2, 1.24, 0.98], [0.26, 1.46, 1.34]], [[0.36, 1.46, 0.86], [0.42, 1.7, 0.52]], [[0.56, 1.72, 0.88], [0.86, 1.94, 0.76]], [[0.5, 1.64, 0.88], [0.38, 1.94, 0.94]]]) rod(b, 0xe9d8b4, 0.05, at(s * p[0], p[1], p[2]), at(s * q[0], q[1], q[2]), 0.02, 5)
    const near = (s > 0) === leap
    for (const [hip, knee, hoof] of [[[0.5, -0.12], near ? [1.02, -0.42] : [0.8, -0.62], near ? [1.4, -0.86] : [0.66, -1.12]], [[-0.55, -0.1], near ? [-0.7, -0.62] : [-0.94, -0.46], near ? [-0.92, -1.12] : [-1.4, -0.82]]]) {
      rod(b, coat, 0.15, at(s * 0.22, hip[1], hip[0]), at(s * 0.25, knee[1], knee[0]), 0.09, 6); rod(b, dark, 0.09, at(s * 0.25, knee[1], knee[0]), at(s * 0.25, hoof[1], hoof[0]), 0.07, 6); b.box(DARK, 0.17, 0.14, 0.2, { x: x + s * 0.25, y: y + hoof[1] - 0.1, z: z + hoof[0] + 0.03 })
    }
  }
  // Harness: a blanket with gold edges, a strap, and bells.
  const hoop = (c: Colour, r: number, l: number, w: number) => b.cylinder(c, r, l, { x, y: y + 0.02, z: z + w, rx: Math.PI / 2, sz: 1.06 }, 12)
  hoop(RED, 0.475, 0.62, -0.42); hoop(GOLD, 0.49, 0.08, -0.46); hoop(GOLD, 0.49, 0.08, 0.16); hoop(STRAP, 0.465, 0.12, 0.44); b.cylinder(STRAP, 0.3, 0.1, { x, y: y + 0.42, z: z + 0.82, rx: 0.62 }, 10)
  for (let i = -2; i <= 2; i++) blob(GOLD, 0.075, Math.sin(i * 0.6) * 0.34, 0.3 - Math.abs(i) * 0.05, 1.02 - Math.abs(i) * 0.05, {})
}
/** Father Christmas, sitting down with the reins in his hands. */
function santa(b: Batch, z: number) {
  const blob = (c: Colour, r: number, x: number, y: number, w: number, more: Place = {}) => b.blob(c, r, { ...more, x, y, z: z + w }, r > 0.3 ? 2 : 1)
  blob(RED, 0.98, 0, 1.95, 0, { sy: 0.98, sz: 0.95 }); blob(RED, 0.8, 0, 2.5, -0.06, { sy: 0.7, sx: 1.12 }) // belly and shoulders
  b.cylinder(DARK, 0.99, 0.24, { y: 1.72, z }, 16); b.box(GOLD, 0.44, 0.36, 0.1, { y: 1.66, z: z + 0.96 }).box(DARK, 0.24, 0.18, 0.12, { y: 1.75, z: z + 0.97 })
  b.box(FUR, 0.26, 0.9, 0.16, { y: 1.96, z: z + 0.82, rx: -0.32 }); b.cylinder(FUR, 1.02, 0.2, { y: 1.28, z }, 16)
  for (const s of [-1, 1]) { // arms, cuffs and mittens; legs and boots
    rod(b, RED, 0.36, [s * 0.78, 2.52, z], [s * 0.98, 2.1, z + 0.62], 0.3, 9); b.blob(RED, 0.31, { x: s * 0.98, y: 2.1, z: z + 0.62 }); rod(b, RED, 0.3, [s * 0.98, 2.1, z + 0.62], [s * 0.6, 2.12, z + 1.22], 0.25, 9)
    rod(b, FUR, 0.33, [s * 0.68, 2.12, z + 1.1], [s * 0.57, 2.12, z + 1.27], 0.33, 9); blob(0x2f7d4a, 0.23, s * 0.5, 2.12, 1.42); blob(0x2f7d4a, 0.1, s * 0.36, 2.28, 1.4)
    rod(b, RED, 0.36, [s * 0.4, 1.42, z + 0.6], [s * 0.45, 1.3, z + 1.5], 0.32, 9); b.cylinder(FUR, 0.36, 0.16, { x: s * 0.45, y: 1.28, z: z + 1.42, rx: Math.PI / 2 }, 9).box(DARK, 0.4, 0.7, 0.42, { x: s * 0.45, y: 0.86, z: z + 1.72 }).box(DARK, 0.42, 0.28, 0.7, { x: s * 0.45, y: 0.72, z: z + 1.88 })
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; blob(FUR, 0.2, Math.sin(a) * 0.56, 2.82, Math.cos(a) * 0.5 - 0.02) } // collar
  // Head: rosy cheeks, spectacles, and a great deal of beard.
  blob(SKIN, 0.48, 0, 3.22, 0.06); blob(0xe88f74, 0.13, 0, 3.2, 0.56); for (const s of [-1, 1]) { blob(0xe88f74, 0.15, s * 0.27, 3.13, 0.4); blob(DARK, 0.055, s * 0.17, 3.32, 0.5); b.box(FUR, 0.2, 0.07, 0.1, { x: s * 0.18, y: 3.4, z: z + 0.5, rz: s * -0.25 }); blob(SKIN, 0.12, s * 0.48, 3.2, 0.04); b.cylinder(GOLD, 0.13, 0.03, { x: s * 0.17, y: 3.3, z: z + 0.54, rx: Math.PI / 2 }, 10).cylinder(0xbfe3ea, 0.105, 0.04, { x: s * 0.17, y: 3.3, z: z + 0.54, rx: Math.PI / 2 }, 10) }
  for (const [x, y, w, r] of [[0, 2.98, 0.52, 0.3], [-0.26, 2.98, 0.4, 0.26], [0.26, 2.98, 0.4, 0.26], [-0.42, 3.08, 0.18, 0.2], [0.42, 3.08, 0.18, 0.2], [-0.15, 2.72, 0.66, 0.28], [0.17, 2.72, 0.66, 0.28], [0, 2.48, 0.78, 0.24], [0, 2.28, 0.86, 0.15]]) blob(FUR, r, x, y, w)
  for (const s of [-1, 1]) blob(0xffffff, 0.15, s * 0.14, 3.08, 0.6, { sx: 1.5, sy: 0.7, rz: s * -0.3 })
  // Hat: a fur brim, a cone that flops over behind, and a bobble.
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; blob(FUR, 0.17, Math.sin(a) * 0.45, 3.52, Math.cos(a) * 0.45) }
  rod(b, RED, 0.46, [0, 3.5, z], [0.04, 3.98, z - 0.16], 0.34, 12); rod(b, RED, 0.34, [0.04, 3.98, z - 0.16], [0.2, 4.22, z - 0.56], 0.2, 12); rod(b, shade(RED, 0.88), 0.2, [0.2, 4.22, z - 0.56], [0.42, 4.02, z - 0.98], 0.08, 10); blob(FUR, 0.21, 0.46, 3.92, -1.06)
}
/** Father Christmas on his rounds: a sleigh full of presents, and nine reindeer, the first with a red nose. */
export function sleigh() {
  const b = new Batch(), k = 1.7, CRIMSON = 0xc62f2a, deep = shade(CRIMSON, 0.74)
  b.offset = { sx: k, sy: k, sz: k, z: -9 }
  // Two sides that curl up at both ends, edged in gold, with a floor, a back and a dashboard between them.
  const side: XZ[] = [[-2.5, 3.1], [-2.86, 2.9], [-2.9, 2.5], [-2.5, 1.3], [-2, 0.62], [1.7, 0.56], [2.35, 0.9], [2.75, 1.6], [2.8, 2.1], [2.5, 2.4], [2.18, 2.3], [2.2, 2.02], [2.42, 1.98], [2.3, 1.62], [1.8, 1.42], [0.9, 1.4], [-0.2, 1.62], [-1.2, 2.1], [-2, 2.9]]
  for (const s of [-1, 1]) {
    board(b, CRIMSON, side, 0.16, s * 1.42)
    for (let i = 7; i < side.length; i++) { const p = side[i], q = side[(i + 1) % side.length]; rod(b, GOLD, 0.075, [s * 1.42, p[1], p[0]], [s * 1.42, q[1], q[0]], 0.075, 6); b.blob(GOLD, 0.085, { x: s * 1.42, y: p[1], z: p[0] }) }
    b.blob(GOLD, 0.17, { x: s * 1.42, y: 3.1, z: -2.5 }).blob(GOLD, 0.15, { x: s * 1.42, y: 1.98, z: 2.42 })
    for (const [z, y, r] of [[-1.6, 1.45, 0.24], [-0.7, 1.15, 0.2], [0.2, 1.02, 0.2], [1.1, 0.98, 0.18]]) b.cylinder(GOLD, r, 0.06, { x: s * 1.5 + (s > 0 ? 0 : -0.06), y, z, rz: -Math.PI / 2 }, 6).cylinder(CREAM, r * 0.5, 0.08, { x: s * 1.5 + (s > 0 ? 0 : -0.08), y, z, rz: -Math.PI / 2 }, 6) // rosettes
    bent(b, GOLD, 0.09, [[s * 1.2, -0.2, -3], [s * 1.2, -0.26, -1], [s * 1.2, -0.26, 1.8], [s * 1.2, -0.1, 2.7], [s * 1.2, 0.34, 3.3], [s * 1.2, 0.86, 3.44], [s * 1.2, 1.18, 3.18], [s * 1.2, 1.06, 2.9]])
    for (const z of [-1.9, 0, 1.6]) { rod(b, GOLD, 0.07, [s * 1.2, -0.24, z - 0.3], [s * 1.25, 0.62, z]); rod(b, GOLD, 0.07, [s * 1.2, -0.24, z + 0.3], [s * 1.25, 0.62, z]) }
    b.box(DARK, 0.34, 0.08, 0.34, { x: s * 1.42, y: 2.46, z: 2.5 }).box(0xffe28a, 0.26, 0.36, 0.26, { x: s * 1.42, y: 2.54, z: 2.5 }).cone(GOLD, 0.26, 0.24, { x: s * 1.42, y: 2.9, z: 2.5, ry: Math.PI / 4 }, 4) // lanterns
  }
  b.box(deep, 2.7, 0.14, 4.4, { y: 0.56, z: -0.2 }).box(CRIMSON, 2.7, 1.5, 0.14, { y: 0.9, z: 2.36, rx: 0.42 }).box(GOLD, 2.76, 0.12, 0.2, { y: 2.26, z: 2.7 }).box(CRIMSON, 2.7, 2.1, 0.16, { y: 0.9, z: -2.4, rx: -0.3 }).box(GOLD, 2.76, 0.12, 0.22, { y: 2.88, z: -2.74 })
  // A buttoned green seat for one.
  b.box(0x2f7d4a, 2.5, 0.5, 1.2, { y: 0.9, z: 0.1 }).box(0x2f7d4a, 2.5, 1.5, 0.34, { y: 1.1, z: -0.62, rx: -0.14 }).box(0x276a3e, 2.54, 0.16, 0.4, { y: 2.56, z: -0.82 })
  for (let i = -2; i <= 2; i++) b.blob(GOLD, 0.06, { x: i * 0.5, y: 2.2, z: -0.54 })
  santa(b, 0.35)
  // The sack: patched, tied open, and with rather too much in it.
  b.blob(0x8f6338, 1.32, { y: 1.75, z: -1.72, sz: 0.82, sy: 0.95 }, 2).blob(0x9d7144, 1.1, { x: 0.15, y: 2.5, z: -1.72, sz: 0.8, sy: 0.7 }, 2).box(0x6f8f4a, 0.6, 0.5, 0.1, { x: 0.5, y: 1.7, z: -2.82, rx: 0.1 }).cylinder(0xcaa06a, 1, 0.24, { x: 0.12, y: 2.86, z: -1.72, sz: 0.82 }, 14, 1.1)
  const gift = (c: Colour, r: Colour, w: number, h: number, x: number, y: number, z: number, ry: number, rz: number) => { const p = { x, y, z, ry, rz }; b.box(c, w, h, w, p).box(r, w * 1.03, h * 1.02, w * 0.22, p).box(r, w * 0.22, h * 1.02, w * 1.03, p); for (const s of [-1, 1]) b.blob(r, w * 0.17, { x: x - Math.sin(rz) * h + s * w * 0.15, y: y + Math.cos(rz) * h + 0.05, z, sx: 1.4, sy: 0.8 }) }
  gift(0x3a78c9, CREAM, 0.72, 0.62, -0.46, 2.9, -1.5, 0.4, 0.22); gift(0x2f9e6e, RED, 0.6, 0.72, 0.62, 2.88, -1.45, -0.3, -0.24); gift(0xffc63d, 0x8456b8, 0.62, 0.5, 0.1, 2.96, -2.15, 0.7, 0.05); gift(0xe98a9a, WHITE, 0.46, 0.5, 0.86, 2.8, -2.05, 0.2, -0.4); gift(0x8456b8, YELLOW, 0.5, 0.42, 1, 0.72, -2.55, 0.5, 0)
  for (const [x, y, z, r] of [[-0.7, 3.12, -2.05, 0.3], [-0.95, 3.34, -2.05, 0.12], [-0.47, 3.36, -2.05, 0.12]]) b.blob(0xc98f52, r, { x, y, z }) // a bear
  b.blob(0xe9c79a, 0.15, { x: -0.7, y: 3.08, z: -1.8 }).blob(DARK, 0.05, { x: -0.7, y: 3.12, z: -1.65 }); for (const s of [-1, 1]) b.blob(DARK, 0.04, { x: -0.7 + s * 0.12, y: 3.22, z: -1.8 })
  const cane: XYZ[] = [[0.3, 2.9, -1.2], [0.36, 3.22, -1.16], [0.42, 3.54, -1.12], [0.48, 3.84, -1.1], [0.62, 4.02, -1.1], [0.82, 4.02, -1.1], [0.92, 3.86, -1.1]]; cane.slice(1).forEach((p, i) => rod(b, i % 2 ? FUR : RED, 0.09, cane[i], p, 0.09, 8))
  // Four pairs and a leader, climbing a little towards the front.
  const row = (i: number) => ({ z: 5.4 + i * 2.95, y: 0.95 + i * 0.16 }), last = row(4)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) reindeer(b, s * 0.98, row(i).y, row(i).z, (i + (s > 0 ? 1 : 0)) % 2 === 0, false)
  reindeer(b, 0, last.y, last.z, true, true)
  rod(b, 0x8a5a34, 0.07, [0, 0.7, 2.6], [0, last.y - 0.1, last.z - 1])
  for (let i = 0; i < 4; i++) { const { y, z } = row(i); rod(b, 0x8a5a34, 0.06, [-1, y - 0.04, z - 1.06], [1, y - 0.04, z - 1.06]); b.blob(GOLD, 0.11, { x: -1.02, y, z: z - 1.06 }).blob(GOLD, 0.11, { x: 1.02, y, z: z - 1.06 }) }
  for (const s of [-1, 1]) { // reins, from his mittens to every collar
    let from: XYZ = [s * 0.5, 2.1, 1.85]
    for (let i = 0; i < 4; i++) { const { y, z } = row(i), to: XYZ = [s * 0.68, y + 0.55, z + 0.74]; rod(b, STRAP, 0.04, from, to, 0.04, 5); from = to }
    rod(b, STRAP, 0.04, from, [s * 0.3, last.y + 0.55, last.z + 0.74], 0.04, 5)
  }
  return b
}
