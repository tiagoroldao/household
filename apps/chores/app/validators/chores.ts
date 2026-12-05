import vine from '@vinejs/vine'
import type { FieldContext } from '@vinejs/vine/types'
import { isDay } from '#shared/days'
import { SCHEDULE_KINDS, WEEKDAYS, type Schedule, type Weekday } from '#shared/schedules'

/** A real calendar day, YYYY-MM-DD */
const realDay = vine.createRule((value: unknown, _: undefined, field: FieldContext) => {
  if (typeof value === 'string' && !isDay(value)) field.report('Pick a day', 'day', field)
})
const day = () => vine.string().trim().use(realDay())

/**
 * The chore form: its schedule picker sends the kind and the fields of
 * that kind (scheduleFromForm turns them into a Schedule).
 */
export const choreValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(200),
  notes: vine.string().trim().maxLength(2000).nullable().optional(),
  assignee: vine.string().trim().nullable().optional(),
  scheduleKind: vine.enum(SCHEDULE_KINDS),
  onceDay: day().optional().requiredWhen('scheduleKind', '=', 'once'),
  intervalDays: vine
    .number()
    .withoutDecimals()
    .range([1, 365])
    .optional()
    .requiredWhen('scheduleKind', '=', 'interval'),
  weekdays: vine
    .array(vine.enum(WEEKDAYS))
    .minLength(1)
    .optional()
    .requiredWhen('scheduleKind', '=', 'weekly'),
  dayOfMonth: vine
    .number()
    .withoutDecimals()
    .range([1, 31])
    .optional()
    .requiredWhen('scheduleKind', '=', 'monthly'),
  /** When it is next due, if not the schedule's next day */
  nextDue: day().nullable().optional(),
})

export function scheduleFromForm(input: {
  scheduleKind: Schedule['kind']
  onceDay?: string
  intervalDays?: number
  weekdays?: Weekday[]
  dayOfMonth?: number
}): Schedule {
  switch (input.scheduleKind) {
    case 'once':
      return { kind: 'once', day: input.onceDay! }
    case 'interval':
      return { kind: 'interval', days: input.intervalDays! }
    case 'weekly':
      return { kind: 'weekly', weekdays: input.weekdays! }
    case 'monthly':
      return { kind: 'monthly', dayOfMonth: input.dayOfMonth! }
  }
}

export const completionValidator = vine.create({
  personId: vine.string().trim().minLength(1),
  day: day().nullable().optional(),
  note: vine.string().trim().maxLength(500).nullable().optional(),
})

export const archiveValidator = vine.create({
  archived: vine.boolean(),
})
