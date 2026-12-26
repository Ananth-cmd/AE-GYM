import { useEffect, useRef, useState } from 'react'
import { Reorder } from 'motion/react'
import { ArrowRight, ArrowUpDown, Check, ChevronRight, Minus, Plus, RefreshCw, Rotate3d, RotateCcw, Trash2, TriangleAlert } from 'lucide-react'
import { patchPlan, planInput, useApp, week } from '../lib/store'
import { AiError, askChange, type ChangeSay } from '../lib/ai'
import { back, toast } from '../ui/nav'
import { Btn, Card, Chip, Icon, Screen, Sheet, Spark, Step } from '../ui/kit'
import { BodyMap } from '../ui/BodyMap'
import { ex, MUSCLES, MUSCLE_NAME, type Muscle } from '../train/exercises'
import { estMinutes, volumeBand, weeklyVolume, type Plan, type Session } from '../train/planner'
import { addTo, betterDay, effect, goodSets, lateLift, removeFrom, reorder, repRanges, resetDay, SETS, setSlot, swapIn, type Effect, type Fit } from '../train/edit'
import { Info, Picker } from './Gym'
import { muscleShade } from './Today'

const n1 = (n: number) => String(Math.round(n * 10) / 10)
const sum = (s: Session) => s.slots.reduce((a, x) => a + x.sets, 0)

/** Weekly sets of one muscle. The light part of the track is the range that builds it. */
function Track({ m, was, now, band: [lo, hi] }: { m: Muscle; was?: number; now: number; band: [number, number] }) {
  const top = Math.max(hi * 1.25, now, was ?? 0) || 1, at = (n: number) => `${n / top * 100}%`, word = !lo ? 'Bonus' : now < lo ? 'Low' : now > hi + .4 ? 'High' : 'Enough'
  return <div><div className="row between sm"><b>{MUSCLE_NAME[m]}</b><span className="tnum"><span className="dim">{word}, </span><b>{was !== undefined ? `${n1(was)} → ` : ''}{n1(now)}</b><span className="dim"> sets a week</span></span></div>
    <div style={{ position: 'relative', height: 10, borderRadius: 5, background: 'var(--card2)', marginTop: 6, overflow: 'hidden' }}>{lo > 0 && <i style={{ position: 'absolute', top: 0, bottom: 0, left: at(lo), width: at(hi - lo), background: 'var(--line)' }} />}<i style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: at(now), background: 'var(--gym-hi)', borderRadius: 5, transition: 'width .25s' }} />{was !== undefined && <i style={{ position: 'absolute', top: 0, bottom: 0, left: `calc(${at(was)} - 1.5px)`, width: 3, background: 'var(--ink)' }} />}</div></div>
}

const MARK: Record<Fit, typeof Check> = { good: Check, ok: Minus, much: TriangleAlert }, TINT: Record<Fit, string> = { good: 'var(--food)', ok: 'var(--dim)', much: 'var(--steps)' }
export function EffectCard({ e, limit }: { e: Effect; limit: number }) {
  const T = MARK[e.fit], long = e.minutes[1] > limit + 5
  return <Card style={{ background: 'var(--card2)' }}><div className="row" style={{ gap: 10 }}><T size={22} strokeWidth={3} color={TINT[e.fit]} style={{ flex: 'none' }} /><h2>{e.title}</h2></div>
    <ul className="col" style={{ gap: 10 }}>{e.tips.map(t => { const I = MARK[t.fit]; return <li key={t.text} className="row top sm" style={{ gap: 9 }}><I size={16} strokeWidth={3} color={TINT[t.fit]} style={{ flex: 'none', marginTop: 3 }} /><span>{t.text}</span></li> })}</ul>
    {e.minutes[0] !== e.minutes[1] && <div className="row between sm"><span className="dim">Time for this day</span><b className="tnum">{e.minutes[0]} → {e.minutes[1]} min{long ? '' : `, fits your ${limit}`}</b></div>}</Card>
}

/** Answers already given, so looking at the same change twice does not cost another request. */
const said = new Map<string, ChangeSay>()
function AiSays({ auto, k, sets, ask, use }: { auto: boolean; k: string; sets: number; ask: () => Promise<ChangeSay>; use: (i: NonNullable<ChangeSay['idea']>) => void }) {
  const has = useApp(s => s.hasKey), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState({ k: '', sets: 0 }), live = useRef(true)
  const run = async () => {
    if (said.has(k)) { setShow({ k, sets }); return }
    setBusy(k); setErr('')
    try { said.set(k, await ask()); if (live.current) setShow({ k, sets }) } catch (e) { if (live.current) setErr(e instanceof AiError ? e.message : 'The AI did not answer. The check above still counts.') } finally { if (live.current) setBusy('') }
  }
  useEffect(() => { live.current = true; if (has && auto && navigator.onLine) run(); return () => { live.current = false } }, []) // eslint-disable-line
  if (!has) return <p className="dim sm">Want the AI coach to weigh in too? Add your free key in You, then AI coach.</p>
  const r = said.get(show.k), old = r && show.k !== k
  return <Card style={{ background: 'var(--card2)' }}><div className="row between"><div className="row" style={{ gap: 9 }}><Spark size={22} color="var(--sleep)" /><h3>What the AI says</h3></div>{old && !busy && <span className="dim xs">about {show.sets} sets</span>}</div>
    {busy ? <span className="dots" aria-label="Thinking"><i /><i /><i /></span> : r && <p className="sm">{r.say}</p>}
    {err && !busy && <p className="sm">{err}</p>}
    {!busy && r?.idea && !old && <Btn small kind="soft" style={{ background: 'var(--line)' }} onClick={() => use(r.idea!)}>{r.idea.type === 'sets' ? `Make it ${r.idea.sets} sets` : `Try ${ex(r.idea.id!).name} instead`}</Btn>}
    {!busy && (!r || old) && <Btn small kind="soft" style={{ background: 'var(--line)' }} onClick={run}>{old ? 'Ask again' : err ? 'Try again' : 'Ask the AI'}</Btn>}</Card>
}

export type Change = { kind: 'add'; id: string } | { kind: 'swap'; from: string; id: string } | { kind: 'edit'; id: string }
/** One change at a time: see what it does, then decide. */
export function ChangeSheet({ sid, c, close }: { sid: string; c: Change | null; close: () => void }) {
  const [keep, setKeep] = useState(c)
  if (c && c !== keep) setKeep(c)
  const x = c ?? keep, name = useApp(s => s.plan!.sessions.find(y => y.id === sid)?.name)
  return <Sheet open={!!c} close={close} title={x ? x.kind === 'edit' ? ex(x.id).name : `${x.kind === 'add' ? 'Add to' : 'Swap in'} ${name}` : ''}>{x && <Inside key={`${x.kind}${x.id}${x.kind === 'swap' ? x.from : ''}`} sid={sid} c={x} close={close} />}</Sheet>
}
function Inside({ sid, c, close }: { sid: string; c: Change; close: () => void }) {
  const [plan] = useState(() => useApp.getState().plan!), p = useApp(s => s.profile!), i = planInput(p), sess = plan.sessions.find(x => x.id === sid)!, was = sess.slots.find(x => x.exId === (c.kind === 'swap' ? c.from : c.id))
  const [id, setId] = useState(c.id), [sets, setSets] = useState(() => was?.sets ?? goodSets(plan, sid, c.id, i)), [reps, setReps] = useState<[number, number]>(() => c.kind === 'edit' && was ? [was.lo, was.hi] : ex(c.id).reps), [drop, setDrop] = useState(false), [swap, setSwap] = useState(false), [form, setForm] = useState(false)
  const e = ex(id), ranges = repRanges(id), to = (q: string) => { setId(q); setReps(ex(q).reps) }
  const make = (q: Plan, day = sid) => drop ? removeFrom(q, day, id) : setSlot(c.kind === 'add' ? addTo(q, day, id, sets) : c.kind === 'swap' ? swapIn(q, day, c.from, id, sets) : id !== c.id ? swapIn(q, day, c.id, id, sets) : q, day, id, { sets, lo: reps[0], hi: reps[1] })
  const same = c.kind === 'edit' && !drop && id === c.id && sets === was?.sets && reps[0] === was.lo && reps[1] === was.hi
  const now = effect(plan, make(plan), sid, i), better = c.kind === 'add' ? betterDay(plan, sid, id, sets, i) : null, busy = useApp(s => !!s.active)
  const replaces = c.kind === 'swap' ? c.from : id !== c.id && c.kind === 'edit' ? c.id : null
  const what = drop ? `Remove ${e.name}.` : replaces ? `Swap ${ex(replaces).name} for ${e.name}, ${sets} sets of ${reps.join(' to ')}.` : c.kind === 'add' ? `Add ${e.name}, ${sets} sets of ${reps.join(' to ')}.` : `Change ${e.name} from ${was?.sets} sets of ${was?.lo} to ${was?.hi} into ${sets} sets of ${reps.join(' to ')}.`
  const save = (day = sid) => { patchPlan(q => make(q, day)); close(); const d = plan.sessions.find(x => x.id === day)!.name; toast(`${drop ? `${e.name} is out of ${d}` : c.kind === 'edit' && !replaces ? `${e.name} is updated` : `${e.name} is in ${d} now`}${busy ? '. Your running workout stays as it is' : ''}`) }
  return <>
    <button className="row" style={{ textAlign: 'left', gap: 14 }} onClick={() => setForm(true)}><BodyMap side={['lats', 'upper_back', 'rear_delt', 'triceps', 'hamstrings', 'glutes', 'lower_back', 'calves'].includes(e.primary[0]) ? 'back' : 'front'} h={104} fill={m => e.primary.includes(m) ? 'var(--gym-hi)' : e.secondary.includes(m) ? 'var(--gym-lo)' : undefined} /><span className="grow">{c.kind !== 'edit' || replaces ? <h2>{e.name}</h2> : null}<span className="dim sm" style={{ display: 'block' }}>{e.compound ? 'Big lift' : 'Small lift'} for {e.primary.map(m => MUSCLE_NAME[m].toLowerCase()).join(' and ')}{e.secondary.length ? `, helped by ${e.secondary.map(m => MUSCLE_NAME[m].toLowerCase()).join(' and ')}` : ''}.{replaces ? ` Takes the place of ${ex(replaces).name.toLowerCase()}.` : ''}</span></span><Rotate3d size={22} color="var(--gym-hi)" style={{ flex: 'none' }} /></button>
    {!drop && <><div className="row between"><h3>Sets</h3><Step label="sets" v={sets} set={setSets} min={SETS[0]} max={SETS[1]} /></div>
      {ranges.length > 0 && <div className="col" style={{ gap: 8 }}><h3>Reps</h3><div className="row wrap" style={{ gap: 7 }}>{(ranges.some(r => r[0] === reps[0] && r[1] === reps[1]) ? ranges : [reps, ...ranges]).map(r => <Chip key={r.join()} on={r[0] === reps[0] && r[1] === reps[1]} onClick={() => setReps(r)}>{r[0]} to {r[1]}</Chip>)}</div><span className="dim sm">{reps[1] <= 5 ? 'Heavy and few builds the most strength.' : reps[0] >= 12 ? 'Light and many still builds muscle when the sets are hard, and is easy on joints.' : 'Good for muscle and strength together.'}</span></div>}</>}
    {same ? <p className="dim">Change the sets or reps and you see here what it does.</p> : <EffectCard e={now} limit={p.minutes} />}
    {!same && <AiSays key={`${id}${drop}`} auto={!drop && c.kind !== 'edit'} k={`${sid}|${what}|${sess.slots.map(x => x.exId + x.sets).join()}`} sets={sets} ask={() => askChange({ what, id, sets, day: sess, effect: now })} use={x => { if (x.type === 'sets') setSets(x.sets!); else to(x.id!) }} />}
    {better && <Btn full kind="soft" onClick={() => save(better.id)}><ArrowRight size={19} />Fits better on {better.name}, add it there</Btn>}
    {drop ? <><Btn full onClick={() => save()}><Trash2 size={19} />Remove from {sess.name}</Btn><Btn full kind="soft" onClick={() => setDrop(false)}>Keep it</Btn></>
      : <>{c.kind === 'edit' && <div className="row" style={{ gap: 8 }}><Btn small kind="soft" style={{ flex: 1 }} onClick={() => setSwap(true)}><RefreshCw size={17} />Swap</Btn><Btn small kind="soft" style={{ flex: 1 }} disabled={sess.slots.length < 2} onClick={() => { to(c.id); setDrop(true) }}><Trash2 size={17} />Remove</Btn></div>}
        <div className="pin"><Btn full disabled={same} onClick={() => save()}><Check size={19} strokeWidth={3} />{c.kind === 'add' ? `Add to ${sess.name}` : replaces ? 'Swap it in' : 'Save'}</Btn></div></>}
    <Picker open={swap} close={() => setSwap(false)} title="Swap for" from={c.id} not={sess.slots.map(x => x.exId)} pick={q => { to(q); setSwap(false) }} /><Info id={form ? id : null} close={() => setForm(false)} /></>
}

export function EditDay({ id }: { id: string }) {
  const s = useApp(), plan = s.plan!, sess = plan.sessions.find(x => x.id === id), [c, setC] = useState<Change | null>(null), [add, setAdd] = useState(false), [sort, setSort] = useState(false), [undo, setUndo] = useState(false)
  useEffect(() => { if (!sess) back() }, [sess])
  if (!sess) return null
  const i = planInput(s.profile!), v = weeklyVolume([sess]), all = weeklyVolume(plan.sessions), mins = estMinutes(sess.slots), late = lateLift(sess), w = week(s), std = resetDay(plan, id, i)
  const trains = MUSCLES.filter(m => sess.slots.some(x => ex(x.exId).primary.includes(m))).sort((a, b) => v[b] - v[a])
  return <Screen c="gym" title="Change this day" hero={<div style={{ position: 'relative', minHeight: 150 }}><div style={{ position: 'absolute', right: -4, top: -18 }}><BodyMap side={['pull', 'lower'].includes(sess.kind) ? 'back' : 'front'} h={190} skin="rgb(var(--tone) / .15)" idle="rgb(var(--tone) / .13)" fill={muscleShade(v)} /></div><div style={{ width: '66%' }}><div className="xl" style={{ fontSize: 40 }}>{sess.name}</div><p className="b" style={{ marginTop: 8 }}>{sess.slots.length} exercises, {sum(sess)} sets, about {mins} minutes</p></div></div>}>
    <div className="row between"><h2>Exercises</h2>{sess.slots.length > 1 && <button className="chip" onClick={() => setSort(true)}><ArrowUpDown size={18} />Order</button>}</div>
    <Card><div className="list">{sess.slots.map(x => <button key={x.exId} className="item" onClick={() => setC({ kind: 'edit', id: x.exId })}><span className="grow"><h3>{ex(x.exId).name}</h3><span className="dim sm">{x.sets} × {x.lo} to {x.hi}, {ex(x.exId).primary.map(m => MUSCLE_NAME[m].toLowerCase()).join(' and ')}</span></span><ChevronRight size={20} className="dim" /></button>)}</div></Card>
    <Btn full onClick={() => setAdd(true)}><Plus size={20} />Add exercise</Btn>
    {w.setMul < 1 && <p className="dim sm">These are your full sets. This is week {w.n}, {w.label.toLowerCase()}, so the workout itself has fewer.</p>}
    {late && <Card><h3>{late.head}</h3><p className="dim sm">{late.text}</p></Card>}
    <Card title="What this day trains"><div className="col" style={{ gap: 14 }}>{trains.map(m => <Track key={m} m={m} now={all[m]} band={volumeBand(m, i)} />)}</div><p className="dim xs">Sets from the whole week, helper muscles count half. The lighter part of the bar is the range that builds the muscle.</p></Card>
    {sess.mine && <Btn full kind="soft" onClick={() => setUndo(true)}><RotateCcw size={18} />Back to the app's version</Btn>}
    <Picker open={add} close={() => setAdd(false)} title={`Add to ${sess.name}`} not={sess.slots.map(x => x.exId)} pick={x => { setAdd(false); setC({ kind: 'add', id: x }) }} />
    <ChangeSheet sid={id} c={c} close={() => setC(null)} />
    <Sheet open={sort} close={() => setSort(false)} title="Drag to reorder"><Reorder.Group axis="y" values={sess.slots.map(x => x.exId)} onReorder={(ids: string[]) => patchPlan(p => reorder(p, id, ids))} className="col">{sess.slots.map(x => <Reorder.Item key={x.exId} value={x.exId} className="opt" style={{ background: 'var(--card2)', touchAction: 'none' }}><h3>{ex(x.exId).name}</h3></Reorder.Item>)}</Reorder.Group>{late && <p className="dim sm">{late.text}</p>}<Btn full onClick={() => setSort(false)}>Done</Btn></Sheet>
    <Sheet open={undo} close={() => setUndo(false)} title={`Reset ${sess.name}?`}><p className="dim">Your changes to this day go away. Your workout history stays.</p><div className="list">{std.sessions.find(x => x.id === id)!.slots.map(x => <div key={x.exId} className="item between"><b className="sm">{ex(x.exId).name}</b><span className="dim sm tnum">{x.sets} × {x.lo} to {x.hi}</span></div>)}</div><Btn full onClick={() => { patchPlan(p => resetDay(p, id, i)); setUndo(false); toast(`${sess.name} is back to the app's version`) }}>Use the app's version</Btn><Btn full kind="soft" onClick={() => setUndo(false)}>Keep mine</Btn></Sheet>
  </Screen>
}
