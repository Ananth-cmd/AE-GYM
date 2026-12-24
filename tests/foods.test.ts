import { describe, expect, it } from 'vitest'
import { FOODS, parseMeal, resize } from '../src/lib/foods'

describe('food list', () => {
  it('has calories that agree with protein, carbs and fat', () => {
    const off = FOODS.filter(f => !/beer|wine/i.test(f.name)).filter(f => { const m = f.protein * 4 + (f.carbs - f.fiber) * 4 + f.fiber * 2 + f.fat * 9; return Math.abs(m - f.kcal) > Math.max(15, f.kcal * 0.15) })
    expect(off.map(f => `${f.name}: ${f.kcal} vs ${Math.round(f.protein * 4 + f.carbs * 4 + f.fat * 9)}`)).toEqual([])
  })
  it('has no duplicate names', () => { expect(new Set(FOODS.map(f => f.name)).size).toBe(FOODS.length) })
})
describe('describing a meal without AI', () => {
  const cases: [string, string, number][] = [
    ['2 slices of toast', 'Bread, white', 160], ['milk', 'Milk, full cream', 155], ['fried noodles', 'Mee goreng', 660], ['prawns', 'Prawns', 99], ['chicken', 'Chicken breast, cooked', 248],
    ['200g chicken breast', 'Chicken breast, cooked', 331], ['scrambled eggs', 'Scrambled eggs', 200], ['half an avocado', 'Avocado', 160], ['1 avocado', 'Avocado', 320], ['10 sticks of satay', 'Satay, chicken', 360],
    ['coffee with milk', 'Coffee with milk', 35], ['iced coffee', 'Coffee, black', 3], ['fish and chips', 'Fish and chips', 850], ['vegetables', 'Mixed vegetables, stir-fried', 110], ['4 idli', 'Idli', 280], ['small fries', 'French fries', 274]
  ]
  it.each(cases)('%s', (say, name, kcal) => { const r = parseMeal(say); expect(r.items.map(i => i.name)).toEqual([name]); expect(Math.abs(r.items[0].kcal - kcal)).toBeLessThanOrEqual(2) })
  it('says so instead of guessing', () => { expect(parseMeal('unicorn stew').items).toEqual([]); expect(parseMeal('2 eggs and unicorn stew').unknown).toEqual(['unicorn stew']) })
  it('keeps the words in step when the amount changes', () => {
    const [chicken] = parseMeal('200g chicken breast').items, [toast] = parseMeal('toast').items, [box] = parseMeal('sandwich').items
    expect(resize(chicken, 1.5).portion).toBe('300 g'); expect(resize(toast, 2).portion).toBe('2 slices'); expect(resize(toast, 0.5).portion).toBe('1/2 slice'); expect(resize(box, 2).portion).toBe('2 sandwiches')
    expect(resize({ ...toast, portion: '1 plate (about 300 g)', grams: 300 }, 2).portion).toBe('600 g')
  })
})
