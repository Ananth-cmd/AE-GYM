import { create } from 'zustand'
import { addDays, dayKey, lastDays } from './dates'
import { native, type Perms } from './native'
import { detectNight, asleepMs, type Night } from './sleep'
import { burnedSoFar, gymKcal, measuredTdee, targets, tdee, waterTarget, weightTrend, type BodyInput, type Experience, type Goal, type Job, type Pace, type Sex } from './science'
import type { FoodItem } from './foods'
import { sum } from './foods'
import type { Joint, Muscle, Setup } from '../train/exercises'
import { blockWeek, buildPlan, restAdvice, shiftFor, type Kind, type Plan, type Readiness, type Todo } from '../train/planner'
import type { PastEntry, SetLog } from '../train/progression'
import type { CardioIdea, CardioLog, Mode } from '../train/cardio'
import { weeklyCardio } from '../train/cardio'

export interface Profile {
  name: string; sex: Sex; birthYear: number; heightCm: number; startKg: number; bodyFatPct?: number
  goal: Goal; goalKg?: number; pace: Pace; experience: Experience; job: Job
  days: number; minutes: number; setup: Setup; avoid: Joint[]; priority: Muscle[]; likes: Mode[]
  stepGoal: number; hot: boolean; bed: string; wake: string; createdAt: number
}
export interface Settings { cupMl: number; remindWater: boolean; remindMorning: boolean; quiet: boolean; aiOn: boolean; measured: boolean }
export interface Meal { id: string; t: number; name: string; items: FoodItem[]; thumb?: string; via: 'photo' | 'ai' | 'search' | 'manual' }
export interface Drink { id: string; t: number; ml: number }
export interface DayLog { steps: number; hours?: number[]; sleep?: Night & { manual?: boolean }; water: Drink[]; food: Meal[] }
export interface Weigh { key: string; kg: number; waist?: number }
export interface ItemLog { exId: string; sets: SetLog[]; todo?: Todo; note?: string }
export interface SessionLog { id: string; t: number; day: string; minutes: number; name: string; kind: Kind | 'free'; planId?: string; items: ItemLog[]; prs: number }
export interface Active { id: string; t: number; name: string; kind: Kind | 'free'; planId?: string; items: ItemLog[]; restUntil?: number; restTotal?: number; feel: Readiness; prs: number }
export interface Chat { id: string; me: boolean; text: string; action?: { label: string; done?: boolean; kind: 'swap' | 'sets' | 'days'; data: Record<string, string | number> } }

/** A guided cardio session in progress. Saved, so closing the app does not lose it. */
export interface Run { plan: CardioIdea; t0: number; paused: number | null; skipped: number }
interface Core { run: Run | null; profile: Profile | null; settings: Settings; plan: Plan | null; weights: Weigh[]; chat: Chat[]; active: Active | null; blockStart: number; blockShift: number; best: number }
interface Data extends Core { days: Record<string, DayLog>; sessions: SessionLog[]; cardio: CardioLog[] }
interface Live { ready: boolean; perms: Perms; hasKey: boolean; now: number; saveError: boolean; noSteps: boolean }
export type State = Data & Live

const SETTINGS: Settings = { cupMl: 300, remindWater: true, remindMorning: true, quiet: false, aiOn: true, measured: true }
const EMPTY: Data = { run: null, profile: null, settings: SETTINGS, plan: null, weights: [], chat: [], active: null, blockStart: 0, blockShift: 0, best: 0, days: {}, sessions: [], cardio: [] }
export const useApp = create<State>(() => ({ ...EMPTY, ready: false, perms: { activity: false, usage: false, notifications: false, battery: false }, hasKey: false, now: Date.now(), saveError: false, noSteps: false }))
const get = useApp.getState, set = useApp.setState
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const blankDay = (): DayLog => ({ steps: 0, water: [], food: [] })

// ---------- saving: one small file per month of days and per year of training ----------
const split = (s: Data): Record<string, unknown> => {
  const docs: Record<string, unknown> = { core: { profile: s.profile, settings: s.settings, plan: s.plan, weights: s.weights, chat: s.chat.slice(-60), active: s.active, run: s.run, blockStart: s.blockStart, blockShift: s.blockShift, best: s.best } }
  for (const [k, d] of Object.entries(s.days)) ((docs[`days-${k.slice(0, 7)}`] ??= {}) as Record<string, DayLog>)[k] = d
  for (const x of s.sessions) ((docs[`train-${x.day.slice(0, 4)}`] ??= { sessions: [], cardio: [] }) as { sessions: SessionLog[] }).sessions.push(x)
  for (const x of s.cardio) ((docs[`train-${x.day.slice(0, 4)}`] ??= { sessions: [], cardio: [] }) as { cardio: CardioLog[] }).cardio.push(x)
  return docs
}
const merge = (docs: Record<string, unknown>): Data => {
  const d: Data = { ...EMPTY, days: {}, sessions: [], cardio: [] }
  const core = (docs.core ?? {}) as Partial<Core>
  Object.assign(d, core, { settings: { ...SETTINGS, ...core.settings } })
  for (const [k, v] of Object.entries(docs)) {
    if (k.startsWith('days-')) Object.assign(d.days, v)
    if (k.startsWith('train-')) { const t = v as { sessions?: SessionLog[]; cardio?: CardioLog[] }; d.sessions.push(...t.sessions ?? []); d.cardio.push(...t.cardio ?? []) }
  }
  d.sessions.sort((a, b) => a.t - b.t); d.cardio.sort((a, b) => a.t - b.t); d.weights.sort((a, b) => a.key.localeCompare(b.key))
  return d
}
const written = new Map<string, string>()
let timer: ReturnType<typeof setTimeout> | undefined
export async function flush() {
  clearTimeout(timer); timer = undefined
  const s = get()
  if (!s.ready) return
  const docs = split(s)
  for (const k of written.keys()) if (!(k in docs)) docs[k] = k.startsWith('train-') ? { sessions: [], cardio: [] } : {}
  try {
    await Promise.all(Object.entries(docs).map(async ([key, v]) => {
      const json = JSON.stringify(v)
      if (written.get(key) === json) return
      await native.save({ key, json }); written.set(key, json)
    }))
    if (s.saveError) set({ saveError: false })
  } catch { set({ saveError: true }) }
}
export async function boot() {
  const { docs } = await native.load()
  const parsed: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(docs)) try { parsed[k] = JSON.parse(v); written.set(k, v) } catch { console.error('Unreadable save file', k) }
  const key = await native.getSecret({ key: 'gemini' }).catch(() => ({ value: null }))
  set({ ...merge(parsed), hasKey: !!key.value, ready: true })
  let last = pick(get())
  useApp.subscribe(s => { const p = pick(s); if (p.some((x, i) => x !== last[i])) { last = p; clearTimeout(timer); timer = setTimeout(flush, 250) } })
}
const pick = (s: State) => [s.profile, s.settings, s.plan, s.weights, s.chat, s.active, s.run, s.blockStart, s.blockShift, s.best, s.days, s.sessions, s.cardio] as unknown[]
export const exportAll = () => JSON.stringify({ app: 'AE GYM', version: 1, at: new Date().toISOString(), docs: split(get()) })
/** Reads a backup file. Throws a message fit to show when it is anything else. */
export function readBackup(text: string) {
  let f: { app?: string; docs?: Record<string, unknown> } | null = null
  try { f = JSON.parse(text) } catch { /* not JSON at all */ }
  if (f?.app !== 'AE GYM' || !f.docs || !(f.docs.core as Core | undefined)?.profile) throw new Error('That file is not an AE GYM backup.')
  return f.docs
}
export async function importAll(text: string) { set(merge(readBackup(text))); await flush() }
export async function eraseAll() { await native.wipe(); written.clear(); await native.setSecret({ key: 'gemini', value: '' }); set({ ...EMPTY, days: {}, sessions: [], cardio: [], hasKey: false }) }

// ---------- reading ----------
export const day = (s: State, k = dayKey(s.now)) => s.days[k] ?? blankDay()
export const weightNow = (s: Pick<State, 'weights' | 'profile'>) => s.weights.length ? weightTrend(s.weights).at(-1)!.trend : s.profile?.startKg ?? 70
export const ageOf = (p: Profile) => new Date().getFullYear() - p.birthYear
export const bodyOf = (p: Profile, kg: number): BodyInput => ({ sex: p.sex, age: ageOf(p), heightCm: p.heightCm, weightKg: kg, bodyFatPct: p.bodyFatPct, goal: p.goal, pace: p.pace, experience: p.experience, job: p.job, daysPerWeek: p.days, sessionMin: p.minutes, stepGoal: p.stepGoal, hot: p.hot, cardioMinPerWeek: weeklyCardio(p.goal) })
export function learned(s: State) {
  if (!s.profile || !s.settings.measured) return null
  const w = new Map(s.weights.map(x => [x.key, x.kg]))
  // Yesterday backwards: today is not finished yet.
  return measuredTdee(lastDays(21, addDays(dayKey(s.now), -1)).map(key => ({ key, kcal: s.days[key] ? sum(s.days[key].food.flatMap(m => m.items)).kcal : 0, weight: w.get(key) })), tdee(bodyOf(s.profile, weightNow(s))))
}
export const goals = (s: State) => targets(bodyOf(s.profile!, weightNow(s)), learned(s)?.tdee)
export const eaten = (d: DayLog) => sum(d.food.flatMap(m => m.items))
export const drunk = (d: DayLog) => d.water.reduce((a, w) => a + w.ml, 0) + d.food.reduce((a, m) => a + sum(m.items).waterMl, 0)
export const sessionsOn = (s: State, k: string) => s.sessions.filter(x => x.day === k)
export const cardioOn = (s: State, k: string) => s.cardio.filter(x => x.day === k)
export const trainMin = (s: State, k: string) => sessionsOn(s, k).reduce((a, x) => a + x.minutes, 0)
export const waterGoal = (s: State, k = dayKey(s.now)) => waterTarget({ sex: s.profile!.sex, weightKg: weightNow(s), hot: s.profile!.hot }, trainMin(s, k) + cardioOn(s, k).reduce((a, x) => a + x.minutes, 0))
/** Share of a session's energy that the step counter has not already counted. */
const STEPPED: Partial<Record<Mode, number>> = { walk: 0, run: 0.4, treadmill: 0.5 }
export function burned(s: State, k = dayKey(s.now)) {
  const d = day(s, k), n = new Date(s.now), today = k === dayKey(s.now)
  return burnedSoFar(bodyOf(s.profile!, weightNow(s)), { steps: d.steps, gymMin: trainMin(s, k), cardioKcal: cardioOn(s, k).reduce((a, c) => a + c.kcal * (d.steps ? STEPPED[c.mode] ?? 1 : 1), 0), dayFraction: today ? (n.getHours() * 60 + n.getMinutes()) / 1440 : 1 })
}
export const trainedDays = (s: State) => new Set(s.sessions.map(x => x.day))
export const advice = (s: State, k = dayKey(s.now)) => restAdvice(trainedDays(s), n => addDays(k, -n), s.profile!.days)
export const planned = (s: State) => s.sessions.filter(x => x.planId && x.t >= s.blockStart)
export const week = (s: State) => blockWeek(planned(s).length + s.blockShift, s.profile!.days, s.profile!.experience)
export function nextSession(s: State) {
  const p = s.plan!, last = [...s.sessions].reverse().find(x => x.planId)
  const i = last ? p.sessions.findIndex(x => x.id === last.planId) : -1
  return p.sessions[(i + 1) % p.sessions.length]
}
export const pastFor = (s: State, exId: string): PastEntry[] => s.sessions.flatMap(x => x.items.filter(i => i.exId === exId).map(i => ({ t: x.t, sets: i.sets })))
export const sleepOf = (d: DayLog) => d.sleep ? asleepMs(d.sleep) / 3_600_000 : 0

export type Quest = 'sleep' | 'move' | 'drink' | 'fuel' | 'train'
export function quests(s: State, k = dayKey(s.now)): Record<Quest, number> {
  const d = day(s, k), g = goals(s), e = eaten(d), c = (x: number) => x >= .95 ? 1 : Math.max(0, x) // Near enough is done.
  const trained = sessionsOn(s, k).length || cardioOn(s, k).length
  return {
    sleep: c(sleepOf(d) / 7), move: c(d.steps / s.profile!.stepGoal), drink: c(drunk(d) / waterGoal(s, k)),
    // Eating enough counts. Eating as little as possible does not.
    fuel: Math.min(c(e.protein / (g.protein * 0.9)), c(e.kcal / (g.kcal * 0.8))), train: trained || advice(s, k).rest ? 1 : 0
  }
}
export function streak(s: State) {
  let n = 0
  const good = (k: string) => !!s.days[k] && Object.values(quests(s, k)).filter(x => x >= 1).length >= 3
  let k = dayKey(s.now)
  if (good(k)) n++
  for (k = addDays(k, -1); good(k); k = addDays(k, -1)) n++
  return n
}

// ---------- writing ----------
export const editDay = (k: string, f: (d: DayLog) => DayLog) => set(s => ({ days: { ...s.days, [k]: f(s.days[k] ?? blankDay()) } }))
export const addWater = (ml: number, t = Date.now()) => editDay(dayKey(t), d => ({ ...d, water: [...d.water, { id: uid(), t, ml }].sort((a, b) => a.t - b.t) }))
export const dropWater = (k: string, id: string) => editDay(k, d => ({ ...d, water: d.water.filter(w => w.id !== id) }))
export const addMeal = (m: Omit<Meal, 'id'>) => editDay(dayKey(m.t), d => ({ ...d, food: [...d.food, { ...m, id: uid() }].sort((a, b) => a.t - b.t) }))
export const saveMeal = (k: string, m: Meal) => editDay(k, d => ({ ...d, food: d.food.map(x => x.id === m.id ? m : x) }))
export const dropMeal = (k: string, id: string) => editDay(k, d => ({ ...d, food: d.food.filter(m => m.id !== id) }))
export const setProfile = (p: Partial<Profile>) => set(s => s.profile ? { profile: { ...s.profile, ...p }, ...(p.days && p.days !== s.profile.days ? { blockShift: shiftFor(planned(s).length, s.blockShift, s.profile.days, p.days) } : {}) } : {})
export const setSettings = (p: Partial<Settings>) => set(s => ({ settings: { ...s.settings, ...p } }))
export const weigh = (kg: number, waist?: number) => set(s => { const key = dayKey(); const old = s.weights.find(w => w.key === key); return { weights: [...s.weights.filter(w => w.key !== key), { key, kg, waist: waist ?? old?.waist }].sort((a, b) => a.key.localeCompare(b.key)) } })
export const planInput = (p: Profile) => ({ goal: p.goal, experience: p.experience, days: p.days, minutes: p.minutes, setup: p.setup, avoid: p.avoid, priority: p.priority })
export const rebuildPlan = () => set(s => s.profile ? { plan: buildPlan(planInput(s.profile)) } : {})
export const newBlock = () => set({ blockStart: Date.now(), blockShift: 0 })
export const patchPlan = (f: (p: Plan) => Plan) => set(s => ({ plan: s.plan && f(s.plan) }))
export const start = (profile: Profile) => set({ profile, plan: buildPlan(planInput(profile)), weights: [{ key: dayKey(), kg: profile.startKg }], blockStart: Date.now(), blockShift: 0 })

// ---------- phone sensors ----------
export async function syncPhone() {
  const s = get()
  if (!s.profile) return
  const now = Date.now(), today = dayKey(now), perms = await native.perms().catch(() => s.perms)
  set({ perms, now })
  const { sips } = await native.drainSips().catch(() => ({ sips: [] }))
  sips.forEach(x => addWater(x.ml, x.t))
  if (perms.activity) try {
    const from = lastDays(9)[0], start = new Date(from + 'T00:00').getTime()
    const [byDay, byHour] = await Promise.all([native.steps({ start, end: now, bucket: 'day' }), native.steps({ start: new Date(today + 'T00:00').getTime(), end: now, bucket: 'hour' })])
    set({ noSteps: byDay.source === 'none' })
    for (const b of byDay.buckets) { const k = dayKey(b.t); if (b.steps > (get().days[k]?.steps ?? 0)) editDay(k, d => ({ ...d, steps: b.steps })) }
    if (byHour.buckets.length) { const hours = Array(24).fill(0) as number[]; for (const b of byHour.buckets) hours[new Date(b.t).getHours()] += b.steps; editDay(today, d => ({ ...d, hours, steps: Math.max(d.steps, hours.reduce((a, x) => a + x, 0)) })) }
  } catch (e) { console.error('Steps', e) }
  if (perms.usage) try {
    const { events } = await native.screenEvents({ start: now - 5 * 86_400_000, end: now })
    for (const k of lastDays(4)) { if (get().days[k]?.sleep?.manual) continue; const n = detectNight(events, k, now); if (n) editDay(k, d => ({ ...d, sleep: n })) }
  } catch (e) { console.error('Sleep', e) }
}
export function pushReminders() {
  const s = get()
  if (!s.profile) return
  const d = day(s), sip = d.water.at(-1)
  native.setReminders({ name: s.profile.name, day: dayKey(s.now), targetMl: waterGoal(s), cupMl: s.settings.cupMl, loggedMl: drunk(d), lastSipAt: sip?.t ?? 0, bed: s.profile.bed, wake: s.profile.wake, water: s.settings.remindWater, morning: s.settings.remindMorning }).catch(() => {})
}
export { gymKcal }
