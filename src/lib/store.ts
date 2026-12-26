import { countSteps, type StepDay } from './steps'
import { create } from 'zustand'
import { addDays, dayKey, diffDays, lastDays } from './dates'
import { native, type Perms } from './native'
import { detectNight, asleepMs, type Night } from './sleep'
import { drift, learn, measure, missing, NEED, START, type Belief, type LearnDay, type Measure } from './body'
import { burnedSoFar, gymKcal, targets, tdee, waterTarget, weightTrend, KCAL_PER_KG, usual, type BodyInput, type Experience, type Goal, type Job, type Pace, type Sex, type Targets } from './science'
import type { FoodItem } from './foods'
import { sum } from './foods'
import type { Joint, Muscle, Setup } from '../train/exercises'
import { keepMine } from '../train/edit'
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
export interface Settings { cupMl: number; remindWater: boolean; remindMorning: boolean; report: boolean; quiet: boolean; awake: boolean; aiOn: boolean; measured: boolean }
export interface Meal { id: string; t: number; name: string; items: FoodItem[]; thumb?: string; via: 'photo' | 'ai' | 'search' | 'manual' }
export interface Drink { id: string; t: number; ml: number }
export interface DayLog extends StepDay { hours?: number[]; sleep?: Night & { manual?: boolean }; water: Drink[]; food: Meal[]; /** You said this day was not fully logged. */ skip?: boolean }
export interface Weigh { key: string; kg: number; waist?: number }
export interface ItemLog { exId: string; sets: SetLog[]; todo?: Todo; note?: string }
export interface SessionLog { id: string; t: number; day: string; minutes: number; name: string; kind: Kind | 'free'; planId?: string; items: ItemLog[]; prs: number }
export interface Active { id: string; t: number; name: string; kind: Kind | 'free'; planId?: string; items: ItemLog[]; restUntil?: number; restTotal?: number; feel: Readiness; prs: number }
export interface Chat { id: string; me: boolean; text: string; action?: { label: string; done?: boolean; kind: 'add' | 'remove' | 'swap' | 'sets' | 'days'; data: Record<string, string | number> } }

export type Macros = Pick<Targets, 'kcal' | 'protein' | 'carbs' | 'fat'>
/**
 * The goals in force from this day on, and why. Kept as a history, so they stay put between checks and reports of old days stay true.
 * start: textbook. told: you said what you eat. logs: learned from your own numbers. month: a new month with too little to learn from. plan: you changed your goal or your plan.
 */
export interface Check extends Belief { key: string; via: 'start' | 'told' | 'logs' | 'month' | 'plan'; kg: number; gap: number; burn: number; low?: boolean; m?: Measure; told?: { kcal: number; perMonth: number }; was?: Macros; now: Macros }

/** A guided cardio session in progress. Saved, so closing the app does not lose it. */
export interface Run { plan: CardioIdea; t0: number; paused: number | null; skipped: number }
interface Core { run: Run | null; profile: Profile | null; settings: Settings; plan: Plan | null; weights: Weigh[]; chat: Chat[]; active: Active | null; blockStart: number; blockShift: number; best: number; checks: Check[]; /** The newest reports you opened, and how many checks. */ seen: { day: string; month: string; checks: number } }
interface Data extends Core { days: Record<string, DayLog>; sessions: SessionLog[]; cardio: CardioLog[] }
interface Live { ready: boolean; perms: Perms; hasKey: boolean; now: number; saveError: boolean; noSteps: boolean }
export type State = Data & Live

const SETTINGS: Settings = { cupMl: 300, remindWater: true, remindMorning: true, report: true, quiet: false, awake: true, aiOn: true, measured: true }
const EMPTY: Data = { run: null, profile: null, settings: SETTINGS, plan: null, weights: [], chat: [], active: null, blockStart: 0, blockShift: 0, best: 0, checks: [], seen: { day: '', month: '', checks: 0 }, days: {}, sessions: [], cardio: [] }
export const useApp = create<State>(() => ({ ...EMPTY, ready: false, perms: { activity: false, usage: false, notifications: false, battery: false }, hasKey: false, now: Date.now(), saveError: false, noSteps: false }))
const get = useApp.getState, set = useApp.setState
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export const blankDay = (): DayLog => ({ steps: 0, water: [], food: [] })

// ---------- saving: one small file per month of days and per year of training ----------
const split = (s: Data): Record<string, unknown> => {
  const docs: Record<string, unknown> = { core: { profile: s.profile, settings: s.settings, plan: s.plan, weights: s.weights, chat: s.chat.slice(-60), active: s.active, run: s.run, blockStart: s.blockStart, blockShift: s.blockShift, best: s.best, checks: s.checks, seen: s.seen } }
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
/** True while a live step comes in. The phone keeps its own step total, so those can be saved in batches. */
let walking = false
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
  useApp.subscribe(s => { const p = pick(s); if (p.some((x, i) => x !== last[i])) { last = p; if (walking) { timer ??= setTimeout(flush, 20_000); return } clearTimeout(timer); timer = setTimeout(flush, 250) } })
}
const pick = (s: State) => [s.profile, s.settings, s.plan, s.weights, s.chat, s.active, s.run, s.blockStart, s.blockShift, s.best, s.checks, s.seen, s.days, s.sessions, s.cardio] as unknown[]
export const exportAll = () => JSON.stringify({ app: 'Oxblood', version: 1, at: new Date().toISOString(), docs: split(get()) })
/** Reads a backup file, also one from when the app was called AE GYM. Throws a message fit to show when it is anything else. */
export function readBackup(text: string) {
  let f: { app?: string; docs?: Record<string, unknown> } | null = null
  try { f = JSON.parse(text) } catch { /* not JSON at all */ }
  if (!f || !['Oxblood', 'AE GYM'].includes(f.app ?? '') || !f.docs || !(f.docs.core as Core | undefined)?.profile) throw new Error('That file is not an Oxblood backup.')
  return f.docs
}
export async function importAll(text: string) { set(merge(readBackup(text))); checkIn(); await flush() }
export async function eraseAll() { await native.wipe(); written.clear(); await native.setSecret({ key: 'gemini', value: '' }); set({ ...EMPTY, days: {}, sessions: [], cardio: [], hasKey: false }) }

// ---------- reading ----------
export const day = (s: State, k = dayKey(s.now)) => s.days[k] ?? blankDay()
export const weightNow = (s: Pick<State, 'weights' | 'profile'>) => s.weights.length ? weightTrend(s.weights).at(-1)!.trend : s.profile?.startKg ?? 70
export const ageOf = (p: Profile) => new Date().getFullYear() - p.birthYear
export const bodyOf = (p: Profile, kg: number): BodyInput => ({ sex: p.sex, age: ageOf(p), heightCm: p.heightCm, weightKg: kg, bodyFatPct: p.bodyFatPct, goal: p.goal, pace: p.pace, experience: p.experience, job: p.job, daysPerWeek: p.days, sessionMin: p.minutes, stepGoal: p.stepGoal, hot: p.hot, cardioMinPerWeek: weeklyCardio(p.goal) })
const upTo = <T extends { key: string }>(a: T[], k: string) => a.filter(x => x.key <= k)
/** The check whose goals counted on that day. */
export const checkOn = (s: Pick<State, 'checks'>, k: string): Check | undefined => upTo(s.checks, k).at(-1) ?? s.checks[0]
export const learned = (s: State) => s.settings.measured && s.checks.some(c => c.via === 'logs')
/** Weight and burn are the ones from the check, so the goals do not creep from day to day. Old days keep the goals they had. */
export function goalsOn(s: State, k: string): Targets {
  const c = checkOn(s, k), b = bodyOf(s.profile!, c?.kg ?? weightNow(s)), t = targets(b, c && s.settings.measured ? tdee(b) + c.gap : undefined)
  return c && c !== s.checks.at(-1) ? { ...t, ...c.now, tdee: c.burn } : t
}
export const goals = (s: State) => goalsOn(s, dayKey(s.now))
const macros = ({ kcal, protein, carbs, fat }: Targets): Macros => ({ kcal, protein, carbs, fat })
export const eaten = (d: DayLog) => sum(d.food.flatMap(m => m.items))
/** Only what was tapped, in the app or on a reminder. Drinks inside a logged meal are food, they never fill the tank by themselves. */
export const drunk = (d: DayLog) => d.water.reduce((a, w) => a + w.ml, 0)
export const sessionsOn = (s: State, k: string) => s.sessions.filter(x => x.day === k)
export const cardioOn = (s: State, k: string) => s.cardio.filter(x => x.day === k)
export const trainMin = (s: State, k: string) => sessionsOn(s, k).reduce((a, x) => a + x.minutes, 0)
export const waterGoal = (s: State, k = dayKey(s.now)) => waterTarget({ sex: s.profile!.sex, weightKg: weightNow(s), hot: s.profile!.hot }, trainMin(s, k) + cardioOn(s, k).reduce((a, x) => a + x.minutes, 0))
/** Share of a session's energy that the step counter has not already counted. */
const STEPPED: Partial<Record<Mode, number>> = { walk: 0, run: 0.4, treadmill: 0.5 }
const cardioKcal = (s: State, k: string) => { const walked = day(s, k).steps > 0; return cardioOn(s, k).reduce((a, c) => a + c.kcal * (walked ? STEPPED[c.mode] ?? 1 : 1), 0) }
/** whole: count the full day even when it is not over yet. */
export function burned(s: State, k = dayKey(s.now), whole = false) {
  const n = new Date(s.now), today = k === dayKey(s.now) && !whole
  return burnedSoFar(bodyOf(s.profile!, weightNow(s)), { steps: day(s, k).steps, gymMin: trainMin(s, k), cardioKcal: cardioKcal(s, k), dayFraction: today ? (n.getHours() * 60 + n.getMinutes()) / 1440 : 1, offset: s.settings.measured ? checkOn(s, k)?.offset : 0 })
}

// ---------- learning your body ----------
/** What was eaten, weighed and done on each day, today left out because it is not over. */
export function learnDays(s: State, from: string, today = dayKey(s.now)): LearnDay[] {
  const w = new Map(s.weights.map(x => [x.key, x.kg])), n = diffDays(from, today)
  return n < 1 ? [] : lastDays(n, addDays(today, -1)).map(key => { const d = day(s, key); return { key, kcal: eaten(d).kcal, skip: d.skip, weight: w.get(key), steps: d.steps, gymMin: trainMin(s, key), cardioKcal: cardioKcal(s, key) } })
}
/** Six weeks: long enough to see through water weight, short enough to be about now. */
const WINDOW = 42
const learnFrom = (s: State, today: string) => lastDays(WINDOW, addDays(today, -1)).find(k => s.days[k] && eaten(s.days[k]).kcal >= 800) ?? today
/** What was known before the window began. Anything learned inside it comes from the same days and would count twice. */
function before(s: State, from: string): Belief {
  const c = s.checks.filter(x => x.via === 'told' || (x.via === 'logs' && x.key <= from)).at(-1)
  return c ? drift(c, Math.max(0, diffDays(c.key, from))) : START
}
/** Sure enough of this body to check only once a month. */
export const understood = (s: Pick<State, 'checks'>) => (s.checks.filter(c => c.via === 'logs').at(-1)?.sd ?? START.sd) < 200
/** How far along the next lesson is. */
export function progress(s: State) {
  const today = dayKey(s.now), first = !understood(s)
  return { first, ...missing(learnDays(s, learnFrom(s, today), today), first ? NEED.first : NEED.month) }
}
const kgOn = (s: State, k: string) => weightNow({ profile: s.profile, weights: upTo(s.weights, k) })
function add(s: State, c: Omit<Check, 'was' | 'now'>) {
  const was = s.checks.length ? macros(goals(s)) : undefined, next = { ...s, checks: [...s.checks, c as Check] }
  set({ checks: [...s.checks, { ...c, was, now: macros(goalsOn(next, c.key)) }], ...(c.via === 'start' || c.via === 'told' ? { seen: { ...s.seen, checks: next.checks.length } } : {}) })
}
/** A change you made yourself, like a new goal, counts from today. */
function replan() {
  const s = get(), last = s.checks.at(-1), today = dayKey(s.now)
  if (!s.profile || !last) return
  const now = macros(goals(s))
  if (JSON.stringify(now) === JSON.stringify(last.now)) return
  if (last.key === today) set({ checks: [...s.checks.slice(0, -1), { ...last, now }] })
  else set({ checks: [...s.checks, { ...last, key: today, via: 'plan', m: undefined, told: undefined, was: last.now, now }], seen: { ...s.seen, checks: s.seen.checks + 1 } })
}
/**
 * Runs whenever the app wakes up. The first lesson comes as soon as two weeks are logged. While your body is not understood yet
 * it looks again every week, after that once at the start of each month. In between the goals do not move.
 */
export function checkIn() {
  let s = get()
  if (!s.profile) return
  const today = dayKey(s.now), kg = kgOn(s, today), b = bodyOf(s.profile, kg)
  if (!s.checks.length) { add(s, { ...START, key: today, via: 'start', kg, gap: 0, burn: Math.round(tdee(b)) }); s = get() }
  const last = s.checks.filter(c => c.via !== 'plan').at(-1)!, lesson = s.checks.filter(c => c.via === 'logs').at(-1), first = !understood(s) && (!lesson || diffDays(lesson.key, today) >= 7), turned = today > last.key && today.slice(0, 7) !== last.key.slice(0, 7)
  if (!first && !turned) return
  const m = s.settings.measured ? measure(learnDays(s, learnFrom(s, today), today), first ? NEED.first : NEED.month) : null
  if (m) add(s, { ...learn(b, before(s, m.from), m), key: today, via: 'logs', kg, m })
  else if (turned) add(s, { ...drift(last, diffDays(last.key, today)), key: today, via: 'month', kg, gap: last.gap, burn: Math.round(tdee(b) + last.gap) })
}
/** You already know what you eat and what your weight does on it. That beats the textbook until the logs know better. */
export function tellBody(kcal: number, perMonth: number) {
  const s = get(), today = dayKey(s.now), kg = kgOn(s, today), b = bodyOf(s.profile!, kg), recent = learnDays(s, addDays(today, -14), today), walked = recent.filter(d => d.steps > 0)
  const known = walked.length >= 7, mean = (f: (d: LearnDay) => number) => recent.reduce((a, d) => a + f(d), 0) / recent.length
  // Without a record of recent days, assume the week goes as planned.
  const act = known ? { steps: walked.reduce((a, d) => a + d.steps, 0) / walked.length, gymMin: mean(d => d.gymMin), cardioKcal: mean(d => d.cardioKcal) } : usual(b)
  add(s, { ...learn(b, START, { burn: kcal - perMonth * KCAL_PER_KG / 30.4, se: 180, act }), key: today, via: 'told', kg, told: { kcal, perMonth } })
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
export const pastFor = (s: State, exId: string): PastEntry[] => s.sessions.flatMap(x => x.items.filter(i => i.exId === exId).map(i => ({ t: x.t, sets: i.sets, range: i.todo && [i.todo.lo, i.todo.hi] })))
export const sleepOf = (d: DayLog) => d.sleep ? asleepMs(d.sleep) / 3_600_000 : 0

export type Quest = 'sleep' | 'move' | 'drink' | 'fuel' | 'train'
export function quests(s: State, k = dayKey(s.now)): Record<Quest, number> {
  const d = day(s, k), g = goalsOn(s, k), e = eaten(d), c = (x: number) => x >= .95 ? 1 : Math.max(0, x) // Near enough is done.
  const trained = sessionsOn(s, k).length || cardioOn(s, k).length
  return {
    sleep: c(sleepOf(d) / 7), move: c(d.steps / s.profile!.stepGoal), drink: c(drunk(d) / waterGoal(s, k)),
    // Eating enough counts. Eating as little as possible does not. All three macros have to be there, days before that rule keep the old one.
    fuel: s.checks.length && k >= s.checks[0].key ? Math.min(1, e.protein / (g.protein * 0.95), e.carbs / (g.carbs * 0.9), e.fat / (g.fat * 0.9)) : Math.min(c(e.protein / (g.protein * 0.9)), c(e.kcal / (g.kcal * 0.8))), train: trained || advice(s, k).rest ? 1 : 0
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
export const skipDay = (k: string, skip: boolean) => editDay(k, d => ({ ...d, skip: skip || undefined }))
export const dropMeal = (k: string, id: string) => editDay(k, d => ({ ...d, food: d.food.filter(m => m.id !== id) }))
export const setProfile = (p: Partial<Profile>) => { set(s => s.profile ? { profile: { ...s.profile, ...p }, ...(p.days && p.days !== s.profile.days ? { blockShift: shiftFor(planned(s).length, s.blockShift, s.profile.days, p.days) } : {}) } : {}); replan() }
export const setSettings = (p: Partial<Settings>) => { set(s => ({ settings: { ...s.settings, ...p } })); if ('measured' in p) replan() }
export const weigh = (kg: number, waist?: number) => set(s => { const key = dayKey(); const old = s.weights.find(w => w.key === key); return { weights: [...s.weights.filter(w => w.key !== key), { key, kg, waist: waist ?? old?.waist }].sort((a, b) => a.key.localeCompare(b.key)) } })
export const planInput = (p: Profile) => ({ goal: p.goal, experience: p.experience, days: p.days, minutes: p.minutes, setup: p.setup, avoid: p.avoid, priority: p.priority })
/** was: the profile before the change. With it, the days you changed yourself stay. */
export const rebuildPlan = (was?: Profile | null) => set(s => { if (!s.profile) return {}; const i = planInput(s.profile), fresh = buildPlan(i); return { plan: was ? keepMine(fresh, s.plan, was, i) : fresh } })
export const newBlock = () => set({ blockStart: Date.now(), blockShift: 0 })
export const patchPlan = (f: (p: Plan) => Plan) => set(s => ({ plan: s.plan && f(s.plan) }))
export const start = (profile: Profile) => { set({ profile, plan: buildPlan(planInput(profile)), weights: [{ key: dayKey(), kg: profile.startKg }], blockStart: Date.now(), blockShift: 0, checks: [] }); checkIn() }

// ---------- phone sensors ----------
native.addListener('steps', x => { if (!get().profile || get().days[x.day]?.counted === x.steps) return; walking = true; try { editDay(x.day, d => countSteps(d, x.steps)) } finally { walking = false } })

let sleepAt = 0
export async function syncPhone() {
  const s = get()
  if (!s.profile) return
  const now = Date.now(), today = dayKey(now), perms = await native.perms().catch(() => s.perms)
  set({ perms, now })
  const { sips } = await native.drainSips().catch(() => ({ sips: [] }))
  sips.forEach(x => addWater(x.ml, x.t))
  if (perms.activity) try {
    const from = lastDays(9)[0], r = await native.steps({ start: new Date(from + 'T00:00').getTime(), known: get().days[today]?.counted ?? 0 })
    set({ noSteps: r.source === 'none' })
    if (r.source !== 'none') {
      for (const x of r.days) if (x.day >= from && (x.day === today || x.steps > (get().days[x.day]?.counted ?? 0))) editDay(x.day, d => countSteps(d, x.steps))
      if (r.hours.some(Boolean)) editDay(today, d => ({ ...d, hours: r.hours }))
    }
  } catch (e) { console.error('Steps', e) }
  checkIn()
  // Reading days of screen times is the heaviest part, so not on every quick look at the app.
  if (perms.usage && now - sleepAt > 10 * 60_000) try {
    sleepAt = now
    const { events } = await native.screenEvents({ start: now - 5 * 86_400_000, end: now })
    for (const k of lastDays(4)) { if (get().days[k]?.sleep?.manual) continue; const n = detectNight(events, k, now); if (n) editDay(k, d => ({ ...d, sleep: n })) }
  } catch (e) { console.error('Sleep', e) }
}
export { gymKcal }
