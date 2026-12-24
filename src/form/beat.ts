/** Timing of the demonstration: slow on the way down, quicker on the way up, then it stops by itself. */
export const REPS = 3
const LOWER = 2.1, LIFT = 1.15, TURN = .45, REST = .4
export interface Beat { t: number; part: 'down' | 'up'; done: boolean }
export const repTime = LOWER + TURN + LIFT + REST
const smooth = (x: number) => x * x * (3 - 2 * x)
/** sec is the time since play was pressed. down says whether a rep starts by lowering. */
export function beat(sec: number, down: boolean): Beat {
  if (sec >= repTime * REPS - REST) return { t: 0, part: down ? 'up' : 'down', done: true }
  const [first, second] = down ? [LOWER, LIFT] : [LIFT, LOWER], s = Math.max(0, sec) % repTime
  if (s < first + TURN) return { t: smooth(Math.min(1, s / first)), part: down ? 'down' : 'up', done: false }
  return { t: 1 - smooth(Math.min(1, (s - first - TURN) / second)), part: down ? 'up' : 'down', done: false }
}
/** The moment in a rep where the figure is at t on its first way there. Used to carry on after a pause. */
export function timeAt(t: number, down: boolean) { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (smooth(m) < t) a = m; else b = m } return a * (down ? LOWER : LIFT) }
