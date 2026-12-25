import { beforeEach, describe, expect, it } from 'vitest'
import { live, PROFILE, store, type Person } from './person'
import { addDays, at } from '../src/lib/dates'
import { measure, missing, update, START, type LearnDay } from '../src/lib/body'
import { tdee } from '../src/lib/science'
const { useApp, checkIn, goals, goalsOn, setProfile, setSettings, tellBody, quests, bodyOf } = store
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
const days = (n: number, kcal: (i: number) => number, kg: (i: number) => number | undefined): LearnDay[] => Array.from({ length: n }, (_, i) => ({ key: addDays('2026-01-05', i), kcal: kcal(i), weight: kg(i), steps: 8000, gymMin: 60, cardioKcal: 0 }))

describe('measuring one stretch of days', () => {
  it('works the burn out by hand', () => { const m = measure(days(28, () => 2300, i => 80 - i * .05))!; expect(m.perWeek).toBeCloseTo(-.35, 5); expect(m.burn).toBeCloseTo(2300 + 385, 0) })
  it('says nothing without enough to go on', () => {
    expect(measure(days(10, () => 2300, () => 80))).toBeNull(); expect(measure(days(28, i => i < 6 ? 2300 : 0, () => 80))).toBeNull(); expect(measure(days(28, () => 2300, i => i < 3 ? 80 : undefined))).toBeNull()
    expect(measure(days(28, () => 2300, i => i < 6 ? 80 : undefined))).toBeNull() // six weigh-ins, all in the first week
    expect(missing(days(7, () => 2300, i => i % 2 ? 80 : undefined)).weighs).toEqual([3, 5])
  })
  it('ignores a typing mistake on the scale', () => { const m = measure(days(28, () => 2300, i => i === 25 ? 97 : 80))!; expect(Math.abs(m.burn - 2300)).toBeLessThan(30) })
  it('leaves out half-logged days, days you left out, and empty days', () => {
    const a = days(28, i => i % 4 ? 2400 : 900, () => 80); expect(measure(a)!.kcal).toBe(2400); expect(measure(a)!.food).toBe(21)
    const b = days(28, i => i === 3 ? 6000 : 2400, () => 80); b[3].skip = true; expect(measure(b)!.kcal).toBe(2400)
  })
  it('trusts good data more than thin data, and lets go of a wrong belief', () => {
    expect(update(START, -400, 100).offset).toBeLessThan(update(START, -400, 400).offset); expect(update({ offset: -600, sd: 150 }, 0, 150).offset).toBeGreaterThan(-150)
  })
})

describe('learning a body over months', () => {
  const who: [string, Person][] = [['one that gains easily', { offset: -650, steps: 6000 }], ['an average one', { offset: 0 }], ['one that burns a lot', { offset: 500 }], ['one that walks little', { offset: -200, steps: 3000 }], ['a patchy logger', { offset: -400, logs: .8, half: .12, weighs: .4 }], ['one that logs a fifth too little', { offset: -300, honest: .8 }]]
  it.each(who)('finds the right calories for %s', (_, p) => {
    const errs = Array.from({ length: 12 }, (_, i) => { const r = live({ ...p, seed: i + 1 }, 120); return r.goal[119] - mean(r.burnt.slice(80)) * (p.honest ?? 1) })
    expect(Math.abs(mean(errs))).toBeLessThan(100); expect(Math.max(...errs.map(Math.abs))).toBeLessThan(330)
  })
  it('stops the weight from running away', () => {
    const { weight } = live({ offset: -650, steps: 6000, seed: 3 }, 150), late = weight[149] - weight[90]
    expect(weight[30] - weight[0]).toBeGreaterThan(1); expect(Math.abs(late)).toBeLessThan(1)
  })
  it('checks once a month when sure, and keeps the goals still in between', () => {
    const { goal, checks } = live({ offset: -400, seed: 5 }, 150), late = checks.filter(c => c.key >= '2026-03-01')
    expect(late.map(c => c.key)).toEqual(['2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01']); expect(new Set(goal.slice(56, 85)).size).toBe(1) // 2 to 30 March
    expect(checks[0].via).toBe('start'); expect(checks.filter(c => c.via === 'logs')[0].key >= '2026-01-19').toBe(true)
  })
  it('keeps protein and fat steady while calories move', () => {
    const { checks } = live({ offset: -650, steps: 6000, seed: 2 }, 100), a = checks[0].now, b = checks.at(-1)!.now
    expect(a.kcal - b.kcal).toBeGreaterThan(400); expect(Math.abs(a.protein - b.protein)).toBeLessThanOrEqual(8); expect(Math.abs(a.fat - b.fat)).toBeLessThanOrEqual(5); expect(a.carbs - b.carbs).toBeGreaterThan(90)
  })
  it('says so when a month has too little in it', () => {
    const { checks } = live({ offset: 0, logs: .1, weighs: .1 }, 70)
    expect(checks.map(c => c.via)).toEqual(['start', 'month', 'month']); expect(checks[2].now.kcal).toBeGreaterThan(2700)
  })
})

describe('what you tell it', () => {
  const day0 = '2026-01-05'
  beforeEach(() => useApp.setState({ days: {}, sessions: [], cardio: [], checks: [], weights: [{ key: day0, kg: 75 }], profile: { ...PROFILE }, seen: { day: '', month: '', checks: 0 }, settings: { ...useApp.getState().settings, measured: true }, now: at(day0, '09:00') }))
  it('fits "I eat 2,200 and gain, and the app says 2,800"', () => {
    checkIn(); expect(goals(useApp.getState()).kcal).toBeGreaterThan(2800)
    tellBody(2200, .5); const g = goals(useApp.getState()); expect(g.kcal).toBeLessThan(2350); expect(g.kcal).toBeGreaterThan(2000); expect(g.protein).toBe(150)
  })
  it('gets there from the logs alone', () => { const r = live({ offset: -650, steps: 6000, eats: () => 2200, seed: 4 }, 100); expect(Math.abs(r.goal[99] - mean(r.burnt))).toBeLessThan(220) })
  it('comes back from a wrong claim', () => { const errs = [1, 2, 3, 4, 5, 6].map(seed => { const r = live({ offset: 0, told: [2000, 1], seed }, 100); return r.goal[99] - mean(r.burnt.slice(60)) }); expect(Math.abs(mean(errs))).toBeLessThan(120) })
  it('never goes below what a body needs at rest', () => { checkIn(); tellBody(1000, 2); const s = useApp.getState(); expect(goals(s).kcal).toBeGreaterThan(1700) })
  it('counts a new goal from today, and leaves old days alone', () => {
    checkIn(); const was = goals(useApp.getState()); useApp.setState({ now: at(addDays(day0, 5), '09:00') }); setProfile({ goal: 'gain' })
    const s = useApp.getState(); expect(goals(s).kcal).toBeGreaterThan(was.kcal + 100); expect(goalsOn(s, addDays(day0, 2)).kcal).toBe(was.kcal); expect(s.checks.at(-1)!.via).toBe('plan'); expect(s.seen.checks).toBe(s.checks.length)
  })
  it('uses the textbook when learning is switched off', () => { checkIn(); tellBody(2200, .5); setSettings({ measured: false }); const s = useApp.getState(); expect(goals(s).tdee).toBe(Math.round(tdee(bodyOf(s.profile!, 75)))) })
  it('fills the food ring only when all three macros are there', () => {
    checkIn(); const g = goals(useApp.getState()), eat = (p: number, c: number, f: number) => useApp.setState({ days: { [day0]: { steps: 0, water: [], food: [{ id: 'a', t: at(day0, '08:00'), name: 'x', via: 'manual', items: [{ name: 'x', portion: '', grams: 0, kcal: p * 4 + c * 4 + f * 9, protein: p, carbs: c, fat: f, fiber: 0, waterMl: 0 }] }] } } })
    eat(g.protein, g.carbs, g.fat); expect(quests(useApp.getState(), day0).fuel).toBe(1); eat(g.protein, g.carbs * 1.2, g.fat * .5); expect(quests(useApp.getState(), day0).fuel).toBeLessThan(.6)
  })
})
