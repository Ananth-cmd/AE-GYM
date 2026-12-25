/**
 * The report of a day and of a month: what was done, what it means, what to expect. Built from your own logs with plain rules,
 * so it needs no internet and no AI. The tone is a coach on your side: facts, never blame.
 */
import { addDays, dayKey, diffDays, fromKey, hhmm, at, lastDays } from './dates'
import { fit, flex, weightTrend, type Fit } from './science'
import { advice, burned, cardioOn, day, drunk, eaten, goalsOn, nextSession, sessionsOn, sleepOf, waterGoal, type Check, type DayLog, type State } from './store'
import { ex, MUSCLE_NAME, type Muscle } from '../train/exercises'
import { addSets, weeklyVolume } from '../train/planner'
import { e1rm, workSets } from '../train/progression'
import { MODES } from '../train/cardio'

export interface Row { k: string; name: string; c: string; value: string; goal: string; share: number; fit: Fit; word: string }
export interface Note { c: string; title: string; text: string }
export interface DayReport { key: string; title: string; lead: string; rows: Row[]; expect: Note[]; next: Note | null; focus: string; /** Too little food logged to say anything about it. */ patchy: boolean; skip: boolean }

const n0 = (x: number) => Math.round(x).toLocaleString('en-US')
const one = (x: number) => (Math.round(x * 10) / 10).toFixed(1)
const hrs = (h: number) => `${Math.floor(Math.round(h * 60) / 60)}h ${String(Math.round(h * 60) % 60).padStart(2, '0')}m`
const list = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
const cap = (t: string) => t.replace(/^./, c => c.toUpperCase())
const avg = (v: number[]) => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0
const any = (s: State, k: string) => { const d = s.days[k]; return !!d && !!(d.food.length || d.water.length || d.steps || d.sleep) || sessionsOn(s, k).length + cardioOn(s, k).length > 0 }
/** Most of the day's food seems to be in the log. */
const full = (s: State, k: string, d: DayLog = day(s, k)) => { const kcal = eaten(d).kcal; return !d.skip && kcal >= Math.max(800, goalsOn(s, k).kcal * 0.55) }
const setsOn = (s: State, k: string) => sessionsOn(s, k).reduce((a, x) => a + x.items.reduce((b, i) => b + workSets(i.sets).length, 0), 0)

/** The two muscles that did the most. */
function worked(s: State, k: string) {
  const v = weeklyVolume([])
  sessionsOn(s, k).forEach(x => x.items.forEach(i => addSets(v, ex(i.exId), workSets(i.sets).length)))
  return (Object.entries(v) as [Muscle, number][]).filter(x => x[1] >= 3).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => MUSCLE_NAME[x[0]].toLowerCase())
}
const proteinIdea = (g: number) => g >= 35 ? 'A chicken breast covers it.' : g >= 20 ? 'A scoop of whey or a can of tuna covers it.' : 'A cup of Greek yogurt covers it.'

function dayRows(s: State, k: string): Row[] {
  const d = day(s, k), g = goalsOn(s, k), e = eaten(d), p = s.profile!, w = waterGoal(s, k), ml = drunk(d), sl = sleepOf(d), done = sessionsOn(s, k), cardio = cardioOn(s, k), rest = advice(s, k).rest
  const rows: Row[] = [], names = [...done.map(x => x.name), ...cardio.map(x => MODES[x.mode].name)], min = [...done, ...cardio].reduce((a, x) => a + x.minutes, 0)
  rows.push(names.length ? { k: 'train', name: 'Training', c: 'gym', value: list(names), goal: `${min} min`, share: 1, fit: 'hit', word: done.length ? `${setsOn(s, k)} sets` : 'Done' }
    : { k: 'train', name: 'Training', c: 'gym', value: rest ? 'Rest day' : 'No workout', goal: '', share: rest ? 1 : 0, fit: rest ? 'hit' : 'none', word: rest ? 'As planned' : 'It moves to your next day' })
  if (!d.food.length) rows.push({ k: 'food', name: 'Food', c: 'food', value: 'Nothing logged', goal: `${n0(g.kcal)} kcal`, share: 0, fit: 'none', word: '' })
  else {
    const kf = Math.abs(e.kcal - g.kcal) <= flex(g.kcal) ? 'hit' : e.kcal < g.kcal ? 'under' : 'over'
    rows.push({ k: 'kcal', name: 'Calories', c: 'food', value: `${n0(e.kcal)} kcal`, goal: n0(g.kcal), share: e.kcal / g.kcal, fit: kf, word: kf === 'hit' ? 'In range' : `${n0(Math.abs(e.kcal - g.kcal))} ${kf === 'under' ? 'below' : 'above'}` })
    for (const m of ['protein', 'carbs', 'fat'] as const) { const f = fit(m, e[m], g[m]); rows.push({ k: m, name: cap(m), c: m, value: `${n0(e[m])} g`, goal: `${g[m]} g`, share: e[m] / g[m], fit: f, word: f === 'hit' ? 'On target' : f === 'over' ? `${n0(e[m] - g[m])} g over` : `${n0(g[m] - e[m])} g short` }) }
  }
  const upTo = (key: string, name: string, c: string, v: number, goal: number, value: string, aim: string, word: string): Row => ({ k: key, name, c, value, goal: aim, share: v / goal, fit: !v ? 'none' : v >= goal * .95 ? 'hit' : 'under', word: v >= goal * .95 ? 'Done' : word })
  rows.push(upTo('water', 'Water', 'water', ml, w, `${(ml / 1000).toFixed(2)} L`, `${(w / 1000).toFixed(2)} L`, ml ? `${n0(w - ml)} ml short` : 'Nothing logged'))
  rows.push(upTo('steps', 'Steps', 'steps', d.steps, p.stepGoal, n0(d.steps), n0(p.stepGoal), d.steps ? `${n0(p.stepGoal - d.steps)} short` : 'Nothing counted'))
  rows.push({ ...upTo('sleep', 'Sleep', 'sleep', sl, 7, sl ? hrs(sl) : 'Not tracked', '7h or more', 'Short night'), word: !sl ? '' : sl >= 6.65 ? 'Enough' : 'Short night' })
  return rows
}

function dayExpect(s: State, k: string, patchy: boolean): Note[] {
  const out: Note[] = [], d = day(s, k), e = eaten(d), p = s.profile!, sl = sleepOf(d), done = sessionsOn(s, k), prs = done.reduce((a, x) => a + x.prs, 0), muscles = worked(s, k)
  if (!patchy) {
    const burn = burned(s, k, true).total, gap = e.kcal - burn, g = Math.max(10, Math.round(Math.abs(gap) / 77) * 10), size = n0(Math.round(Math.abs(gap) / 10) * 10)
    const usual = avg(lastDays(7, addDays(k, -1)).filter(x => full(s, x)).map(x => eaten(day(s, x)).carbs)), water = usual > 0 && e.carbs > usual + 80 ? ' You had more carbs than usual. They hold water, so up to a kilo extra is normal.' : ''
    if (Math.abs(gap) <= 150) out.push({ c: 'cardio', title: 'Weight: steady', text: `You ate about what you burnt, so nothing real changes overnight. If the scale moves, that is water.${water}` })
    else if (gap > 0) out.push({ c: 'cardio', title: 'Weight: a touch up', text: `About ${size} kcal more than you burnt. That is at most ${g} g of real weight. Anything above it on the scale is water and food still in you.${water}${p.goal === 'lose' ? ' One day changes very little, so just go back to your goal. No need to eat less to make up for it.' : ''}` })
    else out.push({ c: 'cardio', title: 'Weight: a touch down', text: `About ${size} kcal less than you burnt, around ${g} g of real weight. The scale often hides that for days.${water}${-gap > burn * .25 ? ' That is a bigger gap than your body likes. Eat up to your goal next time, it protects your muscle.' : p.goal === 'gain' ? ' To grow you want to land above your burn, so add a snack.' : ''}` })
  }
  if (prs) out.push({ c: 'gym', title: prs === 1 ? 'A new record' : `${prs} new records`, text: 'You are stronger than last time. The app will ask for a little more weight or one more rep.' })
  if (muscles.length) out.push({ c: 'gym', title: 'Soreness', text: `${cap(list(muscles))} may feel tender for a day or two. That is normal and fades. No soreness is fine too, it says nothing about how well it worked.` })
  else if (!done.length && sessionsOn(s, addDays(k, -1)).length) out.push({ c: 'gym', title: 'Muscle is being built', text: 'A day without lifting is when the last workout turns into muscle. Protein counts just as much today.' })
  if (sl && sl < 6) out.push({ c: 'sleep', title: 'Low energy is likely', text: `${hrs(sl)} of sleep can make you hungrier and the weights feel heavier. One early night fixes most of it.` })
  if (d.water.length && drunk(d) < waterGoal(s, k) * .7) out.push({ c: 'water', title: 'You may wake up thirsty', text: 'Water stayed low, which can feel like tiredness or a dull head. Start the morning with a cup.' })
  return out
}
function dayFocus(s: State, k: string, rows: Row[], patchy: boolean) {
  const r = (x: string) => rows.find(y => y.k === x), d = day(s, k), g = goalsOn(s, k), e = eaten(d), sl = sleepOf(d), p = s.profile!
  if (!d.food.length) return 'Log your meals. A photo or one line of text is enough, and it teaches the app how your body works.'
  if (patchy) return d.skip ? 'Try to log every meal, even roughly.' : 'If that was really all you ate, eat up to your goal again. Too little costs muscle, sleep and mood.'
  if (r('protein')?.fit === 'under') return `Protein first, you were ${n0(g.protein - e.protein)} g short. ${proteinIdea(g.protein - e.protein)}`
  if (sl && sl < 6.65) return `Be in bed by ${hhmm(at(k, p.wake) - 8 * 3_600_000)}. Sleep is where the training pays off.`
  if (r('kcal')?.fit === 'under') return `Eat a bit more, about ${n0(g.kcal - e.kcal)} kcal. Rice, oats or a banana are easy ways.`
  if (r('fat')?.fit === 'over') return `Go easier on oil, nuts and fried food. Fat was ${n0(e.fat - g.fat)} g over, and that room belongs to carbs.`
  if (r('carbs')?.fit === 'under') return `Add ${n0(g.carbs - e.carbs)} g of carbs around your workout, like rice, bread or fruit. They fuel your sets.`
  if (r('carbs')?.fit === 'over') return `Swap a sugary drink or snack for protein. Carbs were ${n0(e.carbs - g.carbs)} g over.`
  if (r('fat')?.fit === 'under') return `Add a little fat, like an egg, avocado or a handful of nuts. You were ${n0(g.fat - e.fat)} g short.`
  if (r('water')?.fit !== 'hit') return 'Drink a cup with every meal. That alone nearly closes the gap.'
  if (r('steps')?.fit !== 'hit') return 'Add one 15 minute walk, best after a meal.'
  return 'Do the same again. Nothing needs changing.'
}
export function dayReport(s: State, k: string): DayReport {
  const rows = dayRows(s, k), d = day(s, k), patchy = !full(s, k), hits = rows.filter(r => r.fit === 'hit').length, share = hits / rows.length, after = addDays(k, 1), prs = sessionsOn(s, k).reduce((a, x) => a + x.prs, 0)
  let next: Note | null = null
  if (s.plan && after >= dayKey(s.now) && !sessionsOn(s, after).length) { const a = advice(s, after), x = nextSession(s); next = a.rest ? { c: 'gym', title: 'Rest day', text: a.reason } : { c: 'gym', title: x.name, text: `${x.focus}. ${x.slots.length} exercises.` } }
  return {
    key: k, rows, patchy, skip: !!d.skip, expect: dayExpect(s, k, patchy), next, focus: dayFocus(s, k, rows, patchy),
    title: share >= .85 ? 'Strong day' : share >= .6 ? 'Solid day' : share >= .35 ? 'Mixed day' : 'Quiet day',
    lead: !hits ? 'Not much in the log, and that is fine.' : `${hits} of ${rows.length} on target${prs ? `, with ${prs === 1 ? 'a new record' : `${prs} new records`}` : ''}.`
  }
}
/** The 23:59 notification. The phone fills in %steps% and %water%, because both can still grow while the app is closed. */
export function dayNote(s: State, k: string) {
  const r = dayReport(s, k), get = (x: string) => r.rows.find(y => y.k === x)!, food = get('kcal')
  const macro = food && ['protein', 'carbs', 'fat'].map(get), off = macro?.filter(m => m.fit !== 'hit') ?? []
  const nothing = !food && get('train').fit === 'none'
  const done = [nothing ? 'Nothing logged for food or training, and that is fine.' : `${get('train').value}${sessionsOn(s, k).length ? `, ${get('train').word}` : ''}.`, nothing ? '' : food ? `${food.value}, ${off.length ? off.map(m => `${m.name.toLowerCase()} ${m.word}`).join(', ') : 'protein, carbs and fat on target'}.` : 'No food logged.', '%water% L of water, %steps% steps.'].filter(Boolean).join(' ')
  const e = r.expect[0]
  return { title: `${r.title}, ${s.profile!.name}`, text: [done, r.patchy && food ? 'The food log looks unfinished. Add what is missing.' : e && `What to expect: ${e.title.replace('Weight: ', 'weight ').replace(/^./, c => c.toLowerCase())}.`, r.next && `Next: ${r.next.title}.`].filter(Boolean).join('\n') }
}

// ---------- month ----------
export interface Lift { id: string; name: string; was: number; now: number }
export interface Stat { name: string; c: string; now: string; was: string; up: boolean | null }
export interface MonthReport {
  month: string; name: string; next: string; over: boolean; days: number; foodDays: number; lead: string
  weight: { from: number; to: number; change: number; waist: number | null } | null
  lifts: Lift[]; stats: Stat[]; changes: Note[]; see: Note[]; focus: string
  /** The check that came out of this month, and the goals before it. */
  check: Check | null; was: Check['now']; now: Check['now']
}
export const monthOf = (k: string) => k.slice(0, 7)
export const monthName = (m: string, style: 'long' | 'short' = 'long') => fromKey(`${m}-01`).toLocaleDateString('en-US', { month: style })
const shift = (m: string, n: number) => { const d = fromKey(`${m}-01`); d.setMonth(d.getMonth() + n); return monthOf(dayKey(d)) }
export const lastOf = (m: string) => addDays(`${shift(m, 1)}-01`, -1)
const daysOf = (m: string, today: string) => { const end = lastOf(m) < today ? lastOf(m) : today, n = diffDays(`${m}-01`, end) + 1; return n > 0 ? lastDays(n, end) : [] }
/** Newest first. */
export const reportMonths = (s: State) => [...new Set([...Object.keys(s.days).filter(k => any(s, k)), ...s.sessions.map(x => x.day)].map(monthOf))].sort().reverse()
export const reportDays = (s: State, n = 30) => lastDays(n, dayKey(s.now)).filter(k => any(s, k)).reverse()

function numbers(s: State, keys: string[]) {
  const inside = new Set(keys), ds = keys.filter(k => any(s, k)), food = keys.filter(k => full(s, k)), sessions = s.sessions.filter(x => inside.has(x.day)), mean = (f: (k: string) => number) => avg(ds.map(f).filter(x => x > 0))
  const hit = food.filter(k => { const e = eaten(day(s, k)), g = goalsOn(s, k); return (['protein', 'carbs', 'fat'] as const).every(m => fit(m, e[m], g[m]) === 'hit') }).length
  return { days: ds.length, food: food.length, hit, sessions, workouts: sessions.length, prs: sessions.reduce((a, x) => a + x.prs, 0), kcal: avg(food.map(k => eaten(day(s, k)).kcal)), protein: avg(food.map(k => eaten(day(s, k)).protein)), sleep: mean(k => sleepOf(day(s, k))), steps: mean(k => day(s, k).steps), water: mean(k => drunk(day(s, k))) / 1000 }
}
/** Taken from the rounded numbers on screen, so they add up. */
const gain = (l: Lift) => { const d = Math.round(l.now) - Math.round(l.was); return d ? `${d} kg` : 'a little' }
/** Best estimated one-rep max of the month against the month before, or against the first session when there is none. */
function liftsOf(s: State, m: string): Lift[] {
  const best = (month: string) => { const o = new Map<string, number[]>(); s.sessions.filter(x => monthOf(x.day) === month).forEach(x => x.items.forEach(i => { const top = Math.max(0, ...workSets(i.sets).filter(y => y.kg && y.reps <= 15).map(y => e1rm(y.kg, y.reps))); if (top) o.set(i.exId, [...o.get(i.exId) ?? [], top]) })); return o }
  const now = best(m), was = best(shift(m, -1))
  return [...now].flatMap(([id, v]) => { const old = was.get(id), a = old ? Math.max(...old) : v[0]; return old || v.length > 1 ? [{ id, name: ex(id).name, was: a, now: Math.max(...v), n: v.length }] : [] })
    .sort((a, b) => Number(!!ex(b.id).compound) - Number(!!ex(a.id).compound) || b.now / b.was - a.now / a.was).slice(0, 5)
}
function weightOf(s: State, m: string) {
  const first = `${m}-01`, end = lastOf(m), t = weightTrend(s.weights), inside = t.filter(x => x.key >= first && x.key <= end)
  if (inside.length < 2) return null
  const before = t.filter(x => x.key < first && x.key >= addDays(first, -10)).at(-1), a = before ?? inside[0], b = inside.at(-1)!
  if (diffDays(a.key, b.key) < 10) return null
  const w = s.weights.filter(x => x.waist && x.key >= addDays(first, -10) && x.key <= end)
  return { from: a.trend, to: b.trend, change: b.trend - a.trend, waist: w.length > 1 && diffDays(w[0].key, w.at(-1)!.key) >= 10 ? w.at(-1)!.waist! - w[0].waist! : null }
}
const VIA: Record<Check['via'], string> = { start: 'Textbook guess', told: 'What you told the app', logs: 'Learned from your logs', month: 'New month', plan: 'You changed your plan' }
export const viaName = (c: Check) => VIA[c.via]

export function monthReport(s: State, m: string): MonthReport {
  const today = dayKey(s.now), over = lastOf(m) < today, keys = daysOf(m, today), p = s.profile!, a = numbers(s, keys), b = numbers(s, daysOf(shift(m, -1), today)), w = weightOf(s, m), lifts = liftsOf(s, m), name = monthName(m), next = monthName(shift(m, 1))
  const old = b.days >= 7, stat = (label: string, c: string, x: number, y: number, f: (n: number) => string): Stat => ({ name: label, c, now: x ? f(x) : 'None', was: old && y ? f(y) : '', up: old && x && y && f(x) !== f(y) ? x > y : null })
  const plannedDays = Math.round(p.days * keys.length / 7), change = lifts.length ? [...lifts.map(l => l.now / l.was - 1)].sort((x, y) => x - y)[lifts.length >> 1] * 100 : null
  // The lesson from a month is drawn at the start of the next one.
  const after = s.checks.find(c => c.key.slice(0, 7) === shift(m, 1) && (c.via === 'logs' || c.via === 'month')), check = after ?? s.checks.filter(c => monthOf(c.key) === m && c.via === 'logs').at(-1) ?? null
  const changes: Note[] = []
  if (w) {
    const up = w.change > 0, size = `${one(Math.abs(w.change))} kg`, small = Math.abs(w.change) < Math.max(.4, w.to * .005), fast = Math.abs(w.change) / keys.length * 7 > w.to * .01, tape = w.waist
    if (!up && fast) changes.push({ c: 'cardio', title: `Down ${size}`, text: 'That is faster than your muscle likes. Eat right up to your goal, and do not go under it.' })
    else if (small && tape !== null && tape <= -1) changes.push({ c: 'cardio', title: 'Same weight, smaller waist', text: `The scale stayed put and your waist lost ${one(-tape)} cm. That usually means fat went down while muscle came up.` })
    else if (small) changes.push({ c: 'cardio', title: 'Your weight held steady', text: change !== null && change > 1 ? 'With your lifts going up, that is a good sign that the food went into training.' : p.goal === 'recomp' ? 'That is the plan while you swap fat for muscle. Your waist and your lifts tell the rest.' : 'The next check turns that into better calorie goals.' })
    else if (up) changes.push({ c: 'cardio', title: `Up ${size}`, text: tape !== null && tape >= 1 ? `Your waist grew ${one(tape)} cm too, so part of it is fat. Nothing is lost, the calorie goal takes it into account.` : tape !== null ? 'Your waist stayed about the same, so most of it should be muscle, water and stored carbs.' : 'Measure your waist next time you weigh in. Then this report can tell muscle from fat.' })
    else changes.push({ c: 'cardio', title: `Down ${size}`, text: change !== null && change < -3 ? 'Your lifts dropped a little as well. Keep protein high and eat up to your goal, so the weight comes from fat.' : 'Your strength held, so most of it was probably fat.' })
  } else changes.push({ c: 'cardio', title: 'Weight is a blank page', text: 'Weigh in 3 or 4 mornings a week. Without that the app cannot see what your food does to your body.' })
  if (lifts.length) { const top = [...lifts].sort((x, y) => y.now / y.was - x.now / x.was)[0]; changes.push(top.now > top.was * 1.005 ? { c: 'gym', title: `${top.name} is up ${gain(top)}`, text: `The most you could lift once went from about ${n0(top.was)} to ${n0(top.now)} kg.` } : { c: 'gym', title: 'Strength held', text: 'No lift moved much. Sleep, protein and one more rep each week are what usually get it going again.' }) }
  if (a.sleep && b.sleep && old && Math.abs(a.sleep - b.sleep) >= .4) changes.push({ c: 'sleep', title: a.sleep > b.sleep ? 'You sleep more' : 'You sleep less', text: `${hrs(a.sleep)} a night, after ${hrs(b.sleep)} the month before.` })
  const g = goalsOn(s, over ? `${shift(m, 1)}-01` : today), kg = g.weeklyKg * 4.3, age = s.sessions.length ? diffDays(s.sessions[0].day, keys.at(-1) ?? today) : 0
  const see: Note[] = [
    { c: 'cardio', title: 'On the scale', text: Math.abs(kg) < .2 ? 'It should stay within about half a kilo. Your waist is the better sign.' : `About ${one(Math.abs(kg))} kg ${kg < 0 ? 'down' : 'up'} by the end of ${next}, if you eat close to your goals.` },
    { c: 'gym', title: 'In the gym', text: p.experience === 'beginner' ? 'Most lifts still climb almost every week. Expect a bit more weight on nearly everything.' : p.experience === 'intermediate' ? 'One or two more reps with the same weight, or a small step up on the main lifts.' : 'A rep here and there. At your level that is real progress.' },
    { c: 'sleep', title: 'In the mirror', text: age < 35 ? 'Little yet, and that is normal. Strength comes first. Take a photo now, you will want it later.' : age < 90 ? 'Clothes start to fit differently around weeks 8 to 12. Compare photos taken in the same light.' : 'Changes are too slow to notice day by day. Compare photos that are two months apart.' }
  ]
  const focus = a.food < keys.length / 2 ? `Log food on more days. You have ${a.food} full days, and every one makes your goals fit your body better.`
    : a.protein && a.protein < g.protein * .95 ? `Protein. You averaged ${n0(a.protein)} g of ${g.protein} g. ${proteinIdea(g.protein - a.protein)}` : a.sleep && a.sleep < 6.9 ? `Sleep. You averaged ${hrs(a.sleep)}. Half an hour more is the cheapest progress there is.`
      : a.workouts < plannedDays * .75 ? 'Getting to the gym. If your week is too full, pick fewer days in your plan. A smaller plan you finish beats a big one you miss.' : !w ? 'Weigh in 3 or 4 mornings a week.' : a.steps && a.steps < p.stepGoal * .85 ? 'Walking. One 15 minute walk after a meal closes most of the gap.' : 'Keep going exactly like this. It is working.'
  return {
    month: m, name, next, over, days: a.days, foodDays: a.food, weight: w, lifts, changes, see, focus, check, was: goalsOn(s, `${m}-01`), now: g,
    lead: `${a.workouts ? `${a.workouts} workout${a.workouts === 1 ? '' : 's'}` : 'No workouts'}${a.prs ? `, ${a.prs} record${a.prs === 1 ? '' : 's'}` : ''}, ${a.days} day${a.days === 1 ? '' : 's'} logged`,
    stats: [
      stat('Workouts', 'gym', a.workouts, b.workouts, n0), stat('Calories a day', 'food', a.kcal, b.kcal, n0), stat('Protein a day', 'protein', a.protein, b.protein, x => `${n0(x)} g`),
      { name: 'All macros on target', c: 'food', now: a.food ? `${a.hit} of ${a.food} days` : 'None', was: old && b.food ? `${b.hit} of ${b.food}` : '', up: old && a.food && b.food && a.hit / a.food !== b.hit / b.food ? a.hit / a.food > b.hit / b.food : null },
      stat('Sleep', 'sleep', a.sleep, b.sleep, hrs), stat('Steps a day', 'steps', a.steps, b.steps, n0), stat('Water a day', 'water', a.water, b.water, x => `${x.toFixed(1)} L`)
    ]
  }
}
export function monthNote(s: State, m: string) {
  const r = monthReport(s, m), w = r.weight, top = [...r.lifts].sort((a, b) => b.now / b.was - a.now / a.was)[0]
  return { title: `Your ${r.name} report`, text: [`${r.lead}.`, w && `Weight ${one(w.from)} to ${one(w.to)} kg.`, top && top.now > top.was * 1.005 && `${top.name} up ${gain(top)}.`, 'Tap to see what changed and what comes next.'].filter(Boolean).join(' ') }
}

export type News = { k: 'goals' } | { k: 'month'; id: string } | { k: 'day'; id: string }
/** What is new since you last looked. One thing at a time. */
export function news(s: State): News | null {
  const today = dayKey(s.now), y = addDays(today, -1), m = shift(monthOf(today), -1)
  if (s.seen.month < m && daysOf(m, today).filter(k => any(s, k)).length >= 7) return { k: 'month', id: m }
  if (s.checks.length > s.seen.checks) return { k: 'goals' }
  return s.seen.day < y && any(s, y) ? { k: 'day', id: y } : null
}
export const hasData = any
