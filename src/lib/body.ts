/**
 * Learns how much one particular body burns, from its own food log, weight and activity.
 * The textbook formula is only the first guess. Every check compares it with what really happened and moves towards that,
 * further the more there is to go on. Pure functions, so it can be tested on made-up people.
 */
import { bmr, burnAt, KCAL_PER_KG, tdee, type Activity, type BodyInput } from './science'

export interface LearnDay { key: string; kcal: number; skip?: boolean; weight?: number; steps: number; gymMin: number; cardioKcal: number }
export interface Measure {
  from: string; to: string; span: number; food: number; weighs: number
  /** Average eaten on fully logged days, weight change per week, and the burn that explains both. */
  kcal: number; perWeek: number; burn: number; se: number; act: Activity
}
/** Have and need. */
export interface Missing { span: [number, number]; food: [number, number]; weighs: [number, number] }
/** offset: how far this body sits from the textbook at the same activity. sd: how unsure that still is. */
export interface Belief { offset: number; sd: number }

/** Formulas miss a single person by about this much. */
export const START: Belief = { offset: 0, sd: 330 }
export const NEED = { first: { span: 14, food: 10, weighs: 5, apart: 9 }, month: { span: 21, food: 14, weighs: 6, apart: 14 } }
const median = (v: number[]) => { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2 }
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Days on which everything was probably logged. A day with only breakfast in it would make the burn look too small. */
export function fullDays(days: LearnDay[]) {
  const some = days.filter(d => !d.skip && d.kcal >= 800)
  if (!some.length) return some
  const least = median(some.map(d => d.kcal)) * 0.55
  return some.filter(d => d.kcal >= least)
}
/** What is still needed before a check can say something. */
export function missing(days: LearnDay[], need = NEED.first): Missing {
  const food = fullDays(days)
  return { span: [days.length, need.span], food: [food.length, Math.max(need.food, Math.ceil(days.length * 0.5))], weighs: [days.filter(d => d.weight).length, need.weighs] }
}

/** Reads one stretch of days. Null when there is too little to go on. */
export function measure(days: LearnDay[], need = NEED.first): Measure | null {
  const m = missing(days, need), food = fullDays(days), w = days.flatMap((d, i) => d.weight ? [{ i, kg: d.weight }] : [])
  if (m.span[0] < m.span[1] || m.food[0] < m.food[1] || m.weighs[0] < m.weighs[1] || w[w.length - 1].i - w[0].i < need.apart) return null
  // The middle one of all slopes between two weigh-ins, so one typing mistake or salty dinner cannot tilt the line.
  const slopes: number[] = []
  for (let a = 0; a < w.length; a++) for (let b = a + 1; b < w.length; b++) slopes.push((w[b].kg - w[a].kg) / (w[b].i - w[a].i))
  const slope = median(slopes), level = median(w.map(p => p.kg - slope * p.i)), mid = mean(w.map(p => p.i))
  // Water moves the scale for days at a time, hence the extra third.
  const noise = Math.max(0.5, 1.48 * median(w.map(p => Math.abs(p.kg - level - slope * p.i)))) * 1.3
  const slopeSe = noise / Math.sqrt(w.reduce((s, p) => s + (p.i - mid) ** 2, 0))
  const kcal = mean(food.map(d => d.kcal)), sd = Math.sqrt(mean(food.map(d => (d.kcal - kcal) ** 2)))
  const foodSe = Math.hypot(sd * Math.sqrt(Math.max(0, 1 - food.length / days.length) / food.length), 60)
  const walked = days.filter(d => d.steps > 0)
  return {
    from: days[0].key, to: days[days.length - 1].key, span: days.length, food: food.length, weighs: w.length,
    kcal, perWeek: slope * 7, burn: kcal - slope * KCAL_PER_KG,
    // A kilo is not always 7,700 kcal: muscle holds less, fat more.
    se: Math.hypot(foodSe, slopeSe * KCAL_PER_KG, 0.2 * slope * KCAL_PER_KG),
    act: { steps: walked.length >= 5 ? mean(walked.map(d => d.steps)) : NaN, gymMin: mean(days.map(d => d.gymMin)), cardioKcal: mean(days.map(d => d.cardioKcal)) }
  }
}

/** Bodies and habits change a little, so an old answer slowly becomes less certain. */
export const drift = (b: Belief, days: number): Belief => ({ offset: b.offset, sd: Math.min(START.sd, Math.hypot(b.sd, 120 * Math.sqrt(Math.max(0, days) / 30))) })
/** Weighs what was believed against what was seen, each by how certain it is. */
export function update(was: Belief, offset: number, se: number): Belief {
  // Far outside what was believed: then the belief was surer than it had any right to be.
  const off = Math.abs(offset - was.offset), b = off > 1.5 * Math.hypot(was.sd, se) ? { offset: was.offset, sd: Math.max(was.sd, Math.min(500, Math.sqrt(off ** 2 - se ** 2))) } : was
  const k = b.sd ** 2 / (b.sd ** 2 + se ** 2)
  return { offset: b.offset + k * (offset - b.offset), sd: b.sd * Math.sqrt(1 - k) }
}

export interface Lesson extends Belief {
  burn: number; gap: number
  /** The measured burn is lower than a body can run on, so the log is almost certainly missing food. */
  low: boolean
}
/** Turns a measured burn into the new belief. gap is the distance from the planned textbook burn, so later plan changes still count. */
export function learn(b: BodyInput, was: Belief, seen: { burn: number; se: number; act: Activity }): Lesson {
  const rest = bmr(b), plan = tdee(b), act = { ...seen.act, steps: Number.isFinite(seen.act.steps) ? seen.act.steps : b.stepGoal }, book = burnAt(b, act)
  const now = update(was, clamp(seen.burn, rest * 1.05, plan * 1.7) - book, seen.se), burn = clamp(book + now.offset, rest * 1.1, plan * 1.5)
  return { ...now, burn: Math.round(burn), gap: Math.round(burn - plan), low: seen.burn < rest * 1.15 }
}

export type Kind = 'low' | 'average' | 'high'
/** Set against people of the same size and activity. */
export const bodyKind = (offset: number, burn: number): Kind => offset < -0.07 * burn ? 'low' : offset > 0.07 * burn ? 'high' : 'average'
export const sureness = (sd: number) => sd < 130 ? 'sure' : sd < 200 ? 'fairly sure' : sd < 300 ? 'first idea' : 'guess'
