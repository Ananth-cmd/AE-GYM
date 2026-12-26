import { useEffect, useState } from 'react'
import { AnimatePresence, motion, Reorder } from 'motion/react'
import { ArrowDown, ArrowUp, Check, ChevronDown, Delete, Dumbbell, Flame, Info as InfoIcon, MoreVertical, Plus, RefreshCw, Rotate3d, StickyNote, Trash2, Trophy } from 'lucide-react'
import { pastFor, useApp, weightNow, type Active, type SessionLog } from '../lib/store'
import { mmss } from '../lib/dates'
import { gymKcal } from '../lib/science'
import { Btn, Card, Chip, Confetti, Icon, Opt, Roll, Sheet, Step, col, kg, nf, spring, useBackCloses, useSecond } from '../ui/kit'
import { BodyMap } from '../ui/BodyMap'
import { back, swapTo, toast } from '../ui/nav'
import { cheer, native, tap, thud, tick } from '../lib/native'
import { ex, type Muscle } from '../train/exercises'
import { addSets, weeklyVolume } from '../train/planner'
import { adjustNext, findPr, plates, warmups, workSets, type SetKind } from '../train/progression'
import { discard, elapsed, edit, editItem, editSet, finish, likeLifting, makeItem, moreRest, rest, resumeRest, stopRest, targetFor, volumeOf } from '../lib/workout'
import { Info, Picker } from './Gym'

type Field = 'kg' | 'reps' | 'rir'
interface Focus { i: number; j: number; f: Field; raw: string | null }
const PLATE: Record<number, [string, number, number]> = { 25: ['#e5484d', 74, 15], 20: ['#3d8edb', 74, 13], 15: ['#ffc93c', 62, 11], 10: ['#1fa06a', 52, 10], 5: ['#f7f5f0', 40, 8], 2.5: ['#e5484d', 32, 6], 1.25: ['#adb1bd', 26, 5] }
export function Barbell({ total, bar = 20 }: { total: number; bar?: number }) {
  const { side, left } = plates(total, bar)
  const say = total < bar ? 'Lighter than the bar' : side.length ? `Each side: ${side.map(kg).join(' + ')}${left ? `, ${left} kg cannot be loaded` : ''}` : 'Just the bar'
  return <div className="col center" style={{ gap: 4 }} aria-label={say}><div className="row" style={{ gap: 0, height: 78, justifyContent: 'center' }}><i style={{ width: 90, height: 7, background: 'var(--dim)', borderRadius: 3 }} /><i style={{ width: 6, height: 20, background: 'var(--dim)', borderRadius: 2 }} /><AnimatePresence>{side.map((p, i) => <motion.i key={`${p}-${i}`} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 60, opacity: 0 }} transition={{ ...spring, delay: i * .03 }} style={{ height: PLATE[p][1], width: PLATE[p][2], background: PLATE[p][0], borderRadius: 4, marginLeft: 2 }} />)}</AnimatePresence><i style={{ width: 46, height: 11, background: 'var(--dim)', borderRadius: 3, marginLeft: 2 }} /></div><span className="xs dim b">{say}</span></div>
}
const LETTER: Record<SetKind, string> = { warm: 'W', work: '', drop: 'D', fail: 'F' }, COLOR: Record<SetKind, string> = { warm: 'var(--steps)', work: 'var(--ink)', drop: 'var(--sleep)', fail: 'var(--gym-hi)' }

/** These two change every second. They live apart so the rest of the workout is not redrawn with them. */
function Clock({ a }: { a: Active }) { useSecond(true, a.t); return <div className="num" style={{ fontSize: 20 }}>{mmss(elapsed(a).seconds)}</div> }
function RestDock({ a, hide, next }: { a: Active; hide: boolean; next: () => string }) {
  const left = a.restUntil ? (a.restUntil - Date.now()) / 1000 : 0
  useSecond(left > 0, a.restUntil)
  return <AnimatePresence>{left > 0 && !hide && <motion.div key="rest" className="dock" initial={{ y: 200 }} animate={{ y: 0 }} exit={{ y: 200 }} transition={spring} style={{ ...col('gym'), background: 'var(--c)', color: 'var(--on)' }}><div className="row between"><div><b className="sm">Rest</b><div className="xl" style={{ fontSize: 46 }}>{mmss(Math.ceil(left))}</div></div><div className="row" style={{ gap: 7 }}>{([[-15, '-15'], [15, '+15']] as const).map(([d, t]) => <button key={d} className="icon" style={{ background: 'rgb(var(--tone) / .15)', color: 'var(--on)', width: 54, height: 54, fontWeight: 800 }} aria-label={`${t} seconds`} onClick={() => { tick(); moreRest(d, next()) }}>{t}</button>)}<Btn small kind="ink" onClick={stopRest}>Skip</Btn></div></div><div className="bar" style={{ background: 'rgb(var(--tone) / .16)', marginTop: 10 }}><i style={{ background: 'var(--on)', width: `${left / (a.restTotal || left) * 100}%`, transition: 'none' }} /></div><p className="sm b" style={{ marginTop: 8 }}>Next: {next()}</p></motion.div>}</AnimatePresence>
}
export function Workout() {
  const s = useApp(), a = s.active, [foc, setFoc] = useState<Focus | null>(null), [add, setAdd] = useState(false), [menu, setMenu] = useState<number | null>(null), [swap, setSwap] = useState<number | null>(null), [info, setInfo] = useState<string | null>(null), [end, setEnd] = useState(false), [fire, setFire] = useState(0), [kind, setKind] = useState<[number, number] | null>(null), [note, setNote] = useState<number | null>(null), [sort, setSort] = useState(false)
  useBackCloses(!!foc, () => setFoc(null))
  useEffect(() => { resumeRest() }, [])
  useEffect(() => { if (!s.settings.awake) return; native.keepAwake({ on: true, offAfter: 300 }); return () => { native.keepAwake({ on: false }) } }, [s.settings.awake])
  if (!a) return null
  const total = a.items.reduce((n, i) => n + i.sets.filter(x => x.kind !== 'warm').length, 0), done = a.items.reduce((n, i) => n + workSets(i.sets).length, 0)
  const nextText = () => { const st = useApp.getState().active!; for (const i of st.items) { const x = i.sets.find(y => !y.done); if (x) return `${ex(i.exId).name}${x.kg ? `, ${kg(x.kg)} kg` : ''} × ${x.reps}` } return 'That was the last set' }
  const log = (i: number, j: number) => {
    const it = a.items[i], x = it.sets[j], e = ex(it.exId)
    if (x.done) { if (x.pr) edit(z => ({ ...z, prs: Math.max(0, z.prs - 1) })); editSet(i, j, { done: false, pr: false }); tick(); return }
    if (!x.reps) { toast('Add your reps first'); return }
    const pr = findPr(x, pastFor(s, it.exId), it.sets.filter((_, n) => n !== j))
    const say = pr ? [pr.text] : []
    thud(); setFoc(null); editSet(i, j, { done: true, t: Date.now(), pr: !!pr })
    if (pr) { setFire(f => f + 1); cheer(); edit(z => ({ ...z, prs: z.prs + 1 })) }
    // Coach the next set from this one.
    if (x.kind === 'work' && it.todo) { const todo = it.todo, more = it.sets.some((y, n) => n > j && !y.done), tip = more ? adjustNext(e, x, todo) : null; if (more) editItem(i, z => ({ ...z, sets: z.sets.map((y, n) => n > j && !y.done && y.kind === 'work' ? { ...y, kg: tip?.kg ?? x.kg, reps: tip ? Math.min(todo.hi, todo.lo + 1) : y.reps } : y) })); say.push(...(tip ? [`${tip.why} Next: ${kg(tip.kg)} kg.`] : [])) }
    if (say.length) toast(say.join('. '))
    const more = useApp.getState().active!.items.some(z => z.sets.some(y => !y.done))
    if (more) rest(x.kind === 'warm' ? 45 : it.todo?.rest ?? 90, nextText()); else { stopRest(); setEnd(true) }
  }
  const press = (key: string) => {
    if (!foc) return
    tick()
    const cur = foc.raw ?? '', f = foc.f, raw = key === 'del' ? (foc.raw === null ? '' : cur.slice(0, -1)) : key === '.' ? (f !== 'kg' || cur.includes('.') ? cur : (cur || '0') + '.') : cur + key
    if (raw.length > (f === 'kg' ? 6 : 2)) return
    setFoc({ ...foc, raw }); editSet(foc.i, foc.j, { [f]: raw === '' ? (f === 'rir' ? undefined : 0) : Number(raw) })
  }
  const bump = (d: number) => { if (!foc) return; const x = a.items[foc.i].sets[foc.j], e = ex(a.items[foc.i].exId), v = foc.f === 'kg' ? Math.max(0, x.kg + d * (e.inc || 2.5)) : foc.f === 'reps' ? Math.max(0, x.reps + d) : Math.min(5, Math.max(0, (x.rir ?? 2) + d)); tick(); setFoc({ ...foc, raw: null }); editSet(foc.i, foc.j, { [foc.f]: Math.round(v * 100) / 100 }) }
  const leave = () => { const r = finish(); if (r) swapTo('summary', { log: r }); else { back(); toast('Nothing logged, so nothing saved') } }
  const fi = foc && a.items[foc.i], fs = fi?.sets[foc!.j], fe = fi && ex(fi.exId)
  return <div style={{ ...col('gym'), position: 'absolute', inset: 0 }}><Confetti fire={fire} />
    <header style={{ position: 'absolute', zIndex: 5, top: 0, left: 0, right: 0, padding: 'calc(var(--top) + 10px) 16px 12px', background: 'var(--bg)' }}><div className="row between"><Icon label="Minimise" onClick={back}><ChevronDown /></Icon><div className="center"><b>{a.name}</b><Clock a={a} /></div><Btn small onClick={() => setEnd(true)}>Finish</Btn></div><div style={{ marginTop: 10 }}><div className="bar" style={{ height: 7 }}><i style={{ width: `${total ? done / total * 100 : 0}%` }} /></div></div></header>
    <div className="page" style={{ paddingTop: 'calc(var(--top) + 104px)', paddingBottom: foc ? 430 : 190 }}>
      {!a.items.length && <Card style={{ textAlign: 'center', alignItems: 'center', padding: 28 }}><Dumbbell size={42} color="var(--gym-hi)" /><h2>What are you training?</h2><p className="dim">Add your first exercise to begin.</p></Card>}
      {a.items.map((it, i) => { const e = ex(it.exId), g = targetFor(s, it.exId, it.todo), past = pastFor(s, it.exId).at(-1), prev = past ? workSets(past.sets) : [], all = it.sets.length > 0 && it.sets.every(x => x.done); let n = 0
        return <section key={it.exId + i} className="card col" style={{ padding: 14, outline: all ? '2px solid #4b6b3f' : 0 }}><div className="row top"><button className="grow" onClick={() => setInfo(it.exId)}><h2>{e.name}</h2><span className="dim sm">{it.todo ? `${it.todo.lo} to ${it.todo.hi} reps, ${it.todo.rir ? `leave ${it.todo.rir} in the tank` : 'go to failure'}` : ''}{e.load === 'db' ? ', weight per hand' : ''}</span></button><button className="chip" style={{ padding: '0 13px' }} aria-label={`3D form of ${e.name}`} onClick={() => setInfo(it.exId)}><Rotate3d size={19} color="var(--gym-hi)" />Form</button><Icon label={`More for ${e.name}`} onClick={() => setMenu(i)} clear><MoreVertical /></Icon></div>
          <div className="row" style={{ background: 'var(--card2)', borderRadius: 16, padding: '10px 13px', gap: 9 }}>{g.move === 'up' ? <ArrowUp size={19} color="var(--food)" /> : g.move === 'down' ? <ArrowDown size={19} color="var(--steps)" /> : <InfoIcon size={18} color="var(--gym-hi)" />}<span className="sm grow">{it.todo?.note ?? g.why}</span></div>
          {it.note && <p className="sm dim">{it.note}</p>}
          <div className="sets h"><span className="h">Set</span><span className="h">Last time</span><span className="h">{e.load === 'bw' ? '+ kg' : 'kg'}</span><span className="h">Reps</span><span className="h">Left</span><span /></div>
          {it.sets.map((x, j) => { if (x.kind !== 'warm') n++; const p = x.kind === 'warm' ? undefined : prev[n - 1], on = (f: Field) => foc?.i === i && foc.j === j && foc.f === f ? 'f' : ''
            return <motion.div key={j} className={`sets ${x.done ? 'done' : ''}`} animate={x.done ? { scale: [1, 1.03, 1] } : {}} transition={{ duration: .25 }}><button className="n" style={{ color: COLOR[x.kind] }} aria-label={`Set ${j + 1} type`} onClick={() => setKind([i, j])}>{x.pr ? <Trophy size={19} color="var(--steps)" /> : LETTER[x.kind] || n}</button><button className="dim sm tnum" style={{ textAlign: 'center', minHeight: 44 }} aria-label="Copy last time" onClick={() => p && !x.done && editSet(i, j, { kg: p.kg, reps: p.reps })}>{p ? `${p.kg ? kg(p.kg) + ' × ' : ''}${p.reps}` : '-'}</button>
              {(['kg', 'reps', 'rir'] as const).map(f => <button key={f} className={`cell ${on(f)} ${!x.done && !on(f) && f !== 'rir' ? '' : ''} ${f === 'rir' && x.rir === undefined ? 'ghost' : ''}`} aria-label={`Set ${j + 1} ${f === 'rir' ? 'reps left' : f}`} disabled={x.done || (f === 'rir' && x.kind === 'warm')} onClick={() => { tick(); setFoc({ i, j, f, raw: null }) }}>{f === 'rir' ? x.kind === 'warm' ? '' : x.rir ?? it.todo?.rir ?? '-' : on(f) && foc?.raw != null ? foc.raw || '0' : kg(x[f])}</button>)}
              <button className={`ck ${x.done ? 'ok' : ''}`} aria-label={x.done ? `Undo set ${j + 1}` : `Log set ${j + 1}`} aria-pressed={x.done} onClick={() => log(i, j)}><Check strokeWidth={3.4} size={23} /></button></motion.div> })}
          <div className="row" style={{ gap: 8 }}><button className="chip grow" style={{ justifyContent: 'center' }} onClick={() => { tap(); editItem(i, z => { const l = z.sets.filter(y => y.kind === 'work').at(-1); return { ...z, sets: [...z.sets, { kg: l?.kg ?? g.kg, reps: l?.reps ?? g.reps, kind: 'work', done: false }] } }) }}><Plus size={18} />Add set</button>{!it.sets.some(x => x.kind === 'warm') && warmups(e, it.sets[0]?.kg ?? 0).length > 0 && !it.sets.some(x => x.done) && <button className="chip" onClick={() => { tap(); editItem(i, z => ({ ...z, sets: [...warmups(e, z.sets[0].kg).map(y => ({ ...y, kind: 'warm' as const, done: false })), ...z.sets] })) }}><Flame size={18} color="var(--steps)" />Warm-ups</button>}</div>
        </section> })}
      <Btn full kind="soft" onClick={() => setAdd(true)}><Plus size={19} />Add exercise</Btn>
    </div>

    <RestDock a={a} hide={!!foc} next={nextText} />
    <AnimatePresence>{foc && fs && fe && <motion.div key="keys" className="dock" initial={{ y: 420 }} animate={{ y: 0 }} exit={{ y: 420 }} transition={{ ...spring, damping: 36 }}><div className="row between" style={{ marginBottom: 10 }}><b>{foc.f === 'kg' ? (fe.load === 'db' ? 'Weight in each hand' : fe.load === 'bw' ? 'Added weight' : 'Weight') : foc.f === 'reps' ? 'Reps you did' : 'How many more could you do?'}</b><Icon clear label="Close keypad" onClick={() => setFoc(null)}><ChevronDown /></Icon></div>
        {foc.f === 'kg' && fe.load === 'bar' && <div style={{ marginBottom: 10 }}><Barbell total={fs.kg} bar={fe.id === 'ez_curl' || fe.id === 'skull' ? 10 : 20} /></div>}
        {foc.f === 'rir' ? <div className="col">{[[0, 'Nothing left, that was failure'], [1, 'One more'], [2, 'Two more'], [3, 'Three more'], [4, 'Four or more, it was easy']].map(([v, t]) => <Opt key={v} on={fs.rir === v} title={String(t)} onClick={() => { editSet(foc.i, foc.j, { rir: v as number }); setFoc(null) }} right={<span className="num">{v === 4 ? '4+' : v}</span>} />)}</div>
          : <div className="keys">{['1', '2', '3', '+', '4', '5', '6', '-', '7', '8', '9', 'next', '.', '0', 'del', 'log'].map(k => <button key={k} className={k === 'log' || k === 'next' ? 'a' : ''} aria-label={{ del: 'Delete', '+': 'More', '-': 'Less', next: 'Next', log: 'Log set' }[k] ?? k} onClick={() => k === '+' ? bump(1) : k === '-' ? bump(-1) : k === 'next' ? (tick(), setFoc({ ...foc, f: foc.f === 'kg' ? 'reps' : fs.kind === 'warm' ? 'kg' : 'rir', raw: null })) : k === 'log' ? log(foc.i, foc.j) : press(k)}>{k === 'del' ? <Delete size={23} /> : k === 'log' ? <Check strokeWidth={3.4} /> : k === 'next' ? 'Next' : k}</button>)}</div>}</motion.div>}</AnimatePresence>

    <Picker open={add} close={() => setAdd(false)} title="Add exercise" not={a.items.map(x => x.exId)} pick={id => { edit(z => ({ ...z, items: [...z.items, makeItem(s, id)] })); setAdd(false) }} />
    <Picker open={swap !== null} close={() => setSwap(null)} title="Swap for" from={swap !== null ? a.items[swap]?.exId : undefined} not={a.items.map(x => x.exId)} pick={id => { const i = swap!, old = a.items[i], e = ex(id); editItem(i, () => makeItem(s, id, old.todo && { ...old.todo, exId: id, lo: e.reps[0], hi: e.reps[1], note: undefined })); setSwap(null) }} />
    <Info id={info} close={() => setInfo(null)} />
    <Sheet open={menu !== null} close={() => setMenu(null)} title={menu !== null && a.items[menu] ? ex(a.items[menu].exId).name : ''}>{menu !== null && a.items[menu] && <><div className="card row between" style={{ background: 'var(--card2)' }}><h3>Rest</h3><Step label="rest" typed={false} v={a.items[menu].todo?.rest ?? 90} min={15} max={420} by={15} f={mmss} set={v => editItem(menu, z => ({ ...z, todo: z.todo && { ...z.todo, rest: v } }))} /></div>
      <div className="list"><button className="item" onClick={() => { setInfo(a.items[menu].exId); setMenu(null) }}><Rotate3d />3D form and history</button><button className="item" onClick={() => { setSwap(menu); setMenu(null) }}><RefreshCw />Machine taken? Swap it</button><button className="item" onClick={() => { setNote(menu); setMenu(null) }}><StickyNote />Add a note</button><button className="item" onClick={() => { setSort(true); setMenu(null) }}><ArrowUp />Change the order</button>{a.items[menu].sets.length > 1 && <button className="item" onClick={() => { editItem(menu, z => ({ ...z, sets: z.sets.slice(0, -1) })); setMenu(null) }}><Trash2 />Remove the last set</button>}<button className="item" onClick={() => { const i = menu; setMenu(null); setFoc(null); edit(z => ({ ...z, items: z.items.filter((_, n) => n !== i) })) }}><Trash2 color="var(--gym-hi)" />Remove exercise</button></div></>}</Sheet>
    <Sheet open={kind !== null} close={() => setKind(null)} title="Set type">{kind && <div className="col">{([['work', 'Normal set', 'Counts towards your weekly sets'], ['warm', 'Warm-up', 'Does not count'], ['drop', 'Drop set', 'Less weight, no rest'], ['fail', 'To failure', 'Could not do another rep']] as const).map(([k, n, d]) => <Opt key={k} title={n} sub={d} on={a.items[kind[0]]?.sets[kind[1]]?.kind === k} onClick={() => { editSet(kind[0], kind[1], { kind: k, ...(k === 'fail' ? { rir: 0 } : {}) }); setKind(null) }} />)}{(a.items[kind[0]]?.sets.length ?? 0) > 1 && <Btn kind="soft" full onClick={() => { const [i, j] = kind; setKind(null); setFoc(null); editItem(i, z => ({ ...z, sets: z.sets.filter((_, n) => n !== j) })) }}><Trash2 size={18} />Delete this set</Btn>}</div>}</Sheet>
    <Sheet open={note !== null} close={() => setNote(null)} title="Note">{note !== null && a.items[note] && <><textarea className="field" rows={3} autoFocus maxLength={300} placeholder="Seat on 4, narrow grip" value={a.items[note].note ?? ''} onChange={e => editItem(note, z => ({ ...z, note: e.target.value }))} /><Btn full onClick={() => setNote(null)}>Done</Btn></>}</Sheet>
    <Sheet open={sort} close={() => setSort(false)} title="Drag to reorder"><Reorder.Group axis="y" values={a.items.map(x => x.exId)} onReorder={(ids: string[]) => edit(z => ({ ...z, items: ids.map(id => z.items.find(x => x.exId === id)!) }))} className="col">{a.items.map(x => <Reorder.Item key={x.exId} value={x.exId} className="opt" style={{ background: 'var(--card2)', touchAction: 'none' }}><h3>{ex(x.exId).name}</h3></Reorder.Item>)}</Reorder.Group><Btn full onClick={() => setSort(false)}>Done</Btn></Sheet>
    <Sheet open={end} close={() => setEnd(false)} title={done >= total && total ? 'All sets done' : 'Finish here?'}><p className="dim">{done} of {total} sets logged in {mmss(elapsed(a).seconds)}.{done < total ? ' Unfinished sets are left out.' : ''}</p><Btn full onClick={() => { setEnd(false); leave() }}>Finish workout</Btn><Btn full kind="soft" onClick={() => setEnd(false)}>Keep going</Btn>{done === 0 && <Chip onClick={() => { setEnd(false); discard(); back() }}>Cancel this workout</Chip>}</Sheet>
  </div>
}

export function Summary({ log }: { log: SessionLog }) {
  const s = useApp(), body = weightNow(s), vol = volumeOf(log.items, body), v = weeklyVolume([]), sets = log.items.reduce((a, i) => a + workSets(i.sets).length, 0), prs = log.items.flatMap(i => i.sets.filter(x => x.pr).map(x => ({ i, x })))
  log.items.forEach(i => addSets(v, ex(i.exId), workSets(i.sets).length))
  const top = Math.max(1, ...Object.values(v)), fill = (m: Muscle) => v[m] ? `rgb(var(--tone) / ${.3 + .7 * v[m] / top})` : undefined
  return <div style={col('gym')}><Confetti fire={1} /><div className="flood" style={{ paddingBottom: 30 }}><div className="center" style={{ paddingTop: 16 }}><b>{log.name} done</b><div className="xl" style={{ fontSize: 84, margin: '8px 0 0' }}><Roll v={log.minutes} /></div><b>{log.minutes === 1 ? 'minute' : 'minutes'}</b></div><div className="row" style={{ justifyContent: 'center', gap: 24, marginTop: 18 }}><BodyMap side="front" h={230} fill={fill} skin="rgb(var(--tone) / .15)" idle="rgb(var(--tone) / .13)" /><BodyMap side="back" h={230} fill={fill} skin="rgb(var(--tone) / .15)" idle="rgb(var(--tone) / .13)" /></div></div>
    <div className="in"><Card><span className="dim">You moved</span><div className="num" style={{ fontSize: 40 }}><Roll v={vol} /> kg</div><p className="b">That is about {likeLifting(vol)}.</p></Card><div className="grid3">{([['Sets', sets], ['Records', prs.length], ['Kcal', gymKcal(body, log.minutes) / .9]] as const).map(([n, x]) => <Card key={n}><span className="dim xs">{n}</span><span className="num" style={{ fontSize: 28 }}><Roll v={x} /></span></Card>)}</div>
      {prs.length > 0 && <Card title="New records"><div className="list">{prs.map(({ i, x }, n) => <div key={n} className="item"><Trophy color="var(--steps)" /><b className="grow">{ex(i.exId).name}</b><span className="tnum b">{x.kg ? `${kg(x.kg)} kg × ` : ''}{x.reps}</span></div>)}</div></Card>}
      <Card title="Now"><p>Eat 30 to 40 g of protein in the next couple of hours and drink a big glass of water. {nf(500 * log.minutes / 60)} ml was added to today's water goal.</p></Card><Btn full onClick={back}>Done</Btn></div></div>
}
