#!/bin/sh
# Genera .env.production a partir de las variables que Jenkins cargó desde la credencial
# del ambiente (envCredentials). Next lo copia a la salida standalone y lo lee al arrancar;
# una variable inyectada por el servidor tiene prioridad sobre este archivo.
# Así los secretos no pasan por --build-arg ni aparecen en la consola.
# OJO: quedan dentro de la imagen. No usar "set -x".
set +x
set -eu

fail() {
  echo "write-env: $1" >&2
  exit 1
}

env_name="${TARGET_ENV:-}"
[ -n "$env_name" ] || fail "falta TARGET_ENV"

case "${DATABASE_URL:-}" in
  mysql://* | mariadb://*) ;;
  "") fail "falta DATABASE_URL en la credencial del ambiente" ;;
  *) fail "DATABASE_URL debe empezar con mysql:// o mariadb:// (no se acepta server=...;)" ;;
esac
[ -n "${UNIFI_API_URL:-}" ] || fail "falta UNIFI_API_URL en la credencial del ambiente"

keys="DATABASE_URL UNIFI_API_URL UNIFI_AUTH_DURATION UNIFI_TIMEOUT_MS"
if [ "${ENABLE_UNIFI_MOCK:-}" = "true" ]; then
  [ "$env_name" = "qa" ] || fail "ENABLE_UNIFI_MOCK solo se permite en qa"
  echo "write-env: ATENCIÓN, QA queda con el mock de UniFi habilitado"
  keys="$keys ENABLE_UNIFI_MOCK UNIFI_MOCK_STATUS_SCENARIO UNIFI_MOCK_AUTH_SCENARIO UNIFI_MOCK_DELAY_MS"
fi

output=".env.production"
: > "$output"
written=""
for key in $keys; do
  eval "value=\${$key:-}"
  # Una variable vacía no se escribe: la app usa su valor por defecto.
  [ -n "$value" ] || continue
  case "$value" in
    *"'"*) fail "$key contiene una comilla simple; en una URL usar %27" ;;
  esac
  # Next expande las referencias \$VAR de los .env: el signo se escapa.
  escaped=$(printf '%s' "$value" | sed 's/\$/\\$/g')
  printf "%s='%s'\n" "$key" "$escaped" >> "$output"
  written="$written $key"
done

echo "write-env: $output generado para $env_name con:$written"
