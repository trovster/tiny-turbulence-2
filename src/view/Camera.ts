import { PerspectiveCamera, Vector3 } from 'three'
import { PLANE } from '../game/Plane'
import type { Plane } from '../game/Plane'
import { wrap } from '../game/Track'

const TILT = 55 * Math.PI / 180, FOV = 40, LOW = 52, HIGH = 80
const VIEW = 2 * Math.tan(FOV / 2 * Math.PI / 180) // metres seen from top to bottom, per metre away
const NARROWEST = 46 // always show at least this many metres across, so portrait pulls back

/** Behind and above the plane, turning as it turns. */
export class Chase {
  readonly camera = new PerspectiveCamera(FOV, 1, 6, 620)
  readonly focus = new Vector3()
  /** How far away the edge of the picture is (m), for fitting shadows. */
  reach = 40
  /** Share of the picture's width and height to move the plane right and down by, for the title screen. */
  aside = 0; lower = 0
  /** The way it looks. */
  yaw = 0
  /** How high it's looking: only part of the way into the air with the plane. */
  private high = 0
  private away = LOW
  private lead = 0
  private jolt = 0
  /** 1 on the grid, falling to 0 as the plane leaves it, once a race. */
  private grid = 0
  private aspect = 1
  resize(width: number, height: number) { this.aspect = width / height; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix() }
  shake(amount: number) { this.jolt = Math.min(1, Math.max(this.jolt, amount)) }
  update(b: Plane, dt: number, snap = false, part = 1) {
    const at = b.between(part), pace = Math.min(1.15, Math.max(0, b.v) / PLANE.top), ease = (rate: number) => snap ? 1 : 1 - Math.exp(-rate * dt)
    this.yaw = wrap(this.yaw + wrap(b.way + wrap(b.yaw - b.way) * 0.4 - this.yaw) * ease(b.dizzy ? 0 : 3.4)) // mostly where it's going, so that spinning round doesn't swing the picture
    this.away += (Math.max(LOW + (HIGH - LOW) * pace, NARROWEST / (VIEW * this.aspect)) - this.away) * ease(1.6)
    this.lead += (5 + Math.max(0, b.v) * 0.24 - this.lead) * ease(2.2)
    this.high += (at.y - this.high) * ease(6)
    const deep = this.away * VIEW, wide = deep * this.aspect, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    this.reach = Math.hypot(deep * 1.6, wide * 1.25) / 2 + 16
    const lead = this.lead - deep * this.lower, side = wide * this.aside
    // A tall picture starts in the middle of the course, to fit all six planes in, and moves over to its own once they're off.
    const gone = b.track.gap(-8, b.s)
    this.grid = Math.min(snap ? 1 : this.grid, gone < 0 ? 0 : Math.max(0, 1 - Math.max(0, gone - 8) / 90))
    const over = this.aspect < 1 && !this.lower ? -b.d * 0.85 * this.grid : 0
    this.focus.set(at.x + sin * lead + cos * (side - over), this.high, at.z + cos * lead - sin * (side - over))
    this.jolt *= Math.exp(-5 * dt)
    const t = performance.now() / 1000, sx = Math.sin(t * 61) * this.jolt * 0.5, sz = Math.cos(t * 47) * this.jolt * 0.5, back = Math.sin(TILT) * this.away
    this.camera.position.set(this.focus.x - sin * back + sx, this.high + Math.cos(TILT) * this.away, this.focus.z - cos * back + sz)
    this.camera.lookAt(this.focus.x + sx, this.high, this.focus.z + sz)
  }
}
