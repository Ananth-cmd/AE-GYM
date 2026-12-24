import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FOODS } from '../src/lib/foods'
import { dayKey } from '../src/lib/dates'

// The store reads the page address when it loads, so it gets an empty one here.
vi.stubGlobal('location', { search: '' })
const { addMeal, addWater, blankDay, day, dropWater, drunk, useApp } = await import('../src/lib/store')

const now = new Date().setHours(12, 0, 0, 0), k = dayKey(now), today = () => drunk(day(useApp.getState(), k))
const drinks = FOODS.filter(f => f.waterMl > 0)
beforeEach(() => useApp.setState({ days: { [k]: blankDay() }, now }))

describe('water only changes when you tap', () => {
  it('stays at zero when a meal with drinks is logged', () => {
    expect(drinks.length).toBeGreaterThan(20)
    for (const f of drinks) addMeal({ t: now, name: f.name, items: [f], via: 'search' })
    expect(day(useApp.getState(), k).food).toHaveLength(drinks.length)
    expect(today()).toBe(0)
  })
  it('adds exactly what was tapped and takes it off again', () => {
    addWater(300, now); addMeal({ t: now, name: 'Teh tarik', items: [drinks[0]], via: 'search' }); addWater(150, now + 60_000)
    expect(today()).toBe(450)
    dropWater(k, day(useApp.getState(), k).water[0].id)
    expect(today()).toBe(150)
  })
})
