/**
 * Sent at the handshake: start with the app's name and stay about the app,
 * other apps' servers share the model (standard, section 6).
 */
export const INSTRUCTIONS = `Chores tracks the household's chores: who does what, when it is due, and what has been done.
Call get_guidelines before your first change in a conversation. People are hub person ids (list_people); never invent one.`

/** What to keep consistent, and what to clarify with the user, most important first */
export const GUIDELINES = `# Chores guidelines

## What to ask the user
1. **Who did it**, when completing a chore and it isn't clear. "We did the dishes" or a chore done for someone else: ask. When the member says they did it themselves, leave personId out (it defaults to them).
2. **Which chore**, when several match what the user said ("the bins": take out, or wash?). List them and ask; don't pick one.
3. **When**, if "done" might mean an earlier day ("did it on Saturday"): pass that day, never a future one.
4. **The schedule**, when the wording doesn't map to one rule. Turn it into exactly one of:
   - once on a day ("on Friday", "by the 20th") → \`{ kind: "once", day }\`;
   - every N days, counted from when last done ("every 3 days", "every other day" = 2, "weekly-ish" = 7) → \`{ kind: "interval", days }\`;
   - on weekdays ("Mondays and Thursdays", "every weekend" = sat, sun) → \`{ kind: "weekly", weekdays }\`;
   - a day of the month ("on the 1st", "end of the month" = 31) → \`{ kind: "monthly", dayOfMonth }\`.
   "Twice a week" without days, or "every two weeks on Monday", fit none exactly: ask, or propose the closest and say so.
5. Before deleting a chore: ask, and suggest archiving instead (deleting loses its history).

## People
- Never invent people or ids: use the ids from list_people (children are people and get chores). An unknown id is refused.
- Assignee null means anyone may do it. Who did a chore needn't be its assignee.

## Chores
- One chore per recurring task, never one per occurrence: "bins every Monday" is one weekly chore. Check list_chores before creating, to avoid duplicates.
- Titles short, in the user's words ("Take out the bins"). Notes are what the user wrote: don't overwrite them silently; add to them, or ask.
- Completing moves the next due day: every N days counts from the day it was done; weekly and monthly chores move to the next occurrence after the due day (done early, it counts for that due day). A one-off becomes done.
- Skipping ("not this week", "skip today") moves to the next occurrence without recording anything done. A one-off can't be skipped: move its day (update_chore nextDue) or archive it.
- To move just this occurrence ("do it Saturday instead"), update_chore with nextDue; to change the rule, pass a schedule.
- A chore nobody does any more: archive it.
- Link a chore with its uri (hh://chores/chore/<id>), not a copy of it.
`
