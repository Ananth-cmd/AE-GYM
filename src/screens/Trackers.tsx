import { useState } from 'react'
import { motion } from 'motion/react'
import { Bed, Droplet, Moon, Pencil, Sun, Trash2 } from 'lucide-react'
import { addWater, bodyOf, burned, day, dropWater, drunk, editDay, setProfile, setSettings, sleepOf, syncPhone, trainMin, useApp, waterGoal, weightNow } from '../lib/store'
import { addDays, at, clock, dayKey, dur, hhmm, lastDays, nice, weekday } from '../lib/dates'
import { asleepMs, sleepScore } from '../lib/sleep'
import { stepsKm } from '../lib/science'
import { fixSteps } from '../lib/steps'
import { waterPlan } from '../lib/water'
import { Bars, Btn, Card, Chip, Icon, Roll, Screen, Seg, Sheet, Step, Wave, nf } from '../ui/kit'
import { chime, native, thud } from '../lib/native'
import { Track } from './Today'
import { toast } from '../ui/nav'

function TypeSteps({ close }: { close: () => void }) {
  const s = useApp(), today = dayKey(s.now), [which, setWhich] = useState<'today' | 'yesterday'>('today'), k = which === 'today' ? today : addDays(today, -1), d = day(s, k)
  const [text, setText] = useState(''), n = parseInt(text, 10), fix = d.fix ?? 0
  const save = () => { editDay(k, x => fixSteps(x, Math.min(100_000, n))); toast(`${nf(Math.min(100_000, n))} steps saved`); close() }
  return <><Seg v={which} set={x => { setWhich(x); setText('') }} opts={[['today', 'Today'], ['yesterday', 'Yesterday']]} />
    <input className="field num" style={{ fontSize: 34, minHeight: 76, textAlign: 'center' }} autoFocus inputMode="numeric" aria-label="Steps" placeholder={nf(d.steps)} value={text} onChange={e => setText(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={e => { if (e.key === 'Enter' && n >= 0) save() }} />
    <p className="dim sm">{d.counted ? `Your phone counted ${nf(d.counted)}${fix ? `, and you ${fix > 0 ? 'added' : 'took off'} ${nf(Math.abs(fix))}` : ''}. ` : ''}{which === 'today' ? 'New steps keep adding on top of the number you type.' : ''}</p>
    <Btn full disabled={!(n >= 0)} onClick={save}>Save</Btn>{!!d.counted && !!fix && <Btn full kind="soft" onClick={() => { editDay(k, x => fixSteps(x, x.counted ?? 0)); toast('Back to the phone count'); close() }}>Use the phone's count</Btn>}</>
}
export function Steps() {
  const s = useApp(), k = dayKey(s.now), d = day(s, k), p = s.profile!, b = burned(s, k), kg = weightNow(s), body = bodyOf(p, kg)
  const wk = lastDays(7, k).map(x => { const v = s.days[x]?.steps ?? 0; return { k: x, label: weekday(x, 'narrow'), v, tip: `${nice(x)}: ${nf(v)}` } }), km = stepsKm(d.steps, body.heightCm)
  const parts = [['Staying alive', b.rest, 'var(--dim)'], ['Steps', b.steps, 'var(--steps)'], ['Gym', b.gym, 'var(--gym-hi)'], ['Cardio', b.cardio, 'var(--cardio)']] as const
  const [edit, setEdit] = useState(false), left = p.stepGoal - d.steps
  return <Screen c="steps" title="Steps" hero={<div className="center"><Track v={d.steps / p.stepGoal} h={210} w={9}><button className="center" aria-label={`${nf(d.steps)} steps, tap to change`} onClick={() => setEdit(true)}><div className="xl" style={{ fontSize: 50 }}>{nf(d.steps)}</div><b className="row" style={{ justifyContent: 'center', gap: 6 }}>of {nf(p.stepGoal)}<Pencil size={15} /></b></button></Track><p className="b" style={{ marginTop: 14 }}>{left > 0 ? `About ${Math.ceil(left / 110)} minutes of walking to go` : 'Goal done. Anything more is a bonus.'}</p></div>}>
    {!s.perms.activity && <Card title="Turn on step counting"><p className="dim">Your phone counts steps in the background, even when this app is closed.</p><Btn full onClick={async () => { await native.askActivity(); syncPhone() }}>Allow steps</Btn></Card>}
    {s.perms.activity && s.noSteps && <Card title="No steps coming in"><p className="dim">Your phone is not reporting any steps. Update Google Play services in the Play Store and reopen the app. Until then you can type today's count in at the bottom.</p></Card>}
    <Card title="Burnt today" right={<span className="num" style={{ fontSize: 22 }}><Roll v={b.total} /> kcal</span>}><div style={{ display: 'flex', gap: 2, height: 22 }}>{parts.filter(x => x[1] > 0).map(([n, v, c]) => <motion.span key={n} initial={{ width: 0 }} animate={{ width: `${v / b.total * 100}%` }} style={{ background: c, borderRadius: 5 }} />)}</div><div className="col" style={{ gap: 6 }}>{parts.map(([n, v, c]) => <div key={n} className="row between"><span className="row"><i style={{ width: 13, height: 13, borderRadius: 4, background: c }} />{n}</span><b className="tnum">{nf(v)}</b></div>)}</div><p className="dim sm">Counted up to now. "Staying alive" is what your body burns by itself, and it is usually the biggest part.</p></Card>
    {d.hours && <Card title="Through the day"><Bars c="steps" h={96} data={d.hours.map((v, i) => ({ k: String(i), label: i % 6 === 0 ? `${i}:00` : '', v, tip: `${i}:00 to ${i + 1}:00, ${nf(v)} steps` }))} pick={String(new Date(s.now).getHours())} /></Card>}
    <Card title="Last 7 days"><Bars c="steps" goal={p.stepGoal} data={wk} /></Card>
    <div className="grid2"><Card><span className="dim sm">Distance</span><span className="num" style={{ fontSize: 26 }}>{km.toFixed(1)} km</span></Card><Card><span className="dim sm">7-day average</span><span className="num" style={{ fontSize: 26 }}>{nf(wk.reduce((a, x) => a + x.v, 0) / 7)}</span></Card></div>
    <Card><h3>Daily goal</h3><Step label="steps" v={p.stepGoal} set={stepGoal => setProfile({ stepGoal })} min={3000} max={20000} by={500} f={nf} /><p className="dim sm">In large studies the health benefit climbs steeply up to about 7,000 to 8,000 steps, then flattens.</p><Btn kind="soft" full small onClick={() => setEdit(true)}><Pencil size={17} />Type my steps</Btn></Card>
    <Sheet open={edit} close={() => setEdit(false)} title="Type my steps" c="steps"><TypeSteps close={() => setEdit(false)} /></Sheet>
  </Screen>
}

export function Water() {
  const s = useApp(), k = dayKey(s.now), d = day(s, k), goal = waterGoal(s, k), dr = drunk(d), p = s.profile!, extra = trainMin(s, k)
  const wake = d.sleep?.end ?? at(k, p.wake), plan = waterPlan({ day: k, targetMl: goal, cupMl: s.settings.cupMl, wake, bed: p.bed })
  let acc = 0
  const drink = (ml: number) => { thud(); chime([500, 640, 820]); addWater(ml); if (dr < goal && dr + ml >= goal) toast('Water goal done for today') }
  return <Screen c="water" title="Water" hero={<><div style={{ position: 'relative', height: 260, borderRadius: 30, background: '#12293b', color: 'var(--ink)', overflow: 'hidden', display: 'grid', placeItems: 'center' }}><Wave level={dr / goal} color="#8fd0ff" /><div className="center" style={{ position: 'relative', color: dr / goal > .55 ? 'var(--dark)' : 'var(--ink)' }}><div className="xl" style={{ fontSize: 68 }}><Roll v={dr} /></div><b>of {nf(goal)} ml</b></div></div><div className="row" style={{ marginTop: 16, gap: 8 }}>{[150, 250, 350, 500].map(ml => <button key={ml} className="icon grow" style={{ height: 66, borderRadius: 20, background: 'var(--dark)', color: 'var(--ink)' }} onClick={() => drink(ml)} aria-label={`Drank ${ml} ml`}><span className="center"><Droplet size={12 + ml / 45} fill="var(--water)" color="var(--water)" style={{ margin: '0 auto 2px' }} /><b className="sm">{ml}</b></span></button>)}</div></>}>
    <Card title="Your day, split up"><p className="dim sm">Starts with a cup when you wake, ends 90 minutes before bed so you sleep through.{extra ? ` Includes ${nf(extra / 60 * 500)} ml extra for training.` : ''}</p><div className="hs" style={{ margin: '0 -18px', padding: '0 18px' }}>{plan.map((c, i) => { acc += c.ml; const ok = dr >= acc - 20, late = !ok && c.t < s.now; return <div key={i} className="center" style={{ width: 70, padding: '10px 4px', borderRadius: 20, background: ok ? 'var(--water)' : 'var(--card2)', color: ok ? 'var(--dark)' : 'var(--ink)', outline: late ? '2px dashed var(--water)' : 0, outlineOffset: -2 }}><b>{hhmm(c.t)}</b><div className="xs">{c.ml} ml</div></div> })}</div></Card>
    <Card title="Today's drinks"><p className="dim sm">{d.water.length ? '' : 'Nothing yet. '}Only what you tap counts. Tea, coffee and milk count as well, so tap a size for those too.</p><div className="list">{[...d.water].reverse().map(w => <div key={w.id} className="item"><Droplet size={20} color="var(--water)" fill="var(--water)" /><b className="grow">{w.ml} ml</b><span className="dim sm">{clock(w.t)}</span><Icon clear label={`Remove ${w.ml} ml`} onClick={() => dropWater(k, w.id)}><Trash2 size={19} /></Icon></div>)}</div></Card>
    <Card title="Last 7 days"><Bars c="water" goal={goal} data={lastDays(7, k).map(x => { const v = s.days[x] ? drunk(s.days[x]) : 0; return { k: x, label: weekday(x, 'narrow'), v, tip: `${nice(x)}: ${nf(v)} ml` } })} /></Card>
    <Card><h3>My usual cup</h3><Step label="cup size" v={s.settings.cupMl} set={cupMl => setSettings({ cupMl })} min={100} max={1000} by={50} f={n => `${n} ml`} /></Card>
  </Screen>
}

/** Night arc from 6 pm on the left to noon on the right. */
function Arc({ a, b, wd, bd }: { a?: number; b?: number; wd: string; bd: string }) {
  const W = 320, R = 136, cx = 160, cy = 152
  const pos = (t: number) => { const x = new Date(t), h = x.getHours() + x.getMinutes() / 60, f = Math.min(1, Math.max(0, ((h - 18 + 24) % 24) / 18)), g = Math.PI * (1 - f); return [cx + Math.cos(g) * R, cy - Math.sin(g) * R] as const }
  const s = a ?? at('2026-01-01', bd), e = b ?? at('2026-01-02', wd), [x1, y1] = pos(s), [x2, y2] = pos(e)
  return <svg viewBox={`0 0 ${W} 172`} width="100%" aria-hidden><path d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke="rgb(20 22 27 / .18)" strokeWidth={20} strokeLinecap="round" />{[[70, 66], [118, 44], [206, 50], [250, 78], [160, 74], [96, 98], [226, 104]].map(([x, y], i) => <motion.circle key={i} cx={x} cy={y} r={i % 3 ? 2 : 3} fill="var(--ink)" animate={{ opacity: [1, .3, 1] }} transition={{ duration: 2.5 + i * .4, repeat: Infinity }} />)}<motion.path key={`${s}${e}`} d={`M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}`} fill="none" stroke={a ? 'var(--dark)' : 'rgb(20 22 27 / .3)'} strokeWidth={20} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
    <g transform={`translate(${x1 - 9} ${y1 - 9})`}><Moon size={18} color="var(--sleep)" fill="var(--sleep)" /></g><g transform={`translate(${x2 - 9} ${y2 - 9})`}><Sun size={18} color="var(--steps)" fill="var(--steps)" /></g></svg>
}
export function Sleep() {
  const s = useApp(), k = dayKey(s.now), [sel, setSel] = useState(k), d = day(s, sel), n = d.sleep, h = sleepOf(d), p = s.profile!, [edit, setEdit] = useState(false)
  const days = lastDays(7, k), nights = days.map(x => s.days[x]?.sleep).filter(x => !!x), avg = nights.length ? nights.reduce((a, x) => a + asleepMs(x), 0) / nights.length / 3600000 : 0
  const off = (t: number) => { const x = new Date(t), m = x.getHours() * 60 + x.getMinutes(); return (m - 1080 + 1440) % 1440 }, beds = nights.map(x => off(x.start)), mid = beds.length ? beds.reduce((a, b) => a + b, 0) / beds.length : 0, shift = beds.length > 2 ? beds.reduce((a, b) => a + Math.abs(b - mid), 0) / beds.length : null
  const lo = Math.min(240, ...beds) - 20, hi = Math.max(780, ...nights.map(x => off(x.start) + (x.end - x.start) / 60000)) + 20, debt = nights.reduce((a, x) => a + Math.max(0, 8 - asleepMs(x) / 3600000), 0)
  return <Screen c="sleep" title="Sleep" right={<Icon label="Edit sleep" onClick={() => setEdit(true)}><Pencil size={20} /></Icon>} hero={<div style={{ position: 'relative' }}><Arc a={n?.start} b={n?.end} bd={p.bed} wd={p.wake} /><div className="center" style={{ position: 'absolute', left: 0, right: 0, bottom: 2 }}><div className="xl" style={{ fontSize: n ? 46 : 30 }}>{n ? <>{Math.floor(h)}<span style={{ fontSize: 24 }}>h </span>{String(Math.floor(h % 1 * 60)).padStart(2, '0')}<span style={{ fontSize: 24 }}>m</span></> : 'No night yet'}</div><b className="sm">{n ? `${clock(n.start)} to ${clock(n.end)}` : nice(sel)}</b></div></div>}>
    {!s.perms.usage && <Card title="Let your phone spot your sleep"><p className="dim">Last time you put the phone down is asleep. First time you pick it up is awake. The app only reads screen on and off times.</p><Btn full onClick={() => native.openUsage()}>Open the setting</Btn><Btn full kind="soft" onClick={() => setEdit(true)}>Type it in instead</Btn></Card>}
    {n && <div className="grid3"><Card><span className="dim xs">Score</span><span className="num" style={{ fontSize: 26 }}><Roll v={sleepScore(h, shift)} /></span></Card><Card><span className="dim xs">Phone checks</span><span className="num" style={{ fontSize: 26 }}>{n.wakeUps}</span></Card><Card><span className="dim xs">Week average</span><span className="num" style={{ fontSize: 26 }}>{avg.toFixed(1)}h</span></Card></div>}
    <Card title="Last 7 nights"><div style={{ display: 'flex', gap: 8, height: 190 }}>{days.map(x => { const z = s.days[x]?.sleep; return <button key={x} aria-label={`${nice(x)}: ${z ? dur(asleepMs(z)) : 'no data'}`} onClick={() => setSel(x)} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ position: 'relative', flex: 1, width: '100%', borderRadius: 10, background: 'var(--card2)' }}>{z && <motion.span initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ position: 'absolute', left: 0, right: 0, borderRadius: 10, background: 'var(--sleep)', opacity: x === sel ? 1 : .5, top: `${(off(z.start) - lo) / (hi - lo) * 100}%`, height: `${(z.end - z.start) / 60000 / (hi - lo) * 100}%` }} />}</span><span className="xs dim center" style={{ width: '100%' }}>{weekday(x, 'narrow')}<br /><b style={{ color: 'var(--ink)' }}>{z ? (asleepMs(z) / 3600000).toFixed(1) : '-'}</b></span></button> })}</div><p className="dim sm">Later is lower. Bars at the same height mean a steady bedtime.</p></Card>
    <Card title="What this means for training"><p>{!nights.length ? 'Once there is a night here, your gym session adjusts to it.' : h && h < 6 ? 'Short night. Today\'s workout drops a set per exercise and stops a rep earlier, so you still progress without digging a hole.' : avg < 7 ? `You are averaging ${avg.toFixed(1)} hours. Short sleep costs muscle and makes you hungrier. Try lights out 30 minutes earlier.` : shift && shift > 60 ? 'Good length, but your bedtime moves around a lot. A steadier bedtime usually feels better than extra hours.' : 'Solid. This is where the muscle gets built.'}</p>{debt > 3 && <p className="dim sm">You are {debt.toFixed(1)} hours short of 8 a night over this week.</p>}</Card>
    <EditSleep key={`${sel}${n?.start}`} open={edit} close={() => setEdit(false)} k={sel} />
  </Screen>
}
function EditSleep({ open, close, k }: { open: boolean; close: () => void; k: string }) {
  const s = useApp(), n = s.days[k]?.sleep, [a, setA] = useState(n ? hhmm(n.start) : s.profile!.bed), [b, setB] = useState(n ? hhmm(n.end) : s.profile!.wake)
  const end = at(k, b); let start = at(k, a); if (start >= end) start = at(addDays(k, -1), a)
  const bad = end - start < 30 * 60000 || end - start > 16 * 3600000
  return <Sheet open={open} close={close} title={`Sleep, ${nice(k).toLowerCase()}`} c="sleep"><div className="grid2"><label className="col" style={{ gap: 6 }}><b>Fell asleep</b><input className="field" type="time" value={a} onChange={e => e.target.value && setA(e.target.value)} /></label><label className="col" style={{ gap: 6 }}><b>Woke up</b><input className="field" type="time" value={b} onChange={e => e.target.value && setB(e.target.value)} /></label></div><p className="dim row"><Bed size={18} />{bad ? 'That does not look like one night. Check the times.' : dur(end - start)}</p><Btn full disabled={bad} onClick={() => { editDay(k, d => ({ ...d, sleep: { start, end, awakeMs: 0, wakeUps: 0, manual: true } })); close(); toast('Sleep saved') }}>Save</Btn>{n?.manual && <Chip onClick={() => { editDay(k, d => ({ ...d, sleep: undefined })); close() }}>Use the automatic time instead</Chip>}</Sheet>
}
