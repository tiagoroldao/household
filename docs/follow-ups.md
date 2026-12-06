# Platform follow-ups

Deferred work and ideas for the hub, kit and standard (apps keep their own in `apps/<id>/docs/follow-ups.md`).

- **Revocation lag.** A disconnected client's JWT access token works until it expires (one hour). If that matters: shorter access tokens, or apps asking the hub's introspection for tokens of private apps.
- **Dev cookies on localhost.** Browsers share cookies across ports, so every app's `XSRF-TOKEN` collides in development (session cookies are named per app). Working in two apps' tabs at once can fail a form with a CSRF error; reload the page. Production uses a host per app.
- **Time zone.** "Today" is each server's `TZ`. A household time zone in the hub (discovery) would let apps agree.
- **Link reads in the audit hook.** `onToolCall` sees tool calls only; private apps log link reads in their `summarize` (journal). The kit could call one hook for both.
- **Accounts.** No password change or reset yet, and no way to remove a person or demote an admin from the pages.
- **People in every app's MCP.** Chores has its own `list_people`; the kit could offer it to every app that assigns people.
- **Standard version 2 candidates.** A household time zone; an events/webhook channel so apps learn about each other's changes.
- **The shared Caddy has two descriptions.** `deploy/edge/` is the server's shared Caddy (decided 2026-12-06 to keep it here for now); Maso Gestionale's `docs/demo-server.md` carries a minimal copy of the same `compose.yaml` and `Caddyfile`, as it can't depend on this repository. A change to one should go to the other, until it moves to a repository of its own that both point to.
