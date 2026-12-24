import { at, addDays } from './dates'
/** Raw screen events from Android's usage history. */
export interface ScreenEvent { t: number; k: 'on' | 'off' | 'unlock' | 'lock' | 'shutdown' | 'startup' }
export interface Night { start: number; end: number; awakeMs: number; wakeUps: number }

const MIN = 60_000
/** Turns events into the stretches when the phone was really being used. */
export function usePeriods(events: ScreenEvent[], from: number, to: number) {
  const ev = [...events].sort((a, b) => a.t - b.t)
  const out: { a: number; b: number; unlocked: boolean }[] = []
  let on: number | null = null, unlocked = false, locked = true
  for (const e of ev) {
    if (e.k === 'unlock') { locked = false; if (on !== null) unlocked = true }
    else if (e.k === 'lock') locked = true
    else if (e.k === 'on') { if (on === null) { on = e.t; unlocked = !locked } }
    else if (e.k === 'off' || e.k === 'shutdown') { if (on !== null) { out.push({ a: on, b: e.t, unlocked }); on = null; unlocked = false } if (e.k === 'shutdown') locked = true }
  }
  if (on !== null) out.push({ a: on, b: to, unlocked: unlocked || !ev.some(e => e.k === 'lock' || e.k === 'unlock') })
  // A screen that lit up for a notification and was never unlocked is not you being awake.
  // Phones without a lock screen never report an unlock, so there 20 seconds of screen counts as use.
  const lockless = !ev.some(e => e.k === 'lock' || e.k === 'unlock'), least = lockless ? MIN / 3 : 3 * MIN
  return out.filter(p => p.b > from && p.a < to && (p.unlocked || p.b - p.a > least))
}

/** Is picking up the phone at `t` a check in the night, or you waking up / not asleep yet? */
export function midNight(t: number, asleepSoFar: number) {
  if (asleepSoFar < 90 * MIN) return false
  const h = new Date(t).getHours()
  return h < 5 || (h < 10 && asleepSoFar < 4.5 * 60 * MIN)
}

/**
 * Sleep = the longest stretch with the phone off between last evening and this afternoon.
 * Short checks (under 15 minutes) in the middle of the night do not split it, they count as awake time.
 */
export function detectNight(events: ScreenEvent[], day: string, now = Date.now()): Night | null {
  const from = at(addDays(day, -1), '18:00'), to = Math.min(at(day, '15:00'), now)
  if (to <= from || !events.length) return null
  const use = usePeriods(events, from, to)
  if (!use.length) return null
  const gaps: { a: number; b: number }[] = []
  for (let i = 0; i < use.length; i++) {
    const a = use[i].b, b = use[i + 1]?.a
    if (b !== undefined && b > a) gaps.push({ a, b })
  }
  const first = events.reduce((m, e) => Math.min(m, e.t), Infinity)
  if (use[0].a > from && first <= from) gaps.unshift({ a: from, b: use[0].a })
  const long = gaps.filter(g => g.b - g.a >= 40 * MIN)
  let best: Night | null = null, bestSleep = 0
  for (let i = 0; i < long.length; i++) {
    let end = long[i].b, awake = 0, ups = 0
    const consider = () => { const s = end - long[i].a - awake; if (s > bestSleep) { bestSleep = s; best = { start: long[i].a, end, awakeMs: awake, wakeUps: ups } } }
    consider()
    for (let j = i + 1; j < long.length; j++) {
      const between = long[j].a - end
      if (between > 15 * MIN || !midNight(end, end - long[i].a - awake)) break
      awake += between; ups++; end = long[j].b; consider()
    }
  }
  return bestSleep >= 3 * 60 * MIN ? best : null
}
export const asleepMs = (n: { start: number; end: number; awakeMs?: number }) => n.end - n.start - (n.awakeMs ?? 0)

/** 0-100. Duration is most of it, then how steady the bedtime is. */
export function sleepScore(hours: number, bedShiftMin: number | null, goalH = 8) {
  const d = hours >= goalH ? Math.max(0, 1 - Math.max(0, hours - goalH - 1.5) * 0.15) : Math.max(0, 1 - (goalH - hours) * 0.17)
  const c = bedShiftMin === null ? d : Math.max(0, 1 - Math.max(0, bedShiftMin - 20) / 120)
  return Math.round((d * 0.75 + c * 0.25) * 100)
}
