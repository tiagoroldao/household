# A shared Caddy

One Caddy in front of every project on a server: it binds ports 80 and 443, gets and renews each site's certificate, and proxies to the project. Each project brings one site file, so installing, updating or removing one never touches another's routing. It belongs to the server, not to a project; it lives here because household was the first to need it.

Projects using it: household (`compose.shared-proxy.yaml`, site file from `deploy/caddy-site.sh`), Maso Gestionale (its `compose.shared-proxy.yaml`, site file from `maso proxy-site`).

## Install, once per server

As root, with Docker Engine and Compose:

```sh
mkdir -p /opt/edge/sites
# from a checkout of household, or copy the two files over
cp deploy/edge/compose.yaml deploy/edge/Caddyfile /opt/edge/
cd /opt/edge && docker compose up -d
```

The firewall must allow TCP 80 and 443 (UDP 443 for HTTP/3, optional). Caddy is on the server's own network, so a `ufw` on the server applies to it, as does the provider's firewall.

Each site's DNS name must point at the server (A and AAAA, Cloudflare "DNS only", grey cloud) before its file is added: Caddy gets the certificate from Let's Encrypt on port 80 (HTTP-01).

## Adding or changing a site

Put the project's file in `/opt/edge/sites/<project>.caddy`, then reload, which keeps connections and certificates:

```sh
docker exec edge-caddy caddy reload --config /etc/caddy/Caddyfile
```

A file Caddy can't read is refused by the reload, and the running sites stay as they were: check `docker logs edge-caddy` after it. Removing a project: delete its file and reload.

What a site file must do:

- **Proxy to an address the server reaches**: a port the project publishes on `127.0.0.1`, or the project's container at a fixed address on a Compose network of its own (Caddy is on the server's network, so it reaches both).
- **Leave forwarded headers to Caddy.** `reverse_proxy` sets `X-Forwarded-For`, `-Proto` and `-Host` itself and ignores those a visitor sends (no `trusted_proxies` here), so an app may trust them from Caddy's address.
- **Log what the project needs**: add `log` for an access log (`docker logs edge-caddy`; Caddy redacts `Authorization` and `Cookie`). Without it, nothing is logged.

## Logs

`docker logs edge-caddy` (three files of 10 MB, the oldest dropped). Every site's access log goes there, one JSON line a request with its host.
