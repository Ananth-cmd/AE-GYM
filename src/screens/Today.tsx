import { useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Bed, Check, ChevronRight, Droplet, Dumbbell, Flame, Footprints, HeartPulse, Play, Plus, Utensils } from 'lucide-react'
import { addWater, advice, burned, cardioOn, day, drunk, eaten, goals, nextSession, quests, sessionsOn, sleepOf, streak, useApp, waterGoal, week, type Quest, type Active } from '../lib/store'
import { clock, dayKey, lastDays, mmss, weekday } from '../lib/dates'
import { Btn, Ring, Roll, Sheet, Wave, bright, col, nf, useSecond } from '../ui/kit'
import { BodyMap } from '../ui/BodyMap'
import { go, openTab, previewSession, useNav } from '../ui/nav'
import { chime, thud } from '../lib/native'
import { elapsed } from '../lib/workout'
import type { Muscle } from '../train/exercises'
import { estMinutes, prescribe, weeklyVolume } from '../train/planner'
import { cardioPlan } from './Cardio'
import { NewsRow } from './Reports'
import { MODES } from '../train/cardio'

const Q: { k: Quest; name: string; c: string; icon: ReactNode; open: () => void }[] = [
  { k: 'sleep', name: 'Sleep', c: 'sleep', icon: <Bed size={21} />, open: () => go('sleep') }, { k: 'drink', name: 'Drink', c: 'water', icon: <Droplet size={21} />, open: () => go('water') },
  { k: 'fuel', name: 'Fuel', c: 'food', icon: <Utensils size={21} />, open: () => openTab('food') }, { k: 'train', name: 'Train', c: 'gym', icon: <Dumbbell size={21} />, open: () => openTab('gym', 'train') }, { k: 'move', name: 'Move', c: 'steps', icon: <Footprints size={21} />, open: () => go('steps') }
]
export const muscleShade = (v: Record<Muscle, number>) => { const top = Math.max(1, ...Object.values(v)); return (m: Muscle) => v[m] ? `rgb(var(--tone) / ${.32 + .68 * v[m] / top})` : undefined }
/** Stadium-shaped running track that fills as you walk. */
export function Track({ v: exact, h = 96, w = 7, children }: { v: number; h?: number; w?: number; children?: ReactNode }) {
  const v = Math.floor(exact * 200) / 200 // moves every half percent, not on every step
  const d = 'M50 6H110A44 44 0 0 1 110 94H50A44 44 0 0 1 50 6Z'
  return <div style={{ position: 'relative', height: h }}><svg viewBox="0 0 160 100" width="100%" height={h} aria-hidden><path d={d} fill="none" stroke="rgb(20 22 27 / .17)" strokeWidth={w + 4} /><path d={d} fill="none" stroke="rgb(255 255 255 / .5)" strokeWidth={1} strokeDasharray="3 5" /><motion.path d={d} fill="none" stroke="var(--dark)" strokeWidth={w} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.min(1, Math.max(.005, v)) }} transition={{ type: 'spring', stiffness: 50, damping: 15 }} /></svg><div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div></div>
}

export function Today() {
  const s = useApp(), k = dayKey(s.now), d = day(s, k), p = s.profile!, g = goals(s), e = eaten(d), q = quests(s, k), n = streak(s), w = waterGoal(s, k), b = burned(s, k), dr = drunk(d)
  const [open, setOpen] = useState(false), hr = new Date(s.now).getHours(), done = Object.values(q).filter(x => x >= 1).length, sl = sleepOf(d), cp = cardioPlan(s), cd = cardioOn(s, k)
  // Each line of text turns dark once the water has risen behind it.
  const left = g.kcal - e.kcal, tone = (at: number) => dr / w > at ? 'var(--dark)' : 'var(--ink)'
  return <div className="page">
    <header className="row between top"><div><h1>{hr < 5 ? 'Late one' : hr < 12 ? 'Morning' : hr < 18 ? 'Afternoon' : 'Evening'}, {p.name}</h1><span className="dim b sm">{new Date(s.now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div><button className="chip" style={{ ...col('gym'), paddingInline: 13 }} aria-label={`${n} day streak`} onClick={() => setOpen(true)}><Flame size={20} color="var(--gym-hi)" fill={n ? 'var(--gym-hi)' : 'none'} /><span className="num" style={{ fontSize: 18 }}>{n}</span></button></header>
    <div className="row between" style={{ gap: 4 }}>{Q.map(x => <button key={x.k} onClick={x.open} className="col center" style={{ gap: 5, flex: 1 }} aria-label={`${x.name}, ${Math.round(q[x.k] * 100)} percent`}><Ring v={q[x.k]} c={bright(x.c)} size={56} w={6}><motion.span key={String(q[x.k] >= 1)} initial={{ scale: .4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }} style={{ display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 19, background: q[x.k] >= 1 ? `var(--${x.c})` : 'transparent', color: q[x.k] >= 1 ? `var(--${x.c}-on, var(--dark))` : bright(x.c) }}>{q[x.k] >= 1 ? <Check size={21} strokeWidth={3.4} /> : x.icon}</motion.span></Ring><span className="xs b dim">{x.name}</span></button>)}</div>
    <NewsRow />
    <GymTile />
    <div className="grid2">
      <button className="tile" style={col('steps')} onClick={() => go('steps')}><span className="lbl"><Footprints size={18} />Steps</span><div style={{ margin: '12px -4px 10px' }}><Track v={d.steps / p.stepGoal}><span className="num" style={{ fontSize: 23 }}><Roll v={d.steps} snap={30} /></span></Track></div><span className="sub row" style={{ gap: 5 }}><Flame size={16} />{nf(b.total)} kcal burnt</span></button>
      <div className="tile" style={{ ...col('water'), background: '#1d3346', color: 'var(--ink)', padding: 0 }}><Wave level={dr / w} color="var(--water)" /><button style={{ position: 'absolute', inset: 0 }} aria-label="Open water" onClick={() => go('water')} /><div style={{ position: 'relative', padding: 18, pointerEvents: 'none', height: '100%', display: 'flex', flexDirection: 'column' }}><span className="lbl" style={{ color: tone(.83) }}><Droplet size={18} />Water</span><span className="num" style={{ fontSize: 31, marginTop: 14, color: tone(.74) }}><Roll v={dr / 1000} f={x => x.toFixed(2)} /></span><span className="sm b" style={{ color: tone(.56) }}>of {(w / 1000).toFixed(2)} L</span></div><button className="icon" style={{ position: 'absolute', right: 14, bottom: 14, background: 'var(--ink)', color: 'var(--dark)', width: 52, height: 52, borderRadius: 19 }} aria-label={`Drank ${s.settings.cupMl} millilitres`} onClick={() => { thud(); chime([520, 700]); addWater(s.settings.cupMl) }}><Plus strokeWidth={3} /></button></div>
    </div>
    <button className="tile" style={col('food')} onClick={() => openTab('food')}><div className="row between"><span className="lbl"><Utensils size={18} />Food</span><span className="sub">{nf(e.kcal)} of {nf(g.kcal)} kcal</span></div><div className="row" style={{ alignItems: 'baseline', gap: 8, margin: '12px 0 14px' }}><span className="xl" style={{ fontSize: 48 }}><Roll v={Math.abs(left)} /></span><b>{left >= 0 ? 'kcal to go' : 'kcal past target'}</b></div><div className="grid3">{([['Protein', e.protein, g.protein], ['Carbs', e.carbs, g.carbs], ['Fat', e.fat, g.fat]] as const).map(([name, a, z]) => <div key={name}><div className="bar" style={{ marginBottom: 6 }}><i style={{ width: `${Math.min(100, a / z * 100)}%` }} /></div><div className="b sm tnum">{Math.round(a)} / {z} g</div><span className="xs b">{name}</span></div>)}</div></button>
    <div className="grid2">
      <button className="tile" style={col('sleep')} onClick={() => go('sleep')}><span className="lbl"><Bed size={18} />Sleep</span><div className="num" style={{ fontSize: 31, margin: '30px 0 6px' }}>{sl ? `${Math.floor(sl)}h ${String(Math.round(sl % 1 * 60) % 60).padStart(2, '0')}` : 'Not yet'}</div><span className="sub">{d.sleep ? `${clock(d.sleep.start)} to ${clock(d.sleep.end)}` : s.perms.usage ? 'Shows after you wake up' : 'Tap to set up'}</span></button>
      <button className="tile" style={col('cardio')} onClick={() => s.run ? go('cardioRun') : openTab('gym', 'cardio')}><span className="lbl"><HeartPulse size={18} />{s.run ? 'Cardio running' : 'Cardio'}</span><div className="num" style={{ fontSize: 31, margin: '30px 0 6px' }}>{cd.length ? cd.reduce((a, c) => a + c.minutes, 0) : cp.minutes} min</div><span className="sub">{cd.length ? `${MODES[cd.at(-1)!.mode].name} done` : cp.headline}</span></button>
    </div>
    <Sheet open={open} close={() => setOpen(false)} title={n ? `${n} day streak` : 'Start a streak today'} c="gym"><p className="dim">Close 3 of the 5 rings to keep it going. {done} closed today. Planned rest days count as training.</p><div className="col">{lastDays(7, k).reverse().map(x => { const z = s.days[x] ? quests(s, x) : null; return <div key={x} className="row between"><b style={{ width: 90 }}>{x === k ? 'Today' : weekday(x, 'long')}</b>{Q.map(y => { const v = z?.[y.k] ?? 0; return <Ring key={y.k} v={v} size={32} w={5} c={bright(y.c)}>{v >= 1 && <Check size={14} strokeWidth={4} color={bright(y.c)} />}</Ring> })}</div> })}</div></Sheet>
  </div>
}

function SoFar({ a }: { a: Active }) { useSecond(useNav(n => !n.stack.length), a.t); return <>{mmss(elapsed(a).seconds)} so far</> }
export function GymTile() {
  const s = useApp(), k = dayKey(s.now), a = s.active, done = sessionsOn(s, k), rest = advice(s, k), next = nextSession(s), w = week(s)
  const last = done.at(-1), slots = a ? a.items.map(i => ({ exId: i.exId, sets: 1 })) : last ? last.items.map(i => ({ exId: i.exId, sets: i.sets.length })) : next.slots, v = weeklyVolume([{ slots }])
  const back = ['pull'].includes(a?.kind ?? last?.kind ?? next.kind)
  const mins = done.reduce((x, y) => x + y.minutes, 0), showRest = !a && !last && rest.rest
  return <section className="tile" style={{ ...col('gym'), minHeight: 236 }}>
    <div style={{ position: 'absolute', right: -14, top: 10, opacity: showRest ? .5 : 1 }}><BodyMap side={back ? 'back' : 'front'} h={310} skin="rgb(var(--tone) / .15)" idle="rgb(var(--tone) / .13)" fill={showRest ? () => undefined : muscleShade(v)} /></div>
    <div style={{ position: 'relative', width: '64%', display: 'flex', flexDirection: 'column', minHeight: 200 }}>
      <button style={{ flex: 1 }} onClick={() => openTab('gym', 'train')}><span className="lbl"><Dumbbell size={18} />{a ? 'In progress' : last ? 'Done today' : showRest ? 'Recover' : `Week ${w.n}, ${w.label.toLowerCase()}`}</span><div className="xl" style={{ fontSize: 40, margin: '14px 0 6px' }}>{a ? a.name : last ? last.name : showRest ? 'Rest day' : next.name}</div><span className="sub" style={{ display: 'block' }}>{a ? elapsed(a).forgotten ? 'Still open. Finish it to save your sets.' : <SoFar a={a} /> : last ? `${mins} min in the gym` : showRest ? rest.reason : `${next.focus}. ${next.slots.length} exercises, ${estMinutes(prescribe(next, w))} min`}</span></button>
      <div style={{ marginTop: 14 }}><Btn kind="ink" onClick={() => a ? go('workout') : last || showRest ? openTab('gym', 'train') : previewSession(next.id)}>{a ? <><Play size={18} fill="currentColor" />Continue</> : last ? <>See it<ChevronRight size={19} /></> : showRest ? <>See the plan<ChevronRight size={19} /></> : <><Play size={18} fill="currentColor" />Let's go</>}</Btn></div>
    </div>
  </section>
}
