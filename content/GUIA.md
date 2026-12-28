# Guía para escribir contenido

Cada tema es un fichero `content/units/<id>.json`. Contiene **vídeos** (lecciones de 30–50 s, cada una con su pregunta) y el **banco del test** del tema. La app no tiene nada de contenido en el código: todo sale de estos ficheros.

Antes de dar un tema por bueno:

```bash
node scripts/build-content.mjs --check content/units/<id>.json
```

Tiene que salir `✓` sin errores. Los avisos se leen y se corrigen si tienen razón.

## 1. Qué es un vídeo aquí

Un vídeo es una lista de **escenas**. Cada escena tiene lo que dice la voz (`say`) y lo que se ve (`visual`). La app las anima y las sincroniza con la voz; no hay MP4.

Un vídeo enseña **una sola idea** que cabe en una frase (`concept`). Si necesitas un «y además», son dos vídeos.

### Estructura (5–8 escenas, 70–135 palabras de narración en total)

1. **Gancho** (`hook`, siempre la primera). Una frase que abre una pregunta que solo se cierra viendo el vídeo.
2. **La idea**, en 3–5 escenas que construyen una sobre otra. Primero el porqué, luego el cómo.
3. **Cierre** (`recap` o `trap`, siempre la última). Si el concepto tiene una confusión típica de examen, cierra con `trap`.

### Reglas del gancho

- La primera palabra ya es contenido: «Tu…», «Este…», «Si…». Nunca «Hola», «¿Sabías que…?», «En este vídeo…», «Hoy vamos a ver…».
- Usa una de estas fórmulas:
  - **Paradoja:** «Tu servidor tiene 8 GB libres y aun así dice que no queda espacio».
  - **Defecto desmentido:** «`insmod` te da error y no has hecho nada mal».
  - **Afirmación imposible:** «Este fichero no existe en el disco, y aun así lo puedes leer».
  - **Pruébalo:** «Si borras este enlace, tu sistema no arranca».
  - **Detalle escondido:** «¿Te has fijado en el número que hay al final de cada línea de `fstab`?».
- Promete una sola cosa y cúmplela dentro del vídeo.
- Corto: se dice de un tirón.
- Nada de adjetivos vacíos («increíble», «brutal»).

### Reglas de la narración (`say`)

- Se escribe **para el oído**, como se lo contarías a un compañero: tuteo, frases cortas, verbos normales. Método Feynman: primero con palabras llanas, después el término técnico.
- **Sin rutas, símbolos ni flags**: nada de `/`, `--`, acentos graves, `|`, `<`, `>`. La sintaxis exacta va en el `visual`; la voz cuenta qué hace. Bien: «con la opción zeta, además lo comprime». Mal: «con -z».
- Los nombres de comandos sí se dicen tal cual: modprobe, systemd, fstab, tar, grub.
- 5–34 palabras por escena. Voz y pantalla se complementan: la voz no lee lo que ya está escrito.
- Mantén los términos que entran en examen (daemon, runlevel, target, inodo, zona, registro MX…).

### Reglas de fidelidad

- Solo lo que está en las fuentes del tema. Si algo no está en las fuentes, no se inventa.
- Comandos, flags, rutas y números se copian de las fuentes exactamente. Un flag inventado es peor que un vídeo menos.
- Si las fuentes se contradicen o tienen una errata conocida, sigue el apéndice del libro y no hagas de eso una pregunta.

## 2. Tipos de visual

Los límites son de caracteres y existen para que se lea de un vistazo en un móvil. En cualquier texto puedes usar `` `código` `` y `**negrita**`.

| `type` | Para qué | Campos |
|---|---|---|
| `hook` | El gancho | `text` (≤72), `sub`? (≤90) |
| `terminal` | Un comando y lo que devuelve | `title`?, `lines` (1–6): cada una `{ "cmd": "…", "root"?: true }`, `{ "out": "…" }` o `{ "note": "…" }` (≤56) |
| `anatomy` | Desmontar un comando pieza a pieza | `command` (≤44), `parts` (2–5): `{ "token", "label" }`; el `token` debe aparecer literal en `command` |
| `flow` | Una secuencia con orden real | `title`?, `steps` (3–6): `{ "label" (≤26), "sub"? (≤44) }` |
| `compare` | Dos cosas que se confunden | `left` y `right`: `{ "title" (≤20), "points" (2–4, ≤48) }`, `verdict`? (≤80) |
| `file` | Un fichero de configuración | `path` (≤40), `lines` (1–7, ≤48, texto literal sin formato), `highlight`? (índices desde 0), `note`? (≤70) |
| `list` | Una enumeración sin orden | `title`?, `items` (2–5, ≤62) |
| `fact` | Un número o un nombre que hay que saberse | `big` (≤12), `label` (≤64), `sub`? (≤80) |
| `table` | Datos cruzados (niveles RAID, puertos…) | `title`?, `headers` (2–4, ≤16), `rows` (2–5, celdas ≤22), `highlightRow`? |
| `trap` | La trampa de examen | `text` (≤96), `why` (≤120) |
| `recap` | Lo que te llevas | `points` (2–4, ≤64) |

Usa al menos 3 tipos distintos por vídeo y elige el que enseña el mecanismo: un comando se enseña con `terminal` o `anatomy`, no con una lista que lo describe.

## 3. Preguntas

Cada vídeo lleva una pregunta (`check`) y cada tema un banco (`test`, mínimo 20) del que salen las 10 del test.

- **La pregunta del vídeo pide aplicar, no repetir.** El vídeo acaba de decirlo; preguntar lo mismo con las mismas palabras no enseña nada. Plantea un caso: «Copias un módulo nuevo y `modprobe` no lo encuentra. ¿Qué falta?».
- 4 opciones por defecto (3–5 permitidas). `answer` es una lista de índices; con más de uno la pregunta es de respuesta múltiple (como algunas del libro).
- **Distractores plausibles**: el error que cometería alguien que estudió a medias (el comando hermano, el flag vecino, el fichero de otra distro). Nada de opciones absurdas ni «todas las anteriores».
- Todas las opciones con una longitud y un tono parecidos; reparte la posición de la correcta.
- `why` explica por qué la correcta lo es. `whyNot` explica, por índice, por qué falla cada una de las demás. Es lo que se lee al fallar: es donde más se aprende.
- `level`: 1 recordar un dato · 2 aplicarlo a un caso · 3 trampa o caso límite. Dentro del tema, la dificultad sube poco a poco.
- `src`: `libro` (el concepto lo pregunta el libro en sus *review questions*), `practica` (sale de las Unidades Didácticas), `clase` (de las diapositivas), `propia` o `banco` (pregunta nueva sobre un dato que pregunta el banco de test de los compañeros; no lleva etiqueta en la app y puede ir sin `lesson`).
- `lesson`: el id del vídeo que lo explica. Así, al fallar, la app ofrece volver a verlo.
- En el banco del test, cubre **todos** los vídeos del tema y todos los conceptos que el libro pregunta al final del capítulo.

### Las preguntas del libro

El libro es una obra con derechos: **no se copian ni se traducen sus preguntas**. Lo que se hace es escribir una pregunta nueva que evalúe **el mismo dato** (mismo comando, mismo fichero, misma distinción) con enunciado y opciones propios, y marcarla `src: "libro"`. Los hechos no tienen dueño; la redacción sí.

## 4. Ejemplo completo

```json
{
  "id": "cap03-l04",
  "title": "insmod y modprobe no son lo mismo",
  "concept": "Sabrás cuándo un módulo se carga con insmod y cuándo necesitas modprobe.",
  "exam": 3,
  "scenes": [
    {
      "say": "Cargas un módulo con insmod y te da error. No has hecho nada mal: le falta otro módulo.",
      "visual": { "type": "hook", "text": "`insmod` te da error y no has hecho nada mal", "sub": "Al módulo le falta otro módulo" }
    },
    {
      "say": "Insmod es literal: le das la ruta del fichero y carga solo ese. Modprobe es el listo: le das el nombre y carga antes todo lo que haga falta.",
      "visual": {
        "type": "compare",
        "left": { "title": "insmod", "points": ["Pide la **ruta completa** del `.ko`", "No resuelve dependencias"] },
        "right": { "title": "modprobe", "points": ["Le basta el **nombre**", "Carga antes las dependencias"] }
      }
    },
    {
      "say": "¿Cómo lo sabe? Lo lee en un índice de dependencias que genera depmod. Sin ese índice al día, modprobe va a ciegas.",
      "visual": {
        "type": "file",
        "path": "/lib/modules/<versión>/modules.dep",
        "lines": ["nfs.ko: lockd.ko sunrpc.ko", "lockd.ko: sunrpc.ko", "sunrpc.ko:"],
        "highlight": [0],
        "note": "Lo genera `depmod -a`"
      }
    },
    {
      "say": "Pides solo nfs, y al listar los módulos cargados aparecen también los dos de los que depende.",
      "visual": {
        "type": "terminal",
        "lines": [
          { "cmd": "modprobe nfs", "root": true },
          { "cmd": "lsmod | grep -E 'nfs|lockd|sunrpc'", "root": true },
          { "out": "nfs      450560  0" },
          { "out": "lockd    110592  1 nfs" },
          { "out": "sunrpc   577536  2 nfs,lockd" }
        ]
      }
    },
    {
      "say": "Para quitarlo, igual: con la opción erre descarga el módulo y las dependencias que ya nadie usa.",
      "visual": {
        "type": "anatomy",
        "command": "modprobe -r nfs",
        "parts": [
          { "token": "-r", "label": "descarga el módulo y lo que quede sin uso" },
          { "token": "nfs", "label": "el nombre, sin ruta ni `.ko`" }
        ]
      }
    },
    {
      "say": "La trampa: insmod con solo el nombre no funciona. Quien busca por nombre y resuelve dependencias es siempre modprobe.",
      "visual": {
        "type": "trap",
        "text": "`insmod nfs` falla: `insmod` necesita la ruta completa del `.ko`",
        "why": "Solo `modprobe` busca por nombre y consulta `modules.dep`"
      }
    }
  ],
  "check": {
    "id": "cap03-l04-q",
    "q": "Copias un driver recién compilado a `/lib/modules/$(uname -r)/extra/` y ejecutas `modprobe midriver`, pero responde «Module not found». ¿Qué falta?",
    "options": [
      "Usar `insmod midriver`, que sí busca por nombre",
      "Ejecutar `depmod -a` para regenerar `modules.dep`",
      "Reiniciar para que el kernel relea `/lib/modules`",
      "Declarar el módulo en `/etc/modprobe.d/`"
    ],
    "answer": [1],
    "why": "`modprobe` no recorre el disco: consulta `modules.dep`. Hasta que `depmod -a` lo regenera, el módulo nuevo no existe para él.",
    "whyNot": {
      "0": "`insmod` necesita la ruta completa del `.ko`; por nombre no encuentra nada.",
      "2": "No hace falta reiniciar: basta con actualizar el índice de dependencias.",
      "3": "Ahí se configuran opciones, alias y listas negras; no se registran módulos nuevos."
    },
    "src": "propia",
    "level": 2,
    "lesson": "cap03-l04"
  }
}
```

## 5. Forma del fichero de un tema

```json
{
  "id": "cap03",
  "order": 3,
  "block": "bases",
  "short": "Cap. 3",
  "title": "Dominar el kernel",
  "summary": "Módulos, /proc, /sys, udev y cómo se compila y parchea un kernel.",
  "lessons": [ { "id": "cap03-l01", "…": "…" } ],
  "test": [ { "id": "cap03-t01", "…": "…" } ]
}
```

- `block`: `bases`, `almacenamiento`, `servicios`, `seguridad` o `practicas`.
- Los ids son correlativos: `cap03-l01`, `cap03-l02`… y `cap03-t01`, `cap03-t02`… La pregunta de un vídeo es `<id del vídeo>-q`.
- Ordena los vídeos de lo fundamental a lo complejo: cada uno se apoya en los anteriores.
