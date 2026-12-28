#!/bin/bash
# Revisión de un reel antes de añadirlo a la app: la lección (voz y pregunta), lo que se oye en cada plano y los tics.
# Uso (desde la raíz del proyecto):  bash scripts/revisar-reel.sh cap05-l03
ID="$1"; TEMA="${ID%%-*}"; R="Crearvideoviral-PilotoAutomatico/reels/$ID"
node -e '
const u=require("./content/units/'"$TEMA"'.json");const l=u.lessons.find(x=>x.id==="'"$ID"'");
for(const s of l.scenes){console.log("-",s.say);console.log("   ",JSON.stringify(s.visual).slice(0,420))}
const c=l.check;console.log("CHECK:",c.q);c.options.forEach((o,i)=>console.log("  ",c.answer.includes(i)?"✓":" ",o));console.log("  por qué:",c.why)'
T=$(mktemp --suffix=.wav)
for W in "$R"/assets/voice/0[1-9].wav; do
  ffmpeg -y -loglevel error -i "$W" -ar 16000 -ac 1 "$T"
  echo "$(basename "$W") $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W" | cut -c1-4)s: $(whisper-cli -m ~/.cache/hyperframes/whisper/models/ggml-small.bin -l es -nt -f "$T" 2>/dev/null | tr '\n' ' ')"
done; rm -f "$T"
( cd "$R" && ~/.venvs/hyperframes/bin/python ../../_plantilla/herramientas/detectar-tics.py renders/*.mp4 2>&1 | head -5; ls -la --time-style=+%H:%M:%S renders/ | grep mp4 )
n=0; for p in $(pgrep -f "hyperframes|terminar-reel|ffmpeg -threads"); do c=$(readlink /proc/$p/cwd 2>/dev/null); case "$c" in */reels/$ID*) n=$((n+1));; esac; done; echo "procesos aún en la carpeta: $n"
