import { maxHr, metKcal, type Experience, type Goal } from '../lib/science'
export type Mode = 'treadmill' | 'walk' | 'run' | 'cycle' | 'row' | 'stairs' | 'elliptical' | 'swim' | 'rope'
export type Effort = 'easy' | 'intervals' | 'recovery'
export interface Step { label: string; sec: number; level: 1 | 2 | 3 | 4 }
export interface CardioIdea { mode: Mode; effort: Effort; title: string; minutes: number; how: string; steps: Step[]; kcal: number; hr: [number, number] }
export interface CardioLog { id: string; t: number; day: string; mode: Mode; effort: Effort; minutes: number; km?: number; kcal: number; rpe?: number }
export const MODES: Record<Mode, { name: string; verb: string }> = {
  treadmill: { name: 'Treadmill', verb: 'Incline walk' }, walk: { name: 'Walk', verb: 'Brisk walk' }, run: { name: 'Run', verb: 'Easy run' }, cycle: { name: 'Cycle', verb: 'Steady ride' },
  row: { name: 'Row', verb: 'Steady row' }, stairs: { name: 'Stairs', verb: 'Stair climber' }, elliptical: { name: 'Elliptical', verb: 'Smooth glide' }, swim: { name: 'Swim', verb: 'Easy laps' }, rope: { name: 'Jump rope', verb: 'Rounds' }
}
// MET values from the Compendium of Physical Activities [easy, hard]
const MET: Record<Mode, [number, number]> = { treadmill: [6, 9.5], walk: [4.3, 5], run: [8.3, 11], cycle: [6.8, 10], row: [5, 8.5], stairs: [7, 9], elliptical: [5, 7.5], swim: [5.8, 9], rope: [8.8, 11.8] }
const EASY: Record<Mode, Record<Experience, string>> = {
  treadmill: { beginner: '4.5 km/h at 5% incline', intermediate: '5 km/h at 8% incline', advanced: '5.5 km/h at 12% incline' },
  walk: { beginner: 'About 5 km/h, arms swinging', intermediate: '5.5 to 6 km/h, find some hills', advanced: '6 km/h with hills or a light backpack' },
  run: { beginner: 'Run 2 min, walk 1 min, repeat', intermediate: 'A pace where you can speak full sentences', advanced: 'Relaxed, well below race pace' },
  cycle: { beginner: 'Light gear, 70 to 80 rpm', intermediate: 'Medium gear, 80 to 90 rpm', advanced: '85 to 95 rpm, steady power' },
  row: { beginner: '20 strokes a minute, push with the legs', intermediate: '20 to 22 strokes a minute', advanced: '22 to 24 strokes a minute' },
  stairs: { beginner: 'Level 4, hands off the rails', intermediate: 'Level 6, hands off the rails', advanced: 'Level 8, hands off the rails' },
  elliptical: { beginner: 'Resistance 5', intermediate: 'Resistance 8', advanced: 'Resistance 10 to 12' },
  swim: { beginner: '25 m on, 30 s rest', intermediate: '50 m on, 20 s rest', advanced: 'Continuous easy laps' },
  rope: { beginner: '30 s on, 30 s off', intermediate: '1 min on, 30 s off', advanced: '2 min on, 30 s off' }
}
/** Weekly cardio minutes. WHO: 150 easy or 75 hard. Lower while bulking so it does not eat into growth. */
export const weeklyCardio = (g: Goal) => g === 'lose' ? 180 : g === 'recomp' ? 140 : 90

export interface CardioContext {
  goal: Goal; experience: Experience; age: number; kg: number
  week: CardioLog[]; legsToday: boolean; legsTomorrow: boolean; restDay: boolean; tired: boolean; likes: Mode[]
}
export function planCardio(c: CardioContext): { effort: Effort; minutes: number; headline: string; why: string; left: number; ideas: CardioIdea[] } {
  const target = weeklyCardio(c.goal)
  const done = c.week.reduce((s, x) => s + x.minutes * (x.effort === 'intervals' ? 2 : 1), 0)
  const left = Math.max(0, target - done)
  const hard = c.week.filter(x => x.effort === 'intervals').length
  let effort: Effort = 'easy', headline = 'Easy cardio day', why = 'Easy effort builds your heart and burns fat without stealing recovery from lifting.'
  if (left === 0) { effort = 'recovery'; headline = 'Goal met, optional stroll'; why = `You already hit your ${target} minutes this week. A light walk helps digestion and recovery, nothing more needed.` }
  else if (c.tired) { effort = 'recovery'; headline = 'Take it light'; why = 'You are low on recovery today. Easy movement helps more than hard work.' }
  else if (c.legsToday) { headline = 'Easy, after your weights'; why = 'It is leg day, so keep it gentle and do it after lifting, not before.' }
  else if (!c.legsTomorrow && hard < 1 && c.goal !== 'gain' && c.week.length > 0) { effort = 'intervals'; headline = 'Interval day'; why = 'No legs today or tomorrow, so this is the best slot for one hard session this week.' }
  else if (c.restDay) { headline = 'Active rest day'; why = 'No lifting today, which makes it a great day for easy cardio.' }
  const base = c.goal === 'lose' ? 35 : c.goal === 'recomp' ? 30 : 22
  const minutes = effort === 'recovery' ? 20 : effort === 'intervals' ? 22 : Math.min(45, Math.max(15, Math.min(base, Math.max(left, 15))))
  const all: Mode[] = ['treadmill', 'walk', 'run', 'cycle', 'row', 'stairs', 'elliptical', 'swim', 'rope']
  const order = [...c.likes, ...all.filter(m => !c.likes.includes(m))]
  const legFriendly = (m: Mode) => !(c.legsToday || c.legsTomorrow) || !['run', 'stairs', 'rope'].includes(m)
  const modes = order.filter(m => effort !== 'intervals' || m !== 'walk').filter(m => effort !== 'recovery' || !['rope', 'stairs', 'run'].includes(m)).sort((a, b) => Number(legFriendly(b)) - Number(legFriendly(a)))
  return { effort, minutes, headline, why, left, ideas: modes.map(m => idea(m, effort, minutes, c)) }
}
export function idea(mode: Mode, effort: Effort, minutes: number, c: Pick<CardioContext, 'experience' | 'age' | 'kg'>): CardioIdea {
  const top = maxHr(c.age), hr = (a: number, b: number): [number, number] => [Math.round(top * a), Math.round(top * b)]
  if (effort === 'intervals') {
    const on = c.experience === 'beginner' ? 30 : c.experience === 'intermediate' ? 45 : 60, off = c.experience === 'beginner' ? 90 : 75
    const n = Math.max(4, Math.round((minutes - 8) * 60 / (on + off)))
    const steps: Step[] = [{ label: 'Warm up', sec: 300, level: 1 }]
    for (let i = 0; i < n; i++) steps.push({ label: `Hard ${i + 1} of ${n}`, sec: on, level: 4 }, { label: 'Easy', sec: off, level: 1 })
    steps.push({ label: 'Cool down', sec: 180, level: 1 })
    const min = steps.reduce((s, x) => s + x.sec, 0) / 60
    return { mode, effort, title: `${MODES[mode].name} intervals`, minutes: Math.round(min), how: `${n} rounds: ${on} s hard (8 or 9 out of 10), ${off} s very easy`, steps, hr: hr(.85, .95), kcal: Math.round(metKcal(MET[mode][1] * .5 + MET[mode][0] * .5, c.kg, min)) }
  }
  const rec = effort === 'recovery'
  const steps: Step[] = [{ label: 'Warm up', sec: 180, level: 1 }, { label: rec ? 'Very easy' : 'Steady', sec: Math.max(5, minutes - 5) * 60, level: rec ? 1 : 2 }, { label: 'Cool down', sec: 120, level: 1 }]
  return { mode, effort, title: MODES[mode].verb, minutes, how: rec ? 'So easy you could sing' : EASY[mode][c.experience], steps, hr: rec ? hr(.5, .6) : hr(.6, .72), kcal: Math.round(metKcal(MET[mode][0] * (rec ? .7 : 1), c.kg, minutes)) }
}
export const cardioKcal = (mode: Mode, effort: Effort, min: number, kg: number) => Math.round(metKcal(effort === 'intervals' ? (MET[mode][0] + MET[mode][1]) / 2 : MET[mode][0] * (effort === 'recovery' ? .7 : 1), kg, min))
