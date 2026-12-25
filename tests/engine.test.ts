import { describe, expect, it } from 'vitest'
import { bmr, burnedSoFar, fit, flex, PROTEIN, targets, tdee, waterTarget, type BodyInput } from '../src/lib/science'
import { detectNight, type ScreenEvent } from '../src/lib/sleep'
import { dueBy, waterPlan } from '../src/lib/water'
import { addDays, at, dayKey } from '../src/lib/dates'
import { blockWeek, buildPlan, estMinutes, prescribe, restAdvice, SESSION_CAP, shiftFor, volumeBand, weeklyVolume, type PlanInput } from '../src/train/planner'
import { ex, EXERCISES, MUSCLES, SETUPS, swapsFor, usable, type Setup } from '../src/train/exercises'
import { adjustNext, e1rm, findPr, nextTarget, plates, warmups, type SetLog } from '../src/train/progression'
import { planCardio } from '../src/train/cardio'

const body: BodyInput = { sex: 'male', age: 24, heightCm: 175, weightKg: 75, goal: 'recomp', pace: 'steady', experience: 'intermediate', job: 'desk', daysPerWeek: 6, sessionMin: 75, stepGoal: 8000, hot: false }

describe('nutrition', () => {
  it('matches Mifflin-St Jeor by hand', () => { expect(bmr(body)).toBeCloseTo(750 + 1093.75 - 120 + 5, 2); expect(bmr({ ...body, sex: 'female' })).toBeCloseTo(1562.75, 2) })
  it('gives a believable burn', () => { const pal = tdee(body) / bmr(body); expect(pal).toBeGreaterThan(1.4); expect(pal).toBeLessThan(1.9) })
  it('orders goals lose < recomp < gain', () => {
    const k = (['lose', 'recomp', 'gain'] as const).map(goal => targets({ ...body, goal }).kcal)
    expect(k[0]).toBeLessThan(k[1]); expect(k[1]).toBeLessThan(k[2])
  })
  it('macros add up and never go negative', () => {
    for (const goal of ['lose', 'gain', 'recomp'] as const) for (const kg of [45, 60, 80, 110, 150]) for (const heightCm of [150, 175, 195]) for (const sex of ['male', 'female'] as const) {
      const t = targets({ ...body, goal, sex, weightKg: kg, heightCm, pace: 'fast' })
      expect(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal)).toBeLessThan(12)
      expect(t.carbs).toBeGreaterThan(20)
      expect(t.kcal).toBeGreaterThanOrEqual(Math.floor(Math.min(t.tdee, t.bmr) / 10) * 10)
    }
  })
  it('never cuts for minors or underweight people', () => {
    const teen = targets({ ...body, age: 16, goal: 'lose', pace: 'fast' }); expect(teen.kcal).toBeGreaterThanOrEqual(teen.tdee - 5); expect(teen.notes.length).toBe(1)
    const thin = targets({ ...body, weightKg: 52, goal: 'lose' }); expect(thin.kcal).toBeGreaterThanOrEqual(thin.tdee - 5)
  })
  it('burned so far grows through the day', () => {
    const a = burnedSoFar(body, { steps: 0, gymMin: 0, cardioKcal: 0, dayFraction: .5 }), b = burnedSoFar(body, { steps: 8000, gymMin: 60, cardioKcal: 200, dayFraction: 1 })
    expect(b.total).toBeGreaterThan(a.total); expect(b.active).toBeGreaterThan(600)
  })
  it('changes calories and keeps protein and fat', () => {
    for (const goal of ['lose', 'gain', 'recomp'] as const) {
      const a = targets({ ...body, goal }, 2300), b = targets({ ...body, goal }, 2650)
      expect(b.kcal - a.kcal).toBeGreaterThan(280); expect(b.protein).toBe(a.protein); expect(b.fat).toBe(a.fat); expect(b.carbs).toBeGreaterThan(a.carbs + 70)
      expect(a.protein).toBe(Math.round(75 * PROTEIN[goal]))
    }
  })
  it('keeps carbs and fat sensible at the extremes', () => {
    const low = targets({ ...body, goal: 'lose' }, 1900), high = targets(body, 5000)
    expect(low.fat).toBeGreaterThanOrEqual(Math.round(75 * .6)); expect(low.carbs).toBeGreaterThan(75); expect(high.carbs).toBeLessThanOrEqual(75 * 6 + 1); expect(high.fat).toBeGreaterThan(100)
  })
  it('is strict with macros and easy on calories', () => {
    expect(fit('protein', 142, 150)).toBe('under'); expect(fit('protein', 180, 150)).toBe('hit'); expect(fit('protein', 190, 150)).toBe('over'); expect(fit('carbs', 330, 300)).toBe('hit'); expect(fit('carbs', 340, 300)).toBe('over'); expect(fit('fat', 50, 68)).toBe('under'); expect(fit('fat', 0, 68)).toBe('none')
    expect(flex(2600)).toBe(250)
    // All three macros inside their limits can never leave the calorie range by much.
    const t = targets(body); expect(t.protein * .95 * 4 + t.carbs * .9 * 4 + t.fat * .9 * 9).toBeGreaterThan(t.kcal - flex(t.kcal) - 40)
  })
})

describe('water', () => {
  it('scales and stays safe', () => { expect(waterTarget(body)).toBe(2250); expect(waterTarget({ ...body, weightKg: 200, hot: true }, 180)).toBeLessThanOrEqual(4500) })
  it('starts at waking and stops before bed', () => {
    const day = '2026-06-10', wake = at(day, '07:00'), plan = waterPlan({ day, targetMl: 2500, cupMl: 300, wake, bed: '23:00' })
    expect(plan[0].t).toBe(wake); expect(plan.at(-1)!.t).toBeLessThanOrEqual(at(day, '21:30')); expect(plan.reduce((s, p) => s + p.ml, 0)).toBe(2500)
    expect(dueBy(plan, wake + 1)).toBe(plan[0].ml)
  })
  it('handles bed after midnight', () => { const day = '2026-06-10'; const p = waterPlan({ day, targetMl: 2000, cupMl: 250, wake: at(day, '09:00'), bed: '01:00' }); expect(p.at(-1)!.t).toBe(at(addDays(day, 1), '01:00') - 90 * 60000) })
})

describe('sleep from screen events', () => {
  const day = '2026-06-10', y = addDays(day, -1), now = at(day, '15:00')
  const use = (k: string, a: string, b: string, unlocked = true): ScreenEvent[] => [{ t: at(k, a), k: 'on' }, ...(unlocked ? [{ t: at(k, a) + 1000, k: 'unlock' as const }] : []), { t: at(k, b), k: 'off' }, { t: at(k, b) + 1, k: 'lock' }]
  it('finds last use to first use', () => { const n = detectNight([...use(y, '18:10', '18:30'), ...use(y, '22:00', '23:40'), ...use(day, '07:15', '07:30'), ...use(day, '09:00', '09:10')], day, now)!; expect(n.start).toBe(at(y, '23:40')); expect(n.end).toBe(at(day, '07:15')); expect(n.wakeUps).toBe(0) })
  it('keeps one night when you check the phone at 3am', () => { const n = detectNight([...use(y, '22:00', '23:30'), ...use(day, '03:00', '03:06'), ...use(day, '07:00', '07:20')], day, now)!; expect(n.start).toBe(at(y, '23:30')); expect(n.end).toBe(at(day, '07:00')); expect(n.wakeUps).toBe(1); expect(n.awakeMs).toBe(6 * 60000) })
  it('does not start the night at an early evening break', () => { const n = detectNight([...use(y, '20:00', '21:00'), ...use(y, '22:35', '22:45'), ...use(day, '07:00', '07:20')], day, now)!; expect(n.start).toBe(at(y, '22:45')) })
  it('late sleeper checking at 6 is still one night', () => { const n = detectNight([...use(y, '23:00', '23:59'), ...use(day, '00:20', '02:00'), ...use(day, '06:00', '06:04'), ...use(day, '10:00', '10:30')], day, now)!; expect(n.start).toBe(at(day, '02:00')); expect(n.end).toBe(at(day, '10:00')) })
  it('ignores notifications that light the screen', () => { const n = detectNight([...use(y, '22:00', '23:30'), { t: at(day, '02:00'), k: 'on' }, { t: at(day, '02:00') + 8000, k: 'off' }, ...use(day, '07:00', '07:20')], day, now)!; expect(n.end).toBe(at(day, '07:00')); expect(n.wakeUps).toBe(0) })
  it('splits when you were really up', () => { const n = detectNight([...use(y, '20:00', '21:00'), ...use(day, '00:30', '02:00'), ...use(day, '08:30', '09:00')], day, now)!; expect(n.start).toBe(at(day, '02:00')) })
  it('treats a dead battery as phone off', () => { const n = detectNight([{ t: at(y, '22:00'), k: 'on' }, { t: at(y, '22:00') + 5, k: 'unlock' }, { t: at(y, '23:50'), k: 'shutdown' }, { t: at(day, '07:30'), k: 'startup' }, ...use(day, '07:31', '08:00')], day, now)!; expect(n.start).toBe(at(y, '23:50')); expect(n.end).toBe(at(day, '07:31')) })
  it('works on a phone without a lock screen', () => { const s = (k: string, a: string, ms: number): ScreenEvent[] => [{ t: at(k, a), k: 'on' }, { t: at(k, a) + ms, k: 'off' }]; const n = detectNight([...s(y, '23:00', 1800000), ...s(day, '02:00', 8000), ...s(day, '07:00', 60000), ...s(day, '09:00', 600000)], day, now)!; expect(n.start).toBe(at(y, '23:30')); expect(n.end).toBe(at(day, '07:00')) })
  it('returns nothing for naps or no data', () => { expect(detectNight([], day, now)).toBeNull(); expect(detectNight([...use(y, '18:00', '23:59'), ...use(day, '02:00', '14:59')], day, now)).toBeNull() })
  it('does not call an unfinished night finished', () => { expect(detectNight(use(y, '22:00', '23:30'), day, at(day, '04:00'))).toBeNull() })
})

const input = (o: Partial<PlanInput> = {}): PlanInput => ({ goal: 'recomp', experience: 'intermediate', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: [], ...o })
describe('plan', () => {
  it('six days is push pull legs twice, every growth muscle in its band', () => {
    const i = input(), p = buildPlan(i), v = weeklyVolume(p.sessions)
    expect(p.sessions.map(s => s.kind)).toEqual(['push', 'pull', 'legs', 'push', 'pull', 'legs'])
    for (const m of MUSCLES) { const [a, b] = volumeBand(m, i); expect(v[m], m).toBeGreaterThanOrEqual(a - .5); expect(v[m], m).toBeLessThanOrEqual(b + .5) }
  })
  it('every setup, level, goal, day count and time gives a sane plan', () => {
    let n = 0
    for (const setup of Object.keys(SETUPS) as Setup[]) for (const experience of ['beginner', 'intermediate', 'advanced'] as const) for (const goal of ['lose', 'gain', 'recomp'] as const) for (const days of [2, 3, 4, 5, 6]) for (const minutes of [45, 60, 75, 90]) for (const avoid of [[], ['shoulder', 'knee', 'low_back', 'elbow']] as const) {
      const i = input({ setup, experience, goal, days, minutes, avoid: [...avoid] }), p = buildPlan(i); n++
      expect(p.sessions.length).toBe(days)
      for (const s of p.sessions) {
        const tag = `${setup} ${experience} ${days}d ${minutes}m ${s.name}`
        expect(s.slots.length, tag).toBeGreaterThanOrEqual(3); expect(estMinutes(s.slots), tag).toBeLessThanOrEqual(minutes + 5)
        expect(new Set(s.slots.map(x => x.exId)).size, tag).toBe(s.slots.length)
        const v = weeklyVolume([s]); for (const m of MUSCLES) expect(v[m], `${tag} ${m}`).toBeLessThanOrEqual(SESSION_CAP + 1.5)
        for (const x of s.slots) { expect(usable(ex(x.exId), setup, [...avoid]), `${tag} ${x.exId}`).toBe(true); expect(x.sets).toBeGreaterThanOrEqual(2); expect(x.sets).toBeLessThanOrEqual(5) }
      }
      const v = weeklyVolume(p.sessions); for (const m of MUSCLES) expect(v[m], `${setup} ${experience} ${days}d ${m}`).toBeLessThanOrEqual(volumeBand(m, i)[1] + 3)
    }
    expect(n).toBe(1440)
  })
  it('priority muscles get more', () => { const a = weeklyVolume(buildPlan(input()).sessions).side_delt, b = weeklyVolume(buildPlan(input({ priority: ['side_delt'] })).sessions).side_delt; expect(b).toBeGreaterThanOrEqual(a) })
  it('deloads in week six', () => { const w = blockWeek(30, 6, 'intermediate'); expect(w.label).toBe('Deload'); const s = buildPlan(input()).sessions[0]; const sum = (x: { sets: number }[]) => x.reduce((a, b) => a + b.sets, 0); expect(sum(prescribe(s, w))).toBeLessThan(sum(s.slots) * .7) })
  it('tired days are lighter', () => { const s = buildPlan(input()).sessions[0], w = blockWeek(6, 6, 'intermediate'); expect(prescribe(s, w, 'tired')[0].rir).toBe(3); expect(prescribe(s, w, 'tired')[0].sets).toBeLessThan(prescribe(s, w)[0].sets) })
  it('tells you to rest', () => { const t = '2026-06-10', last = (n: number) => addDays(t, -n); expect(restAdvice(new Set([1, 2, 3, 4, 5, 6].map(last)), last, 6).rest).toBe(true); expect(restAdvice(new Set([1, 2].map(last)), last, 6).rest).toBe(false); expect(restAdvice(new Set([1].map(last)), last, 3).rest).toBe(true) })
  it('library is clean', () => { expect(new Set(EXERCISES.map(e => e.id)).size).toBe(EXERCISES.length); for (const e of EXERCISES) { expect(e.cues.length).toBe(3); expect(e.primary.length).toBeGreaterThan(0) } expect(swapsFor('bench', 'gym').length).toBeGreaterThan(3) })
})

const w = (kg: number, reps: number, rir?: number): SetLog => ({ kg, reps, rir, kind: 'work', done: true })
describe('progression', () => {
  const b = ex('bench'), now = Date.now(), me = { weightKg: 75, sex: 'male' as const, experience: 'intermediate' as const }
  const h = (days: number, ...sets: SetLog[]) => ({ t: now - days * 86400000, sets })
  it('starts light', () => { const g = nextTarget(b, [5, 8], [], me); expect(g.move).toBe('start'); expect(g.kg).toBeLessThan(60); expect(g.kg % 2.5).toBe(0) })
  it('adds weight at the top of the range', () => expect(nextTarget(b, [5, 8], [h(3, w(60, 8), w(60, 8), w(60, 8))], me)).toMatchObject({ kg: 62.5, reps: 5, move: 'up' }))
  it('adds a rep inside the range', () => expect(nextTarget(b, [5, 8], [h(3, w(60, 8), w(60, 7), w(60, 6))], me)).toMatchObject({ kg: 60, reps: 7, move: 'rep' }))
  it('backs off after two misses only', () => { expect(nextTarget(b, [5, 8], [h(3, w(70, 4), w(70, 3))], me).move).toBe('hold'); expect(nextTarget(b, [5, 8], [h(3, w(70, 4), w(70, 3)), h(7, w(70, 4), w(70, 4))], me)).toMatchObject({ move: 'down', kg: 65 }) })
  it('eases back after a break and on deload', () => { expect(nextTarget(b, [5, 8], [h(30, w(60, 8))], me).kg).toBe(55); expect(nextTarget(b, [5, 8], [h(3, w(60, 8))], me, { deload: true }).kg).toBe(55) })
  it('ignores warm-ups', () => expect(nextTarget(b, [5, 8], [h(3, { ...w(100, 8), kind: 'warm' }, w(60, 8))], me).kg).toBe(62.5))
  it('adjusts mid-session', () => { const g = { lo: 5, hi: 8, rir: 2 }; expect(adjustNext(b, { kg: 60, reps: 8, rir: 5 }, g)!.kg).toBeGreaterThan(60); expect(adjustNext(b, { kg: 60, reps: 4, rir: 0 }, g)!.kg).toBeLessThan(60); expect(adjustNext(b, { kg: 60, reps: 6, rir: 2 }, g)).toBeNull(); expect(adjustNext(b, { kg: 60, reps: 8, rir: 5 }, g)!.kg).toBeLessThanOrEqual(72.5) })
  it('spots records but not on day one', () => { expect(findPr(w(60, 5), [])).toBeNull(); expect(findPr(w(65, 5), [h(3, w(60, 5))])!.kind).toBe('weight'); expect(findPr(w(60, 7), [h(3, w(60, 5))])!.kind).toBe('1rm'); expect(findPr(w(60, 5), [h(3, w(60, 5))])).toBeNull() })
  it('loads the bar', () => { expect(plates(100).side).toEqual([25, 15]); expect(plates(62.5).side).toEqual([20, 1.25]); expect(plates(20).side).toEqual([]) })
  it('ramps up', () => { const u = warmups(b, 100); expect(u.map(x => x.kg)).toEqual([50, 70, 85]); expect(warmups(ex('cable_lat'), 10)).toEqual([]) })
  it('epley', () => expect(e1rm(100, 5)).toBeCloseTo(116.67, 1))
})

describe('cardio', () => {
  const c = { goal: 'lose' as const, experience: 'intermediate' as const, age: 24, kg: 75, week: [], legsToday: false, legsTomorrow: false, restDay: false, tired: false, likes: [] }
  const log = { id: '1', t: 0, day: dayKey(), mode: 'run' as const, effort: 'easy' as const, minutes: 30, kcal: 200 }
  it('no intervals around leg day', () => { expect(planCardio({ ...c, week: [log], legsToday: true }).effort).toBe('easy'); expect(planCardio({ ...c, week: [log], legsTomorrow: true }).effort).toBe('easy'); expect(planCardio({ ...c, week: [log] }).effort).toBe('intervals') })
  it('stops at the weekly goal', () => expect(planCardio({ ...c, week: Array(7).fill(log) }).effort).toBe('recovery'))
  it('step times match the minutes', () => { for (const week of [[], [log]]) for (const i of planCardio({ ...c, week }).ideas) expect(Math.abs(i.steps.reduce((s, x) => s + x.sec, 0) / 60 - i.minutes)).toBeLessThan(1) })
})

describe('changing days per week', () => {
  it('stays in the same week of the block', () => {
    for (let from = 2; from <= 6; from++) for (let to = 2; to <= 6; to++) for (let done = 0; done < 80; done++) {
      const was = blockWeek(done, from, 'intermediate').n, shift = shiftFor(done, 0, from, to)
      expect(done + shift).toBeGreaterThanOrEqual(0)
      expect(blockWeek(done + shift, to, 'intermediate').n).toBe(was)
      expect(blockWeek(done + shiftFor(done, shift, to, from), from, 'intermediate').n).toBe(was)
    }
  })
})

describe('first week of a block', () => {
  it('is about a fifth lighter, never a third', () => {
    for (const experience of ['beginner', 'intermediate', 'advanced'] as const) for (const days of [2, 3, 4, 5, 6]) for (const minutes of [45, 60, 75, 90]) {
      const plan = buildPlan(input({ experience, days, minutes }))
      for (const s of plan.sessions) {
        const full = s.slots.reduce((a, x) => a + x.sets, 0), ease = prescribe(s, blockWeek(0, days, experience)).reduce((a, x) => a + x.sets, 0)
        expect(ease).toBeLessThanOrEqual(full); expect(ease / full).toBeGreaterThanOrEqual(0.76)
      }
    }
  })
})
