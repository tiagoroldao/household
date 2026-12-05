import { test } from '@japa/runner'
import { addDays, daysBetween, isDay, isoWeekday } from '#shared/days'
import {
  describeDue,
  describeSchedule,
  dueAfterCompletion,
  dueAfterSkip,
  dueStatus,
  firstDue,
  nextDue,
  normalizeSchedule,
} from '#shared/schedules'

// 2037-03-02 is a Monday
const MON = '2037-03-02'

test.group('Days', () => {
  test('does calendar arithmetic across months and leap years', ({ assert }) => {
    assert.equal(addDays('2037-02-27', 2), '2037-03-01')
    assert.equal(addDays('2036-02-28', 1), '2036-02-29')
    assert.equal(addDays('2037-01-01', -1), '2036-12-31')
    assert.equal(daysBetween('2037-02-27', '2037-03-02'), 3)
    assert.equal(isoWeekday(MON), 1)
    assert.equal(isoWeekday('2037-03-08'), 7)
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

  test('every N days counts from the day given', ({ assert }) => {
    assert.equal(nextDue({ kind: 'interval', days: 3 }, MON), '2037-03-05')
    assert.equal(nextDue({ kind: 'interval', days: 1 }, '2037-02-28'), '2037-03-01')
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
    assert.equal(firstDue({ kind: 'interval', days: 3 }, MON), MON)
    assert.equal(firstDue({ kind: 'weekly', weekdays: ['mon'] }, MON), MON)
    assert.equal(firstDue({ kind: 'weekly', weekdays: ['sun'] }, MON), '2037-03-08')
    assert.equal(firstDue({ kind: 'monthly', dayOfMonth: 2 }, MON), MON)
    assert.equal(firstDue({ kind: 'monthly', dayOfMonth: 1 }, MON), '2037-04-01')
  })
})

test.group('Schedules: completing and skipping', () => {
  test('completing a once chore leaves nothing due', ({ assert }) => {
    assert.isNull(dueAfterCompletion({ kind: 'once', day: MON }, { due: MON, day: MON }))
  })

  test('an interval counts from the day it was done, early or late', ({ assert }) => {
    const every3 = { kind: 'interval' as const, days: 3 }
    assert.equal(dueAfterCompletion(every3, { due: MON, day: '2037-02-28' }), '2037-03-03')
    assert.equal(dueAfterCompletion(every3, { due: MON, day: '2037-03-04' }), '2037-03-07')
  })

  test('a weekly chore done early counts for its due day', ({ assert }) => {
    const mon = { kind: 'weekly' as const, weekdays: ['mon' as const] }
    // Due Monday, done on the Saturday before: next is the Monday after
    assert.equal(dueAfterCompletion(mon, { due: MON, day: '2037-02-28' }), '2037-03-09')
    // Done late on Wednesday: the Monday after that
    assert.equal(dueAfterCompletion(mon, { due: MON, day: '2037-03-04' }), '2037-03-09')
  })

  test('skipping moves to the occurrence after the due day, or after today', ({ assert }) => {
    const every3 = { kind: 'interval' as const, days: 3 }
    assert.equal(dueAfterSkip(every3, { due: '2037-03-04', today: MON }), '2037-03-07')
    assert.equal(dueAfterSkip(every3, { due: '2037-02-20', today: MON }), '2037-03-05')
    const monThu = { kind: 'weekly' as const, weekdays: ['mon' as const, 'thu' as const] }
    assert.equal(dueAfterSkip(monThu, { due: MON, today: MON }), '2037-03-05')
    assert.isNull(dueAfterSkip({ kind: 'once', day: MON }, { due: MON, today: MON }))
  })
})

test.group('Schedules: in words', () => {
  test('describes each kind', ({ assert }) => {
    assert.equal(describeSchedule({ kind: 'once', day: '2037-03-02' }), 'once, on 2 Mar 2037')
    assert.equal(describeSchedule({ kind: 'interval', days: 1 }), 'every day')
    assert.equal(describeSchedule({ kind: 'interval', days: 3 }), 'every 3 days')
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
