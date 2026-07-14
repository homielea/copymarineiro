# Estuda — App de estudo multi-curso

App web (PWA) para preparar exames tipo test. Funciona **sen conexión** e
instálase no móbil. Pensada para estudar tamén mentres camiñas, con audio.

Naceu como app dun só curso — **Mariñeiro/a Pescador/a** en galego — e agora
soporta **varios cursos**, cada un co seu idioma (ou idiomas), os seus módulos
e as súas propias regras de exame.

## Cursos incluídos

- **⚓ Mariñeiro/a Pescador/a** (gl/es) — 283 preguntas dos exames reais
  (Xuño 2018, Marzo 2018) e do curso online, simulacro co criterio real de
  APTO (20+ acertos, máx. 5 fallos no Módulo 2) e os **nós mariñeiros** con
  diagramas, pasos e test.
- **🛟 Seguridad en el mar (curso de ejemplo)** (es) — curso de demostración
  que ensina como engadir cursos novos co esquema multi-curso.

## Que fai a app

- **Practicar** — preguntas por módulo, con corrección inmediata e explicación.
- **Simulacro de exame** — co número de preguntas, tempo e criterio de APTO
  que defina cada curso.
- **Repasar fallos** — recupera as preguntas que máis fallas (gárdase por curso).
- **Extras por curso** — p.ex. os nós mariñeiros no curso de Mariñeiro Pescador.
- **Audio (mans libres)** — le as preguntas en voz alta para estudar camiñando.
- **Multi-idioma por curso** — o botón GL/ES só aparece se o curso ten máis dun idioma.

## Engadir cursos e preguntas

Todo o contido vive en `data/`:

```
data/courses.json                    manifesto: lista de cursos
data/courses/<curso>/course.json     metadatos, módulos, regras do exame
data/courses/<curso>/questions.json  banco de preguntas
data/courses/<curso>/knots.json      extra opcional
```

O esquema completo, con exemplos e un checklist paso a paso, está en
**[docs/SCHEMA.md](docs/SCHEMA.md)**. Despois de editar datos:

```bash
node tools/validate.js   # comproba que os datos cadran co esquema
```

E sube a versión da caché (`CACHE`) en `sw.js` para que os dispositivos
collan os cambios.

## Probar en local

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

## Publicar (GitHub Pages)

Hai un workflow en `.github/workflows/pages.yml` que despraza a app
automaticamente. Para activalo: **Settings → Pages → Build and deployment →
Source: GitHub Actions**. Tras o seguinte push, a app estará en
`https://<usuario>.github.io/<repo>/`.

## Estrutura

```
index.html            páxina principal (vistas: cursos, curso, quiz, exame, nós)
css/style.css         estilos
js/app.js             lóxica (router, cursos, quiz, exame, nós, audio)
data/                 cursos e preguntas (ver docs/SCHEMA.md)
assets/               iconas e diagramas dos nós
sw.js                 service worker (uso sen conexión)
manifest.webmanifest  metadatos PWA
tools/validate.js     validador do esquema de datos
tools/migrate-legacy.js  conversor do formato antigo (referencia)
docs/SCHEMA.md        documentación do esquema multi-curso
```

Os materiais de orixe (PDFs dos exames, manual, capturas) quedaron no
repositorio orixinal [`homielea/test-`](https://github.com/homielea/test-),
na rama `claude/practical-brahmagupta-27xwtx`, carpeta `materials/` — a app
non os necesita para funcionar.

## Nota sobre o progreso gardado

As estatísticas (preguntas vistas/falladas) gárdanse no dispositivo por curso
(`localStorage`). Se xa usabas a versión antiga da app, o teu progreso do
curso de Mariñeiro Pescador migra automaticamente a primeira vez que abras
o curso — pero só no mesmo dominio; ao cambiar de `test-` a este repositorio
o enderezo cambia, así que o progreso empeza de cero.
