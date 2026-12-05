# Glossary

The words Chores uses, in code, in the interface and in the MCP tools.

**Person**: someone in the household, children included, as the hub lists them (`listPeople()`). Chores stores their hub id, never a copy; names are looked up for reading. An id the hub doesn't know is refused.
_Avoid_: user, member (a member is a person who signs in).

**Chore** (`chores`): one household task that recurs (or happens once): a title, notes, an **assignee**, a **Schedule** and its **next due day**. One chore per recurring task, never one per occurrence. **Active** or **archived**.
_Avoid_: task, job, todo.

**Assignee**: the person a chore is for. None means **anyone** may do it. Whoever does a chore needn't be its assignee.

**Schedule**: when a chore is due (`shared/schedules.ts`), one of:

- **once**: on one day; done once completed;
- **every N days** (`interval`): counted from the day it was last done;
- **weekly**: on given weekdays ("Mon and Thu");
- **monthly**: on a day of the month, the month's last day when it is shorter.

**Next due day** (`next_due`, `nextDue`): the day the chore is next due, `YYYY-MM-DD`. Stored, and moved by completing, skipping or editing. None for a once chore that is done.

**Due**: where the next due day stands from today: **overdue** (before today), **due today**, **upcoming** (later), or **done** (a once chore completed). The Today page shows overdue, due today and the next 7 days.

**Completion** (`completions`): a record that a person did a chore on a day, with an optional note, and who recorded it when that was someone else. Completing moves the next due day: every N days from the day it was done; weekly and monthly to the occurrence after the due day (done early, it counts for that due day); a once chore becomes done. Recording an older completion than the latest leaves the due day alone.
_Avoid_: done item, log entry, check-off.

**Skip**: passing on one occurrence of a recurring chore: the next due day moves to the following occurrence, and no completion is recorded. A once chore can't be skipped: move its day or archive it.

**History**: a chore's completions, newest first; across chores, completions over a period and their count per person (`chore_history`).

**Archived**: a chore nobody does any more. It leaves the lists and can't be completed or skipped, and keeps its history; it can be restored. Deleting a chore also deletes its history.

**Guidelines**: Chores' rules for consistent data and what to ask the user, served over MCP (`get_guidelines`, `hh://chores/guidelines`) from `app/mcp/guidelines.ts`.
