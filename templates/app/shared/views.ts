/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */

export type ItemView = {
  id: number
  uri: string
  title: string
  notes: string | null
  createdBy: string | null
  createdAt: string
}
