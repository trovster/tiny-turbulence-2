import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { fights } from './faces.mjs'
import { modules } from './harness.mjs'

const { server, result: [m, marks, hangar, { Batch }] } = await modules(['view/Models', 'view/Marks', 'view/Hangar', 'view/Shapes'])
after(() => server.close())
const clean = (name, g) => test(`nothing flickers on the ${name}`, () => assert.deepEqual(fights(g).sort((a, b) => b.area - a.area).slice(0, 12), []))
const geometries = (o, found = []) => { if (o?.isBufferGeometry) found.push(o); else if (o && typeof o === 'object' && !o.isMaterial) for (const v of Object.values(o)) geometries(v, found); return found }
// A plane's parts are drawn separately, by what they're made of, so they're put back together here.
const together = lots => { const position = [], color = []; for (const g of lots) { const flat = g.index ? g.toNonIndexed() : g; for (const v of flat.attributes.position.array) position.push(v); for (const v of flat.attributes.color.array) color.push(v) } const of = (a, n) => ({ count: a.length / n, getX: i => a[i * n], getY: i => a[i * n + 1], getZ: i => a[i * n + 2] }); return { attributes: { position: of(position, 3), color: of(color, 3) } } }
for (const id of ['airmail', 'twice', 'noise', 'seat']) for (const [name, part] of Object.entries(m.shapes(id))) { const lots = geometries(part); if (lots.length) clean(`${id}'s ${name}`, together(lots)) }
clean('cone', marks.cone(marks.LEFT).geometry()); clean('turntable', hangar.turntable().geometry); clean('hangar', hangar.shed().geometry)
{ const b = new Batch(); marks.hotAir(b, 0xdf3b30); clean('hot air balloon', b.geometry()) }
