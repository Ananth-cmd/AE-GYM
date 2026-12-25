import { Capacitor, registerPlugin } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import type { ScreenEvent } from './sleep'

export interface Perms { activity: boolean; usage: boolean; notifications: boolean; battery: boolean }
export interface ReminderConfig {
  name: string; day: string; targetMl: number; cupMl: number; loggedMl: number; lastSipAt: number
  bed: string; wake: string; water: boolean; morning: boolean
  /** The 23:59 report, written ahead of time. The phone fills in %steps% and %water%. */
  report: boolean; steps: number; stepsFixed: number; reportTitle: string; reportText: string; monthDay: string; monthTitle: string; monthText: string
}
interface AePlugin {
  perms(): Promise<Perms>
  askActivity(): Promise<Perms>
  askNotifications(): Promise<Perms>
  openUsage(): Promise<void>
  openBattery(): Promise<void>
  steps(o: { start: number; known: number }): Promise<{ days: { day: string; steps: number }[]; hours: number[]; source: 'chip' | 'log' | 'none' }>
  /** Every step while the app is open. */
  addListener(name: 'steps', f: (x: { day: string; steps: number }) => void): Promise<unknown>
  /** A report notification was tapped. */
  addListener(name: 'open', f: () => void): Promise<unknown>
  /** What the tapped notification points to, once. Like "day:2026-01-31" or "month:2026-01". */
  opened(): Promise<{ to: string }>
  screenEvents(o: { start: number; end: number }): Promise<{ events: ScreenEvent[] }>
  setReminders(o: ReminderConfig): Promise<void>
  drainSips(): Promise<{ sips: { t: number; ml: number }[] }>
  startRest(o: { seconds: number; title: string; next: string }): Promise<void>
  stopRest(): Promise<void>
  /** The screen dims when nobody touches it. offAfter: seconds without a touch until it may go off, 0 for never. */
  keepAwake(o: { on: boolean; offAfter?: number }): Promise<void>
  save(o: { key: string; json: string }): Promise<void>
  load(): Promise<{ docs: Record<string, string> }>
  wipe(): Promise<void>
  setSecret(o: { key: string; value: string }): Promise<void>
  getSecret(o: { key: string }): Promise<{ value: string | null }>
  exportFile(o: { name: string; json: string }): Promise<{ saved: boolean }>
}
export const isNative = Capacitor.isNativePlatform()
export const demo = !isNative && new URLSearchParams(location.search).has('demo')
const NS = demo ? 'aedemo:' : 'ae:'

const web: AePlugin = {
  perms: async () => ({ activity: false, usage: false, notifications: false, battery: false }),
  askActivity: async () => web.perms(), askNotifications: async () => web.perms(),
  openUsage: async () => {}, openBattery: async () => {},
  steps: async () => ({ days: [], hours: [], source: 'none' }), addListener: async () => {}, screenEvents: async () => ({ events: [] }),
  setReminders: async () => {}, opened: async () => ({ to: '' }), drainSips: async () => ({ sips: [] }), startRest: async () => {}, stopRest: async () => {}, keepAwake: async () => {},
  save: async ({ key, json }) => { try { localStorage.setItem(NS + key, json) } catch { /* storage full or blocked in the browser preview */ } },
  load: async () => ({ docs: Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith(NS)).map(k => [k.slice(NS.length), localStorage.getItem(k)!])) }),
  wipe: async () => { Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => localStorage.removeItem(k)) },
  // The browser preview only keeps a key for the current tab.
  setSecret: async ({ key, value }) => { sessionStorage.setItem(NS + key, value) },
  getSecret: async ({ key }) => ({ value: sessionStorage.getItem(NS + key) }),
  exportFile: async ({ name, json }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; a.click(); return { saved: true } }
}
export const native: AePlugin = isNative ? registerPlugin<AePlugin>('AE') : web

let quiet = false
export const setQuiet = (q: boolean) => { quiet = q }
const buzz = (f: () => Promise<void>) => { if (!quiet && isNative) f().catch(() => {}) }
export const tick = () => buzz(() => Haptics.selectionChanged())
export const tap = () => buzz(() => Haptics.impact({ style: ImpactStyle.Light }))
export const thud = () => buzz(() => Haptics.impact({ style: ImpactStyle.Heavy }))
export const cheer = () => buzz(() => Haptics.notification({ type: NotificationType.Success }))

let audio: AudioContext | undefined
/** Short rising chime. Used when a rest or interval ends. */
export function chime(notes = [660, 880]) {
  if (quiet) return
  try {
    audio ??= new AudioContext()
    notes.forEach((f, i) => {
      const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + i * 0.13
      o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
      o.connect(g).connect(audio!.destination); o.start(t); o.stop(t + 0.3)
    })
  } catch { /* no audio output */ }
}
