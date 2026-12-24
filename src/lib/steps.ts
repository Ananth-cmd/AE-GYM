/** counted is what the phone measured, fix is what you added or removed by hand, steps is the two together. */
export interface StepDay { steps: number; counted?: number; fix?: number }

/** A new count from the phone. Your own correction stays on top of it, so walking keeps adding up. */
export function countSteps<T extends StepDay>(d: T, counted: number): T {
  // Days saved before corrections were tracked: keep the number that was on screen.
  const fix = d.fix ?? (d.counted === undefined && d.steps > counted + 20 ? d.steps - counted : 0)
  return { ...d, counted, fix, steps: Math.max(0, counted + fix) }
}
/** You typed the number yourself. */
export const fixSteps = <T extends StepDay>(d: T, steps: number): T => ({ ...d, steps, counted: d.counted ?? 0, fix: steps - (d.counted ?? 0) })
