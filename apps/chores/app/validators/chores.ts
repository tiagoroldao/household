import vine from '@vinejs/vine'
import type { FieldContext } from '@vinejs/vine/types'
import { isDay } from '#shared/days'
import {
  EVERY_MAX,
  EVERY_UNITS,
  MAX_NOTICE_DAYS,
  SCHEDULE_KINDS,
  WEEKDAYS,
  type EveryUnit,
  type Schedule,
  type Weekday,
} from '#shared/schedules'
import { parseTags, tagsProblem } from '#shared/tags'
import { MAX_CATEGORY_NAME } from '#services/categories'

/** A real calendar day, YYYY-MM-DD */
const realDay = vine.createRule((value: unknown, _: undefined, field: FieldContext) => {
  if (typeof value === 'string' && !isDay(value)) field.report('Pick a day', 'day', field)
})
const day = () => vine.string().trim().use(realDay())

/** Comma-separated tags that can be kept once normalised */
const tagList = vine.createRule((value: unknown, _: undefined, field: FieldContext) => {
  if (typeof value !== 'string') return
  const problem = tagsProblem(parseTags(value))
  if (problem) field.report(problem, 'tags', field)
})

/** An "every" count within its unit's maximum */
const everyCount = vine.createRule((value: unknown, _: undefined, field: FieldContext) => {
  const unit = field.parent.everyUnit as EveryUnit | undefined
  if (typeof value === 'number' && unit && value > EVERY_MAX[unit]) {
    field.report(`At most ${EVERY_MAX[unit]} ${unit}`, 'everyCount', field)
  }
})

/**
 * The chore form: its schedule picker sends the kind and the fields of
 * that kind (scheduleFromForm turns them into a Schedule); "Needs
 * attention" sends `notice` (due: on the due day, before: `noticeDays`
 * before it).
 */
export const choreValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(200),
  notes: vine.string().trim().maxLength(2000).nullable().optional(),
  assignee: vine.string().trim().nullable().optional(),
  categoryId: vine.number().withoutDecimals().positive().nullable().optional(),
  tags: vine.string().trim().maxLength(1000).use(tagList()).nullable().optional(),
  scheduleKind: vine.enum(SCHEDULE_KINDS),
  onceDay: day().optional().requiredWhen('scheduleKind', '=', 'once'),
  everyCount: vine
    .number()
    .withoutDecimals()
    .min(1)
    .use(everyCount())
    .optional()
    .requiredWhen('scheduleKind', '=', 'every'),
  everyUnit: vine.enum(EVERY_UNITS).optional().requiredWhen('scheduleKind', '=', 'every'),
  fromLastDone: vine.boolean().optional(),
  lastDone: day().nullable().optional(),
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
  notice: vine.enum(['due', 'before']).optional(),
  noticeDays: vine
    .number()
    .withoutDecimals()
    .range([1, MAX_NOTICE_DAYS])
    .optional()
    .requiredWhen('notice', '=', 'before'),
  /** When it is next due, if not the schedule's next day */
  nextDue: day().nullable().optional(),
})

export function scheduleFromForm(input: {
  scheduleKind: Schedule['kind']
  onceDay?: string
  everyCount?: number
  everyUnit?: EveryUnit
  fromLastDone?: boolean
  weekdays?: Weekday[]
  dayOfMonth?: number
}): Schedule {
  switch (input.scheduleKind) {
    case 'once':
      return { kind: 'once', day: input.onceDay! }
    case 'every':
      return {
        kind: 'every',
        count: input.everyCount!,
        unit: input.everyUnit!,
        fromLastDone: input.fromLastDone ?? false,
      }
    case 'weekly':
      return { kind: 'weekly', weekdays: input.weekdays! }
    case 'monthly':
      return { kind: 'monthly', dayOfMonth: input.dayOfMonth! }
  }
}

/** The form's fields as the service's input */
export function choreFromForm(
  input: Awaited<ReturnType<typeof choreValidator.validate>>,
  { creating }: { creating: boolean }
) {
  const schedule = scheduleFromForm(input)
  return {
    title: input.title,
    notes: input.notes,
    assignee: input.assignee,
    categoryId: input.categoryId ?? null,
    tags: parseTags(input.tags),
    schedule,
    noticeDays: input.notice === 'before' ? (input.noticeDays ?? 1) : 0,
    nextDue: input.nextDue,
    // Only a new chore counted from when it was last done says when that was
    lastDone:
      creating && schedule.kind === 'every' && schedule.fromLastDone ? input.lastDone : null,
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

export const categoryValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(MAX_CATEGORY_NAME),
})
