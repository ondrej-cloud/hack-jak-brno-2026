#!/bin/bash
# Dosyta · video „průchod aplikací“ jedním příkazem: natočit → surové video → karty a titulky → hudba → střih → náhled.
# Výstup: podklady/odevzdani/dosyta-pruchod.mp4 a dosyta-pruchod.jpg. Mezivýsledky do PRACOVNI (výchozí: dočasná složka).
#
# Potřebuje: běžící IRIS v Dockeru (integrace/spust-iris.sh), Google Chrome, Node 22+, ffmpeg, python3.
# Server aplikace si skript spustí sám (ukázkový režim, bez klíče) a po sobě zastaví.
# Uložení na Stanici zapíše do IRIS novou verzi ukázkového oběda 4127; na konci se ukázkový stav vrátí (nahraj-pacienty.py).
#
# Použití: podklady/odevzdani/video/vyrob.sh [pracovní složka]
set -euo pipefail
ZDE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$ZDE/../../.." && pwd)"
PRACOVNI="${1:-${TMPDIR:-/tmp}/dosyta-video}"
mkdir -p "$PRACOVNI"
VYSTUP="$REPO/podklady/odevzdani/dosyta-pruchod.mp4"
NAHLED="$REPO/podklady/odevzdani/dosyta-pruchod.jpg"

curl -sf -o /dev/null http://127.0.0.1:32783/fhir/r4/metadata || { echo "IRIS neběží (integrace/spust-iris.sh)"; exit 1; }

SERVER_PID=""
if ! curl -sf -o /dev/null http://127.0.0.1:8787/api/stav; then
  (cd "$REPO" && exec python3 aplikace/server.py --ukazka) > "$PRACOVNI/server.log" 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 1 50); do curl -sf -o /dev/null http://127.0.0.1:8787/api/stav && break; sleep 0.2; done
fi
uklid() { [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true; }
trap uklid EXIT

echo "== 1/6 natáčení"
node "$ZDE/nahraj.mjs" "$PRACOVNI/zaznam"
echo "== vrátit ukázková data v IRIS"
(cd "$REPO" && python3 integrace/nahraj-pacienty.py)
echo "== 2/6 surové video"
python3 "$ZDE/surove.py" "$PRACOVNI/zaznam"
echo "== 3/6 karty a titulky"
node "$ZDE/karty.mjs" "$PRACOVNI/karty"
echo "== 4/6 hudba"
DELKA=$(python3 -c "import json,sys; c=json.load(open(sys.argv[1])); print(round(4.0-0.6+c['delka']-0.8+5.2, 3))" "$PRACOVNI/zaznam/casy.json")
python3 "$ZDE/hudba.py" "$PRACOVNI/hudba" "$DELKA"
echo "== 5/6 střih"
python3 "$ZDE/sestav.py" "$PRACOVNI/zaznam" "$PRACOVNI/karty" "$PRACOVNI/hudba" "$VYSTUP"
echo "== 6/6 náhled"
# snímky do náhledu ze surového záznamu (bez titulků): výsledek po složkách a nový řádek v NIS
ffmpeg -v error -y -ss "$(python3 -c "import json,sys; c=json.load(open(sys.argv[1])); print(c['vysledek']+2.6)" "$PRACOVNI/zaznam/casy.json")" -i "$PRACOVNI/zaznam/surove.mp4" -frames:v 1 -q:v 2 "$PRACOVNI/nahled-a.jpg"
ffmpeg -v error -y -ss "$(python3 -c "import json,sys; c=json.load(open(sys.argv[1])); print(c['nis']+1.4)" "$PRACOVNI/zaznam/casy.json")" -i "$PRACOVNI/zaznam/surove.mp4" -frames:v 1 -q:v 2 "$PRACOVNI/nahled-b.jpg"
node "$ZDE/karty.mjs" "$PRACOVNI/karty" --nahled "$PRACOVNI/nahled-a.jpg" "$PRACOVNI/nahled-b.jpg"
ffmpeg -v error -y -i "$PRACOVNI/karty/nahled.png" -q:v 2 "$NAHLED"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,pix_fmt,channels,sample_rate -of compact "$VYSTUP"
echo "hotovo: $VYSTUP · $NAHLED"
