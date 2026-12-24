import { describe, expect, it } from 'vitest'
import { countSteps, fixSteps, type StepDay } from '../src/lib/steps'

describe('steps', () => {
  const day = (steps: number): StepDay => ({ steps })
  it('shows exactly what the phone counted', () => { let d = day(0); for (const n of [1, 2, 3, 10, 11, 4321]) { d = countSteps(d, n); expect(d.steps).toBe(n) } })
  it('keeps a lower number you typed, and walking adds to it', () => { let d = fixSteps(countSteps(day(0), 5000), 4200); expect(d.steps).toBe(4200); d = countSteps(d, 5000); expect(d.steps).toBe(4200); d = countSteps(d, 5007); expect(d.steps).toBe(4207) })
  it('keeps a higher number you typed, and walking adds to it', () => { let d = fixSteps(countSteps(day(0), 1000), 6500); d = countSteps(d, 1001); expect(d.steps).toBe(6501) })
  it('goes back to the phone count', () => { const d = countSteps(day(0), 3000); expect(fixSteps(fixSteps(d, 9000), d.counted!)).toEqual({ steps: 3000, counted: 3000, fix: 0 }) })
  it('works without step counting', () => { expect(fixSteps(day(0), 7000).steps).toBe(7000) })
  it('does not lose a day saved by the old version', () => { expect(countSteps(day(8000), 2500).steps).toBe(8000); expect(countSteps(day(2500), 2500)).toEqual({ steps: 2500, counted: 2500, fix: 0 }) })
  it('never goes below zero', () => { expect(countSteps(fixSteps(countSteps(day(0), 500), 0), 200).steps).toBe(0) })
})
