/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */
import type { DueStatus, DueWindow, Schedule } from './schedules.js'

/** A person of the household, by hub id, with their name for reading */
export type PersonRef = { id: string; name: string }

/** A category, by id, with its name */
export type CategoryRef = { id: number; name: string }

/** A category in the managed list, with how many chores (archived included) are in it */
export type CategoryView = CategoryRef & { choreCount: number }

/** A person to pick (assignee, who did it) */
export type PersonOption = PersonRef & { isChild: boolean }

export type ChoreView = {
  id: number
  uri: string
  title: string
  notes: string | null
  /** Null: anyone may do it */
  assignee: PersonRef | null
  /** Null: uncategorised */
  category: CategoryRef | null
  /** Normalised (lower-case), in alphabetical order */
  tags: string[]
  schedule: Schedule
  /** The schedule in words: "every 3 days", "Mon and Thu" */
  scheduleText: string
  /** Days before the due day it needs attention (status `soon`); 0: on the due day */
  noticeDays: number
  /** YYYY-MM-DD; null once a once chore is done */
  nextDue: string | null
  /** Where nextDue stands from today */
  status: DueStatus
  /** nextDue in words, from today: "today", "2 days overdue" */
  dueText: string
  /**
   * Counted from when it was last done: the period running to nextDue
   * and how far into it today is; null otherwise (or when done)
   */
  window: DueWindow | null
  /** With a window: "done 9 days ago · 5 days left"; null otherwise */
  windowText: string | null
  archived: boolean
  /** The last completion, or the day given without one (`by` null: not known who) */
  lastDone: { day: string; by: PersonRef | null } | null
  createdAt: string
}

export type CompletionView = {
  id: number
  chore: { id: number; uri: string; title: string }
  by: PersonRef
  /** YYYY-MM-DD */
  day: string
  note: string | null
  /** Who recorded it (person id with name), when not the one who did it */
  recordedBy: PersonRef | null
}

export type ChoreDetailView = ChoreView & {
  /** The latest completions, newest first */
  history: CompletionView[]
}

/** The Today page */
export type TodayBoard = {
  today: string
  overdue: ChoreView[]
  dueToday: ChoreView[]
  /** Needing attention: due within their days of notice, however far ahead */
  soon: ChoreView[]
  /** Due in the next 7 days, and not needing attention yet */
  upcoming: ChoreView[]
}

/** Which chores a list shows: by category (an id, or "none") and by tag */
export type ChoreListFilter = { category: number | 'none' | null; tag: string | null }

/** Active chores of one assignee (null: anyone) */
export type AssigneeGroup = { assignee: PersonRef | null; chores: ChoreView[] }

export type ChoreHistory = {
  from: string
  to: string
  byPerson: { person: PersonRef; count: number }[]
  completions: CompletionView[]
}
