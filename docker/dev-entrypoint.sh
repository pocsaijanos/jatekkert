#!/bin/sh
# Dev-konténer belépési pont: csak akkor futtat `npm ci`-t, ha a package-lock.json változott,
# vagy a node_modules volume még üres. Így a `docker compose up` gyors marad.
set -eu
STAMP=node_modules/.lock-hash
HASH=$(sha256sum package-lock.json | cut -d' ' -f1)
if [ ! -f "$STAMP" ] || [ "$(cat "$STAMP")" != "$HASH" ]; then
  echo "[dev] package-lock.json változott vagy üres a node_modules → npm ci"
  npm ci
  echo "$HASH" > "$STAMP"
fi
exec "$@"
