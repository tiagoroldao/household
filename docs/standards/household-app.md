# The household app standard (version 1)

What an app must do to join a household: be discoverable, share people, link to other apps' records, and let members and their LLM clients in through the hub. Apps in this repository implement it through `@household/kit`; an app written elsewhere, in any language, implements this document.

Words: the **hub** is the household's identity and directory service (`apps/hub`). An **app** is a service with its own data and an MCP server. A **person** is someone in the household (children included); an **account** is a person who signs in. A **client** is what calls an app on a member's behalf: an app's own web pages, an LLM client (claude.ai, Claude Code…), a script.

## 1. Identity of an app

- An app has an **id**: lowercase letters, digits and hyphens, starting with a letter (`basket`, `journal`, `chores`). Unique in the household; chosen when the app is registered in the hub, and used in scopes and links.
- An app has a **base URL** (`https://basket.example.com`): its pages, manifest and MCP endpoint live under it.

## 2. Manifest

Every app serves `GET /.well-known/household-app.json`, without authentication:

```json
{
  "standard": 1,
  "id": "basket",
  "name": "Basket",
  "description": "Shopping lists, trips and receipts, and prices across stores.",
  "version": "0.3.0",
  "url": "https://basket.example.com",
  "mcp": { "url": "https://basket.example.com/mcp" },
  "auth": {
    "resource": "https://basket.example.com",
    "scopes": {
      "basket:read": "See trips, products, prices and lists",
      "basket:write": "Record receipts, edit the catalogue and lists"
    },
    "sensitivity": "normal"
  },
  "links": {
    "summary": "https://basket.example.com/links/summary",
    "types": [{ "type": "trip", "name": "Trip", "web": "https://basket.example.com/trips/{id}" }]
  }
}
```

- `sensitivity` is `normal` or `private` (health, a diary): see 5.4.
- `links.types` lists the record types other apps may link to, with the web page for one (`{id}` replaced).

## 3. Discovery

The hub serves `GET /.well-known/household.json`, without authentication:

```json
{
  "standard": 1,
  "name": "Our household",
  "hub": {
    "url": "https://hub.example.com",
    "issuer": "https://hub.example.com",
    "mcp": { "url": "https://hub.example.com/mcp" }
  },
  "apps": [{ "id": "basket", "name": "Basket", "url": "https://basket.example.com", "manifest": { "...": "the app's manifest" } }]
}
```

Apps are registered in the hub by an admin, from their base URL; the hub reads and keeps their manifest. An LLM finds the apps, and what each is for, through the hub's MCP tool `list_apps`.

## 4. Links

A link names one record of one app: `hh://<app>/<type>/<id>`, for example `hh://basket/trip/12`, `hh://journal/entry/48`, `hh://hub/person/6f1c…`.

- `<type>` is one of the app's `links.types`; `<id>` is opaque, URL-safe.
- **Store links, not copies.** A record that refers to another app's record stores the link (and may store a label for display). The data stays in one app.
- **Opening a link** (a person): `GET {hub}/links/open?uri=hh://…` redirects to the record's page.
- **Reading a link** (a program): `GET {links.summary}?uri=hh://…`, with a bearer token valid for the app, returns:

  ```json
  { "uri": "hh://basket/trip/12", "type": "trip", "title": "Weekly shop at Emisfero", "summary": "29 lines, €148.01", "date": "2026-12-04", "people": [], "url": "https://basket.example.com/trips/12" }
  ```

  The hub offers the same through `GET {hub}/api/links?uri=…` for members, and through its MCP tool `resolve_link`.
- **In MCP**, an app exposes its links as resources (`hh://<app>/<type>/{id}`) returning the same JSON, and every record a tool returns carries its `uri`.

## 5. Access

The hub is the household's OAuth 2.1 and OpenID Connect provider (issuer: the hub's URL). Apps never keep passwords.

### 5.1 Scopes and audiences

- An app has two scopes: `<id>:read` and `<id>:write` (write implies read). The hub's own: `hub:read`.
- An access token is valid for **one app**: its audience (`aud`) is the app's `auth.resource`. A token for Basket is refused by the journal.
- Who acts: the token's `sub` (the account) and `person` (their person id) claims; which client: `client_id`.

### 5.2 Apps as resource servers

An app's MCP endpoint, and its link summary endpoint, accept `Authorization: Bearer <token>` where the token is either:

- a **JWT access token** from the hub: verify the signature with the hub's JWKS (`{issuer}/oidc/jwks`), `iss` = the issuer, `aud` = the app's resource, `exp` in the future, and read `scope`;
- a **personal access token** (`hhp_…`, created by a member in the hub for clients that can't do OAuth): check it with `POST {hub}/api/introspect` (form field `token`), authenticated as the app (HTTP Basic, the app's id and secret). The answer is RFC 7662's: `active`, `sub`, `person`, `scope`, `client_id`. Cache answers for at most a minute.

For clients that can only take a URL, the token may also be the last path segment: `/mcp/<token>`. Treat such a URL as a password.

Without a valid token, answer `401` with `WWW-Authenticate: Bearer resource_metadata="<base URL>/.well-known/oauth-protected-resource/mcp"` (on the MCP endpoint; elsewhere without `/mcp`), and serve that document (RFC 9728). Its `resource` is the URL it describes: the base URL at `…/oauth-protected-resource`, `<base URL>/mcp` at `…/oauth-protected-resource/mcp`:

```json
{ "resource": "https://basket.example.com", "authorization_servers": ["https://hub.example.com"], "scopes_supported": ["basket:read", "basket:write"], "bearer_methods_supported": ["header"] }
```

MCP clients follow it to the hub and send the member through sign-in and consent (authorization code with PKCE, `resource` = the app's resource). The hub takes the app's base URL and anything under it (`…/mcp`) as the same resource, at every step: a client may connect with one and refresh with the other. The hub doesn't offer dynamic client registration: a household is private, so an admin registers each client in the hub, and the client is configured with the client id (and secret) the hub showed. An app needs nothing for this: it only checks tokens.

### 5.3 Web pages

An app's own pages sign members in with OpenID Connect against the hub: authorization code with PKCE, client id = the app's id, client secret = the secret the hub showed when the app was registered, redirect URI = `<base URL>/auth/callback`. The app keeps the member in its own session; signing in to one app signs in to all (one hub session).

An app that isn't set up yet (not registered in the hub, registered under another URL, no secret or a refused one) should say what to fix instead of failing: it can check before sending a member to the hub, from `/.well-known/household.json` (is its id there, at its URL?) and any request authenticated as the app (`401`: the secret is wrong). `@household/kit` does this.

### 5.4 Boundaries

- **Per app**: a client gets only the apps, and the scopes, the member granted it. Members review and revoke connected clients and personal tokens in the hub.
- **Per record**: an app decides which of its records a person may see (a diary entry marked private is its author's only), from the token's `person`.
- **Private apps** (`sensitivity: private`): the hub never pre-selects them when a client asks for access; the app logs every read and write with the actor and client; its MCP instructions tell the model not to copy its data into other apps (link instead).
- **Read-only clients see read-only tools**: an app registers its write tools only for tokens with the write scope.

### 5.5 People

`GET {hub}/api/people`, authenticated as the app (HTTP Basic), returns the household's people: `[{ "id": "6f1c…", "name": "Ana", "isChild": true, "uri": "hh://hub/person/6f1c…" }]`. Apps store person ids, never their own copy of people, and may cache the list for a few minutes.

## 6. MCP conventions

- **Transport**: Streamable HTTP at `mcp.url`; stateless servers are fine.
- **Guidelines**: a `get_guidelines` tool, and the same text as the resource `hh://<app>/guidelines`: how to keep the app's data consistent, and what to clarify with the user, most important first.
- **Instructions** (sent at the handshake) start with the app's name and stay about the app: other apps' servers are connected to the same model.
- **Tools**: `snake_case`, verb first (`list_trips`, `complete_chore`), no app prefix (clients add it). Annotate them (`readOnlyHint`, `destructiveHint`, `idempotentHint`).
- **Arguments**: a `null` for an optional parameter that doesn't take `null` means the argument was left out (some clients send empty arguments as `null`); where `null` has a meaning ("null clears the note"), it keeps it.
- **Results**: JSON. Records carry their `uri`. Days are `YYYY-MM-DD`; instants ISO 8601 with offset. People are person ids, with names for reading.
- **What the user said wins**: knowledge a member recorded (a note, a rule) is never overwritten silently; a conflict is reported, and changed only on an explicit override.

## 7. Versions

`standard` is this document's version. Additions that old apps can ignore keep the number; anything that breaks an app raises it, and the hub then accepts both for a while.
