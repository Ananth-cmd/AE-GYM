import { addDays, dayKey, lastDays } from './dates'
import { day, drunk, eaten, goals, pastFor, sleepOf, useApp, waterGoal, week, weightNow, type DayLog, type State } from './store'
import { weightTrend } from './science'
import { ex } from '../train/exercises'
import { e1rm, workSets } from '../train/progression'
export interface Insight { c: string; title: string; text: string }
/** Plain observations from your own data. Works without AI. */
export function insights(s: State = useApp.getState()): Insight[] {
  const out: Insight[] = [], k = dayKey(s.now), g = goals(s), past = lastDays(7, addDays(k, -1)).map(x => s.days[x]).filter(Boolean)
  const food = past.filter(d => d.food.length), prot = food.length ? food.reduce((a, d) => a + eaten(d).protein, 0) / food.length : 0
  const sl = past.map(sleepOf).filter(x => x > 0), avg = sl.length ? sl.reduce((a, b) => a + b, 0) / sl.length : 0, last = sleepOf(day(s, k))
  if (last && last < 6) out.push({ c: 'sleep', title: `${last.toFixed(1)} hours last night`, text: 'Pick "Drained" before your workout and it gets lighter by itself. Keep the caffeine before 2 pm.' })
  if (food.length >= 3 && prot < g.protein * .85) out.push({ c: 'food', title: `Protein is averaging ${Math.round(prot)} g`, text: `Your target is ${g.protein} g. One extra palm-sized serving at breakfast closes most of the gap.` })
  const kc = food.length ? food.reduce((a, d) => a + eaten(d).kcal, 0) / food.length : 0
  if (food.length >= 4 && kc < g.kcal * .75) out.push({ c: 'food', title: 'You are eating too little', text: `About ${Math.round(kc)} kcal a day against a target of ${g.kcal}. Undereating costs muscle, mood and strength. Eating up to your target is the goal, not staying far under it.` })
  if (sl.length >= 4 && avg < 6.8) out.push({ c: 'sleep', title: `Sleep average: ${avg.toFixed(1)} hours`, text: 'More sleep is the cheapest strength gain you can get. Aim for 7 or more.' })
  const w = weightTrend(s.weights), a = w.at(-1), b = w.find(x => a && x.key >= addDays(a.key, -15))
  if (a && b && a.key !== b.key && s.weights.length >= 4) { const span = (Date.parse(a.key) - Date.parse(b.key)) / 604800000, rate = (a.trend - b.trend) / Math.max(1, span); if (span >= 1) { const lose = s.profile!.goal === 'lose', gain = s.profile!.goal === 'gain'
    if (lose && rate < -weightNow(s) * .01) out.push({ c: 'cardio', title: `Dropping ${Math.abs(rate).toFixed(1)} kg a week`, text: 'That is faster than your muscle likes. Eat 150 to 200 kcal more for a week.' })
    else out.push({ c: 'cardio', title: `Trend: ${rate >= 0 ? '+' : ''}${rate.toFixed(2)} kg a week`, text: lose ? rate < -.05 ? 'Right direction, at a pace you can keep.' : 'Flat for now. Give it another week of honest logging before changing anything.' : gain ? rate > .05 ? 'Growing at a good pace.' : 'Not growing yet. Add a snack of about 200 kcal a day.' : 'Steady weight is the plan. Watch your waist and your lifts instead.' }) } }
  const best = [...new Set(s.sessions.slice(-12).flatMap(x => x.items.map(i => i.exId)))].map(id => { const p = pastFor(s, id).map(h => Math.max(0, ...workSets(h.sets).filter(x => x.kg).map(x => e1rm(x.kg, x.reps)))).filter(Boolean); return { id, n: p.length, up: p.length > 1 ? (p.at(-1)! / p[0] - 1) * 100 : 0 } }).filter(x => x.n >= 2).sort((x, y) => y.up - x.up)[0]
  if (best && best.up > 2) out.push({ c: 'gym', title: `${ex(best.id).name} is up ${Math.round(best.up)}%`, text: 'That is real strength you did not have before. Keep the same exercise and keep adding.' })
  const wk = week(s); if (wk.label === 'Deload') out.push({ c: 'gym', title: 'Deload week', text: 'Half the sets, lighter weights. You will feel like doing more. Do not, this is when it all pays off.' })
  if (!out.length) out.push({ c: 'gym', title: 'Getting to know you', text: 'Log food, weight and workouts for a few days and I will start spotting patterns here.' })
  return out.slice(0, 4)
}

export interface Score { k: string; name: string; c: string; now: number; goal: number; was: number; f: (n: number) => string }
/** The last seven full days against your targets, next to the seven before. */
export function report(s: State): Score[] {
  const k = dayKey(s.now), g = goals(s), p = s.profile!, spans = [lastDays(7, addDays(k, -1)), lastDays(7, addDays(k, -8))]
  const mean = (days: string[], f: (d: DayLog) => number) => { const v = days.map(x => s.days[x]).filter(Boolean).map(f).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
  const row = (k: string, name: string, c: string, goal: number, f: Score['f'], v: (days: string[]) => number): Score => ({ k, name, c, goal, f, now: v(spans[0]), was: v(spans[1]) })
  return [
    row('gym', 'Workouts', 'gym', p.days, n => String(n), d => s.sessions.filter(x => d.includes(x.day)).length),
    row('protein', 'Protein', 'food', g.protein, n => `${Math.round(n)} g`, d => mean(d, x => eaten(x).protein)),
    row('sleep', 'Sleep', 'sleep', 8, n => `${n.toFixed(1)} h`, d => mean(d, sleepOf)),
    row('water', 'Water', 'water', waterGoal(s) / 1000, n => `${n.toFixed(1)} L`, d => mean(d, drunk) / 1000),
    row('steps', 'Steps', 'steps', p.stepGoal, n => Math.round(n).toLocaleString(), d => mean(d, x => x.steps))
  ]
}

/** Answers that need no AI and no internet. */
export const answers = (s: State): [string, string][] => {
  const g = goals(s), goal = s.profile!.goal
  return [
    ['What should I eat before training?', 'A normal meal with carbs and 25 to 40 g of protein two to three hours before. Short on time? A banana and some whey or milk within the hour. Your total for the day matters far more than the exact timing.'],
    ['I missed a workout', 'Nothing is lost. Your plan moves session by session, not by weekday, so just do the next one. No need to cram two into one day.'],
    ['I ate way over my target', `One day changes very little. Go straight back to your normal ${g.kcal.toLocaleString()} kcal tomorrow. Do not skip meals or add cardio to pay for it, that only makes the next day harder.`],
    ['My weight is not moving', goal === 'recomp' ? 'That is the plan. You are swapping fat for muscle, so the scale barely moves while your waist and your lifts do. Measure your waist every two weeks and check Progress in the Gym tab.' : `Look at the trend line, not single days, and give it two full weeks of honest logging. If the line is still flat, ${goal === 'lose' ? 'the measured burn in Food corrects your target by itself' : 'add a snack of about 200 kcal a day'}.`],
    ['Do I have to go to failure?', 'No. Stopping one to three reps short builds about the same muscle with much less fatigue. The app moves you closer to failure late in each block, mostly on the smaller lifts.'],
    ['I am sore, should I train?', 'Dull soreness is fine, and it usually fades once you are warm. Pick "Drained" before you start and the session gets lighter. Sharp pain, or pain in a joint, is different: swap the exercise, and see a doctor or physio if it stays.'],
    ['When will I see a difference?', 'Strength climbs within two or three weeks. Changes you can see usually take eight to twelve weeks of steady training and eating. Take a photo today, you will want it later.']
  ]
}
