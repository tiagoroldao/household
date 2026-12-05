#!/bin/sh
# Apply pending migrations, then start the app.
set -e
node ace migration:run --force
exec "$@"
