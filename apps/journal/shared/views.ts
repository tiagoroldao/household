/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */
import type { Facet, Visibility } from './entries.js'
import type { FactData, FactField } from './facts.js'

/** A fact of an entry: typed data about a person, at a day and maybe a time */
export type FactView = {
  id: number
  /** From the registry (list_fact_types): health.temperature, milestone… */
  type: string
  /** The type's name for reading: "Temperature" */
  label: string
  /** Person id it is about; null for facts about no one person */
  person: string | null
  /** YYYY-MM-DD */
  day: string
  /** HH:MM, the member's time; null when not known */
  at: string | null
  data: FactData
  /** The fact as a person reads it: "38.6 °C (ear)" */
  text: string
}

/** A thread named from an entry */
export type ThreadRef = { id: number; uri: string; title: string; status: ThreadStatus }

export type ThreadStatus = 'open' | 'closed'

export type EntryView = {
  id: number
  /** hh://journal/entry/<id> */
  uri: string
  /** Person id of who wrote it */
  author: string
  /** YYYY-MM-DD, the member's day */
  day: string
  /** HH:MM, the member's time, when it matters; null otherwise */
  at: string | null
  title: string | null
  body: string
  facet: Facet
  visibility: Visibility
  /** Person ids it is about */
  people: string[]
  tags: string[]
  /** hh:// links: those in the body, and those added explicitly */
  links: string[]
  facts: FactView[]
  /** The thread it belongs to, when the reader may see it */
  thread: ThreadRef | null
  /** hh:// link to the record this entry became in another app; null when it wasn't moved */
  extractedTo: string | null
  /** Names of the author, the people and the facts' people, by person id, for reading */
  names: Record<string, string>
  createdAt: string
  updatedAt: string | null
}

/** An entry in a list for a model: the body cut to an excerpt (get_entry for all of it) */
export type EntrySummary = Omit<EntryView, 'body'> & { excerpt: string }

export type ThreadView = {
  id: number
  /** hh://journal/thread/<id> */
  uri: string
  /** Person id of who opened it */
  createdBy: string
  title: string
  facet: Facet
  visibility: Visibility
  people: string[]
  status: ThreadStatus
  startDay: string
  /** The last day, once closed */
  endDay: string | null
  notes: string | null
  extractedTo: string | null
  /** Entries in it the reader may see, and the latest of their days */
  entryCount: number
  lastDay: string | null
  names: Record<string, string>
  createdAt: string
  updatedAt: string | null
}

/** A thread with its entries the reader may see, oldest first */
export type ThreadDetail = ThreadView & { entries: EntryView[] }

export type FactTypeView = {
  type: string
  facet: Facet
  label: string
  description: string
  aboutPerson: boolean
  fields: FactField[]
}

export type FacetView = { facet: Facet; label: string; description: string }

export type TagCount = { tag: string; count: number }

export type PersonOption = { id: string; name: string; isChild: boolean }

/** A thread an entry may join, for the entry form */
export type ThreadOption = { id: number; title: string }

export type EntryFilters = {
  from?: string
  to?: string
  person?: string
  tag?: string
  facet?: Facet
  visibility?: Visibility
  /** Entries of this thread */
  threadId?: number
  /** Entries with a fact of this type, or of every type under it ("health": health.*) */
  factType?: string
  /** true: only entries moved to another app; false: only those not moved */
  extracted?: boolean
}

export type ThreadFilters = { status?: ThreadStatus; facet?: Facet; person?: string }

export type LoggedCallView = {
  id: number
  tool: string
  write: boolean
  /** The account (token sub) */
  actorSub: string
  personId: string | null
  clientId: string | null
  /** The arguments, readable, without entry titles or bodies: "tag: school · limit: 50" */
  args: string
  at: string
}
