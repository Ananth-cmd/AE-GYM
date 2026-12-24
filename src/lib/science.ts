/**
 * Energy, macro and hydration targets. Sources are listed in src/lib/sources.ts and shown in the app.
 * Everything here is pure so it can be tested.
 */
export type Sex = 'male' | 'female'
export type Goal = 'lose' | 'gain' | 'recomp'
export type Pace = 'gentle' | 'steady' | 'fast'
export type Experience = 'beginner' | 'intermediate' | 'advanced'
export type Job = 'desk' | 'feet' | 'physical'

export interface BodyInput {
  sex: Sex; age: number; heightCm: number; weightKg: number; bodyFatPct?: number
  goal: Goal; pace: Pace; experience: Experience; job: Job
  daysPerWeek: number; sessionMin: number; stepGoal: number; hot: boolean
  cardioMinPerWeek?: number
}
export interface Targets {
  bmr: number; tdee: number; kcal: number; protein: number; fat: number; carbs: number; fiber: number
  waterMl: number; weeklyKg: number; notes: string[]
}

export const KCAL_PER_KG = 7700
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const round = (x: number, s: number) => Math.round(x / s) * s

/** Mifflin-St Jeor, or Katch-McArdle when body fat is known. */
export function bmr(b: Pick<BodyInput, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'bodyFatPct'>) {
  if (b.bodyFatPct) return 370 + 21.6 * b.weightKg * (1 - b.bodyFatPct / 100)
  return 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age + (b.sex === 'male' ? 5 : -161)
}
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2

export const strideM = (heightCm: number) => heightCm * 0.414 / 100
export const stepsKm = (steps: number, heightCm: number) => steps * strideM(heightCm) / 1000
/** Net (above resting) cost of walking: 0.1 ml O2/kg/m, about 0.5 kcal/kg/km (ACSM). */
export const stepsKcal = (steps: number, kg: number, heightCm: number) => stepsKm(steps, heightCm) * kg * 0.5
/** Net kcal of an activity from its MET value. */
export const metKcal = (met: number, kg: number, min: number) => Math.max(0, met - 1) * kg * min / 60
/** Lifting sits between 3.5 and 6 MET in the Compendium once rest periods are included. */
export const GYM_MET = 5
export const gymKcal = (kg: number, min: number) => metKcal(GYM_MET, kg, min)

const NEAT: Record<Job, number> = { desk: 0.12, feet: 0.25, physical: 0.42 }
const TEF = 0.9

/** Expected daily burn, built from the same parts the "burned today" card uses. */
export function tdee(b: BodyInput) {
  const base = bmr(b)
  const gym = gymKcal(b.weightKg, b.daysPerWeek * b.sessionMin * 0.9) / 7
  const cardio = metKcal(6, b.weightKg, b.cardioMinPerWeek ?? 0) / 7
  return (base * (1 + NEAT[b.job]) + stepsKcal(b.stepGoal, b.weightKg, b.heightCm) + gym + cardio) / TEF
}

/** What has been burned so far today, split by source. */
export function burnedSoFar(b: BodyInput, o: { steps: number; gymMin: number; cardioKcal: number; dayFraction: number }) {
  const rest = bmr(b) * (1 + NEAT[b.job]) * clamp(o.dayFraction, 0, 1) / TEF
  const steps = stepsKcal(o.steps, b.weightKg, b.heightCm) / TEF
  const gym = gymKcal(b.weightKg, o.gymMin) / TEF
  const cardio = o.cardioKcal / TEF
  return { rest, steps, gym, cardio, active: steps + gym + cardio, total: rest + steps + gym + cardio }
}

const LOSE: Record<Pace, number> = { gentle: 0.0035, steady: 0.005, fast: 0.0075 }
const GAIN: Record<Pace, number> = { gentle: 0.0015, steady: 0.0025, fast: 0.004 }

export function targets(b: BodyInput, measuredTdee?: number): Targets {
  const notes: string[] = []
  const base = bmr(b)
  const burn = measuredTdee ?? tdee(b)
  const index = bmi(b.weightKg, b.heightCm)
  let kcal = burn, weeklyKg = 0
  if (b.goal === 'lose') {
    if (b.age < 18) notes.push('You are under 18, so there is no calorie deficit here. Your body still needs that energy to grow. Training and protein do the work instead.')
    else if (index < 18.5) notes.push('Your weight is already below the healthy range for your height, so this plan eats at maintenance. Building muscle will change your shape more than losing weight.')
    else {
      const pace: Pace = index < 21 ? 'gentle' : b.pace
      if (pace !== b.pace) notes.push('You are already fairly lean, so the pace is set to gentle to protect your muscle.')
      const deficit = Math.min(LOSE[pace] * b.weightKg * KCAL_PER_KG / 7, burn * 0.25)
      const floor = Math.max(base, b.sex === 'male' ? 1500 : 1200)
      kcal = burn - deficit
      if (kcal < floor) { kcal = Math.min(burn, floor); notes.push('Calories are held at your resting burn. Going lower costs muscle, sleep and gym performance.') }
      weeklyKg = -(burn - kcal) * 7 / KCAL_PER_KG
    }
  } else if (b.goal === 'gain') {
    const pace = b.experience === 'advanced' ? GAIN.gentle : GAIN[b.pace]
    const surplus = clamp(pace * b.weightKg * KCAL_PER_KG / 7, burn * 0.05, burn * 0.2)
    kcal = burn + surplus
    weeklyKg = surplus * 7 / KCAL_PER_KG
  } else {
    if (index >= 27 && b.age >= 18) { kcal = Math.max(burn * 0.9, base); weeklyKg = -(burn - kcal) * 7 / KCAL_PER_KG; notes.push('A small 10% deficit speeds up fat loss while high protein and training build muscle.') }
    else notes.push('Eating at maintenance with high protein and hard training. Judge it by your lifts and your waist, since the scale will barely move.')
  }
  kcal = round(kcal, 10)
  // Protein scales with lean size, so extra body fat above BMI 27 only counts a quarter.
  const cap = 27 * (b.heightCm / 100) ** 2
  const refKg = b.weightKg > cap ? cap + (b.weightKg - cap) * 0.25 : b.weightKg
  const perKg = b.goal === 'lose' ? 2.2 : b.goal === 'recomp' ? 2 : 1.8
  const protein = Math.round(Math.min(refKg * perKg, kcal * 0.4 / 4))
  const fat = Math.round(Math.max(kcal * 0.27 / 9, refKg * 0.6))
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { bmr: Math.round(base), tdee: Math.round(burn), kcal, protein, fat, carbs, fiber: Math.round(kcal / 1000 * 14), waterMl: waterTarget(b), weeklyKg, notes }
}

/**
 * Drinks only. EFSA: 2.5 L (men) / 2.0 L (women) total water, about 80% of it from drinks,
 * scaled by body size, plus a training-day allowance added separately.
 */
export function waterTarget(b: Pick<BodyInput, 'sex' | 'weightKg' | 'hot'>, trainingMin = 0) {
  const floor = b.sex === 'male' ? 2000 : 1600
  const base = clamp(b.weightKg * 30, floor, 3500) + (b.hot ? 500 : 0)
  return round(Math.min(base + trainingMin / 60 * 500, 4500), 50)
}

export interface EnergyDay { key: string; kcal: number; weight?: number }
/** Real burn from logged food and weight change. Needs about two weeks of data. */
export function measuredTdee(days: EnergyDay[], formula: number): { tdee: number; days: number } | null {
  const logged = days.filter(d => d.kcal > 800)
  const w = days.map((d, i) => ({ i, w: d.weight })).filter((x): x is { i: number; w: number } => !!x.w)
  if (logged.length < 10 || w.length < 4 || w[w.length - 1].i - w[0].i < 9) return null
  const n = w.length, mx = w.reduce((s, p) => s + p.i, 0) / n, my = w.reduce((s, p) => s + p.w, 0) / n
  const slope = w.reduce((s, p) => s + (p.i - mx) * (p.w - my), 0) / w.reduce((s, p) => s + (p.i - mx) ** 2, 0)
  const intake = logged.reduce((s, d) => s + d.kcal, 0) / logged.length
  const raw = intake - slope * KCAL_PER_KG
  // Half formula, half measurement, so one odd week cannot swing the target.
  return { tdee: Math.round(clamp((raw + formula) / 2, formula * 0.8, formula * 1.2)), days: logged.length }
}

/** Exponential trend so daily water weight does not look like fat. */
export function weightTrend(ws: { key: string; kg: number }[]) {
  let t = 0
  return ws.map((w, i) => { t = i ? t + 0.25 * (w.kg - t) : w.kg; return { ...w, trend: t } })
}
export const maxHr = (age: number) => 208 - 0.7 * age
