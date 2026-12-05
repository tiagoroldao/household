/**
 * The shapes the server sends to pages and MCP clients. Pages type their
 * props with these; services build them.
 */

export type MemberView = {
  id: number
  name: string
  email: string
  personId: string
  isAdmin: boolean
}

export type PersonView = {
  id: string
  uri: string
  name: string
  isChild: boolean
  /** Null when the person doesn't sign in */
  email: string | null
  isAdmin: boolean
}

export type AppView = {
  id: string
  name: string
  description: string
  url: string
  /** Where LLM clients connect (the manifest's mcp.url) */
  mcpUrl: string
  version: string
  sensitivity: 'normal' | 'private'
  scopes: Record<string, string>
  linkTypes: string[]
}

export type PersonalTokenView = {
  id: number
  name: string
  hint: string
  scopes: string[]
  lastUsedAt: string | null
  createdAt: string
}

/** A client a member let in: what it may do in which app */
export type ConnectionView = {
  grantId: string
  clientId: string
  clientName: string
  access: { app: string; appName: string; scopes: string[] }[]
  /** When it was granted, as far as the hub knows */
  grantedAt: string | null
}

/** One app's part of a consent screen */
export type ConsentResourceView = {
  resource: string
  appId: string
  appName: string
  description: string
  sensitivity: 'normal' | 'private'
  canWrite: boolean
  /** What to pre-select: private apps start at none */
  suggested: 'none' | 'read' | 'write'
}

/** An invite not used yet */
export type InviteView = {
  id: number
  name: string
  email: string | null
  isAdmin: boolean
  expiresAt: string
}

/** An MCP client an admin registered */
export type ClientView = {
  id: string
  name: string
  redirectUris: string[]
  authMethod: 'client_secret_basic' | 'client_secret_post' | 'none'
  createdAt: string
}
