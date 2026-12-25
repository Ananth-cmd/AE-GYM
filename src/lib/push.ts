import { dayKey, lastDays } from './dates'
import { native, type ReminderConfig } from './native'
import { dayNote, lastOf, monthNote, monthOf } from './reports'
import { day, drunk, useApp, waterGoal } from './store'

let pushed = ''
/** Hands the phone all it needs to remind you, and to show the report at 23:59, while the app is closed. */
export function pushReminders() {
  const s = useApp.getState()
  if (!s.profile) { pushed = ''; return }
  const d = day(s), sip = d.water.at(-1), today = dayKey(s.now), note = s.settings.report ? dayNote(s, today) : null, end = lastOf(monthOf(today))
  // The month only matters in its last three days, the phone shows it on the very last one.
  const month = note && lastDays(3, end).includes(today) ? monthNote(s, monthOf(today)) : null
  const r: ReminderConfig = {
    name: s.profile.name, day: today, targetMl: waterGoal(s), cupMl: s.settings.cupMl, loggedMl: drunk(d), lastSipAt: sip?.t ?? 0, bed: s.profile.bed, wake: s.profile.wake, water: s.settings.remindWater, morning: s.settings.remindMorning,
    report: s.settings.report, steps: d.steps, stepsFixed: d.fix ?? 0, reportTitle: note?.title ?? '', reportText: note?.text ?? '', monthDay: month ? end : '', monthTitle: month?.title ?? '', monthText: month?.text ?? ''
  }
  const { steps: _, ...rest } = r, json = JSON.stringify(rest)
  if (json === pushed) return
  pushed = json
  native.setReminders(r).catch(() => { pushed = '' })
}
