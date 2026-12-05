import type { AppManifest } from '@household/kit'
import { addMember } from '#services/people'
import { registerApp } from '#services/apps'

let n = 0

export async function member(
  fields: Partial<{ name: string; email: string; isAdmin: boolean }> = {}
) {
  n++
  const password = 'password123'
  const { person, account } = await addMember({
    name: fields.name ?? `Member ${n}`,
    email: fields.email ?? `member${n}@hub.test`,
    password,
    isAdmin: fields.isAdmin ?? false,
  })
  return { person, account, password }
}

export function manifestFor(
  id: string,
  url: string,
  sensitivity: 'normal' | 'private' = 'normal'
): AppManifest {
  return {
    standard: 1,
    id,
    name: id[0].toUpperCase() + id.slice(1),
    description: `The ${id} app`,
    version: '1.0.0',
    url,
    mcp: { url: `${url}/mcp` },
    auth: {
      resource: url,
      scopes: { [`${id}:read`]: 'Read', [`${id}:write`]: 'Write' },
      sensitivity,
    },
    links: {
      summary: `${url}/links/summary`,
      types: [{ type: 'entry', name: 'Entry', web: `${url}/entries/{id}` }],
    },
  }
}

/** An app registered without fetching its manifest */
export function app(id: string, sensitivity: 'normal' | 'private' = 'normal') {
  const url = `http://${id}.test`
  return registerApp(url, manifestFor(id, url, sensitivity))
}
