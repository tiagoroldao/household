/**
 * The manifest an app serves at /.well-known/household-app.json
 * (docs/standards/household-app.md, section 2).
 */

export const STANDARD_VERSION = 1

export type Sensitivity = 'normal' | 'private'

export type AppManifest = {
  standard: number
  id: string
  name: string
  description: string
  version: string
  url: string
  mcp: { url: string }
  auth: { resource: string; scopes: Record<string, string>; sensitivity: Sensitivity }
  links: { summary: string; types: { type: string; name: string; web: string }[] }
}

export type ManifestInput = {
  id: string
  name: string
  description: string
  version: string
  sensitivity?: Sensitivity
  /** What reading and writing let a client do, in a member's words */
  scopes: { read: string; write: string }
  /** Linkable record types, with their page relative to the app: '/trips/{id}' */
  linkTypes: { type: string; name: string; web: string }[]
}

export function buildManifest(input: ManifestInput, appUrl: string): AppManifest {
  return {
    standard: STANDARD_VERSION,
    id: input.id,
    name: input.name,
    description: input.description,
    version: input.version,
    url: appUrl,
    mcp: { url: `${appUrl}/mcp` },
    auth: {
      resource: appUrl,
      scopes: { [`${input.id}:read`]: input.scopes.read, [`${input.id}:write`]: input.scopes.write },
      sensitivity: input.sensitivity ?? 'normal',
    },
    links: {
      summary: `${appUrl}/links/summary`,
      types: input.linkTypes.map((t) => ({ ...t, web: `${appUrl}${t.web}` })),
    },
  }
}
