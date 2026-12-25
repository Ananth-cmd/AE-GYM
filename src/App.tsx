import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { App as Cap } from '@capacitor/app'
import { SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { Dumbbell, House, MessageCircle, User, Utensils } from 'lucide-react'
import { pushReminders } from './lib/push'
import { flush, syncPhone, useApp, type SessionLog } from './lib/store'
import { isNative, native, setQuiet } from './lib/native'
import { resumeRest } from './lib/workout'
import { goBack, openLink, openTab, useNav, type Screen, type Tab } from './ui/nav'
import { col, spring } from './ui/kit'
import { Onboarding } from './screens/Onboarding'
import { Today } from './screens/Today'
import { Sleep, Steps, Water } from './screens/Trackers'
import { Gym } from './screens/Gym'
import { Summary, Workout } from './screens/Workout'
import { CardioRun } from './screens/Cardio'
import { AddFood, Food } from './screens/Food'
import { Coach } from './screens/Coach'
import { EditProfile, Science, You } from './screens/You'
import { Body } from './screens/Body'
import { EditDay } from './screens/EditDay'
import { DayReportScreen, MonthReportScreen, Reports } from './screens/Reports'

const TABS: [Tab, string, typeof House, string][] = [['today', 'Today', House, 'steps'], ['gym', 'Gym', Dumbbell, 'gym'], ['food', 'Food', Utensils, 'food'], ['coach', 'Coach', MessageCircle, 'sleep'], ['you', 'You', User, 'cardio']]
function render(s: Screen) {
  switch (s.name) {
    case 'steps': return <Steps />
    case 'sleep': return <Sleep />
    case 'water': return <Water />
    case 'workout': return <Workout />
    case 'summary': return <Summary log={s.p!.log as SessionLog} />
    case 'cardioRun': return <CardioRun />
    case 'addFood': return <AddFood key={String(s.p!.mode)} mode={s.p!.mode as 'photo'} day={s.p!.day as string | undefined} />
    case 'science': return <Science />
    case 'editProfile': return <EditProfile />
    case 'body': return <Body />
    case 'editDay': return <EditDay id={String(s.p?.id)} />
    case 'day': return <DayReportScreen key={s.p!.id as string} id={s.p!.id as string} />
    case 'month': return <MonthReportScreen key={s.p!.id as string} id={s.p!.id as string} />
    case 'reports': return <Reports />
    default: return null
  }
}
/** Dark clock and battery icons over a coloured header, light ones everywhere else. */
let bars: SystemBarsStyle | null = null
function paintBars() {
  if (!isNative) return
  const flood = [...document.querySelectorAll('.screen')].at(-1)?.querySelector('.flood'), inset = flood ? parseFloat(getComputedStyle(flood).paddingTop) - 12 : 0
  const style = flood && inset > 0 && flood.getBoundingClientRect().bottom > inset ? SystemBarsStyle.Light : SystemBarsStyle.Dark
  if (style !== bars) { bars = style; SystemBars.setStyle({ style, bar: SystemBarType.StatusBar }).catch(() => { bars = null }) }
}
/** Was the app opened by tapping a report? */
const follow = () => { if (useApp.getState().profile) native.opened().then(x => openLink(x.to)).catch(() => {}) }
native.addListener('open', follow)
export function App() {
  const ready = useApp(s => s.ready), has = useApp(s => !!s.profile), quiet = useApp(s => s.settings.quiet), bad = useApp(s => s.saveError), { tab, stack, toast } = useNav()
  useEffect(() => { setQuiet(quiet) }, [quiet])
  useEffect(() => {
    if (!ready) return
    syncPhone(); follow()
    // Steps arrive by themselves. The clock moves every minute, the rest is read again every five, and nothing runs while hidden.
    let t: ReturnType<typeof setInterval> | undefined, n = 0
    const run = () => { clearInterval(t); if (!document.hidden) t = setInterval(() => { if (++n % 5) useApp.setState({ now: Date.now() }); else syncPhone() }, 60_000) }
    run()
    let r: ReturnType<typeof setTimeout>
    const un = useApp.subscribe((s, o) => { if (s.days !== o.days || s.profile !== o.profile || s.settings !== o.settings || s.sessions !== o.sessions || s.now !== o.now) { clearTimeout(r); r = setTimeout(pushReminders, 600) } })
    const vis = () => { run(); if (document.hidden) { flush(); pushReminders() } else { syncPhone(); resumeRest(); follow() } }
    document.addEventListener('visibilitychange', vis)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') goBack() }
    addEventListener('keydown', key)
    const b = isNative ? Cap.addListener('backButton', () => { if (!goBack()) Cap.minimizeApp() }) : null
    return () => { clearInterval(t); clearTimeout(r); un(); document.removeEventListener('visibilitychange', vis); removeEventListener('keydown', key); b?.then(x => x.remove()) }
  }, [ready])
  useEffect(() => { const t = setTimeout(paintBars, 320); return () => clearTimeout(t) }, [ready, stack])
  // Once a page has slid in, whatever lies behind it is not drawn at all.
  const top = stack.at(-1)?.id, [settled, setSettled] = useState<number>(), under = top !== undefined && settled === top ? 'hidden' : 'visible'
  useEffect(() => { if (top === undefined) return; const t = setTimeout(() => setSettled(top), 700); return () => clearTimeout(t) }, [top])
  if (!ready) return null
  if (!has) return <Onboarding />
  return <>
    <AnimatePresence mode="popLayout" initial={false}><motion.main key={tab} style={{ position: 'absolute', inset: 0, visibility: under }} initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: .16 }}>{tab === 'today' ? <Today /> : tab === 'gym' ? <Gym /> : tab === 'food' ? <Food /> : tab === 'coach' ? <Coach /> : <You />}</motion.main></AnimatePresence>
    <nav className="nav" aria-label="Main" style={{ visibility: under }}>{TABS.map(([k, n, I, c]) => <button key={k} className={tab === k ? 'on' : ''} style={col(c)} aria-current={tab === k ? 'page' : undefined} onClick={() => openTab(k)}>{tab === k && <motion.i layoutId="nav" transition={spring} />}<I size={22} strokeWidth={2.4} /><span>{n}</span></button>)}</nav>
    <AnimatePresence>{stack.map(s => <motion.div key={s.id} className="screen" style={{ visibility: s.id === top ? 'visible' : under }} onScroll={paintBars} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ ...spring, damping: 38 }}>{render(s)}</motion.div>)}</AnimatePresence>
    <AnimatePresence>{(toast || bad) && <motion.div key={toast?.id ?? 'bad'} role="status" className="toast" initial={{ y: -90 }} animate={{ y: 0 }} exit={{ y: -120 }} transition={spring}>{toast?.text ?? 'Could not save. Is your phone storage full?'}</motion.div>}</AnimatePresence>
  </>
}
