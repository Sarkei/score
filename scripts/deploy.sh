#!/usr/bin/env bash
#
# Deploy ScoreTab: Image aus dem Repo bauen, Compose in der Produktion neu starten, prüfen.
#
# Gebaut wird aus SOURCE_DIR (dieses Repo), gestartet wird in COMPOSE_DIR mit der echten
# .env. Wer im Compose-Verzeichnis baut, baut dessen alte Code-Kopie — der Grund, warum
# ScoreTab bis 12.12.2026 wochenlang einen alten Stand ausgeliefert hat.
#
# Rollback: der vorherige Stand liegt als Image-Tag rollback-<datum>-<sha>.
#   docker image tag score-scoretab:rollback-… score-scoretab:latest && docker compose up -d --no-build scoretab

set -euo pipefail

COMPOSE_DIR="${COMPOSE_DIR:-/volume1/docker/compose_files/score}"
SOURCE_DIR="${SOURCE_DIR:-/volume1/docker/compose_files/score}"
IMAGE="${IMAGE:-score-scoretab:latest}"
HEALTH_URL="${HEALTH_URL:-https://score.nas-timgreen.com/api/version}"

# Im Agent-Container ist /volume1 nicht sichtbar, dort liegt es unter /host.
[ -d "$COMPOSE_DIR" ] || COMPOSE_DIR="/host/compose_files/score"
[ -d "$SOURCE_DIR" ] || SOURCE_DIR="$(cd "$(dirname "$0")/.." && pwd)"

cd "$SOURCE_DIR"
SHA="$(git rev-parse --short HEAD 2>/dev/null || echo nogit)"
VERSION="$(python3 -c 'import json;print(json.load(open("package.json"))["version"])' 2>/dev/null || echo 0.0.0)"
TAG="$(date +%Y%m%d)-$SHA"

if docker image inspect "$IMAGE" >/dev/null 2>&1; then
  docker image tag "$IMAGE" "score-scoretab:rollback-$TAG"
  echo "[deploy] vorheriger Stand gesichert als rollback-$TAG"
fi

docker build \
  --build-arg "GIT_SHA=$SHA" \
  --build-arg "APP_VERSION=$VERSION" \
  -t "$IMAGE" \
  -t "score-scoretab:$TAG" \
  .

cd "$COMPOSE_DIR"
docker compose up -d --no-build --no-deps scoretab

for i in $(seq 1 60); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    echo "[deploy] live nach $((i * 2))s — $VERSION ($SHA)"
    curl -fsS "$HEALTH_URL"; echo
    exit 0
  fi
  sleep 2
done

echo "[deploy] FEHLGESCHLAGEN: $HEALTH_URL antwortet nicht" >&2
docker inspect -f '{{.State.Status}} {{.State.Health.Status}}' scoretab >&2 || true
exit 1
