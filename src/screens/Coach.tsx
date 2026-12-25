import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, Check, ChevronDown, ChevronRight, ClipboardList, Trash2 } from 'lucide-react'
import { patchPlan, rebuildPlan, setProfile, uid, useApp, type Chat } from '../lib/store'
import { AiError, askCoach } from '../lib/ai'
import { answers, insights, report } from '../lib/insights'
import { Btn, Card, Chip, Icon, Opt, col } from '../ui/kit'
import { addTo, removeFrom, setSlot, swapIn } from '../train/edit'
import { NeedKey } from './Food'
import { cheer, tick } from '../lib/native'
import { go, toast } from '../ui/nav'

const ASK = ['What should I eat before training?', 'Why is my bench stuck?', 'Fix my weakest muscle', 'My shoulder feels off on presses', 'How was my week?']
export function Coach() {
  const s = useApp(), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (s.chat.length || busy) end.current?.scrollIntoView({ behavior: 'smooth' }) }, [s.chat.length, busy])
  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy) return
    setQ(''); setErr(''); setBusy(true)
    try { const r = await askCoach(t); useApp.setState(x => ({ chat: [...x.chat, { id: uid(), me: true, text: t }, { id: uid(), me: false, text: r.reply, action: r.action }] })); cheer() }
    catch (e) { setErr(e instanceof AiError ? e.message : 'That did not go through. Try again.'); setQ(t) } finally { setBusy(false) }
  }
  const apply = (c: Chat) => {
    const a = c.action!, d = a.data
    if (a.kind === 'swap') patchPlan(p => swapIn(p, String(d.session), String(d.from), String(d.to)))
    if (a.kind === 'sets') patchPlan(p => setSlot(p, String(d.session), String(d.from), { sets: Number(d.sets) }))
    if (a.kind === 'add') patchPlan(p => addTo(p, String(d.session), String(d.to), Number(d.sets)))
    if (a.kind === 'remove') patchPlan(p => removeFrom(p, String(d.session), String(d.from)))
    if (a.kind === 'days') { const was = useApp.getState().profile; setProfile({ days: Number(d.days) }); rebuildPlan(was) }
    useApp.setState(x => ({ chat: x.chat.map(y => y.id === c.id ? { ...y, action: { ...a, done: true } } : y) })); cheer(); toast('Plan updated')
  }
  return <><div className="page" style={{ ...col('sleep'), paddingBottom: 'calc(var(--bottom) + var(--nav) + 100px)' }}><div className="row between"><h1>Coach</h1>{s.chat.length > 0 && <Icon clear label="Clear chat" onClick={() => useApp.setState({ chat: [] })}><Trash2 size={20} /></Icon>}</div>
    <div className="hs">{insights(s).map((i, n) => <motion.section key={i.title} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: n * .07 }} className="tile" style={{ ...col(i.c), width: 272 }}><h2>{i.title}</h2><p className="sub" style={{ marginTop: 8 }}>{i.text}</p></motion.section>)}</div>
    {!s.chat.length && <><Report /><Opt title="Daily and monthly reports" sub="What you did, and what to expect" icon={<ClipboardList />} right={<ChevronRight />} onClick={() => go('reports')} /></>}
    {!s.hasKey ? <><Answers /><NeedKey food={false} /></> : <>{!s.chat.length && <div className="col"><p className="dim">Ask anything. The coach sees your plan, lifts, food, sleep and weight, and can change your plan if you agree.</p><div className="row wrap" style={{ gap: 8 }}>{ASK.map(a => <Chip key={a} onClick={() => send(a)}>{a}</Chip>)}</div></div>}
      {s.chat.map(c => <motion.div key={c.id} className="col" style={{ gap: 8 }} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}><div className={`bubble ${c.me ? 'me' : 'ai'}`}>{c.text}</div>{c.action && <div className="card col" style={{ maxWidth: '86%', padding: 14, outline: '2px solid var(--sleep)' }}><b>{c.action.label}</b>{c.action.done ? <span className="row dim"><Check size={18} />Done</span> : <Btn small onClick={() => apply(c)}>Change my plan</Btn>}</div>}</motion.div>)}
      {busy && <div className="bubble ai"><span className="dots"><i /><i /><i /></span></div>}{err && <p style={{ color: 'var(--steps)' }}>{err}</p>}</>}<div ref={end} /></div>
    {s.hasKey && <form style={{ ...col('sleep'), position: 'absolute', left: 12, right: 12, bottom: 'calc(var(--bottom) + var(--nav) + 20px)', display: 'flex', gap: 8, background: 'var(--card2)', borderRadius: 24, padding: 6 }} onSubmit={e => { e.preventDefault(); send(q) }}><input className="field" style={{ background: 'none', border: 0 }} placeholder="Ask your coach" value={q} maxLength={600} onChange={e => setQ(e.target.value)} aria-label="Message" /><button className="icon on" style={{ width: 52, height: 52, borderRadius: 19 }} aria-label="Send" disabled={busy || !q.trim()}><ArrowUp strokeWidth={3} /></button></form>}</>
}

function Report() {
  const s = useApp(), r = report(s), hit = r.filter(x => x.now >= x.goal * .95).length
  if (r.every(x => !x.now)) return null
  return <Card title="Last 7 full days" right={<span className="dim sm">{hit} of {r.length} on target</span>}><div className="col" style={{ gap: 13 }}>{r.map(x => <div key={x.k} style={col(x.c)}><div className="row between sm"><b>{x.name}</b><span className="tnum">{x.now ? <><b>{x.f(x.now)}</b><span className="dim"> of {x.f(x.goal)}</span></> : <span className="dim">Nothing logged</span>}</span></div><div className="bar" style={{ height: 10, marginTop: 6, position: 'relative' }}><motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, x.now / x.goal * 100)}%` }} transition={{ type: 'spring', stiffness: 90, damping: 18 }} />{x.was > 0 && <span style={{ position: 'absolute', top: 0, bottom: 0, left: `calc(${Math.min(100, x.was / x.goal * 100)}% - 3px)`, width: 3, background: 'var(--ink)' }} />}</div></div>)}</div>{r.some(x => x.was > 0) && <p className="dim xs">The white mark is the week before.</p>}</Card>
}
function Answers() {
  const s = useApp(), [open, setOpen] = useState<number | null>(null)
  return <Card title="Quick answers"><div className="list">{answers(s).map(([ask, say], i) => <div key={ask}><button className="item" aria-expanded={open === i} onClick={() => { tick(); setOpen(open === i ? null : i) }}><b className="grow">{ask}</b><motion.span animate={{ rotate: open === i ? 180 : 0 }}><ChevronDown size={20} className="dim" /></motion.span></button><AnimatePresence initial={false}>{open === i && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}><p style={{ paddingBottom: 16 }}>{say}</p></motion.div>}</AnimatePresence></div>)}</div></Card>
}
