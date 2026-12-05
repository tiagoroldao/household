import {
  addDays,
  addMonths,
  dayOfMonth,
  daysBetween,
  formatDay,
  isoWeekday,
  laterDay,
  monthsBetween,
} from './days.js'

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

export const SCHEDULE_KINDS = ['once', 'every', 'weekly', 'monthly'] as const
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number]
export const SCHEDULE_KIND_LABELS: Record<ScheduleKind, string> = {
  once: 'Once',
  every: 'Every…',
  weekly: 'On weekdays',
  monthly: 'Monthly',
}

export const EVERY_UNITS = ['days', 'weeks', 'months'] as const
export type EveryUnit = (typeof EVERY_UNITS)[number]
export const EVERY_UNIT_LABELS: Record<EveryUnit, string> = {
  days: 'days',
  weeks: 'weeks',
  months: 'months',
}

/** The most an "every" count may be, per unit (a year or two) */
export const EVERY_MAX: Record<EveryUnit, number> = { days: 365, weeks: 104, months: 24 }

/** The most days of notice a chore may give */
export const MAX_NOTICE_DAYS = 365

export type EverySchedule = {
  kind: 'every'
  count: number
  unit: EveryUnit
  /**
   * true: counted from when it was last done (the clock restarts each
   * time). false: on a fixed rhythm from `anchor`, which doesn't drift.
   */
  fromLastDone: boolean
  /** YYYY-MM-DD, the first due day of a fixed rhythm; set by the service when missing */
  anchor?: string
}

export type Schedule =
  /** Due on one day; done once completed */
  | { kind: 'once'; day: string }
  /** Every N days, weeks or months: on a fixed rhythm, or counted from when it was last done */
  | EverySchedule
  /** On the given weekdays */
  | { kind: 'weekly'; weekdays: Weekday[] }
  /** On a day of the month, the month's last day when it is shorter */
  | { kind: 'monthly'; dayOfMonth: number }

/** True for an "every" schedule counted from when it was last done */
export function countsFromLastDone(schedule: Schedule): schedule is EverySchedule {
  return schedule.kind === 'every' && schedule.fromLastDone
}

/**
 * The same schedule in its stored form: weekdays in order and once each;
 * an "every" schedule with an anchor only on a fixed rhythm (`anchor`
 * fills a missing one).
 */
export function normalizeSchedule(schedule: Schedule, anchor?: string): Schedule {
  if (schedule.kind === 'weekly') {
    return { kind: 'weekly', weekdays: WEEKDAYS.filter((w) => schedule.weekdays.includes(w)) }
  }
  if (schedule.kind === 'every') {
    const { count, unit, fromLastDone } = schedule
    if (fromLastDone) return { kind: 'every', count, unit, fromLastDone }
    const start = schedule.anchor ?? anchor
    return start
      ? { kind: 'every', count, unit, fromLastDone, anchor: start }
      : { kind: 'every', count, unit, fromLastDone }
  }
  return schedule
}

/** `day` moved by `times` periods of an "every" schedule (negative: back) */
export function addPeriods(
  schedule: Pick<EverySchedule, 'count' | 'unit'>,
  day: string,
  times = 1
) {
  switch (schedule.unit) {
    case 'days':
      return addDays(day, schedule.count * times)
    case 'weeks':
      return addDays(day, schedule.count * 7 * times)
    case 'months':
      return addMonths(day, schedule.count * times)
  }
}

/** The first occurrence of a fixed rhythm strictly after `after`; the anchor is the first one */
function nextOnRhythm(schedule: EverySchedule, anchor: string, after: string) {
  if (after < anchor) return anchor
  if (schedule.unit === 'months') {
    // Each occurrence counts from the anchor, so a 31st stays a 31st after February
    let k = Math.floor(monthsBetween(anchor, after) / schedule.count) - 1
    while (addPeriods(schedule, anchor, k) > after) k--
    while (addPeriods(schedule, anchor, k) <= after) k++
    return addPeriods(schedule, anchor, k)
  }
  const period = schedule.count * (schedule.unit === 'weeks' ? 7 : 1)
  const k = Math.floor(daysBetween(anchor, after) / period) + 1
  return addDays(anchor, k * period)
}

/**
 * The first day the schedule falls on strictly after `after`. Counted
 * from when it was last done, `after` is that day. Null for a once chore:
 * it doesn't come back.
 */
export function nextDue(schedule: Schedule, after: string): string | null {
  switch (schedule.kind) {
    case 'once':
      return null
    case 'every':
      if (schedule.fromLastDone || !schedule.anchor) return addPeriods(schedule, after)
      return nextOnRhythm(schedule, schedule.anchor, after)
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

/**
 * When a new chore (or one whose schedule changed) is first due: a once
 * chore on its day; counted from when it was last done, one period after
 * `lastDone`, or today when it isn't known; otherwise the first occurrence
 * from today on.
 */
export function firstDue(schedule: Schedule, today: string, lastDone?: string | null) {
  if (schedule.kind === 'once') return schedule.day
  if (countsFromLastDone(schedule)) return lastDone ? addPeriods(schedule, lastDone) : today
  return nextDue(schedule, addDays(today, -1))
}

/**
 * The next due day once the chore was done on `day`. Counted from when it
 * was last done: one period after that day. Otherwise, done early, it
 * counts for the day it was due, so it moves to the occurrence after both.
 */
export function dueAfterCompletion(
  schedule: Schedule,
  { due, day }: { due: string | null; day: string }
): string | null {
  if (countsFromLastDone(schedule)) return addPeriods(schedule, day)
  return nextDue(schedule, due ? laterDay(due, day) : day)
}

/**
 * The next due day when this occurrence is skipped: the occurrence after
 * the current due day, or after today when it is overdue. Counted from
 * when it was last done, skipping means "checked, not needed yet": the
 * period restarts from today. Null for a once chore (move its day, or
 * archive it).
 */
export function dueAfterSkip(
  schedule: Schedule,
  { due, today }: { due: string | null; today: string }
): string | null {
  if (countsFromLastDone(schedule)) return addPeriods(schedule, today)
  return nextDue(schedule, due ? laterDay(due, today) : today)
}

/** What skipping is called for this schedule */
export function skipLabel(schedule: Schedule) {
  return countsFromLastDone(schedule) ? 'Not needed yet' : 'Skip'
}

/**
 * The days of notice offered when "Before" is picked: the last fifth of
 * the period of an "every" schedule (rounded up, at least 1), else 1.
 */
export function defaultNoticeDays(schedule: Schedule) {
  if (schedule.kind !== 'every') return 1
  const length = daysBetween(addPeriods(schedule, '2037-01-01', -1), '2037-01-01')
  return Math.max(1, Math.ceil(length / 5))
}

function ordinal(n: number) {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`
}

function joinAnd(parts: string[]) {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

/** "1 day", "3 weeks" */
function quantity(count: number, unit: string) {
  return `${count} ${count === 1 ? unit.replace(/s$/, '') : unit}`
}

/**
 * In words: "once, on 12 Dec 2026", "every 3 days", "every 2 weeks after
 * it was last done", "Mon and Thu", "monthly on the 1st"
 */
export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case 'once':
      return `once, on ${formatDay(schedule.day)}`
    case 'every': {
      const every =
        schedule.count === 1
          ? `every ${schedule.unit.replace(/s$/, '')}`
          : `every ${quantity(schedule.count, schedule.unit)}`
      return schedule.fromLastDone ? `${every} after it was last done` : every
    }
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

/** "on the due day", "3 days before" */
export function describeNotice(noticeDays: number) {
  return noticeDays ? `${quantity(noticeDays, 'days')} before` : 'on the due day'
}

/**
 * Where a next due day stands from today. `soon`: it needs attention, due
 * within the chore's days of notice (never with 0). `done` when there is
 * no due day (a completed once chore).
 */
export const DUE_STATUSES = ['overdue', 'today', 'soon', 'upcoming', 'done'] as const
export type DueStatus = (typeof DUE_STATUSES)[number]

export function dueStatus(due: string | null, today: string, noticeDays = 0): DueStatus {
  if (!due) return 'done'
  if (due < today) return 'overdue'
  if (due === today) return 'today'
  return daysBetween(today, due) <= noticeDays ? 'soon' : 'upcoming'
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

/**
 * The period running to the due day of a chore counted from when it was
 * last done: it started one period before (on the day it was last done,
 * or checked). How far into it today is, and how long it is, in days.
 */
export type DueWindow = { start: string; due: string; elapsed: number; length: number }

export function dueWindow(schedule: Schedule, due: string | null, today: string) {
  if (!countsFromLastDone(schedule) || !due) return null
  const start = addPeriods(schedule, due, -1)
  const length = daysBetween(start, due)
  return { start, due, elapsed: daysBetween(start, today), length } satisfies DueWindow
}

/**
 * "done 9 days ago · 5 days left", "never done · due today", "done
 * yesterday · 3 days overdue"
 */
export function describeWindow(lastDone: string | null, due: string, today: string) {
  const ago = lastDone ? daysBetween(lastDone, today) : null
  const done =
    ago === null
      ? 'never done'
      : ago === 0
        ? 'done today'
        : ago === 1
          ? 'done yesterday'
          : `done ${ago} days ago`
  const left = daysBetween(today, due)
  const remaining =
    left === 0
      ? 'due today'
      : left > 0
        ? `${quantity(left, 'days')} left`
        : `${quantity(-left, 'days')} overdue`
  return `${done} · ${remaining}`
}
