import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bike, Check, Footprints, Heart, HeartPulse, Pause, Play, Plus, SkipForward, StretchHorizontal, Trash2, Waves, X, TrendingUp, Ship, CircleDashed } from 'lucide-react'
import { ageOf, cardioOn, day, nextSession, sessionsOn, sleepOf, advice, uid, useApp, weightNow, type Run, type State } from '../lib/store'
import { dayKey, lastDays, mmss, nice } from '../lib/dates'
import { isLegDay } from '../train/edit'
import { cardioKcal, idea, MODES, planCardio, weeklyCardio, type CardioIdea, type Effort, type Mode } from '../train/cardio'
import { Btn, Card, Chip, Icon, Ring, Seg, Sheet, Step, col, nf, useBackCloses, useSecond } from '../ui/kit'
import { back, go, toast } from '../ui/nav'
import { cheer, chime, native } from '../lib/native'

const ICON: Record<Mode, typeof Bike> = { treadmill: TrendingUp, walk: Footprints, run: HeartPulse, cycle: Bike, row: Ship, stairs: StretchHorizontal, elliptical: CircleDashed, swim: Waves, rope: Heart }
const ctx = (s: State) => {
  const k = dayKey(s.now), from = lastDays(7, k)[0], did = sessionsOn(s, k), r = advice(s, k), legs = (x: string) => ['legs', 'lower', 'full'].includes(x), next = nextSession(s), h = sleepOf(day(s, k)), after = s.plan!.sessions[(s.plan!.sessions.indexOf(next) + 1) % s.plan!.sessions.length]
  return { goal: s.profile!.goal, experience: s.profile!.experience, age: ageOf(s.profile!), kg: weightNow(s), week: s.cardio.filter(c => c.day >= from), legsToday: did.length ? did.some(x => legs(x.kind)) : !r.rest && isLegDay(next), legsTomorrow: isLegDay(did.length || r.rest ? next : after), restDay: r.rest && !did.length, tired: h > 0 && h < 5.5, likes: s.profile!.likes }
}
export const cardioPlan = (s: State) => planCardio(ctx(s))

export function Cardio() {
  const s = useApp(), c = ctx(s), p = planCardio(c), goal = weeklyCardio(c.goal), k = dayKey(s.now), done = goal - p.left, [sel, setSel] = useState<CardioIdea | null>(null), [min, setMin] = useState(p.minutes), [log, setLog] = useState(false)
  const pick = (i: CardioIdea) => { setSel(i); setMin(i.minutes) }, live = sel && (sel.effort === 'intervals' ? sel : idea(sel.mode, sel.effort, min, c))
  return <>{s.run && <section className="tile row between" style={col('cardio')}><div><span className="lbl">In progress</span><h2 style={{ marginTop: 6 }}>{s.run.plan.title}</h2></div><Btn kind="ink" onClick={() => go('cardioRun')}><Play size={18} fill="currentColor" />Continue</Btn></section>}<section className="tile" style={col('cardio')}><div className="row between top"><div style={{ width: '66%' }}><span className="lbl"><HeartPulse size={18} />Today</span><div className="xl" style={{ fontSize: 33, margin: '12px 0 8px' }}>{p.headline}</div></div><Ring v={done / goal} size={92} w={11} c="var(--dark)" track="rgb(20 22 27 / .15)"><div className="center"><div className="num" style={{ fontSize: 22 }}>{Math.min(done, 999)}</div><span className="xs b">of {goal}</span></div></Ring></div><p className="sub">{p.why}</p></section>
    <h2>Pick how you want to do it</h2><div className="grid2">{p.ideas.map((i, n) => { const I = ICON[i.mode]; return <motion.button key={i.mode} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * .03 }} className="card col" style={{ gap: 6, alignItems: 'flex-start' }} onClick={() => pick(i)}><span className="icon on"><I size={23} /></span><h3 style={{ marginTop: 6 }}>{MODES[i.mode].name}</h3><span className="dim sm">{i.minutes} min, about {i.kcal} kcal</span></motion.button> })}</div>
    <Btn full kind="soft" onClick={() => setLog(true)}><Plus size={19} />Log something I already did</Btn>
    {s.cardio.length > 0 && <Card title="Recent"><div className="list">{[...s.cardio].reverse().slice(0, 8).map(x => { const I = ICON[x.mode]; return <div key={x.id} className="item"><I color="var(--cardio)" /><span className="grow"><b>{MODES[x.mode].name}</b><span className="dim sm" style={{ display: 'block' }}>{nice(x.day)}, {x.minutes} min{x.km ? `, ${x.km} km` : ''}, {x.kcal} kcal</span></span><Icon clear label="Delete" onClick={() => useApp.setState(z => ({ cardio: z.cardio.filter(y => y.id !== x.id) }))}><Trash2 size={18} /></Icon></div> })}</div></Card>}
    <p className="dim sm">Weekly goal: {goal} minutes, with hard intervals counting double. {cardioOn(s, k).length ? '' : 'Walks and runs also show up in your steps, so the app only adds the part steps miss.'}</p>
    <Sheet open={!!sel} close={() => setSel(null)} title={live?.title} c="cardio">{live && <><p>{live.how}</p><div className="grid3"><Card style={{ background: 'var(--card2)', padding: 14 }}><span className="dim xs">Time</span><b className="num" style={{ fontSize: 21 }}>{live.minutes} min</b></Card><Card style={{ background: 'var(--card2)', padding: 14 }}><span className="dim xs">Heart rate</span><b className="num" style={{ fontSize: 15, lineHeight: '26px', whiteSpace: 'nowrap', letterSpacing: '-.02em' }}>{live.hr[0]}-{live.hr[1]}</b></Card><Card style={{ background: 'var(--card2)', padding: 14 }}><span className="dim xs">Kcal</span><b className="num" style={{ fontSize: 21 }}>{live.kcal}</b></Card></div>
      {live.effort !== 'intervals' && <Step label="minutes" v={min} set={setMin} min={10} max={120} by={5} f={n => `${n} min`} />}
      <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 56 }}>{live.steps.map((x, i) => <span key={i} title={x.label} style={{ flex: x.sec, height: `${x.level * 25}%`, borderRadius: 4, background: x.level === 4 ? 'var(--cardio)' : x.level > 1 ? '#c26a8b' : 'var(--line)' }} />)}</div><p className="dim sm">{live.effort === 'intervals' ? 'Hard means you could only say a word or two.' : 'You should be able to talk in full sentences. If not, slow down.'}</p>
      <Btn full onClick={() => { useApp.setState({ run: { plan: live, t0: Date.now(), paused: null, skipped: 0 } }); setSel(null); go('cardioRun') }}><Play size={19} fill="currentColor" />{s.run ? 'Start this instead' : 'Start'}</Btn></>}</Sheet>
    <LogSheet open={log} close={() => setLog(false)} /></>
}
export const saveCardio = (o: { mode: Mode; effort: Effort; minutes: number; km?: number; kcal: number }) => useApp.setState(s => ({ cardio: [...s.cardio, { id: uid(), t: Date.now(), day: dayKey(), ...o }] }))
function LogSheet({ open, close }: { open: boolean; close: () => void }) {
  const s = useApp(), [mode, setMode] = useState<Mode>('run'), [min, setMin] = useState(30), [e, setE] = useState<Effort>('easy'), [km, setKm] = useState('')
  return <Sheet open={open} close={close} title="Log cardio" c="cardio"><div className="row wrap" style={{ gap: 7 }}>{(Object.keys(MODES) as Mode[]).map(m => <Chip key={m} on={m === mode} onClick={() => setMode(m)}>{MODES[m].name}</Chip>)}</div><Step label="minutes" v={min} set={setMin} min={5} max={300} by={5} f={n => `${n} min`} /><Seg v={e} set={setE} opts={[['recovery', 'Light'], ['easy', 'Steady'], ['intervals', 'Hard']]} /><input className="field" inputMode="decimal" placeholder="Distance in km (optional)" value={km} onChange={x => setKm(x.target.value.replace(',', '.').replace(/[^\d.]/g, ''))} /><Btn full onClick={() => { saveCardio({ mode, effort: e, minutes: min, km: Number(km) || undefined, kcal: cardioKcal(mode, e, min, weightNow(s)) }); setKm(''); close(); cheer(); toast('Cardio logged') }}>Save</Btn></Sheet>
}

/** Guided session. Time comes from the clock, so it stays right if the screen sleeps. */
export function CardioRun() {
  const s = useApp()
  return s.run ? <Running s={s} run={s.run} /> : null
}
function Running({ s, run }: { s: State; run: Run }) {
  const { plan, t0, paused, skipped } = run, change = (p: Partial<Run>) => useApp.setState(z => ({ run: z.run && { ...z.run, ...p } })), quit = () => { back(); setTimeout(() => useApp.setState({ run: null }), 350) }
  const [end, setEnd] = useState(false), [km, setKm] = useState(''), stepRef = useRef(0)
  useSecond(!paused && !end, t0)
  useBackCloses(true, () => setEnd(true))
  const total = plan.steps.reduce((a, x) => a + x.sec, 0), el = Math.max(0, ((paused ?? Date.now()) - t0) / 1000)
  let i = 0, base = 0; while (i < plan.steps.length - 1 && el >= base + plan.steps[i].sec) { base += plan.steps[i].sec; i++ }
  const st = plan.steps[i], left = base + st.sec - el, over = el >= total, did = Math.max(0, el - skipped), min = Math.max(1, Math.round(did / 60))
  useEffect(() => { if (i !== stepRef.current) { stepRef.current = i; chime(st.level === 4 ? [660, 990, 1320] : [880, 660]); cheer() } }, [i]) // eslint-disable-line
  useEffect(() => { if (over) { chime([660, 880, 1100, 1320]); cheer() } }, [over])
  // The chimes between rounds need the screen on. Once it is paused or done it may go off again.
  const idle = !!paused || over || end
  useEffect(() => { native.keepAwake({ on: true, offAfter: idle ? 120 : 0 }) }, [idle])
  useEffect(() => () => { native.keepAwake({ on: false }) }, [])
  const hot = st.level === 4 && !over
  return <motion.div style={{ ...col('cardio'), position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: 'calc(var(--top) + 14px) 18px calc(var(--bottom) + 22px)' }} animate={{ backgroundColor: hot ? '#ff8fb8' : '#101216', color: hot ? '#14161b' : '#f7f5f0' }}>
    <div className="row between"><Icon label="End" onClick={() => setEnd(true)}><X /></Icon><b>{plan.title}</b><span className="b tnum" style={{ width: 52, textAlign: 'right' }}>{mmss(did)}</span></div>
    <div className="col center" style={{ flex: 1, justifyContent: 'center', gap: 22 }}><AnimatePresence mode="wait"><motion.h1 key={over ? 'x' : i} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} style={{ fontSize: 38 }}>{over ? 'Time is up' : st.label}</motion.h1></AnimatePresence><Ring clock size={270} w={20} v={over ? 1 : 1 - left / st.sec} c={hot ? 'var(--dark)' : 'var(--cardio)'} track={hot ? 'rgb(20 22 27 / .16)' : 'var(--card2)'}><div className="xl" style={{ fontSize: left >= 600 ? 58 : 70 }}>{over ? <Check size={90} strokeWidth={3} /> : mmss(Math.ceil(left))}</div></Ring><p className="b center" style={{ maxWidth: 300 }}>{over ? 'Keep going if you like, or save it.' : i + 1 < plan.steps.length ? `Next: ${plan.steps[i + 1].label}, ${mmss(plan.steps[i + 1].sec)}` : 'Almost there'}</p>{!over && <span className="sm" style={{ opacity: .75 }}>{plan.effort === 'intervals' ? `Aim for ${plan.hr[0]} to ${plan.hr[1]} bpm on hard rounds` : plan.how}</span>}</div>
    <div className="row"><Btn style={{ flex: 1 }} kind={hot ? 'ink' : ''} onClick={() => { if (paused) change({ t0: t0 + Date.now() - paused, paused: null }); else change({ paused: Date.now() }) }}>{paused ? <><Play size={20} fill="currentColor" />Go on</> : <><Pause size={20} fill="currentColor" />Pause</>}</Btn>{!over && i + 1 < plan.steps.length && <Btn kind="soft" label="Skip this part" onClick={() => change({ t0: t0 - left * 1000, skipped: skipped + left })}><SkipForward size={20} /></Btn>}<Btn kind="soft" onClick={() => setEnd(true)}>Finish</Btn></div>
    <Sheet open={end} close={() => setEnd(false)} title="Nice work" c="cardio"><p className="dim">{min} {min === 1 ? 'minute' : 'minutes'}, about {nf(cardioKcal(plan.mode, plan.effort, min, weightNow(s)))} kcal.</p><input className="field" inputMode="decimal" placeholder="Distance in km (optional)" value={km} onChange={x => setKm(x.target.value.replace(',', '.').replace(/[^\d.]/g, ''))} /><Btn full onClick={() => { saveCardio({ mode: plan.mode, effort: plan.effort, minutes: min, km: Number(km) || undefined, kcal: cardioKcal(plan.mode, plan.effort, min, weightNow(s)) }); setEnd(false); quit(); toast('Cardio saved') }}>Save</Btn><Btn full kind="soft" onClick={() => setEnd(false)}>Keep going</Btn><Chip onClick={() => { setEnd(false); quit() }}>Leave without saving</Chip></Sheet>
  </motion.div>
}
