// Lets the computer race and prints how it got on: node tests/play.mjs [course number]
import { modules } from './harness.mjs'
const only = Number(process.argv[2]) || 0
const { server, result: [{ COURSES }, { plan }, { Race, MANNERS, ordinal }, { PLANES }] } = await modules(['game/Courses', 'game/Course', 'game/Race', 'game/Plane'])
/** Races to the end, and counts what happened to everyone. */
const run = race => {
  const n = { hits: 0, cones: 0, balloons: 0, missed: 0, stray: 0, stuck: 0, met: 0, top: 0, up: 0 }, recover = race.recover.bind(race); race.recover = r => { n.stuck++; recover(r) }
  while (!race.racers.every(r => r.finish) && race.time < 300) {
    race.step(1 / 120)
    for (const { plane: p } of race.racers) { if (p.hit > 5) n.hits++; if (p.struck) n.cones++; if (p.missed) n.missed++; if (p.met) n.met++; n.balloons += p.popped.length; if (p.stray > 3) n.stray += 1 / 120; Object.assign(p, { hit: 0, struck: undefined, missed: false, met: undefined, popped: [] }) }
    n.top = Math.max(n.top, race.player.plane.v); if (race.player.plane.up && !n.up) n.up = race.player.plane.s
  }
  return n
}
for (const def of COURSES.filter((_, i) => !only || i === only - 1)) {
  const course = plan(def)
  console.log(`\n${def.name}: ${course.track.length.toFixed(0)} m, ${course.track.bends.length} corners, ${course.cones.length} cones, ${course.balloons.length} balloons`)
  for (const plane of PLANES) { // an empty course: what the plane can do
    const race = new Race(plan(def), { manners: 2, plane, auto: true }); race.racers.length = 1
    const n = run(race), p = race.player.plane
    console.log(`  Alone   ${plane.name.padEnd(16)}      ${race.player.finish.toFixed(1)}s, best lap ${race.bestLap.toFixed(2)}s, boost ${p.burned.toFixed(1)}s, close ${p.shaves}, off the ground at ${course.track.gap(0, n.up).toFixed(0)} m, cones ${n.cones}, missed ${n.missed}, balloons ${n.balloons}, outside ${n.stray.toFixed(1)}s`)
  }
  for (const [m, { name }] of MANNERS.entries()) for (const plane of m === 2 ? PLANES : [PLANES[0]]) {
    const race = new Race(plan(def), { manners: m, plane, auto: true }), n = run(race)
    console.log(`  ${name.padEnd(7)} ${plane.name.padEnd(16)} ${ordinal(race.place)}  you ${race.player.finish.toFixed(1)}s, best lap ${race.bestLap.toFixed(2)}s, top ${n.top.toFixed(0)} m/s | rivals ${race.racers.slice(1).map(r => r.finish.toFixed(1)).join(' ')} | hard hits ${n.hits}, cones ${n.cones}, missed ${n.missed}, balloons ${n.balloons}, met ${n.met}, outside ${n.stray.toFixed(0)}s, stuck ${n.stuck}`)
  }
}
await server.close()
