import { test } from '@japa/runner'
import { addDays, addMonths, daysBetween, isDay, isoWeekday } from '#shared/days'
import {
  defaultNoticeDays,
  describeDue,
  describeNotice,
  describeSchedule,
  describeWindow,
  dueAfterCompletion,
  dueAfterSkip,
  dueStatus,
  dueWindow,
  firstDue,
  nextDue,
  normalizeSchedule,
  skipLabel,
  type EverySchedule,
} from '#shared/schedules'

// 2037-03-02 is a Monday
const MON = '2037-03-02'

/** Every `count` units, counted from when it was last done */
const fromLast = (count: number, unit: EverySchedule['unit']): EverySchedule => ({
  kind: 'every',
  count,
  unit,
  fromLastDone: true,
})

/** Every `count` units on a regular rhythm from `anchor` */
const rhythm = (count: number, unit: EverySchedule['unit'], anchor: string): EverySchedule => ({
  kind: 'every',
  count,
  unit,
  fromLastDone: false,
  anchor,
})

test.group('Days', () => {
  test('does calendar arithmetic across months and leap years', ({ assert }) => {
    assert.equal(addDays('2037-02-27', 2), '2037-03-01')
    assert.equal(addDays('2036-02-28', 1), '2036-02-29')
    assert.equal(addDays('2037-01-01', -1), '2036-12-31')
    assert.equal(daysBetween('2037-02-27', '2037-03-02'), 3)
    assert.equal(isoWeekday(MON), 1)
    assert.equal(isoWeekday('2037-03-08'), 7)
  })

  test('adds months, clamping to the end of shorter months', ({ assert }) => {
    assert.equal(addMonths('2037-01-31', 1), '2037-02-28')
    assert.equal(addMonths('2036-01-31', 1), '2036-02-29')
    assert.equal(addMonths('2037-03-31', -1), '2037-02-28')
    assert.equal(addMonths('2037-11-15', 3), '2038-02-15')
    assert.equal(addMonths('2037-01-15', -1), '2036-12-15')
  })

  test('accepts only real days', ({ assert }) => {
    assert.isTrue(isDay('2036-02-29'))
    assert.isFalse(isDay('2037-02-29'))
    assert.isFalse(isDay('2037-3-1'))
  })
})

test.group('Schedules: next due day', () => {
  test('once never comes back', ({ assert }) => {
    assert.isNull(nextDue({ kind: 'once', day: MON }, MON))
  })

  test('counted from when it was last done, one period after the day given', ({ assert }) => {
    assert.equal(nextDue(fromLast(3, 'days'), MON), '2037-03-05')
    assert.equal(nextDue(fromLast(1, 'days'), '2037-02-28'), '2037-03-01')
    assert.equal(nextDue(fromLast(2, 'weeks'), MON), '2037-03-16')
  })

  test('a regular rhythm keeps to its anchor, strictly after', ({ assert }) => {
    const fortnightly = rhythm(2, 'weeks', MON)
    assert.equal(nextDue(fortnightly, MON), '2037-03-16')
    assert.equal(nextDue(fortnightly, '2037-03-10'), '2037-03-16')
    assert.equal(nextDue(fortnightly, '2037-03-16'), '2037-03-30')
    // Before the anchor: the anchor itself
    assert.equal(nextDue(fortnightly, '2037-02-20'), MON)
    assert.equal(nextDue(rhythm(10, 'days', MON), '2037-03-27'), '2037-04-01')
  })

  test('a monthly rhythm stays on its day after a shorter month', ({ assert }) => {
    const on31 = rhythm(1, 'months', '2037-01-31')
    assert.equal(nextDue(on31, '2037-01-31'), '2037-02-28')
    assert.equal(nextDue(on31, '2037-02-28'), '2037-03-31')
    assert.equal(nextDue(on31, '2037-04-15'), '2037-04-30')
    assert.equal(nextDue(rhythm(3, 'months', '2037-01-31'), '2037-02-01'), '2037-04-30')
    assert.equal(nextDue(rhythm(3, 'months', '2037-01-31'), '2037-04-30'), '2037-07-31')
  })

  test('weekly takes the next listed weekday, strictly after', ({ assert }) => {
    const monThu = { kind: 'weekly' as const, weekdays: ['mon' as const, 'thu' as const] }
    assert.equal(nextDue(monThu, MON), '2037-03-05')
    assert.equal(nextDue(monThu, '2037-03-05'), '2037-03-09')
    assert.equal(nextDue({ kind: 'weekly', weekdays: ['mon'] }, MON), '2037-03-09')
  })

  test('monthly clamps to the end of shorter months', ({ assert }) => {
    const on31 = { kind: 'monthly' as const, dayOfMonth: 31 }
    assert.equal(nextDue(on31, '2037-01-31'), '2037-02-28')
    assert.equal(nextDue(on31, '2037-02-28'), '2037-03-31')
    assert.equal(nextDue(on31, '2036-02-01'), '2036-02-29')
    assert.equal(nextDue({ kind: 'monthly', dayOfMonth: 15 }, '2037-03-15'), '2037-04-15')
    assert.equal(nextDue({ kind: 'monthly', dayOfMonth: 1 }, '2037-12-10'), '2038-01-01')
  })
})

test.group('Schedules: first due day', () => {
  test('a new chore is due on its day, today, or the next occurrence from today', ({ assert }) => {
    assert.equal(firstDue({ kind: 'once', day: '2037-04-01' }, MON), '2037-04-01')
    assert.equal(firstDue(fromLast(3, 'days'), MON), MON)
    assert.equal(firstDue({ kind: 'weekly', weekdays: ['mon'] }, MON), MON)
    assert.equal(firstDue({ kind: 'weekly', weekdays: ['sun'] }, MON), '2037-03-08')
    assert.equal(firstDue({ kind: 'monthly', dayOfMonth: 2 }, MON), MON)
    assert.equal(firstDue({ kind: 'monthly', dayOfMonth: 1 }, MON), '2037-04-01')
  })

  test('counted from when it was last done: one period after that day, or today', ({ assert }) => {
    assert.equal(firstDue(fromLast(2, 'weeks'), MON, '2037-02-20'), '2037-03-06')
    assert.equal(firstDue(fromLast(1, 'months'), MON, '2037-01-31'), '2037-02-28')
    assert.equal(firstDue(fromLast(2, 'weeks'), MON, null), MON)
  })

  test('a regular rhythm starts on its anchor, or its first occurrence from today', ({
    assert,
  }) => {
    assert.equal(firstDue(rhythm(2, 'weeks', MON), MON), MON)
    assert.equal(firstDue(rhythm(2, 'weeks', '2037-03-20'), MON), '2037-03-20')
    assert.equal(firstDue(rhythm(2, 'weeks', '2037-02-16'), MON), MON)
    assert.equal(firstDue(rhythm(2, 'weeks', '2037-02-16'), '2037-03-03'), '2037-03-16')
  })

  test('the anchor is kept only on a regular rhythm, filled when missing', ({ assert }) => {
    const bare = { kind: 'every', count: 2, unit: 'weeks', fromLastDone: false } as const
    assert.deepEqual(normalizeSchedule(bare, MON), { ...bare, anchor: MON })
    assert.deepEqual(
      (normalizeSchedule(rhythm(2, 'weeks', '2037-01-05'), MON) as EverySchedule).anchor,
      '2037-01-05'
    )
    assert.notProperty(normalizeSchedule({ ...fromLast(2, 'weeks'), anchor: MON }), 'anchor')
  })
})

test.group('Schedules: completing and skipping', () => {
  test('completing a once chore leaves nothing due', ({ assert }) => {
    assert.isNull(dueAfterCompletion({ kind: 'once', day: MON }, { due: MON, day: MON }))
  })

  test('counted from when it was last done: from the day it was done, early or late', ({
    assert,
  }) => {
    const every3 = fromLast(3, 'days')
    assert.equal(dueAfterCompletion(every3, { due: MON, day: '2037-02-28' }), '2037-03-03')
    assert.equal(dueAfterCompletion(every3, { due: MON, day: '2037-03-04' }), '2037-03-07')
    const twoWeeks = fromLast(2, 'weeks')
    assert.equal(dueAfterCompletion(twoWeeks, { due: MON, day: '2037-03-04' }), '2037-03-18')
  })

  test('counted in months from when it was last done, clamped', ({ assert }) => {
    assert.equal(
      dueAfterCompletion(fromLast(1, 'months'), { due: null, day: '2037-01-31' }),
      '2037-02-28'
    )
    assert.equal(
      dueAfterCompletion(fromLast(3, 'months'), { due: null, day: '2036-11-30' }),
      '2037-02-28'
    )
  })

  test('a regular rhythm done late or early stays on its days', ({ assert }) => {
    const fortnightly = rhythm(2, 'weeks', MON)
    // Due on the 16th, done late on the 20th: the 30th, not two weeks after the 20th
    assert.equal(
      dueAfterCompletion(fortnightly, { due: '2037-03-16', day: '2037-03-20' }),
      '2037-03-30'
    )
    // Done early, it counts for the 16th
    assert.equal(
      dueAfterCompletion(fortnightly, { due: '2037-03-16', day: '2037-03-13' }),
      '2037-03-30'
    )
    // Very late, past the next occurrence: the one after the day done
    assert.equal(
      dueAfterCompletion(fortnightly, { due: '2037-03-16', day: '2037-04-01' }),
      '2037-04-13'
    )
  })

  test('a weekly chore done early counts for its due day', ({ assert }) => {
    const mon = { kind: 'weekly' as const, weekdays: ['mon' as const] }
    // Due Monday, done on the Saturday before: next is the Monday after
    assert.equal(dueAfterCompletion(mon, { due: MON, day: '2037-02-28' }), '2037-03-09')
    // Done late on Wednesday: the Monday after that
    assert.equal(dueAfterCompletion(mon, { due: MON, day: '2037-03-04' }), '2037-03-09')
  })

  test('skipping moves to the occurrence after the due day, or after today', ({ assert }) => {
    const fortnightly = rhythm(2, 'weeks', MON)
    assert.equal(dueAfterSkip(fortnightly, { due: '2037-03-16', today: MON }), '2037-03-30')
    assert.equal(
      dueAfterSkip(fortnightly, { due: '2037-03-16', today: '2037-03-25' }),
      '2037-03-30'
    )
    const monThu = { kind: 'weekly' as const, weekdays: ['mon' as const, 'thu' as const] }
    assert.equal(dueAfterSkip(monThu, { due: MON, today: MON }), '2037-03-05')
    assert.isNull(dueAfterSkip({ kind: 'once', day: MON }, { due: MON, today: MON }))
  })

  test('counted from when it was last done, skipping restarts the period from today', ({
    assert,
  }) => {
    const twoWeeks = fromLast(2, 'weeks')
    assert.equal(dueAfterSkip(twoWeeks, { due: '2037-03-10', today: MON }), '2037-03-16')
    assert.equal(dueAfterSkip(twoWeeks, { due: '2037-02-20', today: MON }), '2037-03-16')
    assert.equal(skipLabel(twoWeeks), 'Not needed yet')
    assert.equal(skipLabel(rhythm(2, 'weeks', MON)), 'Skip')
  })
})

test.group('Schedules: in words', () => {
  test('describes each kind', ({ assert }) => {
    assert.equal(describeSchedule({ kind: 'once', day: '2037-03-02' }), 'once, on 2 Mar 2037')
    assert.equal(describeSchedule(rhythm(1, 'days', MON)), 'every day')
    assert.equal(describeSchedule(rhythm(3, 'days', MON)), 'every 3 days')
    assert.equal(describeSchedule(rhythm(1, 'weeks', MON)), 'every week')
    assert.equal(describeSchedule(rhythm(2, 'weeks', MON)), 'every 2 weeks')
    assert.equal(describeSchedule(rhythm(6, 'months', MON)), 'every 6 months')
    assert.equal(describeSchedule(fromLast(2, 'weeks')), 'every 2 weeks after it was last done')
    assert.equal(describeSchedule(fromLast(1, 'months')), 'every month after it was last done')
    assert.equal(describeSchedule({ kind: 'weekly', weekdays: ['thu', 'mon'] }), 'Mon and Thu')
    assert.equal(
      describeSchedule({ kind: 'weekly', weekdays: ['mon', 'wed', 'fri'] }),
      'Mon, Wed and Fri'
    )
    assert.equal(describeSchedule({ kind: 'weekly', weekdays: ['sat'] }), 'every Sat')
    assert.equal(describeSchedule({ kind: 'monthly', dayOfMonth: 1 }), 'monthly on the 1st')
    assert.equal(describeSchedule({ kind: 'monthly', dayOfMonth: 22 }), 'monthly on the 22nd')
    assert.equal(
      describeSchedule({ kind: 'monthly', dayOfMonth: 31 }),
      'monthly on the 31st (or the last day)'
    )
  })

  test('orders weekdays once each', ({ assert }) => {
    assert.deepEqual(normalizeSchedule({ kind: 'weekly', weekdays: ['thu', 'mon', 'thu'] }), {
      kind: 'weekly',
      weekdays: ['mon', 'thu'],
    })
  })

  test('says where a due day stands', ({ assert }) => {
    assert.equal(dueStatus(null, MON), 'done')
    assert.equal(dueStatus('2037-03-01', MON), 'overdue')
    assert.equal(dueStatus(MON, MON), 'today')
    assert.equal(dueStatus('2037-03-03', MON), 'upcoming')
    assert.equal(describeDue('2037-02-27', MON), '3 days overdue')
    assert.equal(describeDue('2037-03-03', MON), 'tomorrow')
    assert.equal(describeDue('2037-03-06', MON), 'in 4 days')
    assert.equal(describeDue('2037-03-20', MON), '20 Mar 2037')
  })
})

test.group('Schedules: needing attention', () => {
  test('soon: due within the days of notice, never with none', ({ assert }) => {
    assert.equal(dueStatus('2037-03-05', MON, 3), 'soon')
    assert.equal(dueStatus('2037-03-03', MON, 1), 'soon')
    assert.equal(dueStatus('2037-03-06', MON, 3), 'upcoming')
    assert.equal(dueStatus('2037-03-03', MON, 0), 'upcoming')
    assert.equal(dueStatus('2037-03-03', MON), 'upcoming')
    // Today and overdue stay what they are
    assert.equal(dueStatus(MON, MON, 3), 'today')
    assert.equal(dueStatus('2037-03-01', MON, 3), 'overdue')
    assert.equal(dueStatus(null, MON, 3), 'done')
  })

  test('offers the last fifth of the period as notice, or a day', ({ assert }) => {
    assert.equal(defaultNoticeDays(fromLast(2, 'weeks')), 3)
    assert.equal(defaultNoticeDays(rhythm(10, 'days', MON)), 2)
    assert.equal(defaultNoticeDays(fromLast(3, 'days')), 1)
    assert.equal(defaultNoticeDays(fromLast(1, 'months')), 7)
    assert.equal(defaultNoticeDays({ kind: 'weekly', weekdays: ['mon'] }), 1)
    assert.equal(defaultNoticeDays({ kind: 'once', day: MON }), 1)
    assert.equal(describeNotice(0), 'on the due day')
    assert.equal(describeNotice(1), '1 day before')
    assert.equal(describeNotice(3), '3 days before')
  })

  test('counted from when it was last done, shows how much of its period has passed', ({
    assert,
  }) => {
    assert.deepEqual(dueWindow(fromLast(2, 'weeks'), '2037-03-10', MON), {
      start: '2037-02-24',
      due: '2037-03-10',
      elapsed: 6,
      length: 14,
    })
    assert.equal(dueWindow(fromLast(1, 'months'), '2037-03-31', MON)!.start, '2037-02-28')
    assert.isNull(dueWindow(rhythm(2, 'weeks', MON), '2037-03-10', MON))
    assert.isNull(dueWindow(fromLast(2, 'weeks'), null, MON))
  })

  test('says how long ago it was done and how long is left', ({ assert }) => {
    assert.equal(describeWindow('2037-02-21', '2037-03-07', MON), 'done 9 days ago · 5 days left')
    assert.equal(describeWindow(null, MON, MON), 'never done · due today')
    assert.equal(describeWindow(MON, '2037-03-03', MON), 'done today · 1 day left')
    assert.equal(
      describeWindow('2037-02-10', '2037-02-27', MON),
      'done 20 days ago · 3 days overdue'
    )
    assert.equal(describeWindow('2037-03-01', '2037-03-01', MON), 'done yesterday · 1 day overdue')
  })
})
