import { useEffect, useRef, useState } from 'react'
import { Pause, Play, ShieldAlert, Turtle } from 'lucide-react'
import type { Exercise } from '../train/exercises'
import { Seg } from '../ui/kit'
import { beat, timeAt } from './beat'
import { arrowOf, GUIDES, spotOf } from './cues'
import { distance, frameOf, MOVES, reachOf } from './moves'
import { Stage, type Prim } from './scene'
import type { V } from './rig'

type Side = 'free' | 'best' | 'front' | 'side' | 'back' | 'top'
const FPS = 30, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** The way the end of the bar travels, drawn as a thin line. */
function trail(id: string): Prim[] {
  const m = MOVES[id], pts: V[] = []; if (m.still) return []
  for (let i = 0; i <= 14; i++) { const bar = frameOf(m, i / 14).props.find(p => p.k === 'rod' && p.m === 'steel' && p.r > .013 && Math.abs(p.a[0] - p.b[0]) > 1.4); if (!bar || bar.k !== 'rod') return []; pts.push(bar.a[0] > bar.b[0] ? bar.a : bar.b) }
  if (Math.hypot(pts[0][1] - pts[14][1], pts[0][2] - pts[14][2]) < .1) return []
  return pts.slice(1).map((b, i) => ({ k: 'rod' as const, a: pts[i], b, r: .0055, m: 'path' as const }))
}

/** 3D figure that shows one exercise. It only draws while something moves: after three reps the picture stands still and costs nothing. */
class Player {
  stage: Stage; canvas = document.createElement('canvas'); playing = false; slow = false; cue: number | null = null; moved = 0
  private move; private guide; private path: Prim[]; private view; private sec = 0; private t = 0; private az: number; private tilt: number; private zoom = 1; private goal: { t: number; az: number; tilt: number; from: [number, number, number]; at: number } | null = null
  private last = 0; private timer = 0; private raf = 0; private gone = false; private seen = true; private ready = false; private w = 1; private h = 1
  constructor(private box: HTMLElement, id: string, private e: Exercise, private dots: (HTMLElement | null)[], private tell: (s: { part?: 'down' | 'up'; playing: boolean }) => void) {
    this.move = MOVES[id]; this.guide = GUIDES[id]; this.path = trail(id); this.view = reachOf(this.move); this.az = this.move.az; this.tilt = this.move.tilt ?? 8
    this.stage = new Stage(this.canvas); box.prepend(this.canvas)
  }
  async start() {
    await this.stage.ready(); if (this.gone) return
    this.stage.muscles(this.e.primary, this.e.secondary); this.ready = true; this.size(); this.canvas.style.opacity = '1'
    if (!still() && !this.move.still) this.timer = window.setTimeout(() => { if (this.cue === null && !this.goal) this.play() }, 500)
  }
  size() { const r = this.box.getBoundingClientRect(); this.w = this.box.clientWidth || r.width; this.h = this.box.clientHeight || r.height; this.stage.resize(this.w, this.h); this.draw() }
  /** Keeps its state but stops drawing, for example while the screen is off. */
  show(on: boolean) { this.seen = on; if (on) this.next() }
  play() { if (this.move.still) return; this.cue = null; this.goal = null; this.stage.arrow(); this.sec = this.t > .02 && this.t < .98 ? timeAt(this.t, this.guide.down) * (this.slow ? 2 : 1) : 0; this.playing = true; this.last = 0; this.tell({ playing: true }); this.next() }
  pause() { this.playing = false; this.tell({ playing: false }); this.draw() }
  setSlow(on: boolean) { if (on !== this.slow) this.sec *= on ? 2 : .5; this.slow = on }
  turn(az: number, tilt = this.tilt, t = this.t) { const d = ((az - this.az) % 360 + 540) % 360 - 180; this.goal = { t, az: this.az + d, tilt, from: [this.t, this.az, this.tilt], at: 0 }; this.last = 0; this.next() }
  look(s: Exclude<Side, 'free'>) { this.zoom = 1; const [az, tilt] = { best: [this.move.az, this.move.tilt ?? 8], front: [0, 8], side: [90, 6], back: [180, 10], top: [20, 62] }[s]; this.turn(az, tilt) }
  focus(i: number) { const c = this.guide.cues[i]; this.playing = false; this.cue = i; this.stage.arrow(); this.tell({ playing: false }); this.turn(c.az ?? this.move.az, c.tilt ?? this.move.tilt ?? 8, c.t) }
  drag(dx: number) { this.moved += Math.abs(dx); this.goal = null; this.az -= dx * .55; this.next() }
  pinch(k: number) { this.moved += 20; this.zoom = Math.max(.45, Math.min(1.35, this.zoom / k)); this.next() }
  private next() { if (this.gone || !this.ready || !this.seen || this.raf) return; this.raf = requestAnimationFrame(now => { this.raf = 0; this.step(now) }) }
  private step(now: number) {
    if (this.gone || !this.seen) return
    const dt = this.last ? Math.min(.1, (now - this.last) / 1000) : 0; this.last = now
    if (this.goal) { const g = this.goal; g.at = Math.min(1, g.at + dt / .55); const k = 1 - (1 - g.at) ** 3; if (!this.playing) this.t = g.from[0] + (g.t - g.from[0]) * k; this.az = g.from[1] + (g.az - g.from[1]) * k; this.tilt = g.from[2] + (g.tilt - g.from[2]) * k; if (g.at >= 1) this.goal = null }
    if (this.playing) { this.sec += dt; const b = beat(this.slow ? this.sec / 2 : this.sec, this.guide.down); this.t = b.t; if (b.done) { this.playing = false; this.tell({ playing: false }) } else this.tell({ playing: true, part: b.part }) }
    this.draw()
    if (this.playing || this.goal) { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.next(), 1000 / FPS - 9) } else this.last = 0
  }
  private draw() {
    if (!this.ready || this.gone) return
    const { s, props } = frameOf(this.move, this.t), v = this.view, c = this.cue === null || this.goal ? null : this.guide.cues[this.cue]
    this.stage.show(s, [...props, ...this.path]); this.stage.look(v.mid, this.az, this.tilt, distance(v.points, v.mid, this.az, this.tilt, this.w / this.h) * this.zoom); this.stage.arrow(c ? spotOf(c, s) : undefined, c ? arrowOf(c, s) : undefined); this.stage.draw()
    this.guide.cues.forEach((q, i) => { const el = this.dots[i]; if (!el) return; const [x, y] = this.stage.on(spotOf(q, s)); el.style.transform = `translate(${(x * this.w).toFixed(1)}px, ${(y * this.h).toFixed(1)}px)` })
  }
  end() { this.gone = true; clearTimeout(this.timer); cancelAnimationFrame(this.raf); this.stage.dispose(); this.canvas.remove() }
}

export default function Viewer({ e, fail }: { e: Exercise; fail: () => void }) {
  const box = useRef<HTMLDivElement>(null), dots = useRef<(HTMLElement | null)[]>([]), p = useRef<Player | null>(null), [play, setPlay] = useState(false), [part, setPart] = useState<'down' | 'up'>('down'), [cue, setCue] = useState<number | null>(null), [slow, setSlow] = useState(false), [side, setSide] = useState<Side>('best')
  const g = GUIDES[e.id], hold = !!MOVES[e.id].still
  useEffect(() => {
    let x: Player | null = null; const el = box.current!
    setCue(null); setSide('best'); setSlow(false); setPlay(false)
    try { x = p.current = new Player(el, e.id, e, dots.current, s => { setPlay(s.playing); if (s.part) setPart(s.part) }); x.start().catch(fail) } catch { fail(); return }
    x.canvas.addEventListener('webglcontextlost', fail)
    const eye = new IntersectionObserver(l => x!.show(l.at(-1)!.isIntersecting && !document.hidden), { threshold: .15 }), size = new ResizeObserver(() => x!.size()), hid = () => x!.show(!document.hidden)
    eye.observe(el); size.observe(el); document.addEventListener('visibilitychange', hid)
    // One finger turns the figure, two fingers zoom. Moving up and down still scrolls the page.
    const at = new Map<number, [number, number]>(), apart = () => { const [a, b] = [...at.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
    const down = (v: PointerEvent) => { if ((v.target as HTMLElement).closest('.icon')) return; if (!at.size) x!.moved = 0; at.set(v.pointerId, [v.clientX, v.clientY]) }, up = (v: PointerEvent) => { at.delete(v.pointerId) }
    const move = (v: PointerEvent) => { const o = at.get(v.pointerId); if (!o) return; const was = at.size === 2 ? apart() : 0; at.set(v.pointerId, [v.clientX, v.clientY]); if (at.size === 2) x!.pinch(apart() / Math.max(20, was)); else { if (Math.abs(v.clientX - o[0]) > 0) x!.drag(v.clientX - o[0]); setSide('free') } }
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    return () => { x!.canvas.removeEventListener('webglcontextlost', fail); x!.end(); p.current = null; eye.disconnect(); size.disconnect(); document.removeEventListener('visibilitychange', hid); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.removeEventListener('pointerdown', down) }
  }, [e.id]) // eslint-disable-line
  const tapCue = (i: number) => { if (cue === i) { setCue(null); p.current?.play(); if (hold) p.current?.look('best') } else { setCue(i); setSide('free'); p.current?.focus(i) } }
  const say = cue !== null ? e.cues[cue] : hold ? `${g.lift} and keep breathing` : !play ? 'Tap play, or drag to turn' : part === 'up' ? `${g.lift}, breathe out` : `${g.down ? 'Lower slowly' : 'Slowly back'}, breathe in`
  return <><div className="stage" ref={box} role="img" aria-label={`3D figure showing ${e.name}`}>
    {[0, 1, 2].map(i => <button key={i} ref={x => { dots.current[i] = x }} className={`dot3 ${cue === i ? 'on' : cue !== null ? 'off' : ''}`} aria-label={`Tip ${i + 1}: ${e.cues[i]}`} onClick={() => { if ((p.current?.moved ?? 0) < 8) tapCue(i) }}><i>{i + 1}</i></button>)}
    <b className="say">{say}</b>
    {!hold && <><button className="icon play" aria-label={play ? 'Pause' : 'Play'} onClick={() => { setCue(null); if (play) p.current?.pause(); else p.current?.play() }}>{play ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}</button>
      <button className={`icon slow ${slow ? 'on' : ''}`} aria-pressed={slow} aria-label="Slow motion" onClick={() => { p.current?.setSlow(!slow); setSlow(!slow) }}><Turtle size={22} /></button></>}
  </div>
    <Seg v={side} set={v => { setSide(v); setCue(null); p.current && (p.current.cue = null); if (v !== 'free') p.current?.look(v) }} opts={[['best', 'Best'], ['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['top', 'Top']]} />
    <div className="col" style={{ gap: 8 }}>{e.cues.map((c, i) => <button key={c} className={`tip ${cue === i ? 'on' : ''}`} aria-pressed={cue === i} onClick={() => tapCue(i)}><i>{i + 1}</i><span>{c}</span></button>)}</div>
    <div className="safe"><ShieldAlert size={21} /><p className="sm">{g.safe}</p></div></>
}
