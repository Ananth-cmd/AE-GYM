import type { Exercise } from './exercises'
import type { Experience, Sex } from '../lib/science'

export type SetKind = 'warm' | 'work' | 'drop' | 'fail'
export interface SetLog { kg: number; reps: number; rir?: number; kind: SetKind; done: boolean; t?: number; pr?: boolean }
/** range: the reps you were aiming for that day. */
export interface PastEntry { t: number; sets: SetLog[]; range?: [number, number] }

const Y = 86_400_000
/** Epley, counting reps left in the tank. Only trusted up to 15 total reps. */
export const e1rm = (kg: number, reps: number, rir = 0) => kg * (1 + Math.min(reps + rir, 15) / 30)
export const weightFor = (max: number, reps: number, rir: number) => max / (1 + Math.min(reps + rir, 15) / 30)
export const roundTo = (kg: number, inc: number) => inc ? Math.max(0, Math.round(kg / inc) * inc) : 0
const floorTo = (kg: number, inc: number) => inc ? Math.max(0, Math.floor(kg / inc) * inc) : 0
export const workSets = (s: SetLog[]) => s.filter(x => x.done && x.kind !== 'warm' && x.reps > 0)

export function startingWeight(e: Exercise, b: { weightKg: number; sex: Sex; experience: Experience }) {
  if (!e.start) return 0
  const level = b.experience === 'beginner' ? 0.55 : b.experience === 'advanced' ? 1.25 : 0.9
  const upper = e.primary.some(m => ['chest', 'front_delt', 'side_delt', 'rear_delt', 'lats', 'upper_back', 'biceps', 'triceps'].includes(m))
  const sex = b.sex === 'male' ? 1 : upper ? 0.55 : 0.72
  const kg = floorTo(Math.min(b.weightKg, 110) * e.start * level * sex, e.inc)
  return e.load === 'bar' ? Math.max(e.id === 'ez_curl' || e.id === 'skull' ? 10 : 20, kg) : Math.max(e.inc, kg)
}

export interface Goalpost { kg: number; reps: number; move: 'start' | 'up' | 'rep' | 'hold' | 'down' | 'back' | 'deload'; why: string }
/** Double progression: fill the rep range first, then add weight. */
export function nextTarget(e: Exercise, range: [number, number], history: PastEntry[], body: { weightKg: number; sex: Sex; experience: Experience }, opt: { deload?: boolean; now?: number; rir?: number } = {}): Goalpost {
  const [lo, hi] = range, now = opt.now ?? Date.now()
  const past = history.map(h => ({ t: h.t, sets: workSets(h.sets), range: h.range })).filter(h => h.sets.length).sort((a, b) => b.t - a.t)
  if (!past.length) {
    const kg = startingWeight(e, body)
    return { kg, reps: lo, move: 'start', why: e.load === 'bw' ? 'First time. Find a version you can do with clean form.' : 'First time, so this is a light guess. Adjust after set one and the app learns your real strength.' }
  }
  const last = past[0], kg = Math.max(...last.sets.map(s => s.kg))
  const top = last.sets.filter(s => s.kg === kg), low = Math.min(...top.map(s => s.reps))
  // You picked other reps for this lift, so the old weight says little. Work it out again from your strength.
  if (last.range && Math.abs(last.range[0] - lo) + Math.abs(last.range[1] - hi) > 2 && kg > 0 && e.inc) {
    const easy = opt.deload || now - last.t > 21 * Y ? 0.9 : 1, to = roundTo(weightFor(Math.max(...last.sets.map(s => e1rm(s.kg, s.reps))), lo, 2) * easy, e.inc)
    return { kg: Math.max(e.inc, to), reps: lo, move: 'start', why: `New rep range, so the weight is worked out again from your last ${kg} kg.` }
  }
  if (opt.deload) return { kg: roundTo(kg * 0.9, e.inc), reps: lo, move: 'deload', why: 'Deload week. Easy, crisp reps so fatigue can drop.' }
  if (now - last.t > 21 * Y) return { kg: roundTo(kg * 0.9, e.inc), reps: lo, move: 'back', why: 'It has been over three weeks. Start a little lighter, it comes back fast.' }
  if (low >= hi) {
    if (!e.inc) return { kg, reps: hi + 2, move: 'rep', why: 'You own this range. Add reps or slow the way down.' }
    return { kg: kg + e.inc, reps: lo, move: 'up', why: `Every set reached ${hi}. Add ${e.inc} kg and build back up.` }
  }
  const missed = (h: typeof last) => h.sets.reduce((s, x) => s + x.reps, 0) / h.sets.length < lo
  if (missed(last) && past[1] && missed(past[1]) && kg > 0) return { kg: roundTo(kg * 0.925, e.inc), reps: Math.min(hi, lo + 1), move: 'down', why: 'Two sessions under the range. Drop a little and rebuild with better reps.' }
  if (missed(last)) return { kg, reps: lo, move: 'hold', why: `Same weight. Get every set to at least ${lo}.` }
  return { kg, reps: Math.min(hi, low + 1), move: 'rep', why: `Same weight. Get every set to ${Math.min(hi, low + 1)}.` }
}

/** After a set, decide the next one from how many reps were left. */
export function adjustNext(e: Exercise, set: { kg: number; reps: number; rir?: number }, goal: { lo: number; hi: number; rir: number }): { kg: number; why: string } | null {
  if (!e.inc || set.kg <= 0 || set.rir === undefined) return null
  const at = set.reps + set.rir - goal.rir
  if (at > goal.hi + 1) { const kg = Math.max(set.kg + e.inc, roundTo(weightFor(e1rm(set.kg, set.reps, set.rir), goal.lo + 1, goal.rir), e.inc)); return { kg: Math.min(kg, roundTo(set.kg * 1.2, e.inc) || set.kg + e.inc, Math.max(set.kg + e.inc, set.kg * 1.2)), why: 'That was too easy. Go heavier.' } }
  if (at < goal.lo - 1) { const kg = Math.min(set.kg - e.inc, roundTo(weightFor(e1rm(set.kg, set.reps, set.rir), goal.lo + 1, goal.rir), e.inc)); return { kg: Math.max(e.load === 'bar' ? 10 : 0, kg), why: 'Heavier than planned. Drop a little to stay in range.' } }
  return null
}

/** Three quick ramp-up sets for the big lifts. */
export function warmups(e: Exercise, kg: number): { kg: number; reps: number }[] {
  if (!e.compound || kg <= 0) return []
  const bar = e.load === 'bar' ? 20 : 0
  if (kg <= bar + e.inc * 2) return [{ kg: bar || roundTo(kg * 0.5, e.inc), reps: 10 }]
  const out = [[0.5, 8], [0.7, 5], [0.85, 2]].map(([p, reps]) => ({ kg: Math.max(bar, roundTo(kg * p, e.inc)), reps }))
  return out.filter((x, i) => x.kg < kg && (i === 0 || x.kg > out[i - 1].kg))
}

export interface Pr { kind: '1rm' | 'weight' | 'reps'; text: string }
export function findPr(set: SetLog, history: PastEntry[], sameSession: SetLog[] = []): Pr | null {
  const old = [...history.flatMap(h => workSets(h.sets))]
  if (!old.length || set.kind === 'warm' || !set.reps) return null
  const all = [...old, ...workSets(sameSession)]
  if (set.kg > Math.max(...all.map(s => s.kg))) return { kind: 'weight', text: `Heaviest ever: ${set.kg} kg` }
  if (set.kg === 0) return set.reps > Math.max(...all.map(s => s.reps)) ? { kind: 'reps', text: `Most reps ever: ${set.reps}` } : null
  const best = Math.max(...all.map(s => e1rm(s.kg, s.reps)))
  if (set.reps <= 15 && e1rm(set.kg, set.reps) > best + 0.05) return { kind: '1rm', text: `Strongest set ever, est. max ${Math.round(e1rm(set.kg, set.reps))} kg` }
  return null
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
/** Plates for each side of the bar. */
export function plates(total: number, bar = 20) {
  let side = (total - bar) / 2
  const out: number[] = []
  for (const p of PLATES) while (side >= p - 1e-6) { out.push(p); side -= p }
  return { side: out, left: Math.round(side * 200) / 100 }
}
