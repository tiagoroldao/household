# Household accounts, and access tokens for MCP

Status: superseded by the platform's [ADR 0002](../../../../docs/adr/0002-hub-as-identity-provider.md), 2026-12-05: members sign in through the household hub, and MCP clients use OAuth or personal tokens from it.

Accepted 2026-12-04.

The prototype had one shared secret (`BASKET_TOKEN`) for both the web app and MCP. Basket now has **household members**: each signs in to the web app with email and password (session cookie), and creates **access tokens** for their MCP clients in Settings.

- All members see and edit the same data; there are no roles or per-member data.
- A token is shown once, stored hashed (AdonisJS access tokens, prefix `bsk_`), and revocable. It is sent as `Authorization: Bearer`, or as the last path segment (`/mcp/<token>`) for clients that only take a URL, such as claude.ai's custom connectors. Treat that URL as a password.
- The first member is created at `/setup` on a fresh install; later ones from Settings.

## Consequences

- Revoking one client no longer means rotating the secret everywhere.
- Several households would need data scoped by household: not planned (docs/follow-ups.md).
- MCP OAuth (for clients that support it) could replace the URL token later.
