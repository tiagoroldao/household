import type { Actor, ToolCall } from '@household/kit'
import LoggedCall from '#models/logged_call'
import type { LoggedCallView } from '#shared/views'

/**
 * The access log: a private app logs every read and write made through
 * MCP (standard, 5.4), with who, through which client, and the arguments.
 * The member's words never go in the log: titles, bodies and notes are
 * replaced by their length, and facts by their types.
 */

const WORDS = new Set(['title', 'body', 'notes'])

function factTypes(facts: unknown[]) {
  const types = facts.map((f) =>
    f && typeof f === 'object' && 'type' in f ? String((f as { type: unknown }).type) : '?'
  )
  return `(${facts.length} facts${types.length ? `: ${types.join(', ')}` : ''})`
}

export function summariseArgs(args: unknown): Record<string, unknown> {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return {}
  return Object.fromEntries(
    Object.entries(args as Record<string, unknown>).map(([key, value]) => [
      key,
      WORDS.has(key) && typeof value === 'string'
        ? `(${value.length} characters)`
        : key === 'facts' && Array.isArray(value)
          ? factTypes(value)
          : value,
    ])
  )
}

export async function recordCall(call: ToolCall) {
  await LoggedCall.create({
    actorSub: call.actor.sub,
    personId: call.actor.personId,
    clientId: call.actor.clientId,
    tool: call.tool,
    write: call.write,
    args: JSON.stringify(summariseArgs(call.args)),
  })
}

/** Link reads by programs (MCP resources, /links/summary) are reads too; the app's own pages aren't logged */
export async function recordLinkRead(actor: Actor, uri: string) {
  if (actor.via !== 'token') return
  await recordCall({ actor, tool: 'read_link', args: { uri }, write: false })
}

function describeArgs(json: string) {
  let args: Record<string, unknown> = {}
  try {
    args = JSON.parse(json)
  } catch {}
  return Object.entries(args)
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' · ')
}

function view(call: LoggedCall): LoggedCallView {
  return {
    id: call.id,
    tool: call.tool,
    write: Boolean(call.write),
    actorSub: call.actorSub,
    personId: call.personId,
    clientId: call.clientId,
    args: describeArgs(call.args),
    at: call.createdAt.toISO()!,
  }
}

/** The calls made for the actor's person, newest first */
export async function listCalls(actor: Actor, limit = 200): Promise<LoggedCallView[]> {
  if (!actor.personId) return []
  const calls = await LoggedCall.query()
    .where('person_id', actor.personId)
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
    .limit(limit)
  return calls.map(view)
}
