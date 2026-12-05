# The hub: one place for people, accounts and access

Status: accepted, 2026-12-05

Each app had its own accounts and tokens (Basket's ADR 0003). With several apps, members would sign up everywhere, and an LLM client connected to all of them would hold a token per app with no shared boundary. So `apps/hub` is the household's **OAuth 2.1 / OpenID Connect provider** ([oidc-provider](https://github.com/panva/node-oidc-provider)) and directory:

- **People and accounts** live in the hub only. Apps store person ids (`GET /api/people`).
- **Apps' pages** sign members in with OpenID Connect (code + PKCE, the app's id and secret). One hub session signs a member in to every app; signing out of one app signs out of the hub.
- **MCP clients** follow the MCP authorization spec: the app answers 401 with its protected resource metadata (RFC 9728), the client finds the hub, and the member signs in and consents. Clients don't register themselves (see below). Tokens are **JWTs bound to one app** (resource indicators, RFC 8707: `aud` is the app's URL), with scopes `<app>:read` / `<app>:write`. Apps verify them against the hub's JWKS, with no call to the hub.
- **Personal tokens** (`hhp_…`) for clients that can't do OAuth: made in the hub with scopes across apps; an app checks one with `POST /api/introspect` and learns only its own scopes.

## Boundaries

- Per app and per scope: chosen by the member at consent (read only, read and change, none). Private apps (`sensitivity: private`) are never pre-selected.
- Per record: apps decide from the token's `person` (a private journal entry is its author's).
- Read-only clients see read-only tools: the kit hides write tools.
- The hub's own MCP server (`hub:read`) resolves links only into apps the client could read anyway.
- Members review and revoke connected clients and tokens in the hub (Access). A revoked client's access token stays valid until it expires (one hour): the price of verifying JWTs locally.

## Consequences

- The hub's URL is the issuer: changing it invalidates every token and registration.
- Apps need `HOUSEHOLD_APP_ID`, `HUB_URL` and `HUB_CLIENT_SECRET`, and must reach the hub over HTTP (JWKS, introspection, people).
- **Private, invite only** (amended 2026-12-05). The household isn't a public service: nobody signs up, and no client registers itself.
  - The first account comes from a one-time admin invite the hub logs at startup while it has no accounts (24 hours; a fresh link each restart).
  - Everyone else joins from an admin's invite link (7 days, used once), as someone new or as a person already in the household.
  - Dynamic client registration (RFC 7591) is off. An admin adds each MCP client in the hub and pastes its client ID and secret into the client (claude.ai and Claude Code accept them). It costs a step per client, and closes the open registration endpoint, and the pile of unused clients it leaves.
  - Removing a client deletes its grants and tokens; its access tokens stay valid until they expire, as for any revoked client.
