import { useEffect, useMemo, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Minus, Scale } from 'lucide-react'
import { skipDay, useApp } from '../lib/store'
import { addDays, dayKey, fromKey, nice } from '../lib/dates'
import { bodyKind } from '../lib/body'
import { dayReport, hasData, monthName, monthOf, monthReport, news, reportDays, reportMonths, type Note, type Row } from '../lib/reports'
import { Bar, Btn, Card, Icon, Opt, Screen, Switch, about, col, nf } from '../ui/kit'
import { go, openTab, swapTo } from '../ui/nav'

const Notes = ({ of }: { of: Note[] }) => <div className="col" style={{ gap: 16 }}>{of.map(n => <div key={n.title} className="row" style={{ ...col(n.c), alignItems: 'stretch', gap: 12 }}><i style={{ width: 5, borderRadius: 3, background: 'var(--c)', flex: 'none' }} /><div><h3>{n.title}</h3><p className="dim sm" style={{ marginTop: 3 }}>{n.text}</p></div></div>)}</div>
const Mark = ({ r }: { r: Row }) => <span className="icon" aria-hidden style={{ width: 34, height: 34, borderRadius: 12, ...(r.fit === 'hit' ? { background: 'var(--c)', color: 'var(--dark)' } : {}) }}>{r.fit === 'hit' ? <Check size={19} strokeWidth={3.2} /> : r.fit === 'over' ? <ArrowUp size={19} strokeWidth={2.8} /> : r.fit === 'under' ? <ArrowDown size={19} strokeWidth={2.8} /> : <Minus size={19} strokeWidth={2.8} />}</span>
const full = (k: string) => fromKey(k).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })

export function DayReportScreen({ id }: { id: string }) {
  const s = useApp(), today = dayKey(s.now), hour = new Date(s.now).getHours(), r = useMemo(() => dayReport(s, id), [s, id]), live = id === today && hour < 20, read = id < today || hour >= 23, before = addDays(id, -1), after = addDays(id, 1)
  useEffect(() => { useApp.setState(x => read && x.seen.day < id ? { seen: { ...x.seen, day: id } } : {}) }, [id, read])
  return <Screen c="steps" title={nice(id)} hero={<div className="row between"><Icon label="Day before" onClick={() => { if (hasData(s, before)) swapTo('day', { id: before }) }}><ChevronLeft style={{ opacity: hasData(s, before) ? 1 : .3 }} /></Icon><div className="center grow"><b className="sm">{live ? 'So far today' : full(id)}</b><div className="xl" style={{ fontSize: 40, margin: '8px 0 6px' }}>{live ? 'In progress' : r.title}</div><b>{r.lead}</b></div><Icon label="Day after" onClick={() => { if (after <= today) swapTo('day', { id: after }) }}><ChevronRight style={{ opacity: after <= today ? 1 : .3 }} /></Icon></div>}>
    <Card title="What you did"><div className="list">{r.rows.map(x => <div key={x.k} className="item" style={col(x.c)}><Mark r={x} /><div className="grow"><div className="row between" style={{ gap: 8 }}><b>{x.name}</b><span className="dim sm" style={{ textAlign: 'right' }}>{x.word}</span></div><div className="sm tnum" style={{ margin: '2px 0 6px' }}><b>{x.value}</b>{x.goal && <span className="dim">{x.k === 'train' ? `, ${x.goal}` : ` of ${x.goal}`}</span>}</div>{x.k !== 'train' && <Bar v={x.share} />}</div></div>)}</div></Card>
    {r.patchy && !r.skip && !live && <Card title="Was that everything you ate?"><p className="dim">The food log looks unfinished. Add what is missing, or leave this day out so it does not confuse what the app learns about your body.</p><Btn full kind="soft" onClick={() => go('addFood', { mode: 'search', day: id })}>Add food to this day</Btn></Card>}
    {!live && r.expect.length > 0 && <Card title="What to expect"><Notes of={r.expect} /></Card>}
    {live ? <Card title="The full report comes tonight"><p className="dim">Keep logging as you go. At 23:59 you see how the day went, what to expect and what comes next.</p></Card> : <Card title={r.next ? id === today ? 'Tomorrow' : 'Today' : 'What would help most'}>{r.next && <Notes of={[r.next]} />}<p className="b">{r.focus}</p></Card>}
    {!live && <Card><div className="row between"><div><h3>Leave out of learning</h3><span className="dim sm">For days with food you did not log</span></div><Switch label="Leave this day out of learning" on={r.skip} set={v => skipDay(id, v)} /></div></Card>}
    <Btn full kind="soft" onClick={() => go('reports')}><ClipboardList size={19} />All reports</Btn>
  </Screen>
}

export function MonthReportScreen({ id }: { id: string }) {
  const s = useApp(), r = useMemo(() => monthReport(useApp.getState(), id), [s.now, s.checks, id]), c = r.check, kind = c && c.via !== 'month' ? bodyKind(c.offset, c.burn) : null, moved = r.over && (['kcal', 'protein', 'carbs', 'fat'] as const).some(k => r.was[k] !== r.now[k])
  useEffect(() => { useApp.setState(x => r.over && x.seen.month < id ? { seen: { ...x.seen, month: id, checks: x.checks.length } } : {}) }, [id, r.over])
  return <Screen c="sleep" title="Month report" hero={<div className="center"><b className="sm">{r.over ? 'What changed in' : 'So far in'}</b><div className="xl" style={{ fontSize: 46, margin: '8px 0 6px' }}>{r.name}</div><b>{r.lead}</b></div>}>
    {r.weight && <Card title="Weight trend"><div className="row between"><div><span className="dim sm">Start</span><div className="num" style={{ fontSize: 28 }}>{r.weight.from.toFixed(1)} kg</div></div><ArrowRight className="dim" /><div style={{ textAlign: 'right' }}><span className="dim sm">{r.over ? 'End' : 'Now'}</span><div className="num" style={{ fontSize: 28 }}>{r.weight.to.toFixed(1)} kg</div></div></div>{r.weight.waist !== null && <p className="sm b">Waist {r.weight.waist > 0 ? '+' : ''}{r.weight.waist.toFixed(1)} cm</p>}</Card>}
    <Card title="What changed"><Notes of={r.changes} /></Card>
    {r.lifts.length > 0 && <Card title="Your lifts" right={<span className="dim xs">est. one-rep max</span>}><div className="list">{r.lifts.map(l => <div key={l.id} className="item between"><b>{l.name}</b><span className="tnum" style={{ whiteSpace: 'nowrap' }}><span className="dim">{Math.round(l.was)} to </span><b>{Math.round(l.now)} kg</b></span></div>)}</div></Card>}
    <Card title="The month in numbers"><div className="list">{r.stats.map(x => <div key={x.name} className="item between" style={col(x.c)}><div className="row" style={{ gap: 10 }}><i style={{ width: 12, height: 12, borderRadius: 4, background: 'var(--c)', flex: 'none' }} /><b>{x.name}</b></div><div style={{ textAlign: 'right' }}><b className="tnum">{x.now}</b>{x.was && <div className="dim xs tnum row" style={{ gap: 3, justifyContent: 'flex-end' }}>{x.up === null ? null : x.up ? <ArrowUp size={13} /> : <ArrowDown size={13} />}{x.was} before</div>}</div></div>)}</div></Card>
    <Card title="What the app learned about you">{c && kind ? <p>You burn about <b>{about(c.burn)} kcal</b> a day. {kind === 'average' ? 'That is close to what the textbook says for your size.' : `That is ${kind === 'low' ? 'less' : 'more'} than most people your size, so your goals are ${kind === 'low' ? 'lower' : 'higher'} than a calculator would give you.`}</p> : <p className="dim">{r.over ? 'Not enough food and weight was logged this month to learn how your body works. Ten full food days and five weigh-ins are enough to start.' : `The app compares your food, weight and activity on the 1st of ${r.next}, and sets your goals from that.`}</p>}
      {moved && <div className="list">{([['Calories', 'kcal', ''], ['Protein', 'protein', ' g'], ['Carbs', 'carbs', ' g'], ['Fat', 'fat', ' g']] as const).map(([n, k, u]) => <div key={k} className="item between" style={{ minHeight: 46 }}><b>{n}</b><span className="tnum">{r.was[k] === r.now[k] ? <span className="dim">Stays at {nf(r.now[k])}{u}</span> : <><span className="dim">{nf(r.was[k])} to </span><b>{nf(r.now[k])}{u}</b></>}</span></div>)}</div>}
      <Btn full kind="soft" onClick={() => go('body')}><Scale size={19} />Your body</Btn></Card>
    <Card title={`What you will see ${r.over ? `in ${r.next}` : 'next month'}`}><Notes of={r.see} /></Card>
    <section className="tile" style={col('sleep')}><span className="lbl">One thing to work on</span><p className="b" style={{ marginTop: 8 }}>{r.focus}</p></section>
    <Btn full kind="soft" onClick={() => go('reports')}><ClipboardList size={19} />All reports</Btn>
  </Screen>
}

export function Reports() {
  // Refreshed once a minute, not on every step.
  const at = useApp(s => s.now), now = monthOf(dayKey(at)), year = now.slice(0, 4), [months, days] = useMemo(() => { const s = useApp.getState(); return [reportMonths(s).slice(0, 24).map(m => ({ m, lead: m === now ? 'So far' : monthReport(s, m).lead })), reportDays(s).map(k => ({ k, r: dayReport(s, k) }))] as const }, [at, now])
  return <Screen c="steps" title="Reports" hero={<h1>What you did and what it did for you</h1>}>
    {!months.length && <Card><p className="dim">Your first report shows up after your first day of logging.</p></Card>}
    {months.length > 0 && <><h2>Months</h2><div className="col">{months.map(({ m, lead }) => <Opt key={m} title={`${monthName(m)}${m.slice(0, 4) === year ? '' : ` ${m.slice(0, 4)}`}`} sub={lead} icon={<CalendarDays />} right={<ChevronRight />} onClick={() => go('month', { id: m })} />)}</div></>}
    {days.length > 0 && <><h2>Days</h2><div className="col">{days.map(({ k, r }) => <Opt key={k} title={nice(k)} sub={k === dayKey(at) ? 'So far' : `${r.title}. ${r.lead}`} right={<ChevronRight />} onClick={() => go('day', { id: k })} />)}</div></>}
  </Screen>
}

/** Shows up on Today when there is something new, and leaves once you have looked. */
export function NewsRow() {
  const now = useApp(s => s.now), checks = useApp(s => s.checks), seen = useApp(s => s.seen), s = useApp.getState(), n = useMemo(() => news(useApp.getState()), [now, checks, seen])
  if (!n) return null
  if (n.k === 'goals') { const c = s.checks.at(-1)!, d = c.was ? c.now.kcal - c.was.kcal : 0; return <Row1 title={c.via === 'logs' ? 'The app knows your body better' : 'New month, fresh check'} sub={d ? `Your goal is now ${nf(c.now.kcal)} kcal, ${nf(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than before` : `Your goal stays at ${nf(c.now.kcal)} kcal`} c="food" icon={<Scale />} go={() => { useApp.setState(x => ({ seen: { ...x.seen, checks: x.checks.length } })); openTab('food'); go('body') }} /> }
  if (n.k === 'month') return <Row1 title={`Your ${monthName(n.id)} report`} sub={monthReport(s, n.id).lead} c="sleep" icon={<CalendarDays />} go={() => go('month', { id: n.id })} />
  const r = dayReport(s, n.id)
  return <Row1 title="Yesterday's report" sub={`${r.title}. ${r.lead}`} c="steps" icon={<ClipboardList />} go={() => go('day', { id: n.id })} />
}
const Row1 = ({ title, sub, c, icon, go: open }: { title: string; sub: string; c: string; icon: ReactNode; go: () => void }) => <button className="opt" style={col(c)} onClick={open}><span className="icon on">{icon}</span><span className="grow"><h3>{title}</h3><span className="dim sm">{sub}</span></span><ChevronRight className="dim" /></button>
