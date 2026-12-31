import { Mesh, Scene, WebGLRenderer } from 'three'
import { Haptics } from '../Haptics'
import { open, UI } from '../ui/UI'
import { Chase } from '../view/Camera'
import { Puffs, searchlight } from '../view/Effects'
import { Showroom } from '../view/Hangar'
import { Light } from '../view/Light'
import { LEFT, RIGHT } from '../view/Marks'
import { planeMood, PlaneModel } from '../view/Models'
import { World } from '../view/World'
import { chart } from './Course'
import { COURSES } from './Courses'
import { Input } from './Input'
import { PLANE, PLANES } from './Plane'
import type { Drive, Model } from './Plane'
import { Race, starsFor } from './Race'
import type { Racer } from './Race'
import { loadBest, loadMuted, PODIUM, saveMuted, saveRace } from './Save'
import { Sound } from './Sound'
import type { Engine } from './Sound'

const STEP = 1 / 120, WHITE = 0xffffff
const ENGINES: Record<Model, Engine> = { airmail: { idle: 46, range: 62, rough: 0.3, jet: 0 }, twice: { idle: 38, range: 66, rough: 0.42, jet: 0 }, noise: { idle: 92, range: 210, rough: 0.08, jet: 1 }, seat: { idle: 74, range: 128, rough: 0.06, jet: 0.7 } }
/** Vibration, in milliseconds on, off, on… */
const FEEL = { boost: [30, 12], wind: [12, 48], pop: [35], knock: [60], crash: [160, 40, 90], go: [70] }
type Mode = 'title' | 'hangar' | 'playing' | 'paused' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  readonly view = new Chase()
  race!: Race
  mode: Mode = 'title'
  private scene = new Scene()
  private light: Light
  private world?: World
  private showroom?: Showroom
  private planes: PlaneModel[] = []
  private lamps: Mesh[]
  private puffs = new Puffs()
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private home = 0
  private lit = -1
  private lap = 1
  private full = false
  private boosting = false
  private wrong = 0
  private praised = 0
  private planned = 0
  private told = new Set<string>()
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    const lamp = searchlight(40); this.lamps = Array.from({ length: 6 }, () => { const m = new Mesh(lamp.geometry, lamp.material); m.renderOrder = 4; return m })
    this.scene.add(...this.lamps, this.puffs.mesh)
    this.ui = new UI(parent, this.input, {
      start: () => this.start(), next: () => { this.ui.advance(); this.start() }, resume: () => this.pause(), restart: () => this.start(), menu: () => this.title(),
      pause: () => this.pause(), mute: () => this.mute(), garage: () => this.hangar(), turn: by => { this.showroom!.angle += by },
      choose: what => {
        this.sound?.play('tap')
        if (what === 'course') { clearTimeout(this.planned); this.planned = window.setTimeout(() => { if (this.mode === 'title') this.demo() }, 60) } // the button first, then the countryside
        else if (this.mode === 'hangar') this.dress()
      },
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(...this.ui.thumbs)
    const { signal } = this.controller, sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    // Tapping the picture sounds the horn.
    canvas.addEventListener('pointerdown', e => { if (this.mode === 'playing') this.input.press('horn', 'tap' + e.pointerId) }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) canvas.addEventListener(type, e => this.input.release('horn', 'tap' + e.pointerId), { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Sound needs a tap or key press first, which ?course= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title(); this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.look(0, true)
    if (this.mode === 'hangar') this.show(0); else this.draw()
  }
  /** On the title screen the planes go where the menu isn't. */
  private look(dt: number, snap = false) {
    const { plane } = this.race.player, title = this.mode === 'title', wide = this.canvas.clientWidth > this.canvas.clientHeight
    this.view.aside = title && wide ? -0.25 : 0; this.view.lower = title ? wide ? 0.1 : 0.15 : 0
    this.view.update(plane, dt, snap, this.accumulator / STEP)
  }
  private wake() { try { this.sound ??= new Sound(this.muted, [330, 415]); this.sound.engine = ENGINES[PLANES[this.ui.choice.plane].id]; this.sound.setActive(true) } catch { /* sound is optional */ } }

  private load(race: Race) {
    this.race = race
    if (this.world?.course !== race.course) {
      this.world?.dispose(); this.world = new World(race.course, race.hazards); this.scene.add(this.world.root)
      this.world.mood(this.light.set(race.track.def.light))
    }
    this.world.meet(race.hazards)
    const { glow } = this.light.current
    planeMood(glow); this.lamps.forEach(m => { m.visible = glow > 0.9 })
    this.planes.forEach(p => { p.root.removeFromParent(); p.dispose() })
    this.planes = race.racers.map(r => new PlaneModel(r.plane.def, r.colour, r.number))
    this.scene.add(...this.planes.map(p => p.root)); this.ui.load(race)
    this.accumulator = 0; this.ending = 0; this.lit = -1; this.lap = 1; this.full = this.boosting = false; this.wrong = 0; this.last = performance.now()
    this.input.clear()
  }
  private get mine() { const { plane } = this.ui.choice; return { plane: PLANES[plane], colour: this.ui.colours[plane], number: this.ui.numbers[plane] } }
  /** The computer races itself behind the title. */
  private demo() {
    this.load(new Race(chart(COURSES[this.ui.choice.course]), { ...this.mine, manners: 1, auto: true, laps: 999 }))
    for (let t = 0; t < 10; t += STEP) this.race.step(STEP) // start in the thick of it
    for (const { plane } of this.race.racers) Object.assign(plane, { hit: 0, shave: 0, missed: false, struck: undefined, popped: [], met: undefined, up: false })
    this.look(0, true)
  }
  title() { this.mode = 'title'; this.haptics.stop(); this.sound?.setActive(false); this.ui.lights(-1); this.ui.title(); this.demo() }
  hangar() { this.mode = 'hangar'; this.wake(); this.sound?.setActive(false); this.sound?.play('tap'); this.showroom ??= new Showroom(); this.dress(); this.ui.garage(); this.last = performance.now() }
  /** Makes the hangar while the title is up. */
  private prepare() { this.showroom = new Showroom(); this.dress(); planeMood(this.light.current.glow); void this.showroom.warm(this.renderer) }
  private dress() { this.showroom!.dress(this.ui.colours, this.ui.numbers) }
  private show(dt: number) { this.showroom!.render(this.renderer, this.canvas, this.ui.stage, this.ui.windows, this.ui.choice.plane, this.ui.spinning ? dt : 0) }
  start() {
    const { course, manners } = this.ui.choice
    this.mode = 'playing'; this.wake(); this.sound?.play('tap')
    this.load(new Race(chart(COURSES[course]), { ...this.mine, manners }))
    this.ui.toast(''); this.ui.play(); this.ui.update(this.race); this.look(0, true)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.ui.play(); this.sound?.setActive(true); this.last = performance.now() }
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says something once, the first time it matters. */
  private tip(id: string, text: string) { if (this.told.has(id)) return; this.told.add(id); this.ui.toast(text) }

  private finish() {
    const { race } = this, { place, player, manners } = race, { id } = race.track.def, before = (loadBest(id)?.place ?? 9) <= PODIUM || open(this.ui.choice.course + 1)
    const { best, record } = saveRace(id, starsFor(place, manners), place, player.finish, race.bestLap)
    this.mode = 'results'; this.haptics.stop(); this.sound?.setActive(false); this.input.clear()
    this.ui.results(race, best.stars, record, !before && place <= PODIUM && this.ui.choice.course < COURSES.length - 1, i => this.sound?.play('star', i))
  }

  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('pause')) { if (this.mode === 'hangar') this.title(); else if (this.mode === 'playing' || this.mode === 'paused') this.pause() }
    if (this.mode === 'paused' || document.hidden) return
    if (this.mode === 'hangar') { this.show(dt); return }
    if (!this.showroom && this.mode === 'title' && this.time > 0.6) this.prepare()
    const { race } = this, { player } = race, { plane } = player
    if (this.input.consume('reset') && this.mode === 'playing' && !race.countdown && !player.finish) { race.recover(); this.look(0, true) }
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) {
      this.input.update(STEP, plane.yaw - this.view.yaw + Math.PI) // a thumbstick pushes across the picture, not the map
      const { steer, throttle, brake } = this.input, drive: Drive = { steer, throttle, brake, boost: this.input.isHeld('action') ? 1 : 0 }
      race.step(STEP, drive); this.accumulator -= STEP
    }
    const part = this.accumulator / STEP
    race.racers.forEach((r, i) => {
      this.planes[i].update(r.plane, dt, part); this.knocks(r, !i && this.mode === 'playing'); this.trail(r, this.planes[i], dt)
      if (this.lamps[i].visible) { this.lamps[i].position.set(r.plane.x, 0, r.plane.z); this.lamps[i].rotation.y = r.plane.yaw }
    })
    this.look(dt)
    this.puffs.update(dt); this.world!.update(dt, race.clock, this.view.focus, this.view.reach, plane.s)
    if (this.mode === 'playing') {
      this.announce(dt)
      const away = (p: { x: number; z: number }) => Math.hypot(p.x - plane.x, p.z - plane.z)
      const horn = this.input.consume('horn') || this.input.isHeld('horn') // even a tap that's over within a frame
      if (horn) this.world!.flock.honk(plane)
      this.sound?.update({ speed: Math.min(1.25, plane.v / PLANE.top), throttle: plane.throttle, boost: plane.boosting, horn, bank: Math.min(1, Math.abs(plane.roll)), wind: Math.min(1, 0.12 + plane.stray / 20 + plane.wash * 0.4), roar: Math.max(0, ...race.hazards.map(h => h.kind === 'tornado' ? 1 - away(h) / 130 : 0)), others: Math.max(0, ...race.racers.slice(1).map(r => 1 - away(r.plane) / 50)) })
      this.ui.update(race)
      this.haptics.loop(plane.boosting ? FEEL.boost : plane.stray > 3 || plane.wash > 0.5 ? FEEL.wind : undefined)
      if (player.finish && (this.ending += dt) > 2.2) this.finish()
    }
    if (this.mode === 'results' && this.home !== (this.home = race.racers.filter(r => r.finish).length)) this.ui.order(race)
    this.draw(); this.adapt(raw)
  }
  /** The start lights, laps, the finish, and a word of advice. */
  private announce(dt: number) {
    const { race } = this, { player } = race, { plane } = player, touch = document.body.classList.contains('touch')
    const lit = race.countdown > 0 ? Math.max(0, Math.min(3, Math.ceil(3 - race.countdown / 0.9))) : -1 // a light every 0.9 s, and go on the next beat
    if (lit !== this.lit) {
      if (lit > 0) this.sound?.play('ready')
      if (lit < 0) { this.sound?.play('go'); this.haptics.play(FEEL.go); this.ui.toast(touch ? 'Go! Hold ↑ to take off' : 'Go!') }
      this.lit = lit; this.ui.lights(lit)
    }
    if (race.countdown) return
    if (player.laps.length + 1 > this.lap) {
      this.lap = player.laps.length + 1
      if (player.finish) { this.ui.toast(['Nobody saw that coming', 'You won!', 'Second. Hmm', 'Third! Podium!'][race.place] ?? 'Over the line'); this.sound?.play('done'); this.puffs.burst(plane.x, plane.y + 3, plane.z, [0xffbe3d, 0xfff6e4, LEFT, RIGHT], 60, 0.5, 20) }
      else { this.sound?.play('lap'); this.ui.toast(this.lap === race.laps ? 'Last lap!' : `Lap ${this.lap}`) }
    }
    if (race.time > 6.5) this.tip('sides', 'Red smoke on your left, blue on your right')
    if (race.time > 12) this.tip('close', 'Shave past the cones to fill your boost')
    if (plane.wash > 0.7 && race.time > 9) this.tip('wash', 'Turbulence! It’s slow right behind another plane. Pull out to pass')
    if (race.time > 16 && this.world!.flock.sheep.some(s => Math.hypot(s.x - plane.x, s.z - plane.z) < 50)) this.tip('sheep', touch ? 'Sheep! Tap the ground to sound the horn' : 'Sheep! H sounds the horn')
    if (plane.charge >= 1 && !this.full) { this.sound?.play('full'); this.tip('boost', touch ? 'The boost is full. Use it!' : 'The boost is full. Hold B') }
    this.full = plane.charge >= 1
    if (plane.boosting && !this.boosting) this.sound?.play('whoosh')
    this.boosting = plane.boosting
    // Facing the wrong way, and getting further.
    this.wrong = Math.abs(plane.angle) > 2 && !plane.dizzy ? this.wrong + dt : 0
    if (this.wrong > 0.8) { this.wrong = -3; this.ui.toast('Other way!', true) }
    if (plane.stray > 4) this.tip('stray', 'The wind is against you out here. Get back between the cones')
    this.ui.blown(plane.stray > 2)
  }
  /** Whatever a plane has flown into since the last frame. */
  private knocks({ plane: p }: Racer, mine: boolean) {
    const { hit, shave, missed, struck, popped, met, up } = p, near = mine ? 1 : Math.max(0, 1 - Math.hypot(p.x - this.view.focus.x, p.z - this.view.focus.z) / 90) * 0.6, heard = this.mode === 'playing' ? near : 0
    p.hit = p.shave = 0; p.missed = p.up = false; p.struck = p.met = undefined; if (popped.length) p.popped = []
    for (const b of popped) { this.puffs.burst(b.x, 13.8, b.z, [b.side < 0 ? 0xff5a3c : 0x3d90ff, WHITE], 9, 0.42, 9); if (heard) this.sound?.play('pop', 1, heard); if (mine) { this.haptics.play(FEEL.pop); this.tip('pop', 'Balloons mark the edge. Popping them slows you down') } }
    if (struck) { this.puffs.burst(p.x, p.y + 1, p.z, [struck.side < 0 ? LEFT : RIGHT, 0xf3ead6], 12, 0.5, 11); if (heard) this.sound?.play('boing', 1, heard) }
    if (met?.kind === 'geese') { this.puffs.burst(p.x, p.y + 1, p.z, [WHITE, 0xe4e7ea], 16, 0.34, 9, 3); if (heard) this.sound?.play('birds', 1, heard) }
    if (up) this.puffs.burst(p.x, 0.4, p.z, [0xd8cfa8, 0xa2c763], 8, 0.4, 5, 2)
    if (!mine) return
    if (up) this.sound?.play('up')
    if (shave > 0.15) { this.sound?.play('close', shave); if (shave > 0.86 && this.time > this.praised) { this.praised = this.time + 7; this.ui.toast('Close!') } }
    if (missed) { this.ui.toast('Missed a cone. There goes your boost', true); this.sound?.play('missed') }
    if (met?.kind === 'tornado') { this.sound?.play('whoosh'); this.haptics.play(FEEL.crash); this.view.shake(0.7) }
    if (hit < 1.5) return
    if (!struck && met?.kind !== 'geese') this.sound?.play('bump', hit)
    this.haptics.play(hit > 9 ? FEEL.crash : FEEL.knock); if (hit > 3) this.view.shake(hit * 0.05)
  }
  /** Smoke in the plane's own colour on the boost, and white off its wing tips in a tight turn or rough air. */
  private trail({ plane: p, colour }: Racer, { pipes }: PlaneModel, dt: number) {
    if (p.grounded) { if (p.v > 6 && Math.random() < dt * 16) this.puffs.add(p.x - Math.sin(p.yaw) * 3, 0.3, p.z - Math.cos(p.yaw) * 3, 0xc9d8a0, 0.4, 0.7, Math.random() - 0.5, 1, Math.random() - 0.5); return }
    const f = [Math.sin(p.yaw), Math.cos(p.yaw)], put = (x: number, y: number, z: number, c: number, size: number, life: number) => { // x is to the left, before banking
      const side = x * Math.cos(p.roll) - (y - 1.4) * Math.sin(p.roll), up = x * Math.sin(p.roll) + (y - 1.4) * Math.cos(p.roll), back = z + Math.random() * p.v * dt
      this.puffs.add(p.x + f[0] * back + f[1] * side, p.y + 1.4 + up, p.z + f[1] * back - f[0] * side, c, size, life, 0, 0.5, 0)
    }
    if (p.boosting && Math.random() < dt * 60) { const [x, y, z] = pipes[Math.floor(Math.random() * pipes.length)]; put(x, y, z - 4 - Math.random(), Math.random() < 0.72 ? colour : WHITE, 0.9 + Math.random() * 0.5, 1.3) }
    if ((Math.abs(p.roll) > 0.98 || p.wash > 0.3) && Math.random() < dt * 34) put((Math.random() < 0.5 ? -1 : 1) * p.def.span * 0.96, 1.3, -1, WHITE, 0.17, 0.5)
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() }
  }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); this.world?.dispose(); this.renderer.dispose(); this.ui.root.remove() }
}
