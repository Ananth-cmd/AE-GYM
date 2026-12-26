import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, useDragControls } from 'motion/react'
import { createPortal } from 'react-dom'
import { ChevronLeft, Minus, Plus } from 'lucide-react'
import { tap, tick } from '../lib/native'
import { back, useNav } from './nav'

/** A section's colour, the text that goes on it, and a shade that stays clear as a thin line or an icon. */
export const col = (c: string) => ({ '--c': `var(--${c})`, '--on': `var(--${c}-on, var(--dark))`, '--tone': `var(--${c}-tone, 20 22 27)`, '--hi': bright(c) }) as CSSProperties
export const bright = (c: string) => `var(--${c}-hi, var(--${c}))`
export const spring = { type: 'spring', stiffness: 380, damping: 32 } as const
export const nf = (n: number) => Math.round(n).toLocaleString()
/** For estimates, where the last digit would only pretend to be exact. */
export const about = (n: number) => nf(Math.round(n / 10) * 10)
export const kg = (n: number) => String(Math.round(n * 100) / 100)

/** Number that rolls to its new value. Changes up to `snap` show at once, so walking does not keep the screen animating. */
export function Roll({ v, f = nf, snap = 0 }: { v: number; f?: (n: number) => string; snap?: number }) {
  const [x, set] = useState(v), was = useRef(v)
  useEffect(() => { if (Math.abs(v - was.current) <= snap) { was.current = v; set(v); return } const a = animate(was.current, v, { duration: 0.7, ease: [0.2, 0.9, 0.3, 1], onUpdate: n => { was.current = n; set(n) } }); return () => a.stop() }, [v, snap])
  return <>{f(x)}</>
}
export function Btn({ kind = '', full, small, children, onClick, disabled, style, label }: { kind?: '' | 'ink' | 'soft'; full?: boolean; small?: boolean; children: ReactNode; onClick?: () => void; disabled?: boolean; style?: CSSProperties; label?: string }) {
  return <button aria-label={label} className={`btn ${kind} ${full ? 'full' : ''} ${small ? 'small' : ''}`} disabled={disabled} style={style} onClick={() => { tap(); onClick?.() }}>{children}</button>
}
export const Icon = ({ children, label, onClick, on, clear }: { children: ReactNode; label: string; onClick?: () => void; on?: boolean; clear?: boolean }) => <button aria-label={label} className={`icon ${on ? 'on' : ''} ${clear ? 'clear' : ''}`} onClick={e => { e.stopPropagation(); tick(); onClick?.() }}>{children}</button>
/** The AI sign. Solid, because a thin outline of a star cannot be made out at button size. */
export const Spark = ({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke={color} strokeWidth={1.3} strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d="M10 4.2Q11.8 11.2 18.8 13Q11.8 14.8 10 21.8Q8.2 14.8 1.2 13Q8.2 11.2 10 4.2Z" /><path d="M19 1.4Q19.9 4.1 22.6 5Q19.9 5.9 19 8.6Q18.1 5.9 15.4 5Q18.1 4.1 19 1.4Z" /></svg>
export const Chip = ({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick?: () => void }) => <button className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { tick(); onClick?.() }}>{children}</button>
export const Switch = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button role="switch" aria-checked={on} aria-label={label} className={`sw ${on ? 'on' : ''}`} onClick={() => { tick(); set(!on) }} />
export function Seg<T extends string>({ v, set, opts }: { v: T; set: (v: T) => void; opts: [T, string][] }) {
  const id = useId()
  return <div className="seg" role="tablist">{opts.map(([k, name]) => <button key={k} role="tab" aria-selected={v === k} className={v === k ? 'on' : ''} onClick={() => { tick(); set(k) }}>{v === k && <motion.i layoutId={id} transition={spring} />}<span>{name}</span></button>)}</div>
}
export const Opt = ({ on, onClick, title, sub, icon, right }: { on?: boolean; onClick: () => void; title: string; sub?: string; icon?: ReactNode; right?: ReactNode }) => <button className={`opt ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => { tap(); onClick() }}>{icon}<span className="grow"><h3>{title}</h3>{sub && <span className="dim sm">{sub}</span>}</span>{right}</button>
/** Plus and minus, or tap the number and type it. */
export function Step({ v, set, min, max, by = 1, f = String, label, typed = true }: { v: number; set: (n: number) => void; min: number; max: number; by?: number; f?: (n: number) => string; label: string; typed?: boolean }) {
  const [text, setText] = useState<string | null>(null)
  const done = () => { const n = parseFloat((text ?? '').replace(',', '.')); setText(null); if (Number.isFinite(n)) set(Math.min(max, Math.max(min, by % 1 ? Math.round(n * 100) / 100 : Math.round(n)))) }
  const go = (d: number) => { const n = Math.min(max, Math.max(min, Math.round((v + d) * 100) / 100)); if (n !== v) { tick(); set(n) } }
  return <div className="row"><Icon label={`Less ${label}`} onClick={() => go(-by)}><Minus size={20} /></Icon>{text !== null ? <input className="num grow type" style={{ fontSize: 21 }} autoFocus inputMode="decimal" aria-label={`Type ${label}`} placeholder={String(v)} value={text} onChange={e => setText(e.target.value.replace(/[^\d.,]/g, ''))} onBlur={done} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} /> : typed ? <button className="num grow center" style={{ fontSize: 21, minWidth: 74, minHeight: 44, textAlign: 'center' }} aria-label={`${label}, ${f(v)}, tap to type`} onClick={() => setText('')}>{f(v)}</button> : <span className="num grow center" style={{ fontSize: 21, minWidth: 74 }}>{f(v)}</span>}<Icon label={`More ${label}`} onClick={() => go(by)}><Plus size={20} /></Icon></div>
}
export const Bar = ({ v, c }: { v: number; c?: string }) => <div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, v * 100))}%`, background: c }} /></div>

/** While open, the Android back button closes this instead of leaving the screen. */
export function useBackCloses(open: boolean, close: () => void) {
  const shut = useRef(close)
  shut.current = close
  useEffect(() => {
    if (!open) return
    const f = () => shut.current()
    useNav.setState(s => ({ closers: [...s.closers, f] }))
    return () => useNav.setState(s => ({ closers: s.closers.filter(x => x !== f) }))
  }, [open])
}
export function Sheet({ open, close, children, c = 'gym', title }: { open: boolean; close: () => void; children: ReactNode; c?: string; title?: string }) {
  const drag = useDragControls()
  useBackCloses(open, close)
  return createPortal(<AnimatePresence>{open && <>
    <motion.div key="s" className="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
    <motion.div key="b" role="dialog" aria-modal="true" aria-label={title} className="sheet" style={col(c)} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ ...spring, damping: 36 }} drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }} onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) close() }}>
      <div className="grab" onPointerDown={e => drag.start(e)} />
      <div className="body">{title && <h2 style={{ fontSize: 24 }}>{title}</h2>}{children}</div>
    </motion.div></>}</AnimatePresence>, document.getElementById('root')!)
}
export const Screen = ({ c, title, hero, children, right }: { c: string; title: string; hero?: ReactNode; children: ReactNode; right?: ReactNode }) => (
  <div style={col(c)}>
    <div className="flood"><div className="row between" style={{ marginBottom: 14 }}><Icon label="Back" onClick={back}><ChevronLeft /></Icon><h2>{title}</h2>{right ?? <span style={{ width: 44 }} />}</div>{hero}</div>
    <div className="in">{children}</div>
  </div>
)
export const Card = ({ children, style, title, right }: { children: ReactNode; style?: CSSProperties; title?: string; right?: ReactNode }) => <section className="card col" style={style}>{title && <div className="row between"><h2>{title}</h2>{right}</div>}{children}</section>

/** Moving water surface. level 0 to 1. */
/** The water sloshes when it appears or changes, then lies still so the screen can rest. */
export function Wave({ level, color }: { level: number; color: string }) {
  const d = 'M0 12 Q 25 0 50 12 T 100 12 T 150 12 T 200 12 T 250 12 T 300 12 T 350 12 T 400 12 V 30 H 0Z'
  return <motion.div className="wave" style={{ color }} initial={{ y: '0%' }} animate={{ y: `${-Math.min(1, Math.max(0, level)) * 77}%` }} transition={{ type: 'spring', stiffness: 60, damping: 11 }}>
    {[0, 1].map(i => <svg key={`${i} ${level}`} viewBox="0 0 400 24" preserveAspectRatio="none" fill="currentColor" aria-hidden><path d={d} /></svg>)}<b />
  </motion.div>
}

/** Horizontal ruler you flick. Uses native scrolling so it feels right under a thumb. */
export function Ruler({ v, set, min, max, by = 1, every = 10 }: { v: number; set: (n: number) => void; min: number; max: number; by?: number; every?: number }) {
  const box = useRef<HTMLDivElement>(null), last = useRef(v), n = Math.round((max - min) / by), W = 12
  useLayoutEffect(() => { box.current!.scrollLeft = (v - min) / by * W }, []) // eslint-disable-line
  return <div className="ruler"><i /><div className="scroll" ref={box} tabIndex={0} role="slider" aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); box.current!.scrollLeft += d * W } }} onScroll={e => {
    const x = Math.round((min + Math.round(e.currentTarget.scrollLeft / W) * by) * 10) / 10
    if (x !== last.current && x >= min && x <= max) { last.current = x; tick(); set(x) }
  }}><span className="pad" />{Array.from({ length: n + 1 }, (_, i) => <span key={i} className={`t ${i % every === 0 ? 'l' : i % (every / 2) === 0 ? 'm' : ''}`}>{i % every === 0 && <span>{Math.round((min + i * by) * 10) / 10}</span>}</span>)}<span className="pad" /></div></div>
}

export interface BarDatum { k: string; label: string; v: number; tip: string }
/** One series. Tap or hover a bar to read it. */
export function Bars({ data, goal, c, h = 130, f = nf, pick }: { data: BarDatum[]; goal?: number; c: string; h?: number; f?: (n: number) => string; pick?: string }) {
  const [on, setOn] = useState<string | null>(null)
  const top = Math.max(goal ?? 0, ...data.map(d => d.v), 1) * 1.08, sel = data.find(d => d.k === (on ?? pick)) ?? data.at(-1)!
  return <div><div className="row between" style={{ marginBottom: 10 }}><b>{sel.tip}</b>{goal ? <span className="dim xs">Line: goal {f(goal)}</span> : null}</div>
    <div style={{ position: 'relative', height: h, display: 'flex', gap: data.length > 12 ? 2 : 7 }}>
      {goal ? <span style={{ position: 'absolute', left: 0, right: 0, bottom: `${goal / top * 100}%`, borderTop: '2px solid var(--dim)', opacity: .7, zIndex: 1, pointerEvents: 'none' }} /> : null}
      {data.map(d => <button key={d.k} aria-label={d.tip} onPointerEnter={() => setOn(d.k)} onClick={() => { tick(); setOn(d.k) }} style={{ flex: 1, height: '100%', display: 'flex', alignItems: 'flex-end' }}>
        <motion.span initial={{ height: 0 }} animate={{ height: `${Math.max(d.v ? 3 : 1.5, d.v / top * 100)}%` }} transition={{ type: 'spring', stiffness: 160, damping: 20 }} style={{ width: '100%', borderRadius: data.length > 12 ? '4px 4px 0 0' : '8px 8px 0 0', background: d.v ? bright(c) : 'var(--card2)', opacity: d.k === sel.k ? 1 : 0.5 }} /></button>)}
    </div>
    <div style={{ display: 'flex', gap: data.length > 12 ? 2 : 7, marginTop: 6 }}>{data.map(d => <span key={d.k} className="xs dim" style={{ flex: 1, textAlign: 'center', overflow: 'visible', whiteSpace: 'nowrap', width: 0 }}>{d.label}</span>)}</div></div>
}
export interface Pt { x: number; y: number; tip: string }
/** One line with optional faint dots (raw readings). Drag across it to read values. */
export function Line({ pts, dots, c, h = 150, f = kg }: { pts: Pt[]; dots?: { x: number; y: number }[]; c: string; h?: number; f?: (n: number) => string }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(320), [on, setOn] = useState<number | null>(null)
  useEffect(() => { const ro = new ResizeObserver(e => setW(e[0].contentRect.width)); ro.observe(box.current!); return () => ro.disconnect() }, [])
  const ys = [...pts, ...dots ?? []].map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), pad = Math.max((hi - lo) * .18, .5), x0 = pts[0].x, x1 = pts.at(-1)!.x || 1
  const X = (x: number) => 8 + (x1 === x0 ? .5 : (x - x0) / (x1 - x0)) * (w - 52), Y = (y: number) => 10 + (1 - (y - lo + pad) / (hi - lo + pad * 2)) * (h - 20)
  const i = Math.min(on ?? pts.length - 1, pts.length - 1), s = pts[i]
  const move = (e: React.PointerEvent) => { const m = e.clientX - box.current!.getBoundingClientRect().left; let b = 0; pts.forEach((p, j) => { if (Math.abs(X(p.x) - m) < Math.abs(X(pts[b].x) - m)) b = j }); if (b !== on) { tick(); setOn(b) } }
  return <div><b>{s.tip}</b><div ref={box} style={{ touchAction: 'pan-y', marginTop: 6 }} onPointerDown={move} onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') move(e) }} onPointerLeave={() => setOn(null)}>
    <svg width={w} height={h} role="img" aria-label={`Chart, latest ${pts.at(-1)!.tip}`}>
      {[lo, hi].filter((v, j, a) => a.indexOf(v) === j).map(v => <g key={v}><line x1={0} x2={w - 40} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={w} y={Y(v) + 4} textAnchor="end" fill="var(--dim)" fontSize={13} fontWeight={600}>{f(v)}</text></g>)}
      {dots?.map((d, j) => <circle key={j} cx={X(d.x)} cy={Y(d.y)} r={3} fill="var(--dim)" opacity={.55} />)}
      <motion.path initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: .9 }} d={pts.map((p, j) => `${j ? 'L' : 'M'}${X(p.x)} ${Y(p.y)}`).join('')} fill="none" stroke={bright(c)} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {on !== null && <line x1={X(s.x)} x2={X(s.x)} y1={0} y2={h} stroke="var(--dim)" />}
      <circle cx={X(s.x)} cy={Y(s.y)} r={7} fill={bright(c)} stroke="var(--card)" strokeWidth={3} />
    </svg></div></div>
}
export function Ring({ v: exact, size = 58, w = 7, c, children, track = 'var(--card2)', clock }: { v: number; size?: number; w?: number; c: string; children?: ReactNode; track?: string; clock?: boolean }) {
  // Whole percents only, and no easing for a ring that moves every second.
  const r = (size - w) / 2, v = clock || exact >= 1 ? exact : Math.floor(exact * 100) / 100
  return <span style={{ width: size, height: size, display: 'grid', placeItems: 'center', position: 'relative' }}><svg width={size} height={size} style={{ position: 'absolute', transform: 'rotate(-90deg)' }} aria-hidden><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={w} />{v > 0.005 && <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.min(1, v) }} transition={clock ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 16 }} />}</svg><span style={{ position: 'relative' }}>{children}</span></span>
}
export function Confetti({ fire }: { fire: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!fire || !c || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const g = c.getContext('2d')!, W = c.width = c.offsetWidth, H = c.height = c.offsetHeight, cs = ['#d93f5c', '#b9e55c', '#4fb4ff', '#b1a4ff', '#ffc93c', '#ff8fb8']
    const ps = Array.from({ length: 110 }, (_, i) => ({ x: W / 2 + (Math.random() - .5) * 80, y: H * .42, vx: (Math.random() - .5) * 13, vy: -Math.random() * 14 - 5, r: Math.random() * 6, s: 6 + Math.random() * 8, c: cs[i % 6] }))
    let id = 0, n = 0
    const f = () => { g.clearRect(0, 0, W, H); for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += .42; p.vx *= .985; p.r += .14; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); g.restore() } if (n++ < 170) id = requestAnimationFrame(f); else g.clearRect(0, 0, W, H) }
    f(); return () => cancelAnimationFrame(id)
  }, [fire])
  return <canvas ref={ref} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 70 }} />
}
/** Redraws once a second, right when the seconds counted from `anchor` change. Stops while the app is in the background. */
export function useSecond(on = true, anchor = 0) {
  const [, f] = useState(0)
  useEffect(() => {
    if (!on) return
    let t: ReturnType<typeof setTimeout> | undefined
    const wait = () => { clearTimeout(t); if (!document.hidden) t = setTimeout(show, 1005 - ((Date.now() - anchor) % 1000 + 1000) % 1000) }
    const show = () => { f(x => x + 1); wait() }
    wait(); document.addEventListener('visibilitychange', show)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', show) }
  }, [on, anchor])
}
