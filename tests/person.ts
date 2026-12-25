import { vi } from 'vitest'
import type { Profile, State } from '../src/lib/store'
// The store reads the page address when it loads, so it gets an empty one here.
vi.stubGlobal('location', { search: '' })
export const store = await import('../src/lib/store')
import { addDays, at, dayKey } from '../src/lib/dates'
import { bmr, KCAL_PER_KG, stepsKcal } from '../src/lib/science'

export const PROFILE: Profile = { name: 'Test', sex: 'male', birthYear: new Date().getFullYear() - 24, heightCm: 175, startKg: 75, goal: 'recomp', pace: 'steady', experience: 'intermediate', job: 'desk', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: [], likes: [], stepGoal: 8000, hot: false, bed: '23:00', wake: '07:00', createdAt: 0 }
export function rng(seed: number) { let r = seed * 7919; const u = () => { r = r + 0x6D2B79F5 | 0; let t = Math.imul(r ^ r >>> 15, 1 | r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 || 1e-9 }; return { u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) } }
export interface Person {
  /** What this body really burns, compared with the textbook. */
  offset: number; profile?: Partial<Profile>; steps?: number; seed?: number
  /** Share of what is eaten that ends up in the log. */
  honest?: number
  /** Share of days on which food is logged, on which one meal is forgotten, and on which there is a weigh-in. */
  logs?: number; half?: number; weighs?: number
  /** Told the app on the first day: eats this much and changes this many kilos a month. */
  told?: [number, number]
  eats?: (goal: number, i: number) => number
}
/** Lives through the days one by one. Eats what the app says, gains and loses by the laws of physics, and lets the app check in every morning. */
export function live(p: Person, days: number, start = '2026-01-05') {
  const { useApp, checkIn, goals } = store, r = rng(p.seed ?? 7), profile = { ...PROFILE, ...p.profile }, steps = p.steps ?? 8000
  let kg = profile.startKg, water = 0
  useApp.setState({ days: {}, sessions: [], cardio: [], weights: [{ key: start, kg }], checks: [], seen: { day: '', month: '', checks: 0 }, profile, plan: null, settings: { ...useApp.getState().settings, measured: true }, now: at(start, '08:00') } as Partial<State>)
  const goal: number[] = [], weight: number[] = [], burnt: number[] = []
  for (let i = 0; i < days; i++) {
    const k = addDays(start, i); useApp.setState({ now: at(k, '08:00') })
    water = water * .6 + r.n() * .45
    if (i && r.u() < (p.weighs ?? .7)) useApp.setState(s => ({ weights: [...s.weights, { key: k, kg: Math.round((kg + water) * 10) / 10 }] }))
    checkIn(); if (!i && p.told) store.tellBody(...p.told); const g = goals(useApp.getState()).kcal; goal.push(g); weight.push(kg)
    const gym = i % 7 !== 6, walked = Math.max(500, Math.round(steps + r.n() * 1800)), eaten = (p.eats?.(g, i) ?? g / (p.honest ?? 1)) + r.n() * 220
    const b = { sex: profile.sex, age: 24, heightCm: profile.heightCm, weightKg: kg }
    const burn = (bmr(b) * 1.12 + stepsKcal(walked, kg, profile.heightCm) + (gym ? 4 * kg * 68 / 60 : 0)) / .9 + p.offset
    burnt.push(burn); kg += (eaten - burn) / KCAL_PER_KG
    const logged = r.u() < (p.logs ?? .92) ? eaten * (p.honest ?? 1) * (r.u() < (p.half ?? .05) ? .4 : 1) : 0
    useApp.setState(s => ({
      days: { ...s.days, [k]: { steps: walked, water: [], food: logged ? [{ id: k, t: at(k, '13:00'), name: 'Food', via: 'search' as const, items: [{ name: 'Food', portion: '', grams: 0, kcal: Math.round(logged), protein: 150, carbs: 200, fat: 60, fiber: 0, waterMl: 0 }] }] : [] } },
      sessions: gym ? [...s.sessions, { id: k, t: at(k, '18:00'), day: k, minutes: 68, name: 'Push A', kind: 'push' as const, items: [], prs: 0 }] : s.sessions
    }))
  }
  return { goal, weight, burnt, checks: useApp.getState().checks, last: dayKey(at(addDays(start, days - 1), '08:00')) }
}
