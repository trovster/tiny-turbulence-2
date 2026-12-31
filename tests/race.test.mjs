import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'

const { server, result: [{ COURSES }, { AWAY, chart, plan }, { Race, RIVALS, starsFor }, { PLANE, PLANES }, { Flock }] } = await modules(['game/Courses', 'game/Course', 'game/Race', 'game/Plane', 'game/Sheep'])
after(() => server.close())
const STEP = 1 / 120, FULL = { steer: 0, throttle: 1, brake: 0, boost: 0 }
const run = (def, options) => { const race = new Race(chart(def), { auto: true, ...options }); let stuck = 0, low = 0; const recover = race.recover.bind(race); race.recover = r => { stuck++; recover(r) }; while (!race.racers.every(r => r.finish) && race.time < 200) { race.step(STEP); if (race.time > 12) low += race.racers.filter(r => r.plane.grounded).length } return { race, stuck, low } }

for (const def of COURSES) test(`everybody takes off and finishes ${def.name}, and polite rivals can be beaten`, () => {
  const { race, stuck, low } = run(def, { manners: 0 })
  assert(race.racers.every(r => r.finish), 'somebody is lost'); assert(race.place <= 3, `came ${race.place}`); assert(stuck <= 2, `${stuck} got stuck`); assert.equal(low, 0, 'somebody is still on the ground')
  assert.equal(race.player.laps.length, def.laps); assert(race.player.plane.shaves > 0, 'nobody went near a cone')
})
for (const def of COURSES) test(`somebody with three keys and slow hands gets round ${def.name}`, () => {
  const race = new Race(chart(def), { manners: 0 }), { plane } = race.player, late = []
  let drive = FULL, out = 0
  for (let n = 0; !race.player.finish && race.time < 200; n++) {
    if (n % 12 === 0) { // ten looks a second, and a quarter of a second to do anything about it
      const { track } = race, to = track.beside(plane.s + 26 + plane.v * 0.5, 0), off = Math.atan2(to.x - plane.x, to.z - plane.z) - plane.yaw, e = -Math.atan2(Math.sin(off), Math.cos(off))
      late.push({ steer: Math.abs(e) < 0.1 ? 0 : Math.sign(e), throttle: Math.abs(e) < 0.7 ? 1 : 0, brake: 0, boost: 0 }); if (late.length > 2) drive = late.shift()
    }
    race.step(STEP, drive); if (plane.stray > 3) out += STEP
  }
  assert(race.player.finish, 'never finished'); assert(out < race.time * 0.12, `${out.toFixed(0)} s outside the cones`)
})
test('ruder rivals are quicker', () => {
  const [polite, pushy, rude] = [0, 1, 2].map(manners => { const { race } = run(COURSES[2], { manners }); return Math.min(...race.racers.slice(1).map(r => r.finish)) })
  assert(rude < pushy - 1 && pushy < polite - 1, `${rude.toFixed(1)}, ${pushy.toFixed(1)}, ${polite.toFixed(1)}`)
})
test('nobody moves before the lights go out, and the grid has room for six', () => {
  const race = new Race(chart(COURSES[0]), { manners: 1 })
  for (let t = 0; t < 3; t += STEP) race.step(STEP, FULL)
  assert(race.racers.every(r => Math.abs(r.plane.v) < 0.01)); assert.equal(race.place, RIVALS.length + 1)
})
test('planes leave the ground on the strip, fly at one height and never land', () => {
  for (const plane of PLANES) {
    const race = new Race(chart(COURSES[0]), { manners: 0, plane }), p = race.player.plane
    while (race.time < 7) race.step(STEP, FULL)
    assert(!p.grounded && Math.abs(p.y - PLANE.high) < 2.5, `${plane.name} is at ${p.y.toFixed(1)} m`)
    for (let t = 0; t < 8; t += STEP) race.step(STEP, { steer: 0, throttle: 0, brake: 1, boost: 0 })
    assert(!p.grounded && p.v > PLANE.top * 0.3, `${plane.name} has stopped`)
  }
})
test('the wind outside the cones slows planes down and blows them back in', () => {
  const race = new Race(chart(COURSES[0]), { manners: 0 }), { plane } = race.player, side = race.track.half + 18; race.racers.length = 1
  while (race.countdown) race.step(STEP)
  plane.reset(40, side, true); plane.v = PLANE.top
  for (let t = 0; t < 2.5; t += STEP) race.step(STEP, FULL)
  assert(plane.d < side - 9, `only blown back to ${plane.d.toFixed(0)} m`); assert(plane.v < PLANE.top * 0.92, `still doing ${plane.v.toFixed(0)}`)
})
test('the air right behind another plane slows you down, and beside it doesn’t', () => {
  const fly = left => {
    const race = new Race(chart(COURSES[0]), { manners: 0 }), [{ plane }, { plane: other }] = race.racers; race.racers.length = 2
    while (race.countdown) race.step(STEP)
    race.racers[1].driver.drive = () => FULL
    plane.reset(60, 0, true); other.reset(78, left, true); plane.v = other.v = PLANE.top * 0.9; plane.charge = 0.2
    for (let t = 0; t < 1.5; t += STEP) { other.v = PLANE.top * 0.9; race.step(STEP, FULL) }
    return plane
  }
  const behind = fly(0), clean = fly(9)
  assert(behind.wash > 0.5 && clean.wash < 0.1, `${behind.wash.toFixed(2)}, ${clean.wash.toFixed(2)}`); assert(behind.v < clean.v - 2, `${behind.v.toFixed(1)} and ${clean.v.toFixed(1)} m/s`); assert(behind.charge <= 0.2, 'it still fills the boost')
})
test('a horn scatters the sheep that hear it, inside their field, and they come back', () => {
  const mid = { x: 0, z: 0 }, free = p => Math.abs(p.x) < 25 && Math.abs(p.z) < 25, spots = [0, 1, 2, 3, 4, 5].map(i => ({ x: Math.sin(i) * 5, z: Math.cos(i) * 5, yaw: i, mid, free }))
  const { sheep } = new Flock(spots), flock = new Flock(spots), run = t => { for (; t > 0; t -= STEP) { flock.step(STEP); assert(flock.sheep.every(free), 'one got out') } }, moved = () => flock.sheep.map((s, i) => Math.hypot(s.x - sheep[i].x, s.z - sheep[i].z))
  flock.honk({ x: 300, z: 0 }); run(1); assert(moved().every(d => !d), 'they heard it from miles away')
  flock.honk({ x: 20, z: 10 }); run(2); assert(moved().every(d => d > 6), moved().map(d => d.toFixed(1)).join())
  run(40); assert(moved().every(d => d < 2), 'still lost'); assert(flock.sheep.every(s => !s.v), 'still walking')
})
test('hitting a cone slows you down, missing one costs boost, and both are put back for the next race', () => {
  const course = plan(COURSES[0]), fly = (cone, back, d) => {
    const race = new Race(course, { manners: 0 }), { plane } = race.player; race.racers.length = 1
    while (race.countdown) race.step(STEP)
    plane.reset(cone.s - back, d, true); plane.v = PLANE.top; plane.charge = 0.5; let struck = false, missed = false, least = 99
    for (let t = 0; t < 1.6; t += STEP) { race.step(STEP, FULL); struck ||= !!plane.struck; missed ||= plane.missed; least = Math.min(least, plane.v) }
    return { struck, missed, least, charge: plane.charge }
  }
  const cone = course.cones.find(c => c.s > 150), hit = fly(cone, 40, cone.d); assert(hit.struck && hit.least < PLANE.top * 0.85, JSON.stringify(hit)); assert(cone.hit > 0)
  const inside = course.cones.find(c => c.bend), wide = fly(inside, 14, inside.d + inside.side * 16); assert(wide.missed && wide.charge < 0.45, JSON.stringify(wide)); assert.equal(cone.hit, AWAY)
})
test('nothing tall stands between the cones', () => {
  for (const { name, half, scene } of COURSES) {
    const { track } = chart(COURSES.find(c => c.name === name)), clear = ([x, z], r, what) => assert(track.distance(x, z) > half + r, `${what} at ${x}, ${z} in ${name}`)
    for (const p of scene.peaks ?? []) clear(p, p[2] * Math.max(0, 1 - (PLANE.high - 3) / p[3]), 'a mountain')
    for (const p of scene.balloons ?? []) clear(p, 6, 'a balloon')
    for (const p of [...scene.churches ?? [], ...scene.mills ?? []]) clear(p, 5, 'a tower')
  }
})
test('a win counts for the easier rivals too', () => { assert.deepEqual(starsFor(1, 1), [true, true, false]); assert.deepEqual(starsFor(2, 2), [false, false, false]) })
