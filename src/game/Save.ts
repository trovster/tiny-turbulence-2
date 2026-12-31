const NS = 'tiny-turbulence-2'

/** The best of every try at one course: the star for winning at each difficulty, the best place, and the quickest race and lap (s). */
export interface Best { stars: boolean[]; place: number; time: number; lap: number }

function read<T>(key: string, fallback: T, valid: (v: T) => boolean): T {
  try {
    const v = localStorage.getItem(`${NS}:${key}`), value = v === null ? fallback : JSON.parse(v) as T
    return valid(value) ? value : fallback
  } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(`${NS}:${key}`, JSON.stringify(value)) } catch { /* private mode or full: nothing to save to */ }
}
export const loadBest = (id: string) => read<Best | null>(`course:${id}`, null, v => v === null || Array.isArray(v?.stars) && v.stars.length === 3 && [v.place, v.time, v.lap].every(Number.isFinite))
export function saveRace(id: string, stars: boolean[], place: number, time: number, lap: number) {
  const old = loadBest(id)
  const best: Best = { stars: stars.map((s, i) => s || !!old?.stars[i]), place: Math.min(place, old?.place ?? 9), time: Math.min(time, old?.time ?? Infinity), lap: Math.min(lap, old?.lap ?? Infinity) }
  write(`course:${id}`, best)
  return { best, record: !!old && lap < old.lap }
}
/** Finishing in the top three opens the next course. */
export const PODIUM = 3
export const unlocked = (ids: readonly string[], i: number) => i === 0 || (loadBest(ids[i - 1])?.place ?? 9) <= PODIUM

export const loadMuted = () => read('muted', false, v => typeof v === 'boolean')
export const saveMuted = (on: boolean) => write('muted', on)
export const loadChoice = (key: string, size: number, fallback = 0) => read(key, fallback, v => Number.isInteger(v) && v >= 0 && v < size)
export const saveChoice = (key: string, i: number) => write(key, i)
export type Steering = 'buttons' | 'stick'
export const loadSteering = () => read<Steering>('steering', 'buttons', v => v === 'buttons' || v === 'stick')
export const saveSteering = (s: Steering) => write('steering', s)
