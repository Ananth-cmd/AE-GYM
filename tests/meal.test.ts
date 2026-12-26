import { beforeEach, describe, expect, it, vi } from 'vitest'
import { become, FOODS, parseMeal, plainly, told, type FoodItem } from '../src/lib/foods'

vi.stubGlobal('location', { search: '' })
vi.stubGlobal('sessionStorage', { getItem: () => 'test-key', setItem: () => {} })
const { fixMeal, readMeal } = await import('../src/lib/ai')
const food = (name: string) => FOODS.find(f => f.name === name)!
const guess: FoodItem = { name: 'Fried rice', portion: '1 plate', grams: 300, kcal: 520, protein: 14, carbs: 70, fat: 20, fiber: 2, waterMl: 0 }
const answer = { is_food: true, meal_name: 'Chicken rice', confidence: 'high', note: '', items: [{ name: 'Chicken rice', portion: 'half a plate', grams: 180, kcal: 300, protein_g: 14, carbs_g: 38, fat_g: 10, fiber_g: 1, drink_ml: 0 }] }
let sent: { contents: { parts: { text?: string; inlineData?: { data: string } }[] }[]; systemInstruction: { parts: { text: string }[] } }[] = []
beforeEach(() => { sent = []; vi.stubGlobal('fetch', async (_: string, o: { body: string }) => { sent.push(JSON.parse(o.body)); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] })) }) })

describe('saying what the food was', () => {
  it('sends your words with the photo', async () => {
    await readMeal({ image: 'data:image/jpeg;base64,AAAA', text: 'chicken rice, half' })
    const p = sent[0].contents[0].parts; expect(p[0].inlineData!.data).toBe('AAAA'); expect(p[1].text).toMatch(/What I had: chicken rice, half/); expect(sent[0].systemInstruction.parts[0].text).toMatch(/what they say the food is.*wins over/)
  })
  it('a correction carries the photo, the first estimate and what you said', async () => {
    const g = await fixMeal({ was: { name: 'Fried rice', items: [guess] }, say: 'chicken rice, I ate half', image: 'data:image/jpeg;base64,BBBB' })
    const p = sent[0].contents[0].parts; expect(p[0].inlineData!.data).toBe('BBBB'); expect(p[1].text).toMatch(/Fried rice, 1 plate, 300 g, 520 kcal/); expect(p[1].text).toMatch(/What I really had: chicken rice, I ate half/)
    expect(g).toMatchObject({ name: 'Chicken rice', isFood: true }); expect(g.items[0]).toMatchObject({ name: 'Chicken rice', grams: 180, kcal: 300 })
  })
  it('works without a photo', async () => { await fixMeal({ was: { name: 'x', items: [guess] }, say: 'soup' }); expect(sent[0].contents[0].parts.length).toBe(1) })
})
describe('changing it by hand', () => {
  it('another food keeps the amount on the plate', () => {
    const f = food('White rice, cooked'), n = become(guess, f)
    expect(n).toMatchObject({ name: f.name, grams: 300, portion: '300 g' }); expect(n.kcal).toBe(Math.round(f.kcal * 300 / f.grams)); expect('also' in n).toBe(false)
    expect(become({ ...guess, grams: 0 }, f)).toMatchObject({ grams: f.grams, portion: f.portion })
  })
  it('understands how people correct things, without AI', () => {
    for (const [a, b] of [['It was chicken rice, not fried rice', 'chicken rice'], ["it's 2 eggs and toast", '2 eggs and toast'], ['No, that was laksa', 'laksa'], ['not fried rice, it was chicken rice', 'chicken rice'], ['actually it’s teh tarik', 'teh tarik'], ['chicken rice', 'chicken rice'], ['I had 200g salmon', '200g salmon'], ['nuts', 'nuts'], ['It was laksa, not soup. Also 2 eggs', 'laksa, Also 2 eggs'], ['noodles but not spicy', 'noodles']]) expect(plainly(a), a).toBe(b)
    const all = told('chicken rice')
    for (const t of ['It was chicken rice, not fried rice. I ate half', 'chicken rice but I only ate half', 'chicken rice, half portion', 'Chicken rice. I had half of it']) { const h = told(t); expect(h.unknown, t).toEqual([]); expect(h.items.map(x => x.name), t).toEqual(all.items.map(x => x.name)); expect(h.items[0].kcal, t).toBe(Math.round(all.items[0].kcal / 2)); expect(h.name).toBe('Chicken rice') }
    expect(told('2 eggs and half a papaya').items[0]).toMatchObject({ portion: '2 eggs' }); expect(told('1.5 cups rice').items.length).toBe(1)
    expect(parseMeal(plainly('It was chicken rice, not fried rice')).items.map(x => x.name)).toEqual([expect.stringMatching(/chicken rice/i)])
  })
})
