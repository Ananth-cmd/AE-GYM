import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BatteryLow, BatteryMedium, BatteryFull, ChevronRight, Dumbbell, Play, Plus, RefreshCw, Rotate3d, Search, Sparkles, Trash2, Trophy, Video } from 'lucide-react'
import { advice, newBlock, nextSession, pastFor, patchPlan, planInput, rebuildPlan, sleepOf, day, useApp, week, type SessionLog } from '../lib/store'
import { dayKey, lastDays, nice } from '../lib/dates'
import { Btn, Card, Chip, Icon, Line, Opt, Seg, Sheet, col, kg, nf } from '../ui/kit'
import { BodyMap } from '../ui/BodyMap'
import { go, toast, useNav } from '../ui/nav'
import { Cardio } from './Cardio'
import { muscleShade } from './Today'
import { ex, EXERCISES, formVideo, MUSCLE_NAME, MUSCLES, swapsFor, usable, type Muscle } from '../train/exercises'
import { addSets, estMinutes, prescribe, volumeBand, weeklyVolume, REST, type Plan, type Readiness, type Session } from '../train/planner'
import { e1rm, workSets } from '../train/progression'
import { begin, targetFor, volumeOf } from '../lib/workout'
import { AiError, bestMax, tailorPlan } from '../lib/ai'

/** Kept apart from the rest of the app, so the 3D code only loads when a form page is opened. */
const Viewer = lazy(() => import('../form/Viewer'))

export function Gym() {
  const tab = useNav(s => s.gymTab)
  return <div className="page" style={col(tab === 'cardio' ? 'cardio' : 'gym')}><h1>Gym</h1><Seg v={tab} set={gymTab => useNav.setState({ gymTab })} opts={[['train', 'Train'], ['cardio', 'Cardio'], ['progress', 'Progress']]} />
    {tab === 'train' ? <Train /> : tab === 'cardio' ? <Cardio /> : <Progress />}</div>
}

function Train() {
  const s = useApp(), plan = s.plan!, w = week(s), next = nextSession(s), rest = advice(s), [open, setOpen] = useState<string | null>(() => useNav.getState().preview), [ai, setAi] = useState(false), [free, setFree] = useState(false), [all, setAll] = useState(false), [form, setForm] = useState<string | null>(null)
  useEffect(() => { useNav.setState({ preview: null }) }, [])
  const v = weeklyVolume([next]), trained = s.sessions.some(x => x.day === dayKey(s.now)), sess = plan.sessions.find(x => x.id === open) ?? null
  return <>
    <section className="tile" style={{ ...col('gym'), minHeight: 260 }}><div style={{ position: 'absolute', right: -8, top: 14 }}><BodyMap side={next.kind === 'pull' ? 'back' : 'front'} h={320} skin="rgb(20 22 27 / .15)" idle="rgb(20 22 27 / .13)" fill={muscleShade(v)} /></div><div style={{ position: 'relative', width: '62%' }}><span className="lbl">{s.active ? 'In progress' : trained || rest.rest ? 'Next time' : 'Today'}</span><div className="xl" style={{ fontSize: 44, margin: '12px 0 6px' }}>{s.active?.name ?? next.name}</div><span className="sub" style={{ display: 'block' }}>{next.focus}. {next.slots.length} exercises, about {estMinutes(prescribe(next, w))} min.</span>{rest.rest && !trained && !s.active && <p className="sub" style={{ marginTop: 10 }}>{rest.reason}</p>}<div style={{ marginTop: 18 }}>{s.active ? <Btn kind="ink" onClick={() => go('workout')}><Play size={18} fill="currentColor" />Continue</Btn> : <Btn kind="ink" onClick={() => setOpen(next.id)}><Play size={18} fill="currentColor" />{rest.rest || trained ? 'Have a look' : 'Start'}</Btn>}</div></div></section>
    <Card title={`Week ${w.n} of 6: ${w.label}`} right={<span className="dim sm">{w.rir ? `${w.rir} ${w.rir === 1 ? 'rep' : 'reps'} in the tank` : ''}</span>}><div className="row" style={{ gap: 6, alignItems: 'flex-end' }}>{['Ease in', 'Build', 'Build', 'Hard', 'Peak', 'Deload'].map((l, i) => <div key={i} className="grow center"><motion.div animate={{ height: [18, 26, 30, 36, 42, 14][i] }} style={{ borderRadius: 9, background: i + 1 === w.n ? 'var(--gym)' : i + 1 < w.n ? '#8a4735' : 'var(--card2)', height: 20 }} /><span className="xs dim" style={{ fontWeight: i + 1 === w.n ? 800 : 500 }}>{l.split(' ')[0]}</span></div>)}</div><p className="dim sm">{w.why}</p></Card>
    <Muscles />
    <div className="row between" style={{ marginTop: 6 }}><h2>{plan.split}</h2><button className="chip" onClick={() => setAi(true)}><Sparkles size={17} color="var(--gym)" />Tailor with AI</button></div>
    {plan.summary && <p className="dim sm">{plan.summary}</p>}
    <div className="col">{plan.sessions.map(x => <Opt key={x.id} on={x.id === next.id} title={x.name} sub={`${x.focus}, ${x.slots.reduce((a, y) => a + y.sets, 0)} sets`} onClick={() => setOpen(x.id)} icon={<Dumbbell size={21} />} right={<ChevronRight />} />)}<Btn kind="soft" full onClick={() => s.active ? go('workout') : setFree(true)}><Plus size={19} />Empty workout</Btn><Btn kind="soft" full onClick={() => setAll(true)}><Rotate3d size={20} />Every exercise in 3D</Btn></div>
    <Sheet open={!!sess} close={() => setOpen(null)} title={sess?.name}>{sess && <Preview sess={sess} close={() => setOpen(null)} />}</Sheet>
    <Picker open={all} close={() => setAll(false)} title="Every exercise in 3D" look pick={setForm} /><Info id={form} close={() => setForm(null)} />
    <Sheet open={ai} close={() => setAi(false)} title="Tailor my plan"><Tailor close={() => setAi(false)} /></Sheet>
    <Sheet open={free} close={() => setFree(false)} title="Empty workout"><p className="dim">Add whatever you like as you go. It counts towards your weekly muscle balance, but does not move the plan forward.</p><Btn full onClick={() => { begin(null, 'ok'); setFree(false); go('workout') }}>Start</Btn></Sheet>
  </>
}

/** Sets done in the last 7 days against the range that grows muscle. */
function Muscles() {
  const s = useApp(), [side, setSide] = useState<'front' | 'back'>('front'), [m, setM] = useState<Muscle | null>(null), i = planInput(s.profile!)
  const v = useMemo(() => { const o = weeklyVolume([]), from = lastDays(7)[0]; s.sessions.filter(x => x.day >= from).forEach(x => x.items.forEach(y => addSets(o, ex(y.exId), workSets(y.sets).length))); return o }, [s.sessions])
  const shade = (x: Muscle) => { const r = v[x] / Math.max(1, volumeBand(x, i)[0]); return v[x] === 0 ? undefined : r >= 1 ? 'var(--gym)' : `color-mix(in srgb, var(--gym) ${25 + r * 55}%, var(--card2))` }
  const sel = m ?? MUSCLES.filter(x => volumeBand(x, i)[0] > 0).sort((a, b) => v[a] / volumeBand(a, i)[0] - v[b] / volumeBand(b, i)[0])[0], [a, b] = volumeBand(sel, i), n = v[sel]
  const say = n === 0 ? 'Not trained this week yet.' : n < a ? `${kg(a - n)} more sets to reach the growth range.` : n <= b ? 'Right in the growth range.' : 'Above the useful range. More will not help, recovery will.'
  return <Card title="Your last 7 days" right={<div style={{ width: 150 }}><Seg v={side} set={setSide} opts={[['front', 'Front'], ['back', 'Back']]} /></div>}><div className="row" style={{ gap: 18 }}><AnimatePresence mode="wait"><motion.div key={side} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} exit={{ rotateY: -90 }} transition={{ duration: .14 }}><BodyMap side={side} fill={shade} h={270} onPick={setM} picked={m} /></motion.div></AnimatePresence><div className="grow col" style={{ gap: 6 }}><h2>{MUSCLE_NAME[sel]}</h2><div className="num" style={{ fontSize: 42 }}>{kg(n)}<span style={{ fontSize: 17 }}> sets</span></div><span className="dim sm">{a ? `Aim for ${a} to ${b} a week.` : 'Trained enough by your other lifts.'} {a ? say : ''}</span><span className="dim xs" style={{ marginTop: 8 }}>Tap a muscle. Brighter means closer to enough.</span></div></div></Card>
}

const FEEL: { k: Readiness; name: string; icon: typeof BatteryLow }[] = [{ k: 'tired', name: 'Drained', icon: BatteryLow }, { k: 'ok', name: 'Normal', icon: BatteryMedium }, { k: 'fresh', name: 'Great', icon: BatteryFull }]
function Preview({ sess, close }: { sess: Session; close: () => void }) {
  const s = useApp(), h = sleepOf(day(s)), short = h > 0 && h < 6, [feel, setFeel] = useState<Readiness>(short ? 'tired' : 'ok'), w = week(s), todo = prescribe(sess, w, feel), [swap, setSwap] = useState<string | null>(null), [info, setInfo] = useState<string | null>(null)
  return <><p className="dim">{sess.focus}. About {estMinutes(todo)} minutes, {todo.reduce((a, x) => a + x.sets, 0)} sets.</p>
    <div className="col" style={{ gap: 8 }}><h3>How do you feel?</h3><div className="grid3">{FEEL.map(f => <button key={f.k} aria-pressed={feel === f.k} className={`opt center ${feel === f.k ? 'on' : ''}`} style={{ flexDirection: 'column', gap: 4, padding: 12, background: feel === f.k ? undefined : 'var(--card2)' }} onClick={() => setFeel(f.k)}><f.icon /><b className="sm">{f.name}</b></button>)}</div>{feel === 'tired' && <p className="dim sm">{short ? `You slept ${h.toFixed(1)} hours. ` : ''}One set less per exercise and an extra rep in reserve. Still a real workout.</p>}</div>
    <div className="list">{todo.map(x => { const g = targetFor(s, x.exId, x); return <div key={x.exId} className="item"><button className="grow" onClick={() => setInfo(x.exId)}><h3>{ex(x.exId).name}</h3><span className="dim sm">{x.sets} × {x.lo} to {x.hi}{g.kg ? `, ${g.move === 'start' ? 'try ' : ''}${kg(g.kg)} kg${ex(x.exId).load === 'db' ? ' each hand' : ''}` : ''}</span>{x.note && <span className="xs dim" style={{ display: 'block' }}>{x.note}</span>}</button><Icon clear label={`3D form of ${ex(x.exId).name}`} onClick={() => setInfo(x.exId)}><Rotate3d size={21} color="var(--gym)" /></Icon><Icon label={`Swap ${ex(x.exId).name}`} onClick={() => setSwap(x.exId)}><RefreshCw size={18} /></Icon></div> })}</div>
    <Btn full onClick={() => { if (s.active) { close(); go('workout'); return } begin(sess, feel); close(); go('workout') }}><Play size={19} fill="currentColor" />{s.active ? 'Back to current workout' : 'Start workout'}</Btn>
    <Picker open={!!swap} close={() => setSwap(null)} title="Swap for" from={swap ?? undefined} not={sess.slots.map(x => x.exId)} pick={id => { patchPlan(p => swapIn(p, sess.id, swap!, id)); setSwap(null); toast(`${ex(id).name} is in your plan now`) }} />
    <Info id={info} close={() => setInfo(null)} /></>
}
export const swapIn = (p: Plan, sid: string, from: string, to: string): Plan => ({ ...p, sessions: p.sessions.map(x => x.id !== sid ? x : { ...x, slots: x.slots.map(y => y.exId !== from ? y : { ...y, exId: to, lo: ex(to).reps[0], hi: ex(to).reps[1], note: undefined, role: !ex(to).compound ? 'iso' : y.role === 'iso' ? 'second' : y.role, rest: REST[!ex(to).compound ? 'iso' : y.role === 'iso' ? 'second' : y.role] }) }) })

export function Picker({ open, close, title, from, not = [], pick, look }: { open: boolean; close: () => void; title: string; from?: string; not?: string[]; look?: boolean; pick: (id: string) => void }) {
  const p = useApp(s => s.profile!), [q, setQ] = useState(''), [m, setM] = useState<Muscle | null>(null), [all, setAll] = useState(!!look)
  const base = from && !q && !m ? swapsFor(from, p.setup, p.avoid) : EXERCISES.filter(e => all || usable(e, p.setup, p.avoid))
  const list = base.filter(e => !not.includes(e.id) && (!q || q.toLowerCase().split(' ').every(w => e.name.toLowerCase().includes(w))) && (!m || e.primary.includes(m)))
  return <Sheet open={open} close={close} title={title}><label className="row field" style={{ padding: '0 14px' }}><Search size={19} className="dim" /><input style={{ border: 0, background: 'none', outline: 0, flex: 1, height: 48 }} placeholder="Search exercises" value={q} onChange={e => setQ(e.target.value)} /></label><div className="hs" style={{ margin: '0 -18px', padding: '0 18px' }}>{MUSCLES.filter(x => x !== 'lower_back' && x !== 'forearms').map(x => <Chip key={x} on={m === x} onClick={() => setM(m === x ? null : x)}>{MUSCLE_NAME[x]}</Chip>)}</div>
    <div className="list" style={{ minHeight: 260 }}>{list.map(e => <button key={e.id} className="item" onClick={() => { pick(e.id); if (!look) { setQ(''); setM(null) } }}><span className="grow"><h3>{e.name}</h3><span className="dim sm">{e.primary.map(x => MUSCLE_NAME[x]).join(', ')}{e.compound ? ', big lift' : ''}</span></span>{look ? <Rotate3d size={21} color="var(--gym)" /> : <Plus size={20} className="dim" />}</button>)}{!list.length && <p className="dim" style={{ padding: '20px 0' }}>Nothing matches. Try another word{all ? '.' : ', or show everything.'}</p>}</div>
    {!all && <Btn kind="soft" full small onClick={() => setAll(true)}>Show exercises outside my setup too</Btn>}</Sheet>
}

export function Info({ id, close }: { id: string | null; close: () => void }) {
  const s = useApp(), [keep, setKeep] = useState(id), [flat, setFlat] = useState(false)
  if (id && id !== keep) setKeep(id)
  const e = ex(id ?? keep ?? 'bench'), past = pastFor(s, e.id), pts = past.map(h => ({ x: h.t, y: Math.max(0, ...workSets(h.sets).map(x => e.load === 'bw' && !x.kg ? x.reps : e1rm(x.kg, x.reps))) })).filter(p => p.y > 0), back = e.primary.some(m => ['lats', 'upper_back', 'rear_delt', 'triceps', 'hamstrings', 'glutes', 'lower_back'].includes(m)), bw = e.load === 'bw'
  return <Sheet open={!!id} close={close} title={e.name}>{!flat && !e.custom && e.cues.length === 3 ? <Suspense fallback={<div className="stage" />}><Viewer e={e} fail={() => setFlat(true)} /></Suspense> : <div className="row" style={{ gap: 18 }}><BodyMap side={back ? 'back' : 'front'} h={190} fill={m => e.primary.includes(m) ? 'var(--gym)' : e.secondary.includes(m) ? '#8a4735' : undefined} /><div className="col grow"><ol className="col" style={{ gap: 12 }}>{e.cues.map(c => <li key={c} className="b sm">{c}</li>)}</ol></div></div>}
    <p className="dim sm">Works {e.primary.map(m => MUSCLE_NAME[m].toLowerCase()).join(' and ')}{e.secondary.length ? `, helped by ${e.secondary.map(m => MUSCLE_NAME[m].toLowerCase()).join(', ')}` : ''}.</p>
    <a className="btn soft full" href={formVideo(e)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}><Video size={20} />Still not clear? See it on YouTube</a>
    {pts.length > 1 ? <div><h3 style={{ marginBottom: 8 }}>{bw ? 'Best set over time' : 'Estimated one-rep max'}</h3><Line c="gym" pts={pts.map(p => ({ ...p, tip: `${Math.round(p.y)} ${bw ? '' : 'kg'} on ${nice(dayKey(p.x))}` }))} f={n => nf(n)} /></div> : <p className="dim sm">Log this twice and your strength curve shows up here.</p>}
    {past.length > 0 && <div className="list">{[...past].reverse().slice(0, 5).map(h => <div key={h.t} className="item between"><b className="sm">{nice(dayKey(h.t))}</b><span className="dim sm tnum" style={{ textAlign: 'right' }}>{workSets(h.sets).map(x => x.kg ? `${kg(x.kg)}×${x.reps}` : x.reps).join('  ')}</span></div>)}</div>}</Sheet>
}

function Tailor({ close }: { close: () => void }) {
  const has = useApp(s => s.hasKey), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [neu, setNeu] = useState<Plan | null>(null), old = useApp(s => s.plan!)
  const run = async () => { setBusy(true); setErr(''); try { setNeu(await tailorPlan(q.trim())) } catch (e) { setErr(e instanceof AiError ? e.message : 'Something went wrong. Your plan is unchanged.') } finally { setBusy(false) } }
  if (neu) return <><p>{neu.summary || 'Here is the new version.'}</p><div className="col" style={{ gap: 8 }}>{neu.sessions.map(x => { const o = old.sessions.find(y => y.id === x.id)!; return <div key={x.id} className="card" style={{ background: 'var(--card2)' }}><h3>{x.name}</h3>{x.slots.map(y => { const was = o.slots.find(z => z.exId === y.exId); return <div key={y.exId} className="row between sm" style={{ padding: '3px 0' }}><span style={{ color: was ? undefined : 'var(--food)' }}>{was ? '' : 'New: '}{ex(y.exId).name}</span><b className="tnum">{was && was.sets !== y.sets ? `${was.sets} → ` : ''}{y.sets} sets</b></div> })}</div> })}</div><p className="dim sm">Checked by the training engine for weekly volume, session time and your equipment.</p><Btn full onClick={() => { patchPlan(() => neu); close(); toast('New plan is live') }}>Use this plan</Btn><Btn full kind="soft" onClick={() => setNeu(null)}>Keep the old one</Btn></>
  return <><p className="dim">Say what you want and the AI reworks your plan around it. Volume stays in the range that builds muscle without burying you.</p><div className="row wrap" style={{ gap: 7 }}>{['Bigger chest and shoulders', 'My gym has no hack squat', 'Shorter leg days', 'More pull-ups', 'Focus on strength'].map(x => <Chip key={x} on={q === x} onClick={() => setQ(x)}>{x}</Chip>)}</div><textarea className="field" rows={3} placeholder="For example: wider back, and I hate barbell rows" value={q} maxLength={400} onChange={e => setQ(e.target.value)} />
    {err && <p style={{ color: 'var(--steps)' }}>{err}</p>}{!has && <p className="dim sm">Needs your free Gemini key. Add it in You, then AI coach.</p>}
    <Btn full disabled={busy || !has} onClick={run}>{busy ? <span className="dots"><i /><i /><i /></span> : <><Sparkles size={19} />Rework my plan</>}</Btn><Btn full kind="soft" onClick={() => { rebuildPlan(); newBlock(); close(); toast('Fresh plan and a new 6-week block') }}>Reset to the standard plan</Btn></>
}

function Progress() {
  const s = useApp(), [id, setId] = useState<string | null>(null), [sel, setSel] = useState<SessionLog | null>(null), body = s.weights.at(-1)?.kg ?? s.profile!.startKg
  const best = useMemo(() => [...new Set(s.sessions.flatMap(x => x.items.map(i => i.exId)))].map(x => ({ id: x, max: bestMax(s, x), n: pastFor(s, x).length })).filter(x => x.max > 0).sort((a, b) => b.n - a.n || b.max - a.max).slice(0, 8), [s.sessions]) // eslint-disable-line
  if (!s.sessions.length) return <Card style={{ alignItems: 'center', textAlign: 'center', padding: 30 }}><Trophy size={46} color="var(--gym)" /><h2>Your records will live here</h2><p className="dim">Finish your first workout and you get strength curves, personal records and your full history.</p></Card>
  const from = lastDays(7)[0], w7 = s.sessions.filter(x => x.day >= from)
  return <><div className="grid3">{([['Workouts', nf(s.sessions.length)], ['This week', `${w7.length}`], ['Records', nf(s.sessions.reduce((a, x) => a + x.prs, 0))]] as const).map(([a, b]) => <Card key={a}><span className="dim xs">{a}</span><span className="num" style={{ fontSize: 28 }}>{b}</span></Card>)}</div>
    <Card title="Strongest lifts" right={<span className="dim xs">est. one-rep max</span>}><div className="list">{best.map(b => <button key={b.id} className="item" onClick={() => setId(b.id)}><span className="grow b">{ex(b.id).name}</span><span className="num" style={{ fontSize: 18 }}>{Math.round(b.max)} kg</span><ChevronRight size={18} className="dim" /></button>)}</div></Card>
    <h2>History</h2><div className="col">{[...s.sessions].reverse().slice(0, 40).map(x => <Opt key={x.id} title={x.name} sub={`${nice(x.day)}, ${x.minutes} min, ${nf(volumeOf(x.items, body))} kg`} onClick={() => setSel(x)} right={x.prs ? <span className="row b" style={{ gap: 4, color: 'var(--steps)' }}><Trophy size={18} />{x.prs}</span> : undefined} />)}</div>
    <Info id={id} close={() => setId(null)} />
    <Sheet open={!!sel} close={() => setSel(null)} title={sel?.name}>{sel && <Past log={sel} close={() => setSel(null)} />}</Sheet></>
}
function Past({ log, close }: { log: SessionLog; close: () => void }) {
  const [sure, setSure] = useState(false)
  return <><p className="dim">{new Date(log.t).toLocaleString([], { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}, {log.minutes} min</p>{log.items.map((i, n) => <div key={n} className="card" style={{ background: 'var(--card2)', padding: 14 }}><h3>{ex(i.exId).name}</h3>{i.sets.map((x, j) => <div key={j} className="row between sm tnum" style={{ padding: '3px 0' }}><span className="dim">{x.kind === 'warm' ? 'Warm-up' : `Set ${i.sets.slice(0, j + 1).filter(y => y.kind !== 'warm').length}`}</span><b>{x.kg ? `${kg(x.kg)} kg × ` : ''}{x.reps}{x.rir !== undefined ? `, ${x.rir} left` : ''}{x.pr ? ", record" : ""}</b></div>)}{i.note && <p className="dim sm">{i.note}</p>}</div>)}
    {sure ? <div className="row"><Btn small kind="soft" style={{ flex: 1 }} onClick={() => setSure(false)}>Keep it</Btn><Btn small style={{ flex: 1 }} onClick={() => { useApp.setState(s => ({ sessions: s.sessions.filter(x => x.id !== log.id) })); close(); toast('Workout deleted') }}>Delete for good</Btn></div> : <button className="chip" style={{ alignSelf: 'center' }} onClick={() => setSure(true)}><Trash2 size={17} />Delete workout</button>}</>
}
