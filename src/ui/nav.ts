import { create } from 'zustand'
import { tick } from '../lib/native'
export type Tab = 'today' | 'gym' | 'food' | 'coach' | 'you'
export type ScreenName = 'steps' | 'sleep' | 'water' | 'workout' | 'summary' | 'cardioRun' | 'science' | 'plan' | 'editProfile' | 'addFood' | 'body' | 'editDay' | 'day' | 'month' | 'reports'
export interface Screen { name: ScreenName; id: number; p?: Record<string, unknown> }
interface Nav { tab: Tab; stack: Screen[]; toast: { text: string; id: number } | null; gymTab: 'train' | 'cardio' | 'progress'; closers: (() => void)[]; preview: string | null }
export const useNav = create<Nav>(() => ({ tab: 'today', stack: [], toast: null, gymTab: 'train', closers: [], preview: null }))
/** Jump from Home straight to today's session sheet. */
export const previewSession = (id: string) => { useNav.setState({ preview: id }); openTab('gym', 'train') }
/** From a tapped notification. Anything that does not look like a report is ignored. */
export function openLink(to: string) {
  const m = /^(day|month):(\d{4}-\d{2}(?:-\d{2})?)$/.exec(to)
  if (m && m[2].length === (m[1] === 'day' ? 10 : 7)) useNav.setState({ tab: 'today', stack: [{ name: m[1] as ScreenName, p: { id: m[2] }, id: ++n }] })
}
let n = 0
export const go = (name: ScreenName, p?: Record<string, unknown>) => { tick(); useNav.setState(s => ({ stack: [...s.stack.filter(x => x.name !== name), { name, p, id: ++n }] })) }
export const back = () => useNav.setState(s => ({ stack: s.stack.slice(0, -1) }))
export const swapTo = (name: ScreenName, p?: Record<string, unknown>) => useNav.setState(s => ({ stack: [...s.stack.slice(0, -1), { name, p, id: ++n }] }))
export const openTab = (tab: Tab, gymTab?: Nav['gymTab']) => { tick(); useNav.setState(s => ({ tab, stack: [], gymTab: gymTab ?? s.gymTab })) }
let t: ReturnType<typeof setTimeout>
export const toast = (text: string) => { clearTimeout(t); useNav.setState({ toast: { text, id: ++n } }); t = setTimeout(() => useNav.setState({ toast: null }), 3200) }
/** Android back button: close the top sheet, then the top screen, then go home. Returns false when there is nothing left. */
export function goBack() {
  const s = useNav.getState()
  if (s.closers.length) { s.closers[s.closers.length - 1](); return true }
  if (s.stack.length) { back(); return true }
  if (s.tab !== 'today') { openTab('today'); return true }
  return false
}
