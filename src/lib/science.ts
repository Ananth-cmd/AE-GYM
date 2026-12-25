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

/** What a day or an average day really held. cardioKcal leaves out what the step counter has already seen. */
export interface Activity { steps: number; gymMin: number; cardioKcal: number }
/** Textbook burn of a day with this much activity in it. */
export const burnAt = (b: BodyInput, a: Activity) => (bmr(b) * (1 + NEAT[b.job]) + stepsKcal(a.steps, b.weightKg, b.heightCm) + gymKcal(b.weightKg, a.gymMin) + a.cardioKcal) / TEF
/** Textbook burn if everything goes to plan. Built from the same parts the "burned today" card uses. */
export const tdee = (b: BodyInput) => burnAt(b, usual(b))
/** An average day when the week goes to plan. */
export const usual = (b: BodyInput): Activity => ({ steps: b.stepGoal, gymMin: b.daysPerWeek * b.sessionMin * 0.9 / 7, cardioKcal: metKcal(6, b.weightKg, b.cardioMinPerWeek ?? 0) / 7 })

/** What has been burned so far today, split by source. */
export function burnedSoFar(b: BodyInput, o: { steps: number; gymMin: number; cardioKcal: number; dayFraction: number; offset?: number }) {
  // What this body was seen to burn above or below the textbook belongs to the resting part.
  const rest = Math.max(bmr(b) * 0.8, bmr(b) * (1 + NEAT[b.job]) / TEF + (o.offset ?? 0)) * clamp(o.dayFraction, 0, 1)
  const steps = stepsKcal(o.steps, b.weightKg, b.heightCm) / TEF
  const gym = gymKcal(b.weightKg, o.gymMin) / TEF
  const cardio = o.cardioKcal / TEF
  return { rest, steps, gym, cardio, active: steps + gym + cardio, total: rest + steps + gym + cardio }
}

const LOSE: Record<Pace, number> = { gentle: 0.0035, steady: 0.005, fast: 0.0075 }
const GAIN: Record<Pace, number> = { gentle: 0.0015, steady: 0.0025, fast: 0.004 }

/** Grams per kg. Protein and fat are fixed by the body. Carbs take what is left, and stay inside these limits. */
export const FAT = 0.9, FAT_MIN = 0.6, CARB_MIN = 2, CARB_MAX = 6
export const PROTEIN: Record<Goal, number> = { lose: 2.2, recomp: 2, gain: 1.8 }

/** learned is the burn this body has shown, see body.ts. */
export function targets(b: BodyInput, learned?: number): Targets {
  const notes: string[] = []
  const base = bmr(b)
  const burn = learned ?? tdee(b)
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
  const protein = Math.round(refKg * PROTEIN[b.goal])
  let fat = refKg * FAT, carbs = (kcal - protein * 4 - fat * 9) / 4
  if (carbs < refKg * CARB_MIN) { fat = Math.max(refKg * FAT_MIN, fat - (refKg * CARB_MIN - carbs) * 4 / 9) }
  if (carbs > refKg * CARB_MAX) fat += (carbs - refKg * CARB_MAX) * 4 / 9
  fat = Math.round(fat)
  carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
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

export type Fit = 'none' | 'under' | 'hit' | 'over'
/** Macros are strict: within a tenth of the target, protein a little wider upwards because extra does no harm. Calories may flex. */
export const RANGE = { protein: [0.95, 1.25], carbs: [0.9, 1.1], fat: [0.9, 1.1] } as const
export const fit = (what: keyof typeof RANGE, v: number, goal: number): Fit => !v ? 'none' : v < goal * RANGE[what][0] ? 'under' : v > goal * RANGE[what][1] ? 'over' : 'hit'
/** How far calories may drift without any harm. */
export const flex = (kcal: number) => round(kcal * 0.1, 50)

/** Exponential trend so daily water weight does not look like fat. */
export function weightTrend(ws: { key: string; kg: number }[]) {
  let t = 0
  return ws.map((w, i) => { t = i ? t + 0.25 * (w.kg - t) : w.kg; return { ...w, trend: t } })
}
export const maxHr = (age: number) => 208 - 0.7 * age
