import { beforeEach, describe, expect, it } from 'vitest'
import { live, PROFILE, store } from './person'
import { addDays, at } from '../src/lib/dates'
import { dayNote, dayReport, lastOf, monthNote, monthReport, news, reportMonths } from '../src/lib/reports'
import { buildPlan } from '../src/train/planner'
import type { DayLog, SessionLog } from '../src/lib/store'
const { useApp, checkIn, goals, planInput, waterGoal } = store
const K = '2026-03-18', state = () => useApp.getState()
const food = (kcal: number, protein: number, carbs: number, fat: number) => [{ id: 'm', t: at(K, '13:00'), name: 'Food', via: 'manual' as const, items: [{ name: 'Food', portion: '', grams: 0, kcal, protein, carbs, fat, fiber: 0, waterMl: 0 }] }]
const night = (h: number) => ({ start: at(K, '07:00') - h * 3.6e6, end: at(K, '07:00'), awakeMs: 0, wakeUps: 0 })
const push = (day: string, kg = 60, prs = 0): SessionLog => ({ id: day, t: at(day, '18:00'), day, minutes: 62, name: 'Push A', kind: 'push', planId: 'x', prs, items: [{ exId: 'bench', sets: Array.from({ length: 4 }, () => ({ kg, reps: 8, rir: 2, kind: 'work' as const, done: true })) }] })
const put = (d: Partial<DayLog>, sessions: SessionLog[] = []) => useApp.setState(s => ({ days: { ...s.days, [K]: { steps: 0, water: [], food: [], ...d } }, sessions }))
const all = (k = K) => { const r = dayReport(state(), k); return JSON.stringify(r) + JSON.stringify(dayNote(state(), k)) }

beforeEach(() => {
  useApp.setState({ days: {}, sessions: [], cardio: [], checks: [], weights: [{ key: K, kg: 75 }], profile: { ...PROFILE }, plan: buildPlan(planInput(PROFILE)), blockStart: 0, seen: { day: '', month: '', checks: 0 }, now: at(K, '23:30') }); checkIn()
})
const good = () => { const s = state(), g = goals(s); return { steps: 9000, water: [{ id: 'w', t: at(K, '12:00'), ml: 4000 }], food: food(g.kcal, g.protein, g.carbs, g.fat), sleep: night(8) } }

describe('day report', () => {
  it('sums up a strong day', () => {
    put(good(), [push(K, 60, 2)]); const r = dayReport(state(), K)
    expect(r.title).toBe('Strong day'); expect(r.lead).toBe('8 of 8 on target, with 2 new records.'); expect(r.rows.map(x => x.k)).toEqual(['train', 'kcal', 'protein', 'carbs', 'fat', 'water', 'steps', 'sleep'])
    expect(r.expect.map(x => x.title)).toContain('Soreness'); expect(r.expect.find(x => x.title === 'Soreness')!.text).toMatch(/^Chest/); expect(r.focus).toMatch(/Do the same again/); expect(r.next).not.toBeNull()
  })
  it('puts protein first when it was short', () => { const g = goals(state()); put({ ...good(), food: food(g.kcal, g.protein - 40, g.carbs + 40, g.fat) }); const r = dayReport(state(), K); expect(r.rows.find(x => x.k === 'protein')!.word).toBe('40 g short'); expect(r.focus).toMatch(/Protein first, you were 40 g short/) })
  it('lets calories drift, but not macros', () => { const g = goals(state()); put({ ...good(), food: food(g.kcal + 200, g.protein, g.carbs, g.fat + 22) }); const w = (k: string) => dayReport(state(), K).rows.find(x => x.k === k)!; expect(w('kcal').word).toBe('In range'); expect(w('fat').word).toBe('22 g over') })
  it('tells fat from water', () => {
    const g = goals(state()); put({ ...good(), food: food(g.kcal + 900, g.protein, g.carbs + 225, g.fat) }); const n = dayReport(state(), K).expect[0]
    expect(n.title).toBe('Weight: a touch up'); const grams = Number(/at most (\d+) g/.exec(n.text)![1]), kcal = Number(/About ([\d,]+) kcal/.exec(n.text)![1].replace(',', '')); expect(Math.abs(grams - kcal / 7.7)).toBeLessThan(7)
  })
  it('asks about a half-empty log instead of judging it', () => { put({ ...good(), food: food(700, 40, 80, 20) }); const r = dayReport(state(), K); expect(r.patchy).toBe(true); expect(r.expect.some(x => x.title.startsWith('Weight'))).toBe(false); expect(r.focus).toMatch(/eat up to your goal/) })
  it('never praises eating far too little', () => { const g = goals(state()); put({ ...good(), food: food(g.kcal * .65, g.protein * .7, g.carbs * .6, g.fat * .6) }, [push(K)]); expect(all()).toMatch(/bigger gap than your body likes/); expect(dayReport(state(), K).focus).toMatch(/Protein first/) })
  it('stays kind on an empty day', () => { put({ steps: 1200 }); const r = dayReport(state(), K); expect(r.title).toBe('Quiet day'); expect(r.lead).toMatch(/that is fine/); expect(dayNote(state(), K).text).toMatch(/^Nothing logged for food or training, and that is fine\. %water% L/); expect(all()).not.toMatch(/fail|bad|lazy|should have|guilt|cheat|NaN|undefined|Infinity/i) })
  it('counts a planned rest day as done', () => { put(good(), [push(addDays(K, -1)), push(addDays(K, -2)), push(addDays(K, -3)), push(addDays(K, -4)), push(addDays(K, -5)), push(addDays(K, -6))]); const r = dayReport(state(), K); expect(r.rows[0].value).toBe('Rest day'); expect(r.rows[0].fit).toBe('hit') })
  it('writes a short notification with room for live numbers', () => {
    put(good(), [push(K)]); const n = dayNote(state(), K); expect(n.title).toBe('Strong day, Test'); expect(n.text).toContain('%steps% steps'); expect(n.text).toContain('%water% L'); expect(n.text).toContain('What to expect: weight '); expect(n.text.length).toBeLessThan(330)
  })
  it('uses the water goal of a training day', () => { put(good(), [push(K)]); expect(dayReport(state(), K).rows.find(x => x.k === 'water')!.goal).toBe(`${(waterGoal(state(), K) / 1000).toFixed(2)} L`) })
})

describe('month report', () => {
  const year = () => { live({ offset: -650, steps: 6000, seed: 2 }, 75, '2026-01-05'); useApp.setState(s => ({ plan: buildPlan(planInput(PROFILE)), sessions: s.sessions.map((x, i) => ({ ...push(x.day, 60 + i * .15), minutes: 60 })) })) }
  it('knows month ends', () => { expect(lastOf('2026-02')).toBe('2026-02-28'); expect(lastOf('2028-02')).toBe('2028-02-29'); expect(lastOf('2026-12')).toBe('2026-12-31') })
  it('explains the month, and the goals that came out of it', () => {
    year(); const r = monthReport(state(), '2026-02')
    expect(r.name).toBe('February'); expect(r.next).toBe('March'); expect(r.over).toBe(true); expect(r.days).toBe(28); expect(r.weight).not.toBeNull(); expect(r.lifts[0].now).toBeGreaterThan(r.lifts[0].was)
    expect(r.check!.key).toBe('2026-03-01'); expect(r.now.kcal).toBe(state().checks.find(c => c.key === '2026-03-01')!.now.kcal); expect(r.stats[0].was).not.toBe(''); expect(r.see).toHaveLength(3); expect(r.changes.length).toBeGreaterThan(1)
    expect(JSON.stringify(r)).not.toMatch(/NaN|undefined|Infinity/); expect(JSON.stringify(monthNote(state(), '2026-02'))).not.toMatch(/NaN|undefined|Infinity/)
  })
  it('works while the month is still going, and for a month with nothing in it', () => { year(); expect(monthReport(state(), '2026-03').over).toBe(false); const e = monthReport(state(), '2025-06'); expect(e.weight).toBeNull(); expect(JSON.stringify(e)).not.toMatch(/NaN|undefined|Infinity/); expect(reportMonths(state())).toEqual(['2026-03', '2026-02', '2026-01']) })
  it('reads the waist next to the scale', () => {
    year(); const w = (kg: number, waist: number) => { useApp.setState({ weights: [{ key: '2026-02-02', kg: 76, waist: 86 }, { key: '2026-02-12', kg: 76 + kg / 2 }, { key: '2026-02-20', kg: 76 + kg }, { key: '2026-02-27', kg: 76 + kg * 1.2, waist }] }); return monthReport(state(), '2026-02').changes[0] }
    expect(w(0, 84.5).title).toBe('Same weight, smaller waist'); expect(w(2, 88).text).toMatch(/part of it is fat/); expect(w(2, 86).text).toMatch(/muscle, water/); expect(w(-1.2, 85).text).toMatch(/strength held/)
  })
})

describe('what is new', () => {
  it('shows one thing at a time, and goes away once seen', () => {
    live({ offset: -650, steps: 6000, seed: 2 }, 57, '2026-01-05'); useApp.setState({ now: at('2026-03-01', '09:00') }); checkIn() // 1 March
    expect(news(state())).toEqual({ k: 'month', id: '2026-02' }); useApp.setState(s => ({ seen: { ...s.seen, month: '2026-02' } })); expect(news(state())).toEqual({ k: 'goals' })
    useApp.setState(s => ({ seen: { ...s.seen, checks: s.checks.length } })); expect(news(state())).toEqual({ k: 'day', id: '2026-02-28' }); useApp.setState(s => ({ seen: { ...s.seen, day: '2026-02-28' } })); expect(news(state())).toBeNull()
  })
  it('is silent for someone who just started', () => expect(news(state())).toBeNull())
})
