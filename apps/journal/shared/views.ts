/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */
import type { Visibility } from './entries.js'

export type EntryView = {
  id: number
  /** hh://journal/entry/<id> */
  uri: string
  /** Person id of who wrote it */
  author: string
  /** YYYY-MM-DD, the member's day */
  day: string
  title: string | null
  body: string
  visibility: Visibility
  /** Person ids it is about */
  people: string[]
  tags: string[]
  /** hh:// links: those in the body, and those added explicitly */
  links: string[]
  /** Names of the author and the people, by person id, for reading */
  names: Record<string, string>
  createdAt: string
  updatedAt: string | null
}

export type TagCount = { tag: string; count: number }

export type PersonOption = { id: string; name: string }

export type EntryFilters = {
  from?: string
  to?: string
  person?: string
  tag?: string
  visibility?: Visibility
}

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
