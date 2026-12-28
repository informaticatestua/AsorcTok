# AsorcTok

Aprende ASORC (Administración de Sistemas Operativos y Redes de Computadores, UA) con vídeos de 40 segundos: un concepto, una pregunta, y un repaso que te lo vuelve a preguntar justo antes de que se te olvide.

Funciona en el móvil y en el ordenador, sin instalar nada y sin cuenta. Con cuenta de Google, el progreso te sigue entre dispositivos.

## Cómo se estudia aquí

```
tema ─► portada
        ├─ vídeo 1 (30–50 s, una idea)  ─► pregunta de aplicar
        ├─ vídeo 2                      ─► pregunta
        ├─ vídeo 3                      ─► pregunta ─► «¿te acuerdas?» (algo del vídeo 1)
        ├─ …
        └─ test del tema: 10 preguntas sin ayuda, con la nota del examen (fallo −1/3)

al abrir Aprender ─► primero, los repasos que tocan (5 preguntas como mucho):
                     la que fallaste vuelve con su vídeo delante; la que acertaste, sola.
                     Y, si toca, «repite el test del Cap. X» (al día, a los 3, a los 7 y a los 14)
todos los días ─► Repaso: todas las preguntas que tocan hoy
desde Temas ─► abres un vídeo concreto y, al deslizar, siguen su pregunta y los demás vídeos del tema
antes del examen ─► Simulacro: 20, 50 o 100 preguntas de todos los temas
```

Cada decisión sale de lo que dice la investigación sobre aprender, no de lo que resulta más entretenido:

| Decisión | Por qué |
|---|---|
| Una pregunta después de cada vídeo | Intercalar preguntas en un vídeo mantiene la atención y reduce la mente errante (Szpunar et al., 2013). |
| La pregunta pide aplicar, no repetir | Lo que acabas de oír sigue en tu memoria de trabajo: repetirlo no demuestra nada. |
| «¿Te acuerdas?» dos vídeos después | La pregunta inmediata sube el acierto del momento, pero lo que fija el recuerdo es recuperar con retraso (Weinstein et al., 2016; Roediger & Karpicke, 2006). |
| Explicación de por qué falla cada opción | El feedback explicado rinde mucho más que el «correcto/incorrecto» (Van der Kleij et al., 2015: 0,49 frente a 0,05). |
| Repaso a los 10 min, 1, 4, 8 y 13 días | Con el examen a una o dos semanas, el hueco óptimo es el 20–40 % del tiempo que falta (Cepeda et al., 2008). |
| «Dominada» = acertada otra vez días después | Un vídeo fluido hace sentir que has aprendido más de lo que has aprendido (Carpenter et al., 2013). El progreso se mide por preguntas, no por vídeos vistos. |
| Tests con −1/3 y opción de dejar en blanco | Practicar en el mismo formato que el examen mejora el resultado (Yang et al., 2021). |
| El test de un tema arrastra 2 preguntas de temas anteriores | Mezclar lo viejo con lo nuevo evita olvidar el tema 1 al llegar al 6. |
| Meta diaria y sesiones con final | El formato corto engancha; saltar de vídeo en vídeo sin parar empeora la atención (Tam & Inzlicht, 2024). Aquí cada tema y cada repaso se acaban. |
| Racha sin rankings | La gamificación ayuda poco y los rankings obligatorios pueden perjudicar (Sailer & Homner, 2020; Hanus & Fox, 2015). |

## Arquitectura

Una SPA estática (Vite + React + TypeScript + Tailwind). No hay servidor propio: el contenido viaja con la app y Supabase guarda solo el progreso de cada usuario.

```
content/                      ← TODO lo que se aprende. Editar aquí no toca código.
  GUIA.md                       cómo se escribe un tema (contrato, límites, ejemplo)
  units/<tema>.json             vídeos + preguntas de cada tema

scripts/
  build-content.mjs             valida los temas y genera el catálogo
  voz-elevenlabs.mjs            pone voz con ElevenLabs y mide cada escena
  build-audio.py                lo mismo con Piper (voz gratis de relleno)
  add-reel.mjs                  mete en la app un reel MP4 hecho con el kit
  pronunciacion.json            cómo debe decir Piper «systemd», «fstab»…

public/audio/<lección>.mp3    ← la voz de las escenas animadas
public/video/<lección>.mp4    ← los reels hechos con el kit

src/
  content/                    ← leer el contenido
    types.ts                    el contrato (Unit, Lesson, Scene, Visual, Question)
    catalog.ts                  catálogo + carga perezosa de cada tema
    timeline.ts                 cuánto dura cada escena y qué se ve en cada instante
    generated/                  catalog.json y audio.json (los escriben los scripts)
  features/
    player/                   ← el «vídeo»: escenas animadas + voz + subtítulos
      LessonPlayer.tsx          controles y cabecera; elige reel o escenas
      ReelPlayer.tsx            reproductor de los reels MP4
      SceneView.tsx             un componente por tipo de escena (terminal, fichero…)
      useLessonClock.ts         el reloj: lo marca el audio; sin audio, un temporizador
    feed/                     ← el scroll vertical
      Feed.tsx                  una tarjeta por pantalla (no sabe de vídeos ni preguntas)
      buildFeed.ts              el orden de un tema: vídeo → pregunta → recuerdo → test
      FeedPage.tsx              la pantalla «Aprender»
    quiz/                     ← preguntas y tests
      QuestionView.tsx          una pregunta (modo práctica o modo examen)
      TestPage.tsx              test de tema y simulacro
      scoring.ts                la nota con la regla del examen
      pickQuestions.ts          qué preguntas salen
    topics/  review/  profile/  las demás pantallas
  state/
    progress.ts               ← el progreso (zustand + localStorage): la copia de trabajo
    sync.ts                     la iguala con Supabase cuando hay sesión
    session.ts                  inicio de sesión con Google
  lib/
    srs.ts                      repaso espaciado (cajas de Leitner)
                                (features/feed/reviewPlan.ts lo mete en Aprender)
    supabase.ts                 el cliente, o null en modo invitado

supabase/migrations/          ← las 4 tablas de progreso, con RLS
tests/                        ← pruebas de la lógica y del contenido
```

### Tres ideas que explican el resto

**1. Un vídeo es un fichero de datos, no un MP4.** Cada lección es una lista de escenas (`say` + `visual`). El reproductor las anima en el navegador sincronizadas con la voz. Un tema entero pesa unos 60 KB, se ve nítido en cualquier pantalla, se corrige editando un JSON y no necesita alojamiento de vídeo. Todo lo que se ve depende solo del instante `t`, así que pausar, rebobinar y saltar de escena no tienen estados raros.

**2. El navegador manda; la nube acompaña.** `state/progress.ts` es la fuente de verdad mientras usas la app y nunca espera a la red. Si has iniciado sesión, `sync.ts` descarga tus filas al entrar, las mezcla con lo local (en cada clave gana lo más reciente) y sube cada cambio un par de segundos después. Por eso la app funciona igual sin cuenta, sin conexión o con Supabase caído, y el progreso de invitado se conserva al registrarte.

**3. El contenido tiene contrato.** `src/content/types.ts` define la forma y `scripts/build-content.mjs` la hace cumplir (longitudes que caben en un móvil, gancho al principio, narración sin símbolos, ids correlativos, cada pregunta con su explicación). `npm run build` falla si un tema no cumple.

## Puesta en marcha

```bash
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en `localhost:5173` |
| `npm run content` | Valida `content/units/` y regenera el catálogo |
| `npm run voz` / `npm run audio` | Genera la voz (ElevenLabs / Piper) de las lecciones pendientes |
| `npm test` | Pruebas de la lógica y de todo el contenido |
| `npm run build` | Valida, comprueba tipos y compila a `dist/` |

### Añadir o corregir contenido

1. Edita `content/units/<tema>.json` siguiendo `content/GUIA.md`.
2. `node scripts/build-content.mjs --check content/units/<tema>.json` hasta que salga `✓`.
3. `npm run audio -- <tema>` si has cambiado alguna narración, y después `npm run content`.

### Dos formas de vídeo

Cada lección se ve de una de estas dos maneras:

- **Reel del kit** (un MP4 de verdad): dibujado y animado plano a plano con el kit de vídeo, en estilo Colorido, con la voz de ElevenLabs, subtítulos y efectos de sonido. Es el formato bueno, y se hace de uno en uno. El proyecto de cada reel vive en `Crearvideoviral-PilotoAutomatico/reels/` (fuera del repositorio) y se mete en la app con:

  ```bash
  node scripts/add-reel.mjs <id-de-lección> <ruta/al/reel.mp4>
  ```

  Eso lo pasa a 720×1280, saca la portada y lo apunta en `src/content/generated/videos.json`.

- **Escenas animadas** (lo que hay mientras una lección no tiene reel): las escenas de `content/units/` pintadas en el navegador y sincronizadas con la voz.

### Voz

| Comando | Voz | Cuándo |
|---|---|---|
| `npm run voz -- --cuota` | ElevenLabs | Ver los créditos que quedan y cuánto costaría lo pendiente |
| `npm run voz -- <tema o lección>` | ElevenLabs | La voz buena. Gasta créditos: un vídeo son unos 700 |
| `npm run audio` | Piper (gratis, local) | Relleno: suena robótica y pronuncia mal algunos comandos |

La clave y la voz de ElevenLabs se leen del `.env` del kit (se ponen con `node _plantilla/herramientas/clave-voz.mjs`, nunca a mano en el chat). `npm run audio` no pisa lo que ya tiene voz de ElevenLabs. Sin audio, las escenas se ven igual, en silencio y con subtítulos.

### Supabase (cuentas de Google y progreso en la nube)

El proyecto es **AsorcTok** (`fllbcmwrzskikrgjvsyy`), propio de esta web. Las tablas de `supabase/migrations/001_asorctok.sql` ya están aplicadas y `.env.local` apunta a él. Falta, en su panel:

1. *Authentication → Sign In / Providers → Google*: activarlo con el *Client ID* y el *Client Secret* de Google Cloud. En Google Cloud, la URI de redirección autorizada es `https://fllbcmwrzskikrgjvsyy.supabase.co/auth/v1/callback`.
2. *Authentication → URL Configuration*: poner la dirección pública de la app en *Site URL* y añadir a *Redirect URLs* `https://<dominio>/perfil` y `http://localhost:5173/perfil`.

Mientras Google no esté activado, la app no ofrece el botón de entrar y funciona en modo invitado.

La clave `anon` es pública por diseño; lo que protege los datos es RLS: cada usuario solo puede leer y escribir sus filas.

### Publicar en Vercel

`vercel.json` ya trae la configuración (SPA con todas las rutas a `index.html`). Hay que definir en Vercel las dos variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

## De dónde sale el contenido

- **Teoría (T0 y capítulos 1–12):** de los resúmenes y del libro de la asignatura. Las preguntas marcadas `libro` (en la app llevan la etiqueta «Del libro») evalúan los mismos datos que las preguntas de repaso del libro, pero con enunciado y opciones propios: el libro tiene derechos y sus preguntas no se copian ni se traducen.
- **Prácticas (P2 y P3):** de las Unidades Didácticas publicadas.
- Cuando el libro se contradice o tiene una errata, se sigue su apéndice de respuestas y no se pregunta sobre eso.
