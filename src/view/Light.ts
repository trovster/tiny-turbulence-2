import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'

/** `from` is where the sun is; `haze` tints the edges of the picture (style.css); far is the colour past the edge of the map; glow: 0 by day to 1 at night. */
export interface Mood { sun: number; power: number; from: [number, number, number]; sky: number; earth: number; fill: number; leaves: number; glow: number; haze: string; far: number; cloud: number }
export const MOODS = {
  morning: { sun: 0xffe9c8, power: 3.1, from: [-0.62, 0.95, -0.4], sky: 0xc4dcf0, earth: 0x8f8a76, fill: 1.55, leaves: 0x86a94a, glow: 0, haze: '#f0c987', far: 0x8fae5c, cloud: 0.94 },
  windy: { sun: 0xfff8ea, power: 3.1, from: [0.5, 1.1, -0.42], sky: 0xc2e0f4, earth: 0x84907c, fill: 1.6, leaves: 0x74a84e, glow: 0, haze: '#6fa8d8', far: 0x7fa656, cloud: 0.96 },
  sunset: { sun: 0xffb079, power: 3.2, from: [-0.95, 0.72, 0.34], sky: 0xf0b4bc, earth: 0x8a6660, fill: 1.35, leaves: 0x9c9c48, glow: 0.35, haze: '#f0885a', far: 0xa98a58, cloud: 0.98 },
  night: { sun: 0x8fabe8, power: 1.5, from: [-0.5, 1.05, -0.42], sky: 0x5a72a8, earth: 0x2f3458, fill: 1.35, leaves: 0x5f7f6a, glow: 1, haze: '#0a1330', far: 0x1c2c3c, cloud: 0.5 },
  storm: { sun: 0xd4dce6, power: 1.9, from: [-0.45, 1.05, -0.4], sky: 0x9aa9ba, earth: 0x55606a, fill: 1.55, leaves: 0x62895a, glow: 0.35, haze: '#2c3a4c', far: 0x4f6350, cloud: 0.7 },
  snow: { sun: 0xffe4cc, power: 2, from: [0.6, 0.95, -0.4], sky: 0x9fb2ea, earth: 0x5a5f8c, fill: 1.6, leaves: 0x4f7a58, glow: 0.6, haze: '#3a4f8c', far: 0x8c9cc4, cloud: 0.9 },
} satisfies Record<string, Mood>
export type MoodName = keyof typeof MOODS

export class Light {
  private sun = new DirectionalLight()
  private sky = new HemisphereLight()
  private from = new Vector3()
  private scene: Scene
  current: Mood = MOODS.morning
  constructor(scene: Scene, renderer: WebGLRenderer) {
    this.scene = scene
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(2048)
    this.sun.shadow.normalBias = 0.06; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 1
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 260
    scene.add(this.sun, this.sun.target, this.sky)
  }
  set(name: MoodName) {
    const m: Mood = this.current = MOODS[name]
    this.sun.color.set(m.sun); this.sun.intensity = m.power; this.from.set(...m.from).normalize()
    this.sky.color.set(m.sky); this.sky.groundColor.set(m.earth); this.sky.intensity = m.fill
    this.scene.background = new Color(m.far)
    document.documentElement.style.setProperty('--haze', m.haze); document.body.dataset.mood = name
    return m
  }
  /** Keeps the shadows sharp by covering only what can be seen. Moves in whole texels so edges don't crawl. */
  follow(focus: Vector3, reach: number) {
    const c = this.sun.shadow.camera, size = Math.ceil(reach / 6) * 6, texel = size * 2 / 2048
    if (c.right !== size) { c.right = c.top = size; c.left = c.bottom = -size; c.updateProjectionMatrix() }
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, 0, Math.round(focus.z / texel) * texel)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.from, 130)
  }
}
