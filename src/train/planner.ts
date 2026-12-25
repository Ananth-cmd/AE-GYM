import { ex, usable, MUSCLES, type Exercise, type Joint, type Muscle, type Setup } from './exercises'
import type { Experience, Goal } from '../lib/science'

export type Role = 'main' | 'second' | 'iso'
export interface Slot { exId: string; sets: number; lo: number; hi: number; rest: number; role: Role; note?: string }
export type Kind = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full'
/** mine: you changed this day yourself, so a rebuilt plan keeps it. */
export interface Session { id: string; name: string; kind: Kind; focus: string; slots: Slot[]; mine?: boolean }
export interface Plan { createdAt: number; split: string; sessions: Session[]; source: 'engine' | 'ai'; summary: string }
export interface PlanInput { goal: Goal; experience: Experience; days: number; minutes: number; setup: Setup; avoid: Joint[]; priority: Muscle[] }

type Pool = string[]
// Each pool is ordered by how well it fits a muscle-building plan: stable, easy to overload, big stretch.
const P = {
  press: ['bench', 'machine_press', 'db_bench', 'deficit_pushup'],
  pressB: ['machine_press', 'db_bench', 'bench', 'deficit_pushup', 'decline_pushup'],
  incline: ['incline_db', 'smith_incline', 'incline_bench', 'decline_pushup', 'deficit_pushup'],
  inclineB: ['smith_incline', 'incline_bench', 'incline_db', 'decline_pushup', 'deficit_pushup'],
  fly: ['cable_fly', 'pec_deck', 'db_fly', 'deficit_pushup'],
  ohp: ['db_ohp', 'machine_ohp', 'ohp', 'pike'],
  side: ['cable_lat', 'machine_lat', 'db_lat', 'lean_lat', 'wall_lat'],
  sideB: ['db_lat', 'machine_lat', 'lean_lat', 'cable_lat', 'wall_lat'],
  rear: ['rev_pec', 'cable_rear', 'db_rear', 'face_pull', 'prone_y'],
  triLong: ['oh_cable', 'skull', 'db_oh_ext', 'bw_ext', 'diamond'],
  tri: ['pushdown', 'oh_cable', 'skull', 'db_oh_ext', 'diamond', 'bw_ext'],
  vert: ['pullup', 'pulldown', 'neutral_pulldown', 'one_row', 'chinup', 'towel_row'],
  vertB: ['pulldown', 'neutral_pulldown', 'pullup', 'one_row', 'chinup', 'towel_row'],
  row: ['chest_row', 'cable_row', 'db_chest_row', 'bar_row', 'inv_row', 'towel_row'],
  rowB: ['cable_row', 'bar_row', 'chest_row', 'db_chest_row', 'inv_row', 'towel_row'],
  lat: ['pullover', 'one_row', 'db_pullover', 'pullup', 'towel_row'],
  curl: ['bayesian', 'incline_curl', 'ez_curl', 'hammer', 'chinup', 'towel_curl'],
  curlB: ['preacher', 'ez_curl', 'hammer', 'incline_curl', 'bayesian', 'chinup', 'towel_curl'],
  hammer: ['hammer', 'towel_curl'],
  squat: ['squat', 'hack', 'smith_squat', 'leg_press', 'bulgarian', 'goblet', 'bw_bulgarian'],
  squatB: ['hack', 'leg_press', 'smith_squat', 'bulgarian', 'goblet', 'step_up', 'bw_bulgarian'],
  single: ['bulgarian', 'leg_press', 'goblet', 'step_up', 'bw_bulgarian'],
  quad: ['leg_ext', 'rev_nordic', 'goblet', 'step_up'],
  hinge: ['rdl', 'db_rdl', 'hip_thrust', 'sl_rdl', 'bridge'],
  hingeB: ['hip_thrust', 'db_rdl', 'rdl', 'sl_rdl', 'bridge'],
  ham: ['seated_curl', 'lying_curl', 'slide_curl'],
  calf: ['calf', 'press_calf', 'sl_calf'],
  abs: ['cable_crunch', 'leg_raise', 'rev_crunch', 'plank']
} satisfies Record<string, Pool>
type PoolName = keyof typeof P
type T = [PoolName, number, Role]
type Tpl = { name: string; kind: Kind; focus: string; slots: T[] }

const pushA: Tpl = { name: 'Push A', kind: 'push', focus: 'Heavy chest', slots: [['press', 4, 'main'], ['ohp', 3, 'second'], ['fly', 3, 'iso'], ['side', 3, 'iso'], ['triLong', 3, 'iso']] }
const pullA: Tpl = { name: 'Pull A', kind: 'pull', focus: 'Lat width', slots: [['vert', 4, 'main'], ['row', 3, 'second'], ['lat', 2, 'iso'], ['rear', 3, 'iso'], ['curl', 3, 'iso']] }
const legsA: Tpl = { name: 'Legs A', kind: 'legs', focus: 'Quads', slots: [['squat', 4, 'main'], ['hinge', 3, 'second'], ['quad', 3, 'iso'], ['ham', 2, 'iso'], ['calf', 3, 'iso'], ['abs', 3, 'iso']] }
const pushB: Tpl = { name: 'Push B', kind: 'push', focus: 'Upper chest and shoulders', slots: [['inclineB', 4, 'main'], ['pressB', 3, 'second'], ['sideB', 4, 'iso'], ['fly', 2, 'iso'], ['tri', 3, 'iso']] }
const pullB: Tpl = { name: 'Pull B', kind: 'pull', focus: 'Back thickness', slots: [['rowB', 4, 'main'], ['vertB', 3, 'second'], ['rear', 3, 'iso'], ['curlB', 3, 'iso'], ['hammer', 2, 'iso']] }
const legsB: Tpl = { name: 'Legs B', kind: 'legs', focus: 'Glutes and hamstrings', slots: [['hingeB', 4, 'main'], ['squatB', 3, 'second'], ['ham', 3, 'iso'], ['quad', 2, 'iso'], ['calf', 3, 'iso'], ['abs', 3, 'iso']] }
const upperA: Tpl = { name: 'Upper A', kind: 'upper', focus: 'Heavy press and pull', slots: [['press', 3, 'main'], ['row', 3, 'main'], ['ohp', 2, 'second'], ['vertB', 3, 'second'], ['side', 3, 'iso'], ['triLong', 2, 'iso'], ['curl', 2, 'iso']] }
const lowerA: Tpl = { name: 'Lower A', kind: 'lower', focus: 'Quads', slots: legsA.slots }
const upperB: Tpl = { name: 'Upper B', kind: 'upper', focus: 'Upper chest and lats', slots: [['vert', 3, 'main'], ['inclineB', 3, 'main'], ['rowB', 3, 'second'], ['fly', 2, 'iso'], ['rear', 3, 'iso'], ['sideB', 3, 'iso'], ['curlB', 2, 'iso'], ['tri', 2, 'iso']] }
const lowerB: Tpl = { name: 'Lower B', kind: 'lower', focus: 'Glutes and hamstrings', slots: legsB.slots }
const fullA: Tpl = { name: 'Full A', kind: 'full', focus: 'Squat and press', slots: [['squat', 3, 'main'], ['press', 3, 'main'], ['row', 3, 'second'], ['ham', 2, 'iso'], ['side', 3, 'iso'], ['curl', 2, 'iso'], ['calf', 2, 'iso']] }
const fullB: Tpl = { name: 'Full B', kind: 'full', focus: 'Hinge and pull', slots: [['hinge', 3, 'main'], ['vert', 3, 'main'], ['incline', 3, 'second'], ['quad', 3, 'iso'], ['rear', 2, 'iso'], ['triLong', 2, 'iso'], ['abs', 3, 'iso']] }
const fullC: Tpl = { name: 'Full C', kind: 'full', focus: 'Everything, lighter', slots: [['squatB', 3, 'main'], ['pressB', 3, 'main'], ['rowB', 3, 'second'], ['hingeB', 2, 'second'], ['sideB', 3, 'iso'], ['curlB', 2, 'iso'], ['tri', 2, 'iso']] }

const SPLITS: Record<number, { name: string; days: Tpl[] }> = {
  2: { name: 'Full body', days: [fullA, fullB] },
  3: { name: 'Full body', days: [fullA, fullB, fullC] },
  4: { name: 'Upper / Lower', days: [upperA, lowerA, upperB, lowerB] },
  5: { name: 'Push Pull Legs + Upper Lower', days: [pushA, pullA, legsA, upperB, lowerB] },
  6: { name: 'Push Pull Legs', days: [pushA, pullA, legsA, pushB, pullB, legsB] }
}

/** Weekly sets for growth, counting secondary work as half a set. [enough, plenty] */
const BAND: Record<Muscle, [number, number]> = {
  chest: [10, 18], front_delt: [4, 16], side_delt: [8, 16], rear_delt: [6, 16], lats: [10, 18], upper_back: [10, 20], biceps: [8, 18], triceps: [8, 18],
  forearms: [0, 14], quads: [10, 18], hamstrings: [8, 16], glutes: [6, 18], calves: [6, 12], abs: [5, 12], lower_back: [0, 12]
}
export function volumeBand(m: Muscle, i: Pick<PlanInput, 'experience' | 'goal' | 'priority'>): [number, number] {
  const k = i.experience === 'beginner' ? 0.7 : i.experience === 'advanced' ? 1.2 : 1
  let [a, b] = BAND[m]
  a *= k; b *= k * (i.goal === 'lose' ? 0.9 : 1)
  if (i.priority.includes(m)) { a = (a + b) / 2; b *= 1.15 }
  return [Math.round(a), Math.round(b)]
}
export const REST: Record<Role, number> = { main: 180, second: 120, iso: 90 }

export function weeklyVolume(sessions: { slots: { exId: string; sets: number }[] }[]) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0])) as Record<Muscle, number>
  for (const s of sessions) for (const x of s.slots) addSets(v, ex(x.exId), x.sets)
  return v
}
export function addSets(v: Record<Muscle, number>, e: Exercise, n: number) { e.primary.forEach(m => { v[m] += n }); e.secondary.forEach(m => { v[m] += n / 2 }) }
/** Rough session length: 45 s per set, the rest between sets, warm-ups and walking between stations. */
export const estMinutes = (slots: Pick<Slot, 'sets' | 'rest' | 'role'>[]) => Math.round((5 * 60 + slots.reduce((t, s) => t + s.sets * 45 + (s.sets - 1) * s.rest + 75 + (s.role === 'main' ? 150 : 0), 0)) / 60)
/** No muscle benefits from more than about 11 sets in one session. */
export const SESSION_CAP = 11

export function buildPlan(i: PlanInput): Plan {
  const days = Math.min(6, Math.max(2, i.days)), split = SPLITS[days]
  const used = new Set<string>()
  const start = i.experience === 'beginner' ? -1 : 0
  const sessions: Session[] = split.days.map((t, d) => {
    const mine = new Set<string>()
    const slots: Slot[] = []
    for (const [pool, sets, role] of t.slots) {
      const ok = (P[pool] as Pool).filter(id => !mine.has(id) && usable(ex(id), i.setup, i.avoid))
      const id = ok.find(x => !used.has(x)) ?? ok[0]
      if (!id) continue
      mine.add(id); used.add(id)
      const e = ex(id)
      slots.push({ exId: id, sets: Math.max(2, sets + start), lo: e.reps[0], hi: e.reps[1], rest: REST[role], role })
    }
    return { id: `s${d}`, name: t.name, kind: t.kind, focus: t.focus, slots }
  })
  tune(sessions, i)
  return { createdAt: Date.now(), split: split.name, sessions, source: 'engine', summary: '' }
}

/** Adds or trims sets until every muscle is inside its weekly band and every session fits the time you have. */
export function tune(sessions: Session[], i: PlanInput) {
  const top = i.experience === 'advanced' ? 5 : 4, limit = i.minutes + 5
  const inSession = (s: Session, m: Muscle) => weeklyVolume([s])[m]
  const over = (m: Muscle, v: number) => v - volumeBand(m, i)[1]
  for (let n = 0; n < 80; n++) {
    const v = weeklyVolume(sessions)
    const short = MUSCLES.map(m => ({ m, gap: volumeBand(m, i)[0] - v[m] })).filter(x => x.gap > 0.4).sort((a, b) => b.gap - a.gap)
    let done = true
    for (const { m } of short) {
      const c = sessions.flatMap(s => s.slots.filter(x => ex(x.exId).primary.includes(m) && x.sets < top).map(x => ({ s, x })))
        .filter(({ s, x }) => estMinutes(s.slots) + (45 + x.rest) / 60 <= limit && inSession(s, m) + 1 <= SESSION_CAP && ex(x.exId).primary.every(p => over(p, v[p] + 1) <= 0))
        .sort((a, b) => a.x.sets - b.x.sets || estMinutes(a.s.slots) - estMinutes(b.s.slots))[0]
      if (c) { c.x.sets++; done = false; break }
    }
    if (done) break
  }
  for (let n = 0; n < 80; n++) {
    const v = weeklyVolume(sessions)
    const m = MUSCLES.find(m => over(m, v[m]) > 0.4)
    if (!m) break
    const c = sessions.flatMap(s => s.slots).filter(x => ex(x.exId).primary.includes(m) && x.sets > 2).sort((a, b) => Number(a.role !== 'iso') - Number(b.role !== 'iso') || b.sets - a.sets)[0]
    if (!c) break
    c.sets--
  }
  for (const s of sessions) for (let n = 0; n < 40 && estMinutes(s.slots) > limit; n++) {
    const v = weeklyVolume(sessions)
    const spare = (x: Slot) => Math.min(...ex(x.exId).primary.map(m => v[m] - volumeBand(m, i)[0])) - (x.role === 'iso' ? 0 : 3)
    const cut = s.slots.filter(x => x.sets > 2).sort((a, b) => spare(b) - spare(a))[0]
    if (cut) cut.sets--
    else if (s.slots.length > 3) s.slots.splice(s.slots.lastIndexOf([...s.slots].reverse().find(x => x.role === 'iso') ?? s.slots[s.slots.length - 1]), 1)
    else break
  }
}

/** Six-week block: ease in, build, push, then recover. */
export interface Week { n: number; label: string; rir: number; setMul: number; loadMul: number; why: string }
export function blockWeek(completed: number, daysPerWeek: number, experience: Experience): Week {
  const n = Math.floor(completed / Math.max(1, daysPerWeek)) % 6
  const rir = (experience === 'beginner' ? [3, 3, 2, 2, 2, 4] : [3, 2, 2, 1, 1, 4])[n]
  const label = ['Ease in', 'Build', 'Build', 'Hard', 'Peak', 'Deload'][n]
  const why = ['Slightly fewer sets while your joints and technique settle in.', 'Full sets, stopping two or three reps before failure.', 'Same sets, beat last week by a rep or a little weight.', 'Closer to failure now, so each set counts for more.', 'Your hardest week. Isolation moves can go all the way.', 'Half the sets and lighter weights, to rest your joints and head. You will not lose muscle.'][n]
  return { n: n + 1, label, rir, setMul: n === 0 ? 0.8 : n === 5 ? 0.5 : 1, loadMul: n === 5 ? 0.9 : 1, why }
}

/** Changing days per week keeps you in the same week of the block, the same share of the way through it. */
export function shiftFor(done: number, shift: number, from: number, to: number) { const at = (done + shift) / Math.max(1, from) % 6; return Math.floor(at + 1e-9) * to + Math.floor((at % 1) * to + 1e-9) - done }

export type Readiness = 'fresh' | 'ok' | 'tired'
export interface Todo extends Slot { rir: number }
/** Today's version of a session, after the week of the block and how you feel. */
export function prescribe(s: Session, w: Week, r: Readiness = 'ok'): Todo[] {
  // The easy first week trims the session as a whole. Rounding every exercise down would cut a third of it.
  const ease = s.slots.map(x => x.sets)
  if (w.setMul === 0.8) for (let cut = Math.round(ease.reduce((a, b) => a + b, 0) * 0.2), i = ease.length - 1, idle = 0; cut > 0 && idle < ease.length; i = (i || ease.length) - 1) if (ease[i] > 2) { ease[i]--; cut--; idle = 0 } else idle++
  return s.slots.map((x, i) => {
    let sets = w.setMul === 0.8 ? ease[i] : Math.max(w.setMul === 0.5 ? 1 : Math.min(2, x.sets), Math.round(x.sets * w.setMul)), rir = w.rir
    if (r === 'tired' && w.setMul !== 0.5) { if (sets > 2) sets--; rir++ }
    if (w.label === 'Peak' && x.role === 'iso' && r !== 'tired') rir = 0
    return { ...x, sets, rir }
  })
}

export interface DayAdvice { rest: boolean; reason: string }
export function restAdvice(trainedDays: Set<string>, last: (n: number) => string, days: number): DayAdvice {
  let streak = 0
  while (trainedDays.has(last(streak + 1))) streak++
  const week = [1, 2, 3, 4, 5, 6].filter(n => trainedDays.has(last(n))).length
  const max = days <= 3 ? 1 : days === 4 ? 2 : days === 5 ? 3 : 6
  if (streak >= max) return { rest: true, reason: streak === 1 ? 'You trained everything yesterday. Muscles need about 48 hours before the next full session.' : `${streak} days in a row. Growth happens while you recover, so take today off.` }
  if (week >= days) return { rest: true, reason: `You already did all ${days} sessions in the last week. Recover today.` }
  return { rest: false, reason: '' }
}
