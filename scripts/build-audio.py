#!/usr/bin/env python3
"""Pone voz a los vídeos con Piper (voz libre, en tu ordenador, sin cuenta ni clave).

Para cada lección sintetiza la narración de cada escena, las une con un respiro entre ellas,
guarda `public/audio/<lección>.mp3` y apunta cuánto dura cada escena en
`src/content/generated/audio.json`. La app usa esas duraciones para que imagen y voz vayan a la vez.

Solo regenera las lecciones cuya narración ha cambiado.

    npm run audio                    todas las lecciones pendientes
    npm run audio -- cap03           solo un tema
    npm run audio -- --voz es_ES-davefx-medium --forzar

Necesita la voz gratis del kit de vídeo instalada (`~/.venvs/crearvideoviral-voz`) y ffmpeg.
"""
import argparse, array, hashlib, json, os, re, subprocess, sys, tempfile, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UNITS = ROOT / "content" / "units"
OUT = ROOT / "public" / "audio"
MANIFEST = ROOT / "src" / "content" / "generated" / "audio.json"
VOCES = Path(os.environ.get("CVV_VOCES") or Path.home() / ".cache" / "crearvideoviral" / "voces")

GAP = 0.38      # silencio entre escenas (s)
TAIL = 0.7      # silencio al final del vídeo (s)
RITMO = 0.9     # length_scale de Piper: < 1 habla más rápido

ap = argparse.ArgumentParser()
ap.add_argument("temas", nargs="*", help="ids de tema (por defecto, todos)")
ap.add_argument("--voz", default="es_ES-davefx-medium")
ap.add_argument("--forzar", action="store_true", help="regenera aunque la narración no haya cambiado")
a = ap.parse_args()

try:
    from piper import PiperVoice, SynthesisConfig
except ImportError:
    sys.exit("Falta Piper. Instálalo con el kit de vídeo: node _plantilla/herramientas/voz-gratis.mjs instalar")
modelo = VOCES / f"{a.voz}.onnx"
if not modelo.exists():
    sys.exit(f"Falta la voz {a.voz} en {VOCES}")

voz = PiperVoice.load(str(modelo))
cfg = SynthesisConfig(length_scale=RITMO)

dicc = {k.lower(): v for k, v in json.loads((ROOT / "scripts" / "pronunciacion.json").read_text("utf8")).items() if not k.startswith("_")}
patron = re.compile(r"(?<![\wáéíóúñ])(" + "|".join(re.escape(k) for k in sorted(dicc, key=len, reverse=True)) + r")(?![\wáéíóúñ])", re.I)


def hablado(texto: str) -> str:
    """La narración tal como debe sonar: sin formato y con la pronunciación corregida."""
    texto = re.sub(r"[`*«»\"]", "", texto)
    return patron.sub(lambda m: dicc[m.group(1).lower()], texto)


def sintetizar(texto: str):
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as t:
        ruta = t.name
    with wave.open(ruta, "wb") as w:
        voz.synthesize_wav(texto, w, syn_config=cfg)
    with wave.open(ruta, "rb") as w:
        sr = w.getframerate()
        m = array.array("h", w.readframes(w.getnframes()))
    os.unlink(ruta)
    umbral = 500
    ini = next((i for i, x in enumerate(m) if abs(x) > umbral), 0)
    fin = len(m) - next((i for i, x in enumerate(reversed(m)) if abs(x) > umbral), 0)
    margen = int(sr * 0.03)
    return m[max(0, ini - margen):min(len(m), fin + margen)], sr


manifest = json.loads(MANIFEST.read_text("utf8")) if MANIFEST.exists() else {}
OUT.mkdir(parents=True, exist_ok=True)
hechas = saltadas = 0

for fichero in sorted(UNITS.glob("*.json")):
    unidad = json.loads(fichero.read_text("utf8"))
    if a.temas and unidad["id"] not in a.temas:
        continue
    for leccion in unidad["lessons"]:
        frases = [hablado(e["say"]) for e in leccion["scenes"]]
        huella = hashlib.sha1(json.dumps([a.voz, RITMO, GAP, frases], ensure_ascii=False).encode()).hexdigest()[:12]
        mp3 = OUT / f"{leccion['id']}.mp3"
        previo = manifest.get(leccion["id"])
        # Lo que ya tiene voz de ElevenLabs no se pisa con la voz gratis, salvo que se fuerce.
        if not a.forzar and previo and mp3.exists() and (previo.get("hash") == huella or previo.get("motor") == "elevenlabs"):
            saltadas += 1
            continue

        pista = array.array("h")
        duraciones = []
        sr = 22050
        for i, frase in enumerate(frases):
            muestras, sr = sintetizar(frase)
            pausa = TAIL if i == len(frases) - 1 else GAP
            pista.extend(muestras)
            pista.extend(array.array("h", [0] * int(sr * pausa)))
            duraciones.append(round(len(muestras) / sr + pausa, 3))

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as t:
            wav = t.name
        with wave.open(wav, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pista.tobytes())
        # Normaliza el volumen (-16 LUFS) para que todos los vídeos suenen igual de alto.
        r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "24000", "-ac", "1", "-b:a", "48k", str(mp3)])
        os.unlink(wav)
        if r.returncode != 0:
            sys.exit(f"ffmpeg ha fallado con {leccion['id']}")

        manifest[leccion["id"]] = {"src": f"/audio/{mp3.name}?v={huella}", "scenes": duraciones, "hash": huella}
        hechas += 1
        print(f"  ✓ {leccion['id']}  {sum(duraciones):.0f} s", flush=True)
        MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), "utf8")

MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), "utf8")
print(f"Voz: {hechas} lecciones generadas, {saltadas} sin cambios.")
