import { chime, native } from './native'
import { mmss, dayKey } from './dates'
import { pastFor, uid, useApp, week, weightNow, type Active, type ItemLog, type SessionLog, type State } from './store'
import { ex } from '../train/exercises'
import { prescribe, REST, type Readiness, type Session, type Todo } from '../train/planner'
import { nextTarget, workSets, type Goalpost, type SetLog } from '../train/progression'

const get = useApp.getState, set = useApp.setState
export const isDeload = (s: State) => week(s).setMul === 0.5
export function targetFor(s: State, exId: string, todo?: Pick<Todo, 'lo' | 'hi'>): Goalpost {
  const e = ex(exId), p = s.profile!
  return nextTarget(e, [todo?.lo ?? e.reps[0], todo?.hi ?? e.reps[1]], pastFor(s, exId), { weightKg: weightNow(s), sex: p.sex, experience: p.experience }, { deload: isDeload(s) })
}
const blank = (g: Goalpost): SetLog => ({ kg: g.kg, reps: g.reps, kind: 'work', done: false })
export const makeItem = (s: State, exId: string, todo?: Todo): ItemLog => {
  const e = ex(exId), t = todo ?? { exId, sets: 3, lo: e.reps[0], hi: e.reps[1], rest: REST[e.compound ? 'second' : 'iso'], role: e.compound ? 'second' : 'iso', rir: Math.max(1, week(s).rir) }
  const g = targetFor(s, exId, t)
  return { exId, todo: t, sets: Array.from({ length: t.sets }, () => blank(g)) }
}
export function begin(sess: Session | null, feel: Readiness) {
  const s = get(), items = sess ? prescribe(sess, week(s), feel).map(t => makeItem(s, t.exId, t)) : []
  set({ active: { id: uid(), t: Date.now(), name: sess?.name ?? 'My workout', kind: sess?.kind ?? 'free', planId: sess?.id, items, feel, prs: 0 } })
}
export const edit = (f: (a: Active) => Active) => set(s => ({ active: s.active && f(s.active) }))
export const editItem = (i: number, f: (x: ItemLog) => ItemLog) => edit(a => ({ ...a, items: a.items.map((x, j) => j === i ? f(x) : x) }))
export const editSet = (i: number, j: number, p: Partial<SetLog>) => editItem(i, x => ({ ...x, sets: x.sets.map((y, n) => n === j ? { ...y, ...p } : y) }))

let ringer: ReturnType<typeof setTimeout> | undefined
export function rest(seconds: number, next: string) {
  clearTimeout(ringer)
  edit(a => ({ ...a, restUntil: Date.now() + seconds * 1000, restTotal: seconds }))
  native.startRest({ seconds, title: 'Resting', next }).catch(() => {})
  arm()
}
function arm() {
  const u = get().active?.restUntil
  clearTimeout(ringer)
  if (u && u > Date.now()) ringer = setTimeout(() => { if (get().active?.restUntil === u) { chime([660, 880, 1100]); edit(a => ({ ...a, restUntil: undefined })) } }, u - Date.now())
}
export const resumeRest = () => { const u = get().active?.restUntil; if (u && u <= Date.now()) edit(a => ({ ...a, restUntil: undefined })); else arm() }
export const moreRest = (d: number, next: string) => { const a = get().active; if (!a?.restUntil) return; const left = (a.restUntil - Date.now()) / 1000 + d; if (left <= 1) stopRest(); else { rest(left, next); edit(x => ({ ...x, restTotal: Math.max(left, (a.restTotal ?? 0) + Math.max(0, d)) })) } }
export function stopRest() { clearTimeout(ringer); edit(a => ({ ...a, restUntil: undefined })); native.stopRest().catch(() => {}) }

/** Seconds trained so far. A workout left open for hours stops at its last logged set. */
export function elapsed(a: Active) {
  const last = Math.max(a.t, ...a.items.flatMap(i => i.sets.map(x => x.done ? x.t ?? 0 : 0))), forgotten = Date.now() - last > 45 * 60000
  return { forgotten, seconds: ((forgotten ? last + 5 * 60000 : Date.now()) - a.t) / 1000 }
}
export function finish(): SessionLog | null {
  const s = get(), a = s.active
  if (!a) return null
  stopRest()
  const items = a.items.map(i => ({ ...i, sets: i.sets.filter(x => x.done && x.reps > 0) })).filter(i => i.sets.length)
  if (!items.length) { set({ active: null }); return null }
  const log: SessionLog = { id: a.id, t: a.t, day: dayKey(a.t), minutes: Math.max(1, Math.round(elapsed(a).seconds / 60)), name: a.name, kind: a.kind, planId: a.planId, items, prs: a.prs }
  set({ active: null, sessions: [...s.sessions, log].sort((x, y) => x.t - y.t) })
  return log
}
export const discard = () => { stopRest(); set({ active: null }) }
/** Dumbbell numbers are per hand, so they count twice. Bodyweight moves count about two thirds of you. */
export const volumeOf = (items: ItemLog[], bodyKg: number) => items.reduce((a, i) => { const e = ex(i.exId); return a + workSets(i.sets).reduce((b, x) => b + x.reps * (e.load === 'db' ? x.kg * 2 : e.load === 'bw' ? x.kg + bodyKg * (e.gear.includes('pullup') ? 1 : .65) * (e.compound ? 1 : .3) : x.kg), 0) }, 0)
const THINGS: [number, string, string][] = [[45000, 'loaded bus', 'loaded buses'], [6000, 'elephant', 'elephants'], [1500, 'hippo', 'hippos'], [500, 'grand piano', 'grand pianos'], [190, 'gorilla', 'gorillas'], [90, 'fridge', 'fridges'], [30, 'big dog', 'big dogs']]
export function likeLifting(kg: number) { const t = THINGS.find(x => kg >= x[0] * 1.5) ?? THINGS[THINGS.length - 1], n = Math.max(1, Math.round(kg / t[0])); return `${n} ${n === 1 ? t[1] : t[2]}` }
