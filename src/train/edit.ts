import { ex, MUSCLES, MUSCLE_NAME, SETUPS, swapsFor, usable, type Gear, type Joint, type Muscle, type Setup } from './exercises'
import { buildPlan, estMinutes, REST, SESSION_CAP, volumeBand, weeklyVolume, type Plan, type PlanInput, type Session, type Slot } from './planner'

// Changing a training day by hand, and what that change does. Plain rules, so it works offline and never waits for the AI.

export const SETS: [number, number] = [1, 8]
const roleOf = (id: string, main: boolean): Slot['role'] => !ex(id).compound ? 'iso' : main ? 'main' : 'second'
const change = (p: Plan, sid: string, f: (x: Slot[]) => Slot[]): Plan => ({ ...p, sessions: p.sessions.map(x => x.id !== sid ? x : { ...x, mine: true, slots: f(x.slots) }) })
const slotFor = (id: string, sets: number, main: boolean): Slot => { const role = roleOf(id, main); return { exId: id, sets, lo: ex(id).reps[0], hi: ex(id).reps[1], rest: REST[role], role } }

/** Big lifts go after the other big lifts, small ones at the end. */
export const addTo = (p: Plan, sid: string, id: string, sets: number) => change(p, sid, x => {
  if (x.some(y => y.exId === id)) return x
  const big = ex(id).compound, at = big ? x.reduce((n, y, i) => ex(y.exId).compound ? i + 1 : n, 0) : x.length
  return [...x.slice(0, at), slotFor(id, sets, big && at === 0), ...x.slice(at)]
})
export const removeFrom = (p: Plan, sid: string, id: string) => change(p, sid, x => x.length > 1 ? x.filter(y => y.exId !== id) : x)
export const setSlot = (p: Plan, sid: string, id: string, o: Partial<Pick<Slot, 'sets' | 'lo' | 'hi'>>) => change(p, sid, x => x.map(y => y.exId === id ? { ...y, ...o } : y))
export const swapIn = (p: Plan, sid: string, from: string, to: string, sets?: number) => change(p, sid, x => x.some(y => y.exId === to) ? x : x.map(y => y.exId !== from ? y : slotFor(to, sets ?? y.sets, y.role === 'main')))
export const reorder = (p: Plan, sid: string, ids: string[]) => change(p, sid, x => ids.length === x.length ? ids.map(id => x.find(y => y.exId === id)!) : x)

const standard = (i: PlanInput, name: string) => buildPlan(i).sessions.find(x => x.name === name)
/** The day as the app would plan it. */
export const resetDay = (p: Plan, sid: string, i: PlanInput): Plan => ({ ...p, sessions: p.sessions.map(x => { const n = x.id === sid && standard(i, x.name); return n ? { ...n, id: x.id } : x }) })
/** A new plan keeps the days you changed yourself. Only what no longer fits your equipment or joints is replaced. */
export function keepMine(fresh: Plan, old: Plan | null, was: Pick<PlanInput, 'setup' | 'avoid'>, now: Pick<PlanInput, 'setup' | 'avoid'>): Plan {
  return { ...fresh, sessions: fresh.sessions.map(n => {
    const o = old?.sessions.find(x => x.name === n.name && x.mine)
    if (!o) return n
    const slots: Slot[] = []
    for (const x of o.slots) {
      const broke = usable(ex(x.exId), was.setup, was.avoid) && !usable(ex(x.exId), now.setup, now.avoid)
      const id = !broke ? x.exId : swapsFor(x.exId, now.setup, now.avoid).find(e => !o.slots.some(y => y.exId === e.id) && !slots.some(y => y.exId === e.id))?.id
      if (id) slots.push(id === x.exId ? x : slotFor(id, x.sets, x.role === 'main'))
    }
    return slots.length ? { ...n, focus: o.focus, mine: true, slots } : n
  }) }
}

export type Fit = 'good' | 'ok' | 'much'
export interface Tip { fit: Fit; head?: string; text: string }
export interface MuscleChange { m: Muscle; was: number; now: number; band: [number, number]; main: boolean }
export interface Effect { fit: Fit; title: string; tips: Tip[]; muscles: MuscleChange[]; minutes: [number, number]; sets: [number, number] }

const JOINT: Record<Joint, string> = { shoulder: 'shoulders', knee: 'knees', low_back: 'lower back', elbow: 'elbows' }
const GEAR: Record<Gear, string> = { bar: 'a barbell', rack: 'a rack', bench: 'a bench', db: 'dumbbells', cable: 'a cable station', machine: 'a machine', smith: 'a Smith machine', pullup: 'a pull-up bar' }
const direct = (s: Session, m: Muscle) => s.slots.reduce((n, x) => n + (ex(x.exId).primary.includes(m) ? x.sets : 0), 0)
const n1 = (n: number) => String(Math.round(n * 10) / 10)
const missing = (id: string, setup: Setup) => ex(id).gear.filter(g => !SETUPS[setup].gear.includes(g)).map(g => GEAR[g])
/** Sessions that usually fall on neighbouring days. With up to 3 days a week there is always a rest day between. */
function besides(p: Plan, at: number): [Session, string][] {
  const n = p.sessions.length, run = n <= 3 ? 1 : n === 4 ? 2 : n === 5 ? 3 : 6, o: [Session, string][] = []
  if (at % run > 0) o.push([p.sessions[at - 1], 'before'])
  if (at % run < run - 1 && p.sessions[at + 1]) o.push([p.sessions[at + 1], 'after'])
  return o
}

/** What a change to one day does to that day and to the week. */
export function effect(old: Plan, neu: Plan, sid: string, i: PlanInput): Effect {
  const at = neu.sessions.findIndex(x => x.id === sid), a = old.sessions[at], b = neu.sessions[at], v0 = weeklyVolume(old.sessions), v1 = weeklyVolume(neu.sessions), d0 = weeklyVolume([a]), d1 = weeklyVolume([b])
  const sum = (s: Session) => s.slots.reduce((n, x) => n + x.sets, 0), minutes: [number, number] = [estMinutes(a.slots), estMinutes(b.slots)], sets: [number, number] = [sum(a), sum(b)]
  const added = b.slots.filter(x => !a.slots.some(y => y.exId === x.exId)), gone = a.slots.filter(x => !b.slots.some(y => y.exId === x.exId))
  const muscles = MUSCLES.map(m => ({ m, was: v0[m], now: v1[m], band: volumeBand(m, i), main: direct(a, m) !== direct(b, m) })).filter(x => Math.abs(x.now - x.was) > .4)
    .sort((x, y) => Number(y.main) - Number(x.main) || Math.abs(y.now - y.was) - Math.abs(x.now - x.was))
  const tips: Tip[] = []
  for (const x of added) {
    const e = ex(x.exId), sore = e.joints.filter(j => i.avoid.includes(j)).map(j => JOINT[j]), need = missing(x.exId, i.setup), twin = b.slots.find(y => y !== x && ex(y.exId).compound === e.compound && ex(y.exId).primary[0] === e.primary[0])
    if (sore.length) tips.push({ fit: 'much', head: 'Careful with this one', text: `${e.name} loads your ${sore.join(' and ')}, which you marked as sore.` })
    if (need.length) tips.push({ fit: 'ok', head: 'Check your equipment', text: `Needs ${need.join(' and ')}, which is not in your setup.` })
    const fresh = e.primary.filter(m => !direct(a, m))
    if (fresh.length) tips.push({ fit: 'good', text: `New for this day: ${fresh.map(m => MUSCLE_NAME[m].toLowerCase()).join(' and ')}.` })
    else if (twin) tips.push({ fit: 'good', text: `Works the same muscle as ${ex(twin.exId).name.toLowerCase()}, so this is more of the same, not something new.` })
  }
  for (const x of gone) if (x.role === 'main' && !b.slots.some(y => ex(y.exId).compound && ex(y.exId).primary.some(m => ex(x.exId).primary.includes(m)))) tips.push({ fit: 'ok', head: 'That is your main lift', text: `${ex(x.exId).name} is the lift this day is built around, and where you gain the most strength. Swapping it for another big lift keeps that.` })
  for (const { m, was, now, band: [lo, hi], main } of muscles) {
    const line = `${MUSCLE_NAME[m]}: ${n1(was)} → ${n1(now)} sets a week`
    if (now > was && now > hi + .4) { if (main) tips.push({ fit: 'much', head: 'More than you need', text: `${line}. Above the useful ${lo} to ${hi}, each extra set gives little and costs recovery.` }) }
    else if (!main && !(now < lo && was >= lo)) continue
    else if (now > was) tips.push({ fit: 'good', text: !lo ? `${line}. A bonus, your other lifts already cover it.` : now < lo ? `${line}, closer to the ${lo} that builds it.` : was < lo ? `${line}, now enough to grow.` : `${line}. It already had enough, so this is a small extra.` })
    else if (now < lo) tips.push({ fit: 'ok', head: 'Leaves a gap', text: `${line}, under the ${lo} that builds it.` })
    else tips.push({ fit: 'good', text: was > hi + .4 && now <= hi + .4 ? `${line}, back in the useful range.` : lo ? `${line}, still enough to grow.` : `${line}.` })
  }
  for (const m of MUSCLES) {
    if (direct(b, m) <= direct(a, m)) continue
    if (d1[m] > SESSION_CAP + .4 && d1[m] > d0[m]) tips.push({ fit: d1[m] > SESSION_CAP + 2 ? 'much' : 'ok', head: 'A lot for one day', text: `${MUSCLE_NAME[m]} gets ${n1(d1[m])} sets in this one workout. Gains level off past about ${SESSION_CAP}.` })
    const near = direct(b, m) >= 3 && besides(neu, at).find(([s]) => direct(s, m) >= 4)
    if (near) tips.push({ fit: 'ok', head: 'Works, with a catch', text: `${near[0].name} also trains ${MUSCLE_NAME[m].toLowerCase()} hard, usually the day ${near[1]}. Muscles like about 48 hours, so one of the two will feel weaker.` })
  }
  if (added.length === 1 && gone.length === 1 && !muscles.some(x => x.main)) tips.push({ fit: 'good', text: `${ex(added[0].exId).name} takes over from ${ex(gone[0].exId).name.toLowerCase()} and trains the same muscles.` })
  const over = minutes[1] - i.minutes
  if (over > 5 && minutes[1] > minutes[0]) tips.push({ fit: over > 25 ? 'much' : 'ok', head: 'Makes the day long', text: `About ${minutes[1]} minutes in a full week, ${over} more than the ${i.minutes} you set.` })
  const late = lateLift(b)
  if (late && !lateLift(a)) tips.push(late)
  const rank: Record<Fit, number> = { much: 0, ok: 1, good: 2 }
  tips.sort((x, y) => rank[x.fit] - rank[y.fit])
  const worst = tips[0], fit = worst?.fit ?? 'good', needed = muscles.some(x => x.main && x.now > x.was && x.was < x.band[0])
  return { fit, title: worst?.head ?? (added.length && !gone.length ? needed ? 'Good add' : 'Fine to add' : gone.length && !added.length ? 'Fine to drop' : sets[1] > sets[0] && !needed ? 'Fine to do' : 'Good change'), tips, muscles, minutes, sets }
}
/** A big lift that comes after a small one for the same muscle. */
export function lateLift(s: Session): Tip | null {
  for (const [n, x] of s.slots.entries()) {
    const e = ex(x.exId), first = e.compound && s.slots.slice(0, n).find(y => !ex(y.exId).compound && ex(y.exId).primary.some(m => e.primary.includes(m)))
    if (first) return { fit: 'ok', head: 'Better in another order', text: `${e.name} comes after ${ex(first.exId).name.toLowerCase()}. The lift you do first gains the most strength, so big lifts usually go early.` }
  }
  return null
}

/** Three sets, or two when three is too much. */
export const goodSets = (p: Plan, sid: string, id: string, i: PlanInput) => [3, 2].find(n => effect(p, addTo(p, sid, id, n), sid, i).fit === 'good') ?? 3
/** Another day where the same exercise fits without a catch. Days that already train the muscle come first. */
export function betterDay(p: Plan, sid: string, id: string, sets: number, i: PlanInput): Session | null {
  if (effect(p, addTo(p, sid, id, sets), sid, i).fit === 'good') return null
  const has = (s: Session) => Number(ex(id).primary.some(m => direct(s, m) > 0))
  return p.sessions.filter(s => s.id !== sid && !s.slots.some(x => x.exId === id) && effect(p, addTo(p, s.id, id, sets), s.id, i).fit === 'good').sort((a, b) => has(b) - has(a) || estMinutes(a.slots) - estMinutes(b.slots))[0] ?? null
}
/** Rep ranges to pick from. Holds are counted in seconds and keep their own range. */
export function repRanges(id: string): [number, number][] {
  const e = ex(id)
  if (!e.inc) return []
  const list: [number, number][] = e.compound ? [[3, 5], [5, 8], [6, 10], [8, 12], [12, 20]] : [[6, 10], [8, 12], [10, 15], [12, 20]]
  return list.some(r => r[0] === e.reps[0] && r[1] === e.reps[1]) ? list : [...list, e.reps].sort((a, b) => a[0] - b[0] || a[1] - b[1])
}
export const isLegDay = (s: Session) => ['legs', 'lower', 'full'].includes(s.kind) || (['quads', 'hamstrings', 'glutes'] as const).some(m => direct(s, m) >= 4)
