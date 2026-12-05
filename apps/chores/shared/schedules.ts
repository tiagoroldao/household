import { addDays, dayOfMonth, daysBetween, formatDay, isoWeekday, laterDay } from './days.js'

/**
 * When a chore is due (GLOSSARY.md: Schedule). The rules are here, pure,
 * so the server and the pages agree; services store the next due day
 * they compute.
 */

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
}

export const SCHEDULE_KINDS = ['once', 'interval', 'weekly', 'monthly'] as const
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number]
export const SCHEDULE_KIND_LABELS: Record<ScheduleKind, string> = {
  once: 'Once',
  interval: 'Every few days',
  weekly: 'On weekdays',
  monthly: 'Monthly',
}

export type Schedule =
  /** Due on one day; done once completed */
  | { kind: 'once'; day: string }
  /** Every N days, counted from when it was last done */
  | { kind: 'interval'; days: number }
  /** On the given weekdays */
  | { kind: 'weekly'; weekdays: Weekday[] }
  /** On a day of the month, the month's last day when it is shorter */
  | { kind: 'monthly'; dayOfMonth: number }

/** The same schedule with its weekdays in order and once each */
export function normalizeSchedule(schedule: Schedule): Schedule {
  if (schedule.kind !== 'weekly') return schedule
  return { kind: 'weekly', weekdays: WEEKDAYS.filter((w) => schedule.weekdays.includes(w)) }
}

/**
 * The first day the schedule falls on strictly after `after`. For an
 * interval, `after` is the day it was last done. Null for a once chore:
 * it doesn't come back.
 */
export function nextDue(schedule: Schedule, after: string): string | null {
  switch (schedule.kind) {
    case 'once':
      return null
    case 'interval':
      return addDays(after, schedule.days)
    case 'weekly': {
      if (!schedule.weekdays.length) return null
      for (let i = 1; i <= 7; i++) {
        const day = addDays(after, i)
        if (schedule.weekdays.includes(WEEKDAYS[isoWeekday(day) - 1])) return day
      }
      return null
    }
    case 'monthly': {
      const [year, month] = after.split('-').map(Number)
      const thisMonth = dayOfMonth(year, month, schedule.dayOfMonth)
      if (thisMonth > after) return thisMonth
      return month === 12
        ? dayOfMonth(year + 1, 1, schedule.dayOfMonth)
        : dayOfMonth(year, month + 1, schedule.dayOfMonth)
    }
  }
}

/** When a new chore (or one whose schedule changed) is first due */
export function firstDue(schedule: Schedule, today: string): string | null {
  if (schedule.kind === 'once') return schedule.day
  if (schedule.kind === 'interval') return today
  return nextDue(schedule, addDays(today, -1))
}

/**
 * The next due day once the chore was done on `day`. Done early, a
 * weekly or monthly chore counts for the day it was due, so it moves to
 * the occurrence after both.
 */
export function dueAfterCompletion(
  schedule: Schedule,
  { due, day }: { due: string | null; day: string }
): string | null {
  if (schedule.kind === 'interval') return addDays(day, schedule.days)
  return nextDue(schedule, due ? laterDay(due, day) : day)
}

/**
 * The next due day when this occurrence is skipped: the occurrence after
 * the current due day, or after today when it is overdue. Null for a
 * once chore (move its day, or archive it).
 */
export function dueAfterSkip(
  schedule: Schedule,
  { due, today }: { due: string | null; today: string }
): string | null {
  return nextDue(schedule, due ? laterDay(due, today) : today)
}

function ordinal(n: number) {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`
}

function joinAnd(parts: string[]) {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

/** In words: "once, on 12 Dec 2026", "every 3 days", "Mon and Thu", "monthly on the 1st" */
export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case 'once':
      return `once, on ${formatDay(schedule.day)}`
    case 'interval':
      return schedule.days === 1 ? 'every day' : `every ${schedule.days} days`
    case 'weekly': {
      const days = normalizeSchedule(schedule) as { weekdays: Weekday[] }
      if (days.weekdays.length === 7) return 'every day'
      if (days.weekdays.length === 1) return `every ${WEEKDAY_LABELS[days.weekdays[0]]}`
      return joinAnd(days.weekdays.map((w) => WEEKDAY_LABELS[w]))
    }
    case 'monthly':
      return schedule.dayOfMonth > 28
        ? `monthly on the ${ordinal(schedule.dayOfMonth)} (or the last day)`
        : `monthly on the ${ordinal(schedule.dayOfMonth)}`
  }
}

export const DUE_STATUSES = ['overdue', 'today', 'upcoming', 'done'] as const
export type DueStatus = (typeof DUE_STATUSES)[number]

/** Where a next due day stands from today; `done` when there is none (a completed once chore) */
export function dueStatus(due: string | null, today: string): DueStatus {
  if (!due) return 'done'
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  return 'upcoming'
}

/** "today", "tomorrow", "in 3 days", "yesterday", "4 days overdue", "done" */
export function describeDue(due: string | null, today: string): string {
  if (!due) return 'done'
  const days = daysBetween(today, due)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days < 0) return `${-days} days overdue`
  if (days < 7) return `in ${days} days`
  return formatDay(due)
}
