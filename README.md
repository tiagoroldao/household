# Household

Self-hosted apps for a household, each with its own data and pages, and an MCP server so the household's LLM clients (Claude and others) can use them. One hub holds the people and decides who and what may act in which app.

```
                         ┌──────────── hub ────────────┐
  members ── sign in ──► │ people · accounts · apps     │ ◄── MCP: list_apps, list_people, resolve_link
                         │ OAuth 2.1 / OpenID provider  │
                         └──────┬──────────────┬────────┘
                    tokens for one app    people, introspection
              ┌─────────────────┼──────────────┼─────────────────┐
              ▼                 ▼              ▼                 ▼
           basket            journal         chores        (an app elsewhere)
        lists, trips,     private diary   who does what     follows the same
        prices (MCP)          (MCP)        and when (MCP)       standard
```

| | |
|---|---|
| [`apps/hub`](apps/hub) | People, accounts, the app registry, sign-in for every app, consent and tokens for MCP clients, links |
| [`apps/basket`](apps/basket) | Shopping lists, trips and receipts read by an LLM, prices across stores |
| [`apps/journal`](apps/journal) | The household's diary: private entries by default, every access logged |
| [`apps/chores`](apps/chores) | Chores, schedules, who did what |
| [`templates/app`](templates/app) | A working app to start from: `npm run new:app` |
| [`packages/kit`](packages/kit) | The standard in code: manifest, links, token checks, sign-in, MCP conventions, test helpers |
| [`packages/ui`](packages/ui) | Design tokens and base components |
| [`packages/config`](packages/config) | ESLint and Prettier settings |

- **The standard** every app follows, here or elsewhere: [docs/standards/household-app.md](docs/standards/household-app.md)
- Decisions: [docs/adr/](docs/adr/) (each app has its own too)
- UI: [docs/ui.md](docs/ui.md) · Coding standards: [CODING_STANDARDS.md](CODING_STANDARDS.md)

## Development

Requires Node 24.

```sh
npm ci
for app in hub basket journal chores; do
  (cd apps/$app && cp -n .env.example .env && node ace generate:key && node ace migration:run)
done
npm run dev                      # the kit, the hub and every app; `npm run dev -- hub basket` for some
```

Then:

1. Nobody signs up: the household is private. On its first start the hub logs a one-time link (valid 24 hours, a new one each restart until used): open it and make the first account, an admin. Everyone else joins through an invite link an admin makes in **People**.
2. In the hub's **Apps**, add each app by its URL (`http://localhost:3333` Basket, `:3350` Journal, `:3360` Chores) and put the secret it shows in that app's `.env` as `HUB_CLIENT_SECRET`. Restart `npm run dev`.
3. Open an app: it sends you to the hub to sign in, once for all of them.

| Command | What it does |
|---|---|
| `npm run dev` | The kit compiling on change, the hub and apps with hot reload |
| `npm run check` | Every workspace's lint, typecheck and tests: run before committing (there is no CI) |
| `npm run new:app -- <id> "<Name>" <port>` | A new app in `apps/<id>` from the template |
| `npm test -w <app>` | One app's tests |

Ports: hub 3330, Basket 3333, template 3340, Journal 3350, Chores 3360; each test server uses the next port.

### Public names in development

LLM clients like claude.ai, and phones, need HTTPS names. A [Cloudflare tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) gives the dev servers stable ones, with no open ports. Once:

```sh
cloudflared tunnel login                         # pick your domain
cloudflared tunnel create household-dev
for h in hub basket journal chores; do cloudflared tunnel route dns household-dev hh-$h.example.com; done
```

Then write `~/.cloudflared/household-dev.yml`. It stays out of the repository, and `HOUSEHOLD_TUNNEL_CONFIG` points elsewhere:

```yaml
tunnel: <tunnel id>
credentials-file: /Users/<you>/.cloudflared/<tunnel id>.json
ingress:
  - { hostname: hh-hub.example.com, service: http://localhost:3330 }
  - { hostname: hh-basket.example.com, service: http://localhost:3333 }
  - { hostname: hh-journal.example.com, service: http://localhost:3350 }
  - { hostname: hh-chores.example.com, service: http://localhost:3360 }
  - service: http_status:404
```

In each app's `.env`, set `APP_URL` to its public name and `HUB_URL` to the hub's. The hub's URL is the issuer, so sign in through the public names, not `localhost`. Register the apps in the hub by their public names. Run `npm run tunnel` next to `npm run dev`. Vite's hot reload doesn't pass through the tunnel: reload the page.

## Connecting an LLM

Every app's MCP endpoint is `<app URL>/mcp`; the hub's is `<hub URL>/mcp` (which apps exist, the people, resolving links).

- **Clients with MCP OAuth** (claude.ai connectors, Claude Code, the MCP inspector): clients can't register themselves, so an admin first adds the client in the hub (**Clients**), which shows a client ID and secret. Give the client the URL, and the ID and secret (claude.ai: the connector's advanced settings; Claude Code: `claude mcp add --transport http --client-id <ID> --client-secret --callback-port 33418 <name> <URL>`). You sign in and choose what it may do in that app: nothing, read, or read and change. Review and disconnect clients in the hub (Access).
- **Other clients**: make a personal token in the hub (Access), choosing per app, and send it as `Authorization: Bearer <token>` or as `<app URL>/mcp/<token>`.

## Running it

Docker Compose runs the hub and the apps; Caddy in front gets their HTTPS certificates. Remote MCP clients, the phone camera and installing apps need HTTPS. Each service keeps its SQLite database (and Basket its receipt photos) under `./data/<service>`; back that folder up. One `Dockerfile` builds any app: `docker build --build-arg APP=basket .`

```sh
cp deploy/household.env.example .env    # hostnames, keys, and which Caddy (below)
# The services run as uid 1000; Docker would make missing folders root's
mkdir -p data/hub data/basket data/journal data/chores && chown -R 1000:1000 data
docker compose up -d --build
```

Register the apps in the hub as in development, with their public URLs, put their secrets in `.env`, and `docker compose up -d` again. The DNS name of the hub and each app points at the server (A and AAAA; on Cloudflare, "DNS only").

`.env`'s `COMPOSE_FILE` says what sits in front:

- **A Caddy of its own** (`compose.yaml:compose.caddy.yaml`, the default): household binds ports 80 and 443. For a server with nothing else on it.
- **A Caddy shared with other projects** (`compose.yaml:compose.shared-proxy.yaml`): [`deploy/edge/`](deploy/edge/) is a Caddy that belongs to the server and serves every project on it from one site file each. Household's services listen on loopback ports (`HUB_PORT` 3430, `BASKET_PORT` 3433, `JOURNAL_PORT` 3450, `CHORES_PORT` 3460 by default) and reach each other by their public names through it. Install the shared Caddy once ([deploy/edge/README.md](deploy/edge/README.md)), then:

  ```sh
  docker compose up -d --build
  deploy/caddy-site.sh > /opt/edge/sites/household.caddy
  docker exec edge-caddy caddy reload --config /etc/caddy/Caddyfile
  ```

  Write the site file again after changing a hostname or a port.

## An app outside this repository

Implement [the standard](docs/standards/household-app.md): serve a manifest, verify the hub's tokens for your audience, read people from the hub, serve link summaries, and register in the hub by URL. In TypeScript, `@household/kit` does most of it; [templates/app](templates/app) shows the whole shape.
