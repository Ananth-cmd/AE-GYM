/** Sample data for the browser preview (?demo). Never runs on the phone. */
import { addDays, at, dayKey, lastDays } from './dates'
import { FOODS, scale } from './foods'
import { native } from './native'
import { buildPlan, prescribe, blockWeek } from '../train/planner'
import { nextTarget, type PastEntry } from '../train/progression'
import { ex } from '../train/exercises'
import { checkIn, useApp, type DayLog, type Profile, type SessionLog } from './store'
const SPAN = 57
/** Lets the app live through the sample weeks, so the checks and goals have a history. */
export function relive() {
  const today = dayKey(), now = Date.now()
  for (const k of lastDays(SPAN + 1, today)) { useApp.setState({ now: k === today ? now : at(k, '08:00') }); checkIn() }
  useApp.setState(s => ({ now, seen: { ...s.seen, checks: s.checks.length } }))
}
export async function seedDemo() {
  if (new URLSearchParams(location.search).has('keep') && (await native.load()).docs.core) return
  await native.wipe()
  const today = dayKey(), profile: Profile = { name: 'Sam', sex: 'male', birthYear: new Date().getFullYear() - 24, heightCm: 175, startKg: 76, goal: 'recomp', pace: 'steady', experience: 'intermediate', job: 'desk', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: ['side_delt'], likes: ['treadmill'], stepGoal: 8000, hot: true, bed: '23:30', wake: '07:00', createdAt: Date.now() - (SPAN + 1) * 864e5 }
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647
  const plan = buildPlan({ goal: 'recomp', experience: 'intermediate', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: ['side_delt'] })
  const food = (n: string, k = 1) => { const { also: _, ...f } = FOODS.find(f => f.name.startsWith(n))!; return scale(f, k) }
  const days: Record<string, DayLog> = {}, sessions: SessionLog[] = [], hist: Record<string, PastEntry[]> = {}, weights = []
  let count = 0
  for (let i = SPAN; i >= 0; i--) {
    const k = addDays(today, -i), sleep = { start: at(addDays(k, -1), '23:20') + rnd() * 70 * 6e4, end: at(k, '06:40') + rnd() * 60 * 6e4, awakeMs: 0, wakeUps: rnd() > .7 ? 1 : 0 }
    const meals: [string, string, [string, number][]][] = [['08:10', 'Breakfast', [['Oats', 1.4], ['Whey', 1], ['Banana', 1]]], ['13:00', 'Hainanese chicken rice', [['Hainanese', 1], ['Green tea', 1]]], ['19:30', 'Salmon and rice', [['Salmon, cooked', 1.1], ['White rice', 1.1], ['Broccoli', 1]]], ['21:00', 'Greek yogurt', [['Greek yogurt', 1.3]]]]
    const now = Date.now(), hours = Array.from({ length: 24 }, (_, h) => h < 7 || h > 22 ? 0 : Math.round(rnd() * (h === 8 || h === 18 ? 1900 : 560)))
    days[k] = { steps: i ? Math.round(6200 + rnd() * 4800) : hours.slice(0, new Date().getHours() + 1).reduce((a, b) => a + b, 0), hours: i ? undefined : hours.map((x, h) => h > new Date().getHours() ? 0 : x), sleep, water: ['07:05', '09:30', '11:40', '14:00', '16:10', '18:20', '20:30'].slice(0, 4 + Math.floor(rnd() * 4)).map((t, j) => ({ id: `w${i}${j}`, t: at(k, t), ml: 350 })).filter(w => w.t < now), food: meals.filter(m => at(k, m[0]) < now).map(([t, name, f], j) => ({ id: `m${i}${j}`, t: at(k, t), name, items: f.map(([n, x]) => food(n, x)), via: 'search' as const })) }
    if (i % 2 === 1 || i < 3) weights.push({ key: k, kg: Math.round((76 - (SPAN - i) * .02 + (rnd() - .5) * .9) * 10) / 10, waist: i === SPAN ? 84 : i === 23 ? 83.4 : i === 1 ? 82.5 : undefined })
    if (i > 0 && i % 7 !== 5) {
      const s = plan.sessions[count % 6], w = blockWeek(count, 6, 'intermediate'), t = at(k, '18:00'); let prs = 0
      const items = prescribe(s, w).map(x => { const g = nextTarget(ex(x.exId), [x.lo, x.hi], hist[x.exId] ?? [], { weightKg: 76, sex: 'male', experience: 'intermediate' }, { now: t }), sets = Array.from({ length: x.sets }, (_, n) => ({ kg: g.kg, reps: Math.min(x.hi, g.reps + 2 - Math.floor(n / 2)), rir: x.rir, kind: 'work' as const, done: true, t, pr: n === 0 && (hist[x.exId]?.length ?? 0) > 1 && rnd() > .75 })); prs += sets.filter(y => y.pr).length; (hist[x.exId] ??= []).push({ t, sets }); return { exId: x.exId, sets, todo: x } })
      sessions.push({ id: `s${i}`, t, day: k, minutes: 58 + Math.round(rnd() * 16), name: s.name, kind: s.kind, planId: s.id, items, prs }); count++
    }
  }
  const cardio = [6, 4, 2].map(i => ({ id: `c${i}`, t: at(addDays(today, -i), '19:30'), day: addDays(today, -i), mode: 'treadmill' as const, effort: 'easy' as const, minutes: 25, kcal: 158 }))
  const put = (key: string, v: unknown) => native.save({ key, json: JSON.stringify(v) })
  await put('core', { profile, plan, weights, blockStart: Date.now() - (SPAN + 1) * 864e5, chat: [], active: null, best: 0 })
  const months: Record<string, Record<string, DayLog>> = {}; for (const [k, d] of Object.entries(days)) (months[k.slice(0, 7)] ??= {})[k] = d
  for (const [m, d] of Object.entries(months)) await put(`days-${m}`, d)
  await put(`train-${today.slice(0, 4)}`, { sessions, cardio })
}
