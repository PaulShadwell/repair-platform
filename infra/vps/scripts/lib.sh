#!/usr/bin/env bash
# Shared helpers for the VPS scripts (sourced, not executed).

# env_get <env-file> <KEY> [default]
# Reads one value from a tenant env file WITHOUT running the file through the shell.
# Tenant env files are written for `docker compose --env-file`, which accepts things the shell
# does not (e.g. an unquoted value containing a space, such as a mail password). Sourcing such a
# file makes bash try to run part of the value as a command and abort.
env_get() {
  local file="$1" key="$2" default="${3:-}" value
  value="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 | cut -d= -f2- || true)"
  case "$value" in
    \"*\") value="${value#\"}"; value="${value%\"}" ;;
    \'*\') value="${value#\'}"; value="${value%\'}" ;;
    *)
      value="${value%%[[:space:]]#*}"                     # trailing " # comment"
      value="${value%"${value##*[![:space:]]}"}"          # trailing whitespace
      ;;
  esac
  printf '%s' "${value:-$default}"
}
