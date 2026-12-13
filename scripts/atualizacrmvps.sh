#!/usr/bin/env bash
# Publica o CRM na VPS sem derrubar o que está no ar durante a construção.
#
# A versão que atende fica em $LIVE/.next. A nova é construída num worktree
# ao lado. Só depois do build pronto o serviço para, a pasta troca, e o
# serviço volta. Se a nova não responder, a anterior volta ao lugar.
#
# Uso, na VPS:  bash scripts/atualizacrmvps.sh
# Do Mac, o skill /atualizacrmvps faz o push e chama este arquivo.
set -euo pipefail

LIVE="${MOOPE_LIVE:-/opt/moopecrm}"
BUILD="${MOOPE_BUILD:-/opt/moopecrm-build}"
SERVICE="${MOOPE_SERVICE:-moopecrm}"
PORT="${MOOPE_PORT:-3666}"
export PATH="/opt/node22/bin:${PATH}"

cd "$LIVE"
git fetch origin main

if [ -d "$BUILD" ]; then
  git worktree remove --force "$BUILD" 2>/dev/null || rm -rf "$BUILD"
fi
git worktree prune
git worktree add --detach "$BUILD" origin/main

cd "$BUILD"
ln -sfn "$LIVE/.env" .env
if [ -f "$LIVE/.env.local" ]; then
  ln -sfn "$LIVE/.env.local" .env.local
fi
pnpm install --frozen-lockfile
pnpm build

mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static
cp -a .next/static .next/standalone/.next/static
if [ -d public ]; then
  rm -rf .next/standalone/public
  cp -a public .next/standalone/public
fi

# --- a versao nova ja existe; so agora a troca ---
rotacionou=0
restaurar() {
  if [ "$rotacionou" != 1 ]; then
    return 0
  fi
  systemctl stop "$SERVICE" || true
  rm -rf "$LIVE/.next"
  if [ -d "$LIVE/.next-anterior" ]; then
    mv "$LIVE/.next-anterior" "$LIVE/.next"
  fi
  systemctl start "$SERVICE" || true
}
trap restaurar ERR

rm -rf "$LIVE/.next-anterior"
systemctl stop "$SERVICE"
rotacionou=1
if [ -d "$LIVE/.next" ]; then
  mv "$LIVE/.next" "$LIVE/.next-anterior"
fi
mv "$BUILD/.next" "$LIVE/.next"
systemctl start "$SERVICE"
sleep 4
if ! systemctl is-active --quiet "$SERVICE"; then
  echo "servico nao subiu" >&2
  exit 1
fi
codigo="$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/")"
echo "local:${codigo}"
if [ "$codigo" != "307" ] && [ "$codigo" != "200" ]; then
  echo "resposta inesperada: ${codigo}" >&2
  exit 1
fi
trap - ERR
rotacionou=0

cd "$LIVE"
git merge --ff-only origin/main
echo "HEAD:$(git rev-parse --short HEAD)"
