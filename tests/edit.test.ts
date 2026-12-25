import { describe, expect, it, vi } from 'vitest'
import { ex, EXERCISES, MUSCLES, SETUPS, usable, type Setup } from '../src/train/exercises'
import { blockWeek, buildPlan, estMinutes, prescribe, weeklyVolume, type PlanInput } from '../src/train/planner'
import { addTo, betterDay, effect, goodSets, isLegDay, keepMine, lateLift, removeFrom, reorder, repRanges, resetDay, setSlot, swapIn } from '../src/train/edit'
import { nextTarget, type SetLog } from '../src/train/progression'
import type { State } from '../src/lib/store'

vi.stubGlobal('location', { search: '' })
const { checkAction, checkIdea } = await import('../src/lib/ai')
const input = (o: Partial<PlanInput> = {}): PlanInput => ({ goal: 'recomp', experience: 'intermediate', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: [], ...o })
const i = input(), plan = buildPlan(i), ids = (p = plan, n = 0) => p.sessions[n].slots.map(x => x.exId)

describe('changing a day', () => {
  it('adds in a sensible place, once, and leaves other days alone', () => {
    const p = addTo(plan, 's0', 'machine_ohp', 3), at = ids(p).indexOf('machine_ohp')
    expect(ids(p).slice(0, at + 1).every(x => ex(x).compound)).toBe(true)
    expect(ids(addTo(plan, 's0', 'hammer', 3)).at(-1)).toBe('hammer')
    expect(addTo(p, 's0', 'machine_ohp', 3).sessions[0].slots.length).toBe(p.sessions[0].slots.length)
    expect(p.sessions.slice(1)).toEqual(plan.sessions.slice(1)); expect(p.sessions[0].mine).toBe(true); expect(plan.sessions[0].mine).toBeUndefined()
  })
  it('removes, sets, swaps and sorts, but never empties a day', () => {
    let p = plan; for (const id of ids()) p = removeFrom(p, 's0', id)
    expect(ids(p).length).toBe(1)
    expect(setSlot(plan, 's0', ids()[0], { sets: 5, lo: 3, hi: 5 }).sessions[0].slots[0]).toMatchObject({ sets: 5, lo: 3, hi: 5 })
    const s = swapIn(plan, 's0', ids()[0], 'machine_ohp', 2).sessions[0].slots[0]; expect(s).toMatchObject({ exId: 'machine_ohp', sets: 2, role: 'main', lo: 8, hi: 12 })
    expect(ids(swapIn(plan, 's0', ids()[0], ids()[1]))).toEqual(ids())
    expect(ids(reorder(plan, 's0', [...ids()].reverse()))).toEqual([...ids()].reverse()); expect(ids(reorder(plan, 's0', ['bench']))).toEqual(ids())
  })
  it('goes back to the standard day', () => expect(resetDay(addTo(plan, 's0', 'hammer', 3), 's0', i).sessions[0]).toEqual(plan.sessions[0]))
  it('one set stays one set', () => { const p = setSlot(plan, 's0', ids()[0], { sets: 1 }); for (let w = 0; w < 6; w++) expect(prescribe(p.sessions[0], blockWeek(w * 6, 6, 'intermediate'))[0].sets).toBe(1) })
})

describe('a rebuilt plan', () => {
  const mine = addTo(plan, 's0', 'hammer', 3)
  it('keeps your days when the goal changes', () => { const n = keepMine(buildPlan(input({ goal: 'gain', minutes: 90 })), mine, i, i); expect(ids(n)).toEqual(ids(mine)); expect(n.sessions[0].mine).toBe(true); expect(n.sessions[1].mine).toBeUndefined() })
  it('replaces only what your equipment lost', () => {
    const now = input({ setup: 'home_db' }), n = keepMine(buildPlan(now), mine, i, now)
    for (const id of ids(n)) expect(usable(ex(id), 'home_db'), id).toBe(true)
    expect(ids(n)).toContain('hammer'); expect(new Set(ids(n)).size).toBe(ids(n).length)
  })
  it('keeps what you added on purpose outside your setup', () => { const home = input({ setup: 'home_db' }), p = addTo(buildPlan(home), 's0', 'cable_fly', 3); expect(ids(keepMine(buildPlan(home), p, home, home))).toContain('cable_fly') })
  it('finds the day by name when the number of days changes', () => { const five = buildPlan(input({ days: 5 })), n = keepMine(five, mine, i, i); expect(n.sessions.find(x => x.name === 'Push A')!.slots.map(x => x.exId)).toContain('hammer') })
})

describe('what a change does', () => {
  const add = (id: string, sid = 's0', sets = 3, p = plan, k = i) => effect(p, addTo(p, sid, id, sets), sid, k)
  it('says when a muscle gets too much', () => { let p = plan; p = addTo(p, 's0', 'db_bench', 4); p = addTo(p, 's3', 'db_fly', 4); const e = effect(p, addTo(p, 's0', 'incline_db', 4), 's0', i); expect(e.fit).toBe('much'); expect(e.tips.some(t => /Chest: .* sets a week\. Above the useful/.test(t.text))).toBe(true); expect(e.tips.some(t => /in this one workout/.test(t.text))).toBe(true) })
  it('names sore joints and missing equipment', () => {
    const e = add('squat', 's5', 3, plan, input({ avoid: ['knee', 'low_back'] })); expect(e).toMatchObject({ fit: 'much', title: 'Careful with this one' }); expect(e.tips[0].text).toMatch(/knees and lower back/)
    expect(add('cable_fly', 's0', 3, buildPlan(input({ setup: 'home_db' })), input({ setup: 'home_db' })).tips.some(t => /Needs a cable station/.test(t.text))).toBe(true)
  })
  it('warns about the day next to it, only when they are neighbours', () => {
    expect(add('db_bench', 's1', 3).tips.some(t => /Push A also trains chest hard, usually the day before/.test(t.text))).toBe(true)
    const three = input({ days: 3 }), p = buildPlan(three); expect(add('db_bench', 's1', 3, p, three).tips.some(t => /48 hours/.test(t.text))).toBe(false)
  })
  it('says what you lose', () => { const e = effect(plan, removeFrom(plan, 's2', 'calf'), 's2', i); expect(e).toMatchObject({ title: 'Leaves a gap', fit: 'ok' }); expect(e.tips[0].text).toMatch(/^Calves: /) })
  it('speaks up for the main lift', () => { expect(effect(plan, removeFrom(plan, 's0', 'bench'), 's0', i)).toMatchObject({ fit: 'ok', title: 'That is your main lift' }); expect(effect(plan, swapIn(plan, 's0', 'bench', 'db_bench'), 's0', i).fit).toBe('good'); expect(effect(plan, swapIn(plan, 's0', 'bench', 'pec_deck'), 's0', i).title).toBe('That is your main lift') })
  it('minds the time', () => { const short = input({ minutes: 45 }), p = buildPlan(short), e = add('hammer', 's0', 4, p, short); expect(e.minutes[1]).toBeGreaterThan(e.minutes[0]); expect(e.tips.some(t => /more than the 45 you set/.test(t.text))).toBe(e.minutes[1] > 50) })
  it('notices big lifts done late', () => { const s = reorder(plan, 's0', [...ids()].reverse()); expect(lateLift(s.sessions[0])).not.toBeNull(); expect(lateLift(plan.sessions[0])).toBeNull(); expect(effect(plan, s, 's0', i).title).toBe('Better in another order') })
  it('does not oversell what you do not need', () => { const short = input({ days: 2, minutes: 45 }), p = buildPlan(short), v = weeklyVolume(p.sessions); expect(add('pushdown', 's0', 2).title).toBe('Fine to add'); expect(v.side_delt).toBeLessThan(8); expect(add('db_lat', 's1', 2, p, short).tips.some(t => /Side delts: .*(closer to|now enough)/.test(t.text))).toBe(true) })
  it('a like-for-like swap says so', () => { const e = effect(plan, swapIn(plan, 's0', ids()[0], 'machine_press'), 's0', i); expect(e).toMatchObject({ title: 'Good change', fit: 'good' }); expect(e.tips.some(t => /takes over from/.test(t.text))).toBe(true) })
  it('no change, no verdict', () => expect(effect(plan, plan, 's0', i)).toMatchObject({ fit: 'good', tips: [], muscles: [] }))
  it('holds up for every exercise on every day of every plan', () => {
    let n = 0
    for (const setup of Object.keys(SETUPS) as Setup[]) for (const days of [2, 3, 4, 5, 6]) for (const minutes of [45, 90]) {
      const k = input({ setup, days, minutes }), p = buildPlan(k)
      for (const s of p.sessions) for (const e of EXERCISES) {
        if (s.slots.some(x => x.exId === e.id)) continue
        const sets = goodSets(p, s.id, e.id, k), q = addTo(p, s.id, e.id, sets), f = effect(p, q, s.id, k), v = weeklyVolume(q.sessions); n++
        expect(f.tips.length, `${s.name} ${e.id}`).toBeGreaterThan(0); expect(f.minutes[1]).toBe(estMinutes(q.sessions.find(x => x.id === s.id)!.slots))
        for (const m of f.muscles) expect(m.now).toBe(v[m.m]); for (const m of MUSCLES) if (e.primary.includes(m)) expect(f.muscles.some(x => x.m === m && x.main)).toBe(true)
        for (const t of f.tips) { expect(t.text).not.toMatch(/undefined|NaN|\.\d\d|\.\.$/); if (t.fit !== 'good') expect(t.head).toBeTruthy() }
        if (f.fit === 'good') expect(f.title).toMatch(/^(Good|Fine to) add$/)
      }
    }
    expect(n).toBeGreaterThan(4000)
  })
  it('a better day really is better', () => { const k = input({ days: 4, minutes: 60 }), p = buildPlan(k); let n = 0; for (const s of p.sessions) for (const e of EXERCISES) { if (s.slots.some(x => x.exId === e.id)) continue; const b = betterDay(p, s.id, e.id, 2, k); if (b) { n++; expect(effect(p, addTo(p, b.id, e.id, 2), b.id, k).fit).toBe('good'); expect(b.id).not.toBe(s.id) } } expect(n).toBeGreaterThan(5) })
})

describe('reps you pick yourself', () => {
  const w = (kg: number, reps: number): SetLog => ({ kg, reps, kind: 'work', done: true }), me = { weightKg: 75, sex: 'male' as const, experience: 'intermediate' as const }, h = (range: [number, number], ...sets: SetLog[]) => [{ t: Date.now() - 3 * 86400000, sets, range }]
  it('offers ranges with the usual one among them, none for holds', () => { for (const e of EXERCISES) { const r = repRanges(e.id); if (!e.inc) expect(r).toEqual([]); else { expect(r).toContainEqual(e.reps); expect(new Set(r.map(String)).size).toBe(r.length) } } })
  it('works the weight out again', () => {
    const heavy = nextTarget(ex('bench'), [3, 5], h([5, 8], w(60, 8)), me), light = nextTarget(ex('bench'), [12, 20], h([5, 8], w(60, 8)), me)
    expect(heavy.kg).toBeGreaterThan(62.5); expect(heavy.kg).toBeLessThan(72.5); expect(light.kg).toBeLessThan(60); expect(light.kg).toBeGreaterThan(40); expect(light.reps).toBe(12)
    expect(nextTarget(ex('bench'), [5, 8], h([5, 8], w(60, 8)), me)).toMatchObject({ kg: 62.5, move: 'up' })
  })
})

it('squats on a push day make it a leg day for cardio', () => { expect(isLegDay(plan.sessions[0])).toBe(false); expect(isLegDay(addTo(plan, 's0', 'hack', 4).sessions[0])).toBe(true); expect(isLegDay(plan.sessions[2])).toBe(true) })

describe('what the AI may suggest', () => {
  const s = { plan, profile: { setup: 'gym', avoid: ['knee'], days: 6 } } as unknown as Pick<State, 'plan' | 'profile'>
  it('ideas are real, allowed and different', () => {
    expect(checkIdea({ type: 'sets', sets: 2 }, { sets: 3 }, [])).toEqual({ type: 'sets', sets: 2 })
    for (const x of [undefined, { type: 'none' }, { type: 'sets', sets: 3 }, { type: 'sets', sets: 40 }, { type: 'sets' }, { type: 'instead', to_id: 'steroids' }, { type: 'instead' }]) expect(checkIdea(x, { sets: 3 }, ['hammer'])).toBeUndefined()
    expect(checkIdea({ type: 'instead', to_id: 'hammer' }, { sets: 3 }, ['hammer'])).toEqual({ type: 'instead', id: 'hammer' })
  })
  it('the coach can add and remove, within the rules', () => {
    expect(checkAction({ type: 'add', session_id: 's0', to_id: 'hammer', sets: 99 }, s)).toMatchObject({ kind: 'add', label: 'Push A: add Hammer curl, 5 sets', data: { session: 's0', to: 'hammer', sets: 5 } })
    for (const a of [{ session_id: 's0', to_id: 'nope' }, { session_id: 's9', to_id: 'hammer' }, { session_id: 's0', to_id: 'squat' }, { session_id: 's0', to_id: ids()[0] }]) expect(checkAction({ type: 'add', ...a }, s)).toBeUndefined()
    expect(checkAction({ type: 'remove', session_id: 's0', from_id: ids()[0] }, s)?.kind).toBe('remove'); expect(checkAction({ type: 'remove', session_id: 's0', from_id: 'hammer' }, s)).toBeUndefined()
  })
})
