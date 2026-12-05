# Glossary

The words Chores uses, in code, in the interface and in the MCP tools.

**Person**: someone in the household, children included, as the hub lists them (`listPeople()`). Chores stores their hub id, never a copy; names are looked up for reading. An id the hub doesn't know is refused.
_Avoid_: user, member (a member is a person who signs in).

**Chore** (`chores`): one household task that recurs (or happens once): a title, notes, an **assignee**, a **Category**, **Tags**, a **Schedule**, its **next due day** and when it **needs attention**. One chore per recurring task, never one per occurrence. **Active** or **archived**.
_Avoid_: task, job, todo.

**Assignee**: the person a chore is for. None means **anyone** may do it. Whoever does a chore needn't be its assignee.

**Category** (`categories`, `chores.category_id`): the one group a chore belongs to, from a short list the household keeps ("Kitchen", "Garden"). Names are unique whatever their case. A chore may have none (**uncategorised**); deleting a category leaves its chores uncategorised. Members manage the list on the Categories page; the LLM asks before adding one.
_Avoid_: group, area, folder.

**Tag** (`chore_tags`): a free word on a chore, any number of chores per tag, at most 10 per chore. Written one way: trimmed, lower-case, inner spaces collapsed ("Front Yard" is "front yard"), 1–40 characters. Lists filter by a tag; a tag cuts across categories ("outside", "weekend").
_Avoid_: label, keyword.

**Schedule**: when a chore is due (`shared/schedules.ts`), one of:

- **once**: on one day; done once completed;
- **every N days, weeks or months** (`every`), with one of two **timings**:
  - **regular** (`fromLastDone: false`): a fixed rhythm on the calendar from its first due day (its **anchor**), which doesn't drift: done late or early, the next is still on the rhythm ("every 2 weeks");
  - **counted from when it was last done** (`fromLastDone: true`): the clock restarts each time it's done, for tasks done "every so often" ("every 2 weeks after it was last done"); months land on the same day of the month, the month's last day when it is shorter;
- **weekly**: on given weekdays ("Mon and Thu");
- **monthly**: on a day of the month, the month's last day when it is shorter.

**Period**: of a chore counted from when it was last done, the time running from when it was last done (or checked) to its next due day. Its pages show how much has passed ("done 9 days ago · 5 days left") as a bar.

**Next due day** (`next_due`, `nextDue`): the day the chore is next due, `YYYY-MM-DD`. Stored, and moved by completing, skipping or editing. None for a once chore that is done.

**Needs attention** (`notice_days`, `noticeDays`): when a chore starts needing attention: **on the due day** (0, the default) or a number of **days before** it. Any schedule may have it. The form offers the last fifth of the period of an "every" chore (at least a day), or a day, when "Before" is picked.
_Avoid_: reminder, alert.

**Due**: where the next due day stands from today: **overdue** (before today), **due today**, **soon** (it **needs attention**: due within its days of notice, never with none), **upcoming** (later), or **done** (a once chore completed). The Today page shows overdue, due today, those needing attention (however far ahead) and the rest of the next 7 days.

**Completion** (`completions`): a record that a person did a chore on a day, with an optional note, and who recorded it when that was someone else. Completing moves the next due day: counted from when it was last done, one period after the day it was done; regular, weekly and monthly to the occurrence after the due day (done early, it counts for that due day); a once chore becomes done. Recording an older completion than the latest leaves the due day alone.
_Avoid_: done item, log entry, check-off.

**Skip**: passing on one occurrence of a recurring chore: the next due day moves to the following occurrence, and no completion is recorded. On a chore counted from when it was last done, skipping is **Not needed yet**: someone checked and it doesn't need doing, so its period restarts from today, still without a completion. A once chore can't be skipped: move its day or archive it.

**History**: a chore's completions, newest first; across chores, completions over a period and their count per person (`chore_history`).

**Archived**: a chore nobody does any more. It leaves the lists and can't be completed or skipped, and keeps its history; it can be restored. Deleting a chore also deletes its history.

**Guidelines**: Chores' rules for consistent data and what to ask the user, served over MCP (`get_guidelines`, `hh://chores/guidelines`) from `app/mcp/guidelines.ts`.
