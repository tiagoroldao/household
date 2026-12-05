# Links between apps: `hh://` URIs, resolved by their owner

Status: accepted, 2026-12-05

A journal entry mentions a shopping trip; a chore relates to a product. Copying data between apps would leave stale copies and break private apps' promise. So a record names another with a **link**, `hh://<app>/<type>/<id>`, and stores only that (and maybe a label).

- The app that owns a record serves its summary (`GET /links/summary?uri=…`, bearer token for that app) and the same as an MCP resource.
- The hub opens a link for a person (`/links/open?uri=…` → the record's page, from the app's manifest) and resolves one for a program (`/api/links`, MCP `resolve_link`), minting a short token for the owning app on the member's behalf, only where the client may read that app.
- People are links too: `hh://hub/person/<id>`.

## Consequences

- A link outlives renames; a deleted record resolves to 404, and the linking app shows the stored label.
- Apps outside the repository join by serving the same endpoint and resource.
