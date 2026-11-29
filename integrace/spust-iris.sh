#!/usr/bin/env bash
# Dosyta · spustí InterSystems IRIS for Health s FHIR serverem v Dockeru a nahraje smyšlené pacienty a ukázkový oběd.
#
#   integrace/spust-iris.sh            sestaví image (poprvé pár minut), spustí kontejner, počká na FHIR, nahraje pacienty
#   integrace/spust-iris.sh zastav     zastaví kontejner (data v něm zůstanou)
#   integrace/spust-iris.sh smaz       zastaví a smaže kontejner (příště se začne načisto)
#
# FHIR R4: http://localhost:32783/fhir/r4/metadata · R5: …/fhir/r5 · přihlášení _SYSTEM / SYS (komunitní výchozí)
set -euo pipefail

ZDE="$(cd "$(dirname "$0")" && pwd)"
cd "$ZDE/iris"
FHIR_URL="${DOSYTA_FHIR_URL:-http://localhost:32783/fhir/r4}"
FHIR_USER="${DOSYTA_FHIR_USER:-_SYSTEM}"
FHIR_PASS="${DOSYTA_FHIR_PASS:-SYS}"

case "${1:-}" in
  zastav) docker compose stop; exit 0 ;;
  smaz)   docker compose down; exit 0 ;;
  "")     ;;
  *)      echo "Neznámá volba: $1 (použij: zastav, smaz)"; exit 2 ;;
esac

# Docker Desktop: když neběží, spustíme ho a počkáme
if ! docker info >/dev/null 2>&1; then
  echo "Docker neběží, spouštím Docker Desktop…"
  open -a Docker 2>/dev/null || true
  for _ in $(seq 1 90); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || { echo "Docker se nespustil. Spusť Docker Desktop ručně a zkus to znovu."; exit 1; }
fi

echo "Sestavuji a spouštím IRIS for Health (poprvé stáhne image 1,6 GB a asi 8 minut instaluje FHIR server)…"
docker compose up -d --build

echo -n "Čekám na FHIR server $FHIR_URL "
for i in $(seq 1 150); do
  if curl -fsS -u "$FHIR_USER:$FHIR_PASS" -H 'Accept: application/fhir+json' "$FHIR_URL/metadata" -o /dev/null 2>/dev/null; then
    echo " připraveno."
    break
  fi
  [ "$i" -eq 150 ] && { echo; echo "FHIR server neodpověděl do 5 minut. Log: docker logs dosyta-iris"; exit 1; }
  echo -n "."
  sleep 2
done

python3 "$ZDE/nahraj-pacienty.py"

cat <<KONEC

IRIS FHIR běží:
  R4 (čte NIS):            $FHIR_URL/metadata
  R5 (NutritionIntake):    ${FHIR_URL%/r4}/r5/metadata
  Portál IRIS:             http://localhost:32783/csp/sys/UtilHome.csp   (_SYSTEM / SYS)
Aplikace:                  python3 aplikace/server.py  →  http://localhost:8787/#/nis
Test:                      python3 integrace/test_fhir.py
KONEC
