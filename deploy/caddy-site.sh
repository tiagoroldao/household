#!/bin/sh
# Household's site file for a shared Caddy (deploy/edge/), from .env: each
# public name to its service's loopback port (compose.shared-proxy.yaml).
#
#   deploy/caddy-site.sh > /opt/edge/sites/household.caddy
#   deploy/caddy-site.sh path/to/.env > …
#
# Then reload the shared Caddy (deploy/edge/README.md).
set -eu

env_file=${1:-.env}
[ -f "$env_file" ] || { echo "No $env_file: copy deploy/household.env.example" >&2; exit 1; }

# A value from .env (the last one wins, as in Compose), or a default
get() {
  value=$(sed -n "s/^$1=//p" "$env_file" | tail -n 1 | sed -e 's/^["'\'']//' -e 's/["'\'']$//')
  if [ -n "$value" ]; then echo "$value"; elif [ $# -gt 1 ]; then echo "$2"; else
    echo "Set $1 in $env_file" >&2
    exit 1
  fi
}

site() {
  printf '%s {\n\treverse_proxy 127.0.0.1:%s\n}\n\n' "$1" "$2"
}

hub=$(get HUB_HOST)
basket=$(get BASKET_HOST)
journal=$(get JOURNAL_HOST)
chores=$(get CHORES_HOST)

echo "# Household (written by deploy/caddy-site.sh from .env; write it again rather than editing)."
echo "# No access log: the URLs name journal entries and the like, for a private household."
echo
site "$hub" "$(get HUB_PORT 3430)"
site "$basket" "$(get BASKET_PORT 3433)"
site "$journal" "$(get JOURNAL_PORT 3450)"
site "$chores" "$(get CHORES_PORT 3460)"
