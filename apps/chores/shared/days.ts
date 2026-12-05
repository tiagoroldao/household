/**
 * Calendar days as `YYYY-MM-DD` strings, with no time and no time zone:
 * a chore is due on a day, not at an instant. Pure, used by pages too.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/

function toDate(day: string) {
  return new Date(`${day}T00:00:00Z`)
}

function fromDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

/** A real calendar day in `YYYY-MM-DD` form (not 2026-02-30) */
export function isDay(value: string) {
  return DAY.test(value) && fromDate(toDate(value)) === value
}

export function addDays(day: string, days: number) {
  const date = toDate(day)
  date.setUTCDate(date.getUTCDate() + days)
  return fromDate(date)
}

/** `to` minus `from`, in days */
export function daysBetween(from: string, to: string) {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000)
}

/** 1 for Monday … 7 for Sunday (ISO 8601) */
export function isoWeekday(day: string) {
  const weekday = toDate(day).getUTCDay()
  return weekday === 0 ? 7 : weekday
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** The given day of a month, moved back to the month's last day when it has fewer */
export function dayOfMonth(year: number, month: number, day: number) {
  const clamped = Math.min(day, daysInMonth(year, month))
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`
}

export function laterDay(a: string, b: string) {
  return a > b ? a : b
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "12 Dec 2026" */
export function formatDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  return `${date} ${MONTHS[month - 1]} ${year}`
}
