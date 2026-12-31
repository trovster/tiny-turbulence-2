import type { MoodName } from '../view/Light'

/** A course is a closed loop of corners: [x, z, radius of its middle], in metres, east and south. */
export type Corner = [x: number, z: number, radius: number]
export type Spot = [x: number, z: number]
export type HazardKind = 'geese' | 'balloon' | 'tornado' | 'airship' | 'sleigh'
/** Something that goes to and fro across the course: how far round (a share of a lap), how far it goes each side (m), and how long one crossing takes (s). */
export interface HazardDef { kind: HazardKind; at: number; reach: number; time: number }
/** What's on the ground. Nothing here is in the way: the planes fly over it, or it's kept clear of the course. */
export interface Scene {
  /** Which fields and woods come up, and how much of each: 0 to 1. */
  seed: number; crops: number; woods: number
  villages: [x: number, z: number, spread: number, houses: number][]
  /** Water, as loops of points. */
  lakes?: Spot[][]
  river?: Spot[]; roads?: Spot[][]
  /** Hills and mountains: how wide and how high (m). */
  peaks?: [x: number, z: number, wide: number, high: number][]
  mills?: Spot[]; churches?: Spot[]; barns?: Spot[]
  /** Hot air balloons that stay where they are. */
  balloons?: Spot[]
}
export interface CourseDef {
  id: string; name: string; light: MoodName
  laps: number
  /** From the middle to the cones (m). */
  half: number
  /** The start line, from the first corner along the first straight (m). The planes line up behind it, on the grass strip. */
  start: number
  corners: Corner[]
  hazards: HazardDef[]
  scene: Scene
}
export const WIDTH = 800, DEPTH = 580

export const COURSES: CourseDef[] = [
  { // wide corners round the village
    id: 'hedge', name: 'Hedge End', light: 'morning', laps: 3, half: 22, start: 190,
    corners: [[90, 490, 62], [650, 490, 78], [722, 330, 60], [596, 240, 58], [650, 84, 64], [330, 84, 64], [270, 222, 58], [84, 204, 60]],
    hazards: [],
    scene: { seed: 11, crops: 0.42, woods: 0.3, villages: [[430, 290, 62, 13], [180, 340, 44, 8], [760, 180, 40, 6], [180, 60, 40, 6]], river: [[520, -340], [500, -60], [470, 70], [500, 190], [440, 380], [470, 520], [420, 940]], roads: [[[-340, 330], [60, 350], [250, 330], [430, 300], [620, 340], [1140, 300]], [[430, 300], [400, 160], [420, -340]]], churches: [[360, 320]], mills: [[560, 400], [170, 440]], barns: [[540, 130], [60, 60], [330, 420]] },
  },
  { // over the lake, and full of geese
    id: 'flapping', name: 'Much Flapping', light: 'windy', laps: 2, half: 21, start: 192,
    corners: [[694, 80, 52], [330, 80, 52], [262, 196, 48], [86, 168, 52], [82, 410, 56], [226, 506, 50], [330, 386, 48], [470, 414, 50], [548, 520, 50], [724, 476, 56], [694, 304, 50], [552, 250, 50]],
    hazards: [{ kind: 'geese', at: 0.385, reach: 34, time: 4.5 }, { kind: 'geese', at: 0.69, reach: 34, time: 5 }],
    scene: { seed: 23, crops: 0.2, woods: 0.42, villages: [[530, 20, 44, 8], [40, 60, 40, 6], [180, 330, 40, 6], [640, 160, 30, 4]], lakes: [[[250, 250], [400, 180], [520, 190], [520, 300], [640, 340], [660, 420], [560, 440], [470, 340], [380, 320], [310, 360], [230, 440], [150, 420], [240, 340]], [[640, 560], [820, 540], [980, 640], [860, 760], [640, 700]], [[-60, 230], [40, 250], [30, 360], [-90, 380]]], roads: [[[-340, 40], [40, 80], [240, 30], [530, 34], [800, 20], [1140, 60]], [[530, 34], [560, -340]]], mills: [[420, 130], [622, 220]], churches: [[470, 14]], barns: [[150, 110], [420, 480]] },
  },
  { // a figure of eight, among the balloons
    id: 'drifting', name: 'Little Drifting', light: 'sunset', laps: 2, half: 22, start: 146,
    corners: [[738, 460, 84], [738, 120, 84], [570, 66, 76], [230, 514, 76], [62, 460, 84], [62, 120, 84], [230, 66, 76], [570, 514, 76]],
    hazards: [{ kind: 'balloon', at: 0.62, reach: 13, time: 9 }],
    scene: { seed: 37, crops: 0.62, woods: 0.22, villages: [[400, 90, 50, 9], [640, 290, 46, 9], [160, 290, 44, 7]], river: [[-340, 560], [60, 552], [250, 580], [420, 440], [560, 590], [760, 540], [1140, 600]], roads: [[[-340, 270], [160, 300], [280, 296], [520, 284], [640, 296], [1140, 320]], [[400, -340], [400, 90], [396, 170]]], churches: [[620, 240]], mills: [[180, 230]], barns: [[400, 540], [300, 40]], balloons: [[400, 30], [660, 390], [140, 380], [250, 260], [540, 210], [820, 300], [-30, 300], [330, 480], [840, 60], [500, 610]] },
  },
  { // through the valley, with a tornado in it
    id: 'windy', name: 'Windy Bottom', light: 'storm', laps: 2, half: 22, start: 172,
    corners: [[704, 500, 64], [330, 500, 60], [256, 388, 54], [92, 432, 58], [72, 176, 62], [214, 72, 62], [332, 206, 54], [482, 190, 60], [566, 66, 58], [736, 104, 62], [690, 300, 80]],
    hazards: [{ kind: 'tornado', at: 0.485, reach: 46, time: 9 }],
    scene: { seed: 41, crops: 0.16, woods: 0.62, villages: [[430, 340, 54, 11], [190, 250, 36, 6]], river: [[-340, 330], [0, 300], [180, 320], [360, 280], [520, 310], [620, 390], [860, 400], [1140, 460]], roads: [[[-340, 520], [120, 510], [300, 420], [430, 350], [600, 250], [800, 220], [1140, 240]]], peaks: [[400, 80, 56, 30], [160, 180, 40, 22], [-60, 60, 110, 52], [860, 260, 90, 46], [560, 190, 36, 20], [560, 420, 40, 20], [360, -90, 150, 60], [760, -70, 110, 50], [-90, 420, 90, 44], [120, 600, 90, 40], [620, 640, 120, 46]], churches: [[470, 390]], mills: [[380, 400]], barns: [[620, 330]] },
  },
  { // round the houses, in the dark
    id: 'stalling', name: 'Great Stalling', light: 'night', laps: 2, half: 20, start: 134,
    corners: [[104, 484, 46], [404, 484, 46], [404, 362, 46], [548, 362, 46], [548, 484, 46], [696, 484, 48], [696, 112, 52], [430, 112, 46], [430, 236, 46], [262, 236, 46], [262, 112, 46], [104, 112, 50]],
    hazards: [{ kind: 'airship', at: 0.42, reach: 15, time: 8 }],
    scene: { seed: 53, crops: 0.12, woods: 0.2, villages: [[230, 370, 88, 34], [560, 230, 84, 32], [340, 150, 34, 8], [470, 440, 34, 7], [180, 170, 40, 9], [620, 420, 34, 7], [560, 40, 60, 14], [780, 300, 50, 12], [40, 300, 40, 9]], river: [[-340, 280], [40, 260], [200, 290], [380, 300], [620, 310], [840, 250], [1140, 280]], roads: [[[-340, 430], [60, 420], [230, 400], [330, 330], [480, 300], [600, 250], [830, 200], [1140, 190]], [[480, 300], [490, 180], [500, -340]], [[230, 400], [240, 560], [220, 940]]], churches: [[320, 420], [600, 180]], mills: [[180, 300]] },
  },
  { // up and round the mountains
    id: 'climbing', name: 'Nether Climbing', light: 'snow', laps: 2, half: 20.5, start: 138,
    corners: [[90, 494, 50], [416, 494, 50], [476, 374, 46], [622, 500, 52], [736, 436, 52], [704, 270, 52], [528, 262, 46], [566, 86, 56], [384, 66, 52], [334, 244, 48], [206, 288, 46], [226, 86, 52], [72, 112, 52]],
    hazards: [{ kind: 'sleigh', at: 0.3, reach: 40, time: 5 }],
    scene: { seed: 67, crops: 0.05, woods: 0.66, villages: [[330, 420, 44, 9], [640, 370, 36, 7], [150, 420, 34, 6]], lakes: [[[590, 160], [680, 130], [700, 200], [630, 230]]], roads: [[[-340, 400], [150, 410], [330, 400], [410, 300], [450, 160], [440, -340]], [[410, 300], [620, 380], [860, 340], [1140, 380]]], peaks: [[450, 130, 44, 40], [140, 190, 44, 38], [280, 150, 30, 26], [610, 430, 26, 22], [300, 350, 34, 26], [600, 330, 34, 24], [-80, 260, 120, 74], [250, -80, 140, 84], [560, -90, 150, 90], [860, 160, 120, 72], [880, 540, 120, 64], [540, 640, 110, 56], [180, 640, 130, 60], [-60, 560, 100, 56], [-60, 20, 90, 60], [780, -20, 90, 66]], churches: [[260, 420]] },
  },
]
