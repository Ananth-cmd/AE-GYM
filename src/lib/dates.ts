export const DAY = 86_400_000
const p = (n: number) => String(n).padStart(2, '0')
/** Local calendar day, never UTC. */
export const dayKey = (d: Date | number = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}` }
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const addDays = (k: string, n: number) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d) }
export const lastDays = (n: number, end = dayKey()) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1))
export const diffDays = (a: string, b: string) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / DAY)
/** "HH:MM" on the given day as a timestamp. */
export const at = (k: string, hhmm: string) => { const d = fromKey(k); const [h, m] = hhmm.split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime() }
export const hhmm = (t: number) => { const d = new Date(t); return `${p(d.getHours())}:${p(d.getMinutes())}` }
export const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
export const dur = (ms: number) => { const m = Math.round(ms / 60000); return `${Math.floor(m / 60)}h ${p(m % 60)}m` }
export const mmss = (s: number) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); return h ? `${h}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}` }
export const weekday = (k: string, style: 'short' | 'long' | 'narrow' = 'short') => fromKey(k).toLocaleDateString([], { weekday: style })
export const nice = (k: string) => k === dayKey() ? 'Today' : k === addDays(dayKey(), -1) ? 'Yesterday' : fromKey(k).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })
