import { at, addDays } from './dates'
export interface Sip { t: number; ml: number }
/**
 * Spreads drinks from waking until 90 minutes before bed, so you are not up at night.
 * The first cup is always right after waking.
 */
export function waterPlan(o: { day: string; targetMl: number; cupMl: number; wake: number; bed: string }): Sip[] {
  let bed = at(o.day, o.bed)
  if (bed <= o.wake + 6 * 3_600_000) bed = at(addDays(o.day, 1), o.bed)
  const end = Math.max(bed - 90 * 60_000, o.wake + 4 * 3_600_000)
  const n = Math.max(2, Math.round(o.targetMl / o.cupMl))
  const each = Math.round(o.targetMl / n / 10) * 10
  return Array.from({ length: n }, (_, i) => ({ t: Math.round(o.wake + (end - o.wake) * i / (n - 1)), ml: i === n - 1 ? o.targetMl - each * (n - 1) : each }))
}
/** How much should be in by now. */
export const dueBy = (plan: Sip[], now: number) => plan.filter(s => s.t <= now).reduce((a, s) => a + s.ml, 0)
