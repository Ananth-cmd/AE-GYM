import { useState } from 'react'
import { ArrowRight, Scale } from 'lucide-react'
import { bodyOf, eaten, goals, learned, progress, tellBody, understood, useApp, weightNow, type Check, type State } from '../lib/store'
import { bodyKind, sureness, type Kind } from '../lib/body'
import { addDays, dayKey, fromKey, lastDays, nice } from '../lib/dates'
import { bmr, flex, KCAL_PER_KG, RANGE, tdee } from '../lib/science'
import { viaName } from '../lib/reports'
import { Bar, Btn, Card, Roll, Screen, Seg, Sheet, Step, about, nf } from '../ui/kit'
import { go, toast } from '../ui/nav'
import { cheer } from '../lib/native'

const KIND: Record<Kind, [string, (gap: string) => string]> = {
  low: ['You gain easily', g => `You run on about ${g} kcal less than most people who are your size and move as much. Food turns into weight quickly, so your goals are lower than any calculator would say. It also means you need less food to build muscle.`],
  average: ['Right on average', () => 'You burn about what the textbook says for your size and activity. The standard numbers fit you well.'],
  high: ['You burn more than most', g => `You burn about ${g} kcal more than most people who are your size and move as much. Food disappears on you, so your goals are higher than any calculator would say.`]
}
/** Turned on, and there is something to go by besides the formula. */
export const known = (s: State) => s.settings.measured && s.checks.some(c => c.via === 'logs' || c.via === 'told')
export function sureText(s: State) {
  const c = s.checks.at(-1)
  if (!c || !known(s)) return 'a first guess from your size'
  if (!learned(s)) return 'going by what you told the app'
  return { sure: 'learned from your logs', 'fairly sure': 'learned from your logs, fairly sure', 'first idea': 'a first idea from your logs', guess: 'a rough idea from your logs' }[sureness(c.sd)]
}
const range = (n: number, [a, b]: readonly [number, number]) => `${Math.round(n * a)} to ${Math.round(n * b)} g`
const Vs = ({ name, v, top, c }: { name: string; v: number; top: number; c: string }) => <div><div className="row between sm"><b>{name}</b><b className="tnum">{about(v)} kcal</b></div><div style={{ marginTop: 6 }}><Bar v={v / top} c={c} /></div></div>

export function Body() {
  const s = useApp(), [tell, setTell] = useState(false), g = goals(s), last = s.checks.at(-1), told = s.checks.filter(c => c.told).at(-1)?.told, is = known(s), book = tdee(bodyOf(s.profile!, last?.kg ?? weightNow(s))), top = Math.max(book, g.tdee), pr = progress(s), kind = is && last ? bodyKind(last.offset, last.burn) : null, f = flex(g.kcal)
  const month = fromKey(dayKey(s.now)); month.setMonth(month.getMonth() + 1, 1)
  const need = [['Days with all food logged', pr.food], ['Weigh-ins', pr.weighs], ['Days since the first log', pr.span]] as const, ready = need.every(([, [a, b]]) => a >= b)
  return <Screen c="food" title="Your body" hero={<div><span className="lbl"><Scale size={18} />You burn about</span><div className="xl" style={{ fontSize: 64, margin: '10px 0 2px' }}><Roll v={g.tdee} f={about} /></div><b>kcal a day, {sureText(s)}</b></div>}>
    {!s.settings.measured ? <Card title="Learning is off"><p className="dim">Your goals use the textbook numbers. Switch on "Correct calories from my logs" to let the app learn how your body works.</p><Btn full kind="soft" onClick={() => go('editProfile')}>Open the setting</Btn></Card>
      : <Card title={kind ? KIND[kind][0] : 'Not known yet'}><Vs name="Textbook, for your size" v={book} top={top} c="var(--dim)" />{kind && <Vs name="You" v={g.tdee} top={top} c="var(--food)" />}
        <p className="sm">{kind ? KIND[kind][1](about(Math.abs(g.tdee - book))) : 'Every calculator starts with the average person. Two people of the same size can be hundreds of kcal apart, so the app watches what you eat, what your weight does and how much you move, and works out your own number.'}</p>
        {last?.low && <p className="sm b">Your log says you live on less than a body can run on. That almost always means some food is missing, like oil, sauces, drinks or weekend meals. Log those for two weeks and the number fixes itself.</p>}
        {is && !last?.low && <p className="dim sm">This counts food the way you log it. If you always leave out the cooking oil, it is already priced in.</p>}</Card>}
    {!learned(s) && s.settings.measured && (told ? <Card title="What you told the app"><p className="dim">{nf(told.kcal)} kcal a day, {told.perMonth ? `${Math.abs(told.perMonth)} kg ${told.perMonth > 0 ? 'up' : 'down'} a month` : 'and a steady weight'}. Your food log and weigh-ins take over in about two weeks.</p><Btn full kind="soft" onClick={() => setTell(true)}>Change it</Btn></Card> : <Card title="Already know how you eat?"><p className="dim">If you have eaten about the same for a month or more, tell the app what your weight did. Your goals get better today instead of in two weeks.</p><Btn full onClick={() => setTell(true)}>Tell the app</Btn></Card>)}
    <Card title="Your goals"><div className="list">
      <div className="item between"><div><h3>Calories</h3><span className="dim sm">Flexible</span></div><b className="tnum">{nf(g.kcal - f)} to {nf(g.kcal + f)}</b></div>
      {([['Protein', 'protein'], ['Carbs', 'carbs'], ['Fat', 'fat']] as const).map(([n, k]) => <div key={k} className="item between"><div className="row" style={{ gap: 10 }}><i style={{ width: 12, height: 12, borderRadius: 4, background: `var(--${k})` }} /><div><h3>{n}</h3><span className="dim sm">Strict</span></div></div><b className="tnum">{range(g[k], RANGE[k])}</b></div>)}</div>
      <p className="dim sm">Protein and fat are set by your body weight and carbs fill the rest. When the app learns that you burn more or less, carbs and calories move, while protein and fat stay. Hit all three and the calories land in range by themselves.</p></Card>
    {s.settings.measured && <Card title={understood(s) ? 'For the next check' : 'What it needs from you'}><div className="col" style={{ gap: 12 }}>{need.map(([n, [a, b]]) => <div key={n}><div className="row between sm"><b>{n}</b><span className="tnum"><b>{Math.min(a, b)}</b><span className="dim"> of {b}</span></span></div><div style={{ marginTop: 6 }}><Bar v={a / b} /></div></div>)}</div>
      <p className="dim sm">{understood(s) ? `Your goals stay as they are until ${month.toLocaleDateString([], { day: 'numeric', month: 'long' })}. Then the app compares the last six weeks of food, weight and activity, and adjusts.` : ready ? 'Enough to learn from. The app checks once a week until it is sure, then on the 1st of every month.' : 'Once these are full you get your first real number. After that the app checks once a week until it is sure, then on the 1st of every month.'}</p></Card>}
    {s.checks.length > 0 && <Card title="Every check so far"><div className="list">{[...s.checks].reverse().slice(0, 24).map((c, i) => <History key={i} c={c} />)}</div></Card>}
    <p className="dim sm">These are estimates for a healthy person, not medical advice. If you are pregnant, ill or recovering from an eating disorder, please set your food goals with a doctor or dietitian.</p>
    <Sheet open={tell} close={() => setTell(false)} title="How you eat now" c="food">{tell && <Tell close={() => setTell(false)} />}</Sheet>
  </Screen>
}
function History({ c }: { c: Check }) {
  const m = c.m, d = c.was ? c.now.kcal - c.was.kcal : 0
  return <div className="item" style={{ alignItems: 'flex-start', padding: '14px 0' }}><div className="grow"><h3>{nice(c.key)}</h3><span className="dim sm">{viaName(c)}{m ? `. You ate ${about(m.kcal)} kcal a day and your weight ${Math.abs(m.perWeek) < .05 ? 'stayed the same' : `went ${m.perWeek > 0 ? 'up' : 'down'} ${Math.abs(m.perWeek).toFixed(2)} kg a week`}.` : c.told ? `. ${nf(c.told.kcal)} kcal a day, ${c.told.perMonth ? `${Math.abs(c.told.perMonth)} kg ${c.told.perMonth > 0 ? 'up' : 'down'} a month` : 'steady weight'}.` : c.via === 'month' ? '. Not enough logs to learn from, so only your weight was updated.' : '.'}</span></div><div style={{ textAlign: 'right' }}><b className="tnum">{nf(c.now.kcal)}</b><div className="dim xs tnum">{d ? `${d > 0 ? '+' : ''}${nf(d)} kcal` : 'kcal'}</div></div></div>
}
function Tell({ close }: { close: () => void }) {
  const s = useApp(), seen = lastDays(14, addDays(dayKey(s.now), -1)).map(k => s.days[k] ? eaten(s.days[k]).kcal : 0).filter(x => x >= 800)
  const [kcal, setKcal] = useState(() => Math.round((seen.length > 3 ? seen.reduce((a, b) => a + b, 0) / seen.length : 2200) / 50) * 50), [dir, setDir] = useState<'down' | 'same' | 'up'>('same'), [kg, setKg] = useState(.5)
  const per = dir === 'same' ? 0 : dir === 'up' ? kg : -kg, burn = kcal - per * KCAL_PER_KG / 30.4, least = bmr(bodyOf(s.profile!, weightNow(s))) * 1.05
  return <><h3>On a normal day I eat about</h3><Step label="calories" v={kcal} set={setKcal} min={1000} max={6000} by={50} f={n => `${nf(n)} kcal`} /><h3>And my weight</h3><Seg v={dir} set={setDir} opts={[['down', 'Drops'], ['same', 'Stays'], ['up', 'Goes up']]} />{dir !== 'same' && <Step label="kilos a month" v={kg} set={setKg} min={.25} max={4} by={.25} f={n => `${n} kg a month`} />}
    <p className="sm">{burn < least ? 'That is less than a body your size needs just to rest, so some food is probably not in that number. The app will only move part of the way.' : `That means you burn about ${about(burn)} kcal a day. Your logs keep correcting it from here.`}</p>
    <Btn full onClick={() => { tellBody(kcal, per); cheer(); close(); toast(`New goal: ${nf(goals(useApp.getState()).kcal)} kcal a day`) }}>Set my goals<ArrowRight size={19} /></Btn></>
}
