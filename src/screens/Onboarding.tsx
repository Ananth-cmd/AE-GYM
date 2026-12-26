import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Bell, Briefcase, Dumbbell, Flame, Footprints, HardHat, Moon, PersonStanding, Repeat, TrendingDown, TrendingUp, Check } from 'lucide-react'
import { Btn, Chip, Confetti, Opt, Roll, Ruler, Seg, Step, Switch, col, nf, useBackCloses } from '../ui/kit'
import { BodyMap } from '../ui/BodyMap'
import { useNav } from '../ui/nav'
import { bmi, targets, type Goal } from '../lib/science'
import { bodyOf, importAll, readBackup, setProfile, start, syncPhone, useApp, type Profile } from '../lib/store'
import { cheer, isNative, native } from '../lib/native'
import { MUSCLE_NAME, SETUPS, type Joint, type Muscle, type Setup } from '../train/exercises'
import { buildPlan, weeklyVolume } from '../train/planner'
import { planInput } from '../lib/store'

export const PRIORITY: Muscle[] = ['chest', 'side_delt', 'lats', 'upper_back', 'biceps', 'triceps', 'quads', 'glutes', 'hamstrings', 'calves', 'abs']
export const JOINTS: [Joint, string][] = [['shoulder', 'Shoulder'], ['elbow', 'Elbow'], ['low_back', 'Lower back'], ['knee', 'Knee']]
export const GOALS: { k: Goal; name: string; sub: string; icon: ReactNode }[] = [
  { k: 'lose', name: 'Lose weight', sub: 'Drop fat, keep the muscle you have', icon: <TrendingDown /> },
  { k: 'recomp', name: 'Swap fat for muscle', sub: 'Same weight, different shape', icon: <Repeat /> },
  { k: 'gain', name: 'Gain weight', sub: 'Build size and strength', icon: <TrendingUp /> }
]
const YEAR = new Date().getFullYear()
const first: Profile = { name: '', sex: 'male', birthYear: YEAR - 24, heightCm: 172, startKg: 70, goal: 'recomp', pace: 'steady', experience: 'intermediate', job: 'desk', days: 6, minutes: 75, setup: 'gym', avoid: [], priority: [], likes: [], stepGoal: 8000, hot: false, bed: '23:30', wake: '07:00', createdAt: Date.now() }
const COLORS = ['gym', 'steps', 'water', 'sleep', 'food', 'food', 'gym', 'gym', 'cardio', 'sleep']

export function Onboarding() {
  const [i, setI] = useState(0), [dir, setDir] = useState(1), [p, setP] = useState(first), [stage, setStage] = useState<'ask' | 'build' | 'done'>('ask')
  const up = (x: Partial<Profile>) => setP(o => ({ ...o, ...x }))
  const move = (d: number) => { setDir(d); setI(x => x + d) }
  const [backup, setBackup] = useState(''), [err, setErr] = useState(''), file = useRef<HTMLInputElement>(null)
  useBackCloses(!!backup || (stage === 'ask' && i > 0), () => backup ? setBackup('') : move(-1))
  const pickBackup = async (f?: File) => { if (!f) return; try { const t = await f.text(); readBackup(t); setErr(''); setBackup(t) } catch (e) { setErr((e as Error).message) } }
  const index = bmi(p.startKg, p.heightCm), age = YEAR - p.birthYear
  const flip = <T,>(a: T[], x: T, max = 9) => a.includes(x) ? a.filter(y => y !== x) : [...a, x].slice(-max)
  const steps: { q: string; sub?: string; ok?: boolean; ui: ReactNode }[] = [
    { q: 'First, what should I call you?', ok: !!p.name.trim(), ui: <><input className="field" style={{ fontSize: 30, minHeight: 76, fontWeight: 800 }} placeholder="Your name" value={p.name} autoComplete="given-name" maxLength={24} onChange={e => up({ name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && p.name.trim()) move(1) }} aria-label="Your name" /><input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { pickBackup(e.target.files?.[0]); e.target.value = '' }} /><div className="row"><Chip onClick={() => file.current?.click()}>I have a backup</Chip></div>{err && <p style={{ color: 'var(--steps)' }}>{err}</p>}</> },
    { q: `Hey ${p.name.trim()}, how tall are you?`, ui: <div className="col" style={{ gap: 20 }}><div className="row" style={{ justifyContent: 'center', alignItems: 'flex-end', gap: 26, height: 250 }}><motion.div animate={{ height: 110 + (p.heightCm - 130) * 1.35 }} transition={{ type: 'spring', stiffness: 200, damping: 16 }} style={{ display: 'flex', alignItems: 'flex-end' }}><BodyMap side="front" fill={() => 'var(--hi)'} h={110 + (p.heightCm - 130) * 1.35} /></motion.div><div style={{ paddingBottom: 60 }}><span className="xl" style={{ fontSize: 64 }}>{p.heightCm}</span><b> cm</b><div className="dim b">{Math.floor(p.heightCm / 2.54 / 12)} ft {Math.round(p.heightCm / 2.54 % 12)} in</div></div></div><Ruler v={p.heightCm} set={heightCm => up({ heightCm })} min={130} max={215} /></div> },
    { q: 'And your weight right now?', sub: 'Just a starting point. It is a number for the maths, nothing more.', ui: <div className="col center" style={{ gap: 26 }}><div><span className="xl" style={{ fontSize: 82 }}>{p.startKg.toFixed(1)}</span><b> kg</b></div><div style={{ width: '100%' }}><Ruler v={p.startKg} set={startKg => up({ startKg })} min={35} max={200} by={0.5} /></div></div> },
    { q: 'Two things the formula needs', sub: 'Your body burns energy at a rate set by size, age and sex.', ui: <div className="col" style={{ gap: 22 }}><Seg v={p.sex} set={sex => up({ sex })} opts={[['male', 'Male'], ['female', 'Female']]} /><div className="card"><h3 style={{ marginBottom: 12 }}>Age</h3><Step label="age" v={age} set={a => up({ birthYear: YEAR - a })} min={13} max={90} /></div>{age < 18 && <p className="dim sm">Under 18, the app skips calorie cuts and focuses on training well and eating enough. Check with a parent or doctor before starting.</p>}</div> },
    { q: 'What are we working towards?', ui: <div className="col">{GOALS.map(g => <Opt key={g.k} on={p.goal === g.k} onClick={() => up({ goal: g.k })} title={g.name} sub={g.sub} icon={g.icon} />)}{p.goal === 'lose' && index < 18.5 && <p className="dim sm">Your weight is already on the low side for your height. I would pick "Swap fat for muscle", it will change how you look and feel far more.</p>}</div> },
    { q: p.goal === 'recomp' ? 'How active is your day?' : 'How fast, and how active?', ui: <div className="col" style={{ gap: 18 }}>{p.goal !== 'recomp' && <div className="col"><Seg v={p.pace} set={pace => up({ pace })} opts={[['gentle', 'Gentle'], ['steady', 'Steady'], ['fast', 'Fast']]} /><p className="dim sm">About {(p.startKg * (p.goal === 'lose' ? { gentle: .0035, steady: .005, fast: .0075 } : { gentle: .0015, steady: .0025, fast: .004 })[p.pace]).toFixed(2)} kg a week. Steady keeps the most muscle.</p></div>}<div className="col"><Opt on={p.job === 'desk'} onClick={() => up({ job: 'desk' })} title="Mostly sitting" sub="Desk job, studying" icon={<Briefcase />} /><Opt on={p.job === 'feet'} onClick={() => up({ job: 'feet' })} title="On my feet" sub="Retail, teaching, nursing" icon={<PersonStanding />} /><Opt on={p.job === 'physical'} onClick={() => up({ job: 'physical' })} title="Physical work" sub="Lifting and carrying most of the day" icon={<HardHat />} /></div></div> },
    { q: 'How much lifting have you done?', ui: <div className="col"><Opt on={p.experience === 'beginner'} onClick={() => up({ experience: 'beginner', days: Math.min(p.days, 4) })} title="New or coming back" sub="Less than a year of steady training" /><Opt on={p.experience === 'intermediate'} onClick={() => up({ experience: 'intermediate' })} title="Been at it a while" sub="One to three years, knows the big lifts" /><Opt on={p.experience === 'advanced'} onClick={() => up({ experience: 'advanced' })} title="Experienced" sub="Over three years, progress is slow now" /><h3 style={{ marginTop: 8 }}>Where do you train?</h3><div className="grid2">{(Object.keys(SETUPS) as Setup[]).map(k => <Opt key={k} on={p.setup === k} onClick={() => up({ setup: k })} title={SETUPS[k].name} />)}</div></div> },
    { q: 'Your training week', ui: <div className="col" style={{ gap: 18 }}><div className="card col"><div className="row between"><h3>Days a week</h3><span className="dim sm">{{ 2: 'Full body', 3: 'Full body', 4: 'Upper / Lower', 5: 'PPL + Upper Lower', 6: 'Push Pull Legs' }[p.days]}</span></div><div className="row" style={{ gap: 7 }}>{[2, 3, 4, 5, 6].map(d => <button key={d} className={`icon grow ${p.days === d ? 'on' : ''}`} style={{ height: 54, fontSize: 20, fontWeight: 800 }} aria-label={`${d} days`} aria-pressed={p.days === d} onClick={() => up({ days: d })}>{d}</button>)}</div>{p.experience === 'beginner' && p.days > 4 && <p className="dim sm">3 or 4 days is plenty for a beginner, and easier to recover from.</p>}</div><div className="card col"><h3>Time per session</h3><Step label="minutes" v={p.minutes} set={minutes => up({ minutes })} min={45} max={105} by={15} f={n => `${n} min`} /></div></div> },
    { q: 'Anything to focus on or avoid?', sub: 'Both optional.', ui: <div className="col" style={{ gap: 16 }}><div className="row" style={{ justifyContent: 'center', gap: 18 }}>{(['front', 'back'] as const).map(s => <BodyMap key={s} side={s} h={210} fill={m => p.priority.includes(m) ? 'var(--hi)' : undefined} onPick={m => PRIORITY.includes(m) && up({ priority: flip(p.priority, m, 2) })} />)}</div><h3>Grow these most (up to 2)</h3><div className="row wrap" style={{ gap: 7 }}>{PRIORITY.map(m => <Chip key={m} on={p.priority.includes(m)} onClick={() => up({ priority: flip(p.priority, m, 2) })}>{MUSCLE_NAME[m]}</Chip>)}</div><h3>Joints that hurt</h3><div className="row wrap" style={{ gap: 7 }}>{JOINTS.map(([k, n]) => <Chip key={k} on={p.avoid.includes(k)} onClick={() => up({ avoid: flip(p.avoid, k) })}>{n}</Chip>)}</div></div> },
    { q: 'Last one: your normal day', sub: 'Used to space out water and spot your sleep.', ui: <div className="col"><div className="grid2">{(['bed', 'wake'] as const).map(k => <label key={k} className="card col" style={{ gap: 8 }}><h3>{k === 'bed' ? 'Bedtime' : 'Wake up'}</h3><input className="field" type="time" value={p[k]} onChange={e => e.target.value && up({ [k]: e.target.value })} /></label>)}</div><div className="card col"><h3>Daily steps goal</h3><Step label="steps" v={p.stepGoal} set={stepGoal => up({ stepGoal })} min={4000} max={16000} by={500} f={nf} /></div><div className="card row between"><div><h3>Hot, humid place</h3><span className="dim sm">Adds 500 ml of water a day</span></div><Switch label="Hot climate" on={p.hot} set={hot => up({ hot })} /></div></div> }
  ]
  if (stage === 'build') return <Building p={p} done={() => setStage('done')} />
  if (stage === 'done') return <Reveal p={p} />
  if (backup) return <Permissions first={async () => { useNav.setState({ tab: 'today', stack: [] }); await importAll(backup) }} />
  const s = steps[i], final = i === steps.length - 1
  return <div className="page" style={{ ...col(COLORS[i]), paddingBottom: 'calc(var(--bottom) + 18px)' }}>
    <div className="row" style={{ minHeight: 44 }}>{i > 0 && <button className="icon" aria-label="Back" onClick={() => move(-1)}><ArrowLeft /></button>}<div className="grow"><div className="bar"><i style={{ width: `${(i + 1) / steps.length * 100}%` }} /></div></div></div>
    <AnimatePresence mode="wait" custom={dir}><motion.div key={i} className="col" style={{ gap: 20, paddingTop: 8 }} initial={{ x: dir * 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: dir * -50, opacity: 0 }} transition={{ duration: 0.18 }}><div className="col" style={{ gap: 6 }}>{i === 0 && <img src="./oxblood.svg" width={84} height={84} alt="Oxblood" style={{ marginBottom: 12 }} />}<h1>{s.q}</h1>{s.sub && <p className="dim">{s.sub}</p>}</div>{s.ui}</motion.div></AnimatePresence>
    <div style={{ marginTop: 'auto', paddingTop: 14, position: 'sticky', bottom: 0 }}><Btn full disabled={s.ok === false} onClick={() => final ? setStage('build') : move(1)}>{final ? 'Build my plan' : 'Next'}<ArrowRight size={20} /></Btn></div>
  </div>
}

function Building({ p, done }: { p: Profile; done: () => void }) {
  const lines = ['Working out what your body burns', 'Setting protein, carbs and fat', 'Picking exercises for your setup', 'Balancing weekly sets per muscle', 'Spacing out your water'], [n, setN] = useState(0)
  useEffect(() => { const t = setInterval(() => setN(x => x + 1), 520); return () => clearInterval(t) }, [])
  useEffect(() => { if (n > lines.length) { cheer(); done() } }, [n]) // eslint-disable-line
  const order: Muscle[] = ['quads', 'abs', 'chest', 'side_delt', 'biceps', 'front_delt', 'forearms', 'calves', 'upper_back']
  return <div className="page" style={{ ...col('gym'), justifyContent: 'center', alignItems: 'center', gap: 28 }}><BodyMap side="front" h={330} fill={m => order.indexOf(m) < n * 2 ? 'var(--hi)' : undefined} /><div className="col" style={{ minHeight: 170 }}>{lines.map((l, i) => <motion.div key={l} className="row" animate={{ opacity: i <= n ? 1 : 0.25 }}><span className={`icon ${i < n ? 'on' : ''}`} style={{ width: 26, height: 26, borderRadius: 9 }}>{i < n && <Check size={16} strokeWidth={3} />}</span><b>{l}</b></motion.div>)}</div><span className="dim sm">For {p.name.trim()}</span></div>
}

function Reveal({ p }: { p: Profile }) {
  const t = useMemo(() => targets(bodyOf(p, p.startKg)), [p]), plan = useMemo(() => buildPlan(planInput(p)), [p]), v = useMemo(() => weeklyVolume(plan.sessions), [plan]), top = Math.max(...Object.values(v))
  const [page, setPage] = useState(0)
  if (page === 1) return <Permissions first={() => { useNav.setState({ tab: 'today', stack: [] }); start({ ...p, name: p.name.trim(), createdAt: Date.now() }) }} />
  return <div className="page" style={{ ...col('food'), paddingBottom: 'calc(var(--bottom) + 18px)' }}><Confetti fire={1} />
    <h1>{p.name.trim()}, this is your plan</h1>
    <section className="tile" style={col('food')}><span className="lbl"><Flame size={18} />Every day</span><div className="xl" style={{ fontSize: 66, margin: '10px 0 2px' }}><Roll v={t.kcal} /></div><b>calories</b><div className="grid3" style={{ marginTop: 16 }}>{([['Protein', t.protein], ['Carbs', t.carbs], ['Fat', t.fat]] as const).map(([n, x]) => <div key={n}><div className="num" style={{ fontSize: 25 }}>{x} g</div><span className="sm b">{n}</span></div>)}</div></section>
    <section className="tile row between" style={col('gym')}><div><span className="lbl"><Dumbbell size={18} />{p.days} days a week</span><h1 style={{ margin: '10px 0 6px', fontSize: 27 }}>{plan.split}</h1><span className="sub">{Object.values(v).reduce((a, b) => a + b, 0) > 0 && `${plan.sessions.reduce((a, s) => a + s.slots.reduce((x, y) => x + y.sets, 0), 0)} hard sets, balanced across your body`}</span></div><BodyMap side="front" h={170} skin="rgb(var(--tone) / .16)" idle="rgb(var(--tone) / .2)" fill={m => v[m] ? `rgb(var(--tone) / ${.3 + .7 * v[m] / top})` : undefined} /></section>
    <div className="grid2"><section className="tile" style={col('water')}><span className="lbl">Water</span><div className="num" style={{ fontSize: 32, marginTop: 10 }}>{(t.waterMl / 1000).toFixed(1)} L</div><span className="sub">More on gym days</span></section><section className="tile" style={col('steps')}><span className="lbl">Steps</span><div className="num" style={{ fontSize: 32, marginTop: 10 }}>{nf(p.stepGoal)}</div><span className="sub">Every day</span></section></div>
    {t.notes.map(n => <p key={n} className="card sm">{n}</p>)}
    <p className="dim sm">You burn roughly {nf(Math.round(t.tdee / 10) * 10)} kcal a day. That is the average for your size, and bodies differ. After about two weeks of logging food and weight, the app starts correcting it from your real results. It is general guidance, not medical advice.</p>
    <Btn full onClick={() => setPage(1)}>Looks good<ArrowRight size={20} /></Btn>
  </div>
}

export function PermissionList() {
  const perms = useApp(s => s.perms)
  const rows: { k: keyof typeof perms; name: string; sub: string; icon: ReactNode; c: string; ask: () => Promise<unknown> }[] = [
    { k: 'activity', name: 'Count my steps', sub: 'Allow physical activity', icon: <Footprints />, c: 'steps', ask: native.askActivity },
    { k: 'usage', name: 'Spot my sleep', sub: 'Find Oxblood in the list, switch it on', icon: <Moon />, c: 'sleep', ask: native.openUsage },
    { k: 'notifications', name: 'Remind me to drink', sub: 'Also shows the rest timer', icon: <Bell />, c: 'water', ask: native.askNotifications },
    { k: 'battery', name: 'Keep reminders on time', sub: 'Only needed if they come late', icon: <Flame />, c: 'cardio', ask: native.openBattery }
  ]
  return <div className="col">{rows.map(r => <div key={r.k} style={col(r.c)}><Opt on={perms[r.k]} title={r.name} sub={perms[r.k] ? 'On' : r.sub} icon={r.icon} right={perms[r.k] ? <Check strokeWidth={3} /> : <span className="chip" style={{ minHeight: 34 }}>Allow</span>} onClick={async () => { if (!perms[r.k]) { await r.ask().catch(() => {}); await syncPhone(); useApp.setState({ perms: await native.perms() }) } }} /></div>)}
    <p className="dim sm">Sleep uses only the times your screen turned on and off. The app ignores which apps you use.{isNative ? '' : ' These switches only work in the Android app.'}</p></div>
}
function Permissions({ first }: { first: () => void | Promise<void> }) {
  return <div className="page" style={{ ...col('sleep'), paddingBottom: 'calc(var(--bottom) + 18px)' }}><h1>Let your phone do the tracking</h1><p className="dim">Each one is optional, and you can change it later in You.</p><PermissionList /><div style={{ marginTop: 'auto' }}><Btn full onClick={async () => { await first(); setProfile({}); syncPhone() }}>Start<ArrowRight size={20} /></Btn></div></div>
}
