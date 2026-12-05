# Hub

The household's directory and identity provider ([platform ADR 0002](../../docs/adr/0002-hub-as-identity-provider.md)): people and accounts, the app registry, sign-in for every app, consent and tokens for MCP clients, and links between apps. It implements the hub's side of [the standard](../../docs/standards/household-app.md).

## Pages

- **Apps**: the household's apps. Admins add one by URL (the hub reads its manifest and shows the secret for the app's `HUB_CLIENT_SECRET`), read its manifest again, rotate its secret, remove it.
- **People**: everyone in the household. Admins add people who don't sign in (children), and make invite links (7 days, used once) for someone new or someone already here; the invited person picks their own email and password. Nobody signs up.
- **Clients**: MCP clients (claude.ai, Claude Code, Gemini…), added by admins; each gets a client ID and, unless public, a secret shown once. Admins edit a client's name and redirect addresses; removing one disconnects it for every member. A client added without a redirect address (when the client doesn't publish it) learns it on its first sign-in: the hub asks the admin to allow the address it asked for, then carries on. Refused OAuth requests are logged with the client and the address it asked for.
- **Access**: a member's connected clients (what each may do in which app; disconnect) and personal tokens (per app: none, read, read and change).
- Sign-in and consent screens for OpenID Connect; `/invite/<token>` makes an account from an invite. On a fresh install the hub logs a one-time admin invite at startup (valid 24 hours; `HUB_ADMIN_EMAIL` fills in its email).

## For apps and programs

| | |
|---|---|
| `/.well-known/openid-configuration`, `/.well-known/oauth-authorization-server` | Discovery; endpoints under `/oidc/*` (authorize, token, JWKS, end session); no dynamic registration |
| `GET /.well-known/household.json` | The household: hub URLs and every app's manifest |
| `POST /api/introspect` | Personal tokens, for an app (HTTP Basic: app id and secret); shows only that app's scopes |
| `GET /api/people` | The people, for an app (HTTP Basic) |
| `GET /api/links?uri=` | A link's summary, for a member or a `hub:read` token |
| `GET /links/open?uri=` | Redirects to a linked record's page |
| `/mcp` | MCP (`hub:read`): `list_apps`, `list_people`, `resolve_link`, `get_guidelines` |

## How it's built

- `app/oidc/provider.ts`: [oidc-provider](https://github.com/panva/node-oidc-provider) configuration: resource indicators (one audience per app, JWT access tokens), no dynamic client registration (admins add clients: `app/services/clients.ts`), PKCE always, refresh tokens for clients that ask.
- `app/oidc/mount.ts`: sends `/oidc/*` and discovery to oidc-provider before Adonis (`bin/server.ts`, and the tests' server).
- `app/oidc/adapter.ts`: oidc-provider's storage in SQLite (`oidc_payloads`); registered apps, and the clients admins added, are its clients.
- `app/controllers/interactions_controller.ts`: sign-in (the hub's own session) and consent (skipped for the household's apps; private apps start at "no access").
- `app/services/`: apps, people, personal tokens, grants (connected clients), links, signing keys (made on first run, kept in `signing_keys`).

## Development

```sh
cd apps/hub
cp .env.example .env && node ace generate:key
node ace migration:run
npm run dev            # http://localhost:3330
```

`APP_URL` is the issuer: apps and tokens depend on it, so don't change it once apps are registered. Tests (`npm test`) run the whole OAuth flow against the test server, including an MCP client's consent, and invites.
