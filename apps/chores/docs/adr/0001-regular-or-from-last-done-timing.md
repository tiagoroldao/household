# "Every N": a regular rhythm, or counted from when it was last done

Status: accepted, 2026-12-05

Chores had one repeating kind besides weekdays and days of the month: "every N days" (`interval`), counted from the day it was last done. That fits tasks done every so often (descaling the kettle, changing a filter), where what matters is the time since last time. It doesn't fit calendar tasks ("every other week", "every 10 days"): done two days late, the chore drifted two days for good. And it only counted days.

**One kind, `every`, with a timing chosen per chore** (a checkbox in the form, `fromLastDone` in the data and the MCP tools):

```ts
{ kind: 'every', count: number, unit: 'days' | 'weeks' | 'months', fromLastDone: boolean, anchor?: 'YYYY-MM-DD' }
```

- **Regular** (`fromLastDone: false`): occurrences are `anchor + k · period`. The anchor is the first due day picked when the chore is created or its rule changes (today by default) and is kept while the rule stays the same, so editing a title doesn't move the rhythm. Completing (late or early) or skipping moves to the first occurrence after the later of the due day and the day done (or today), as weekly and monthly chores already did. Months count from the anchor each time, so a 31st stays a 31st after February.
- **Counted from when it was last done** (`fromLastDone: true`): the next due day is the day done plus the period (months: same day of the month, clamped). A new chore can say when it was last done; otherwise it is due today. **Skip** means "checked, not needed yet": the period restarts from today, with no completion recorded. Pages show how much of the period has passed.

We kept these as one kind with a flag, not two kinds (an earlier draft had `every` and `maintenance`): they share count and unit, the form reads as "Every 2 weeks [ ] count from when it was last done", and switching a chore between the two timings is a tick, not a new schedule.

**Needs attention** is not part of the schedule: it is a column on the chore (`notice_days`, 0 = on the due day) for every kind, since "tell me a few days before" applies to bins day as much as to the kettle.

## Migration

`1765000000002_convert_interval_schedules` rewrites, in SQL, every `{ kind: 'interval', days: N }` into `{ kind: 'every', count: N, unit: 'days', fromLastDone: true }`, which is exactly how those chores behaved; `next_due` is left as it is. `interval` is gone from the code: nothing reads the old shape any more.

It is one-way in practice: `down` turns back only the chores that still read the same as an interval (days, counted from last done); regular rhythms, weeks and months have no interval equivalent and stay as they are.

## Consequences

- The LLM has to pick a timing. The guidelines say: counted from when it was last done for "every so often" tasks, regular (or weekdays) for calendar tasks, and ask when the wording doesn't tell.
- A regular rhythm depends on its anchor. Moving one occurrence (`nextDue` alone) keeps the anchor; changing the rule re-anchors on the due day given, or today.
- `notice_days` and `category_id` were added to `chores` with plain `ALTER TABLE … ADD COLUMN` (CODING_STANDARDS.md): `completions` references `chores`, and a rebuild with foreign keys on would delete them.
