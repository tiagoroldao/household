/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */
import type { DueStatus, Schedule } from './schedules.js'

/** A person of the household, by hub id, with their name for reading */
export type PersonRef = { id: string; name: string }

/** A person to pick (assignee, who did it) */
export type PersonOption = PersonRef & { isChild: boolean }

export type ChoreView = {
  id: number
  uri: string
  title: string
  notes: string | null
  /** Null: anyone may do it */
  assignee: PersonRef | null
  schedule: Schedule
  /** The schedule in words: "every 3 days", "Mon and Thu" */
  scheduleText: string
  /** YYYY-MM-DD; null once a once chore is done */
  nextDue: string | null
  /** Where nextDue stands from today */
  status: DueStatus
  /** nextDue in words, from today: "today", "2 days overdue" */
  dueText: string
  archived: boolean
  lastDone: { day: string; by: PersonRef } | null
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
  /** Due in the next 7 days */
  upcoming: ChoreView[]
}

/** Active chores of one assignee (null: anyone) */
export type AssigneeGroup = { assignee: PersonRef | null; chores: ChoreView[] }

export type ChoreHistory = {
  from: string
  to: string
  byPerson: { person: PersonRef; count: number }[]
  completions: CompletionView[]
}
