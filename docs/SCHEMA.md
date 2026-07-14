# Esquema de datos multi-curso

A app pode aloxar **varios cursos** á vez. Cada curso vive nunha carpeta propia
dentro de `data/courses/` e declára­se no manifesto `data/courses.json`.

```
data/
  courses.json                      ← manifesto: lista de cursos
  courses/
    marineiro-pescador/
      course.json                   ← metadatos, módulos e regras do exame
      questions.json                ← banco de preguntas
      knots.json                    ← extra opcional (nós)
    seguridade-demo/
      course.json
      questions.json
```

Regra xeral: **todo texto visible é un obxecto por idioma**
(`{"gl": "…", "es": "…"}`). Un curso pode ter un só idioma
(`{"es": "…"}`) — o botón GL/ES ocúltase automaticamente. Se falta unha
tradución, a app usa o `defaultLanguage` do curso.

Despois de editar os datos, executa o validador:

```bash
node tools/validate.js
```

E lembra subir a versión da caché (`CACHE`) en `sw.js` para que os móbiles
collan os cambios.

---

## 1. `data/courses.json` — manifesto

Lista lixeira dos cursos dispoñibles (o que se ve na pantalla inicial).

```json
{
  "version": 2,
  "courses": [
    {
      "id": "marineiro-pescador",
      "path": "data/courses/marineiro-pescador",
      "icon": "⚓",
      "title": { "gl": "Mariñeiro/a Pescador/a", "es": "Marinero/a Pescador/a" },
      "subtitle": { "gl": "283 preguntas · nós mariñeiros" }
    }
  ]
}
```

| Campo      | Tipo             | Obrigatorio | Descrición                              |
|------------|------------------|-------------|------------------------------------------|
| `id`       | string           | si          | Identificador único (letras, guións). Usa­se para gardar o progreso no dispositivo. **Non o cambies** despois de publicar, ou os usuarios perden as estatísticas. |
| `path`     | string           | si          | Carpeta do curso, relativa á raíz da app |
| `icon`     | string (emoji)   | non         | Icona na lista de cursos                 |
| `title`    | obxecto idioma   | si          | Nome do curso                            |
| `subtitle` | obxecto idioma   | non         | Liña pequena baixo o título              |

## 2. `course.json` — metadatos do curso

```json
{
  "id": "marineiro-pescador",
  "title": { "gl": "Mariñeiro/a Pescador/a" },
  "description": { "gl": "Estuda para o exame…" },
  "languages": ["gl", "es"],
  "defaultLanguage": "gl",
  "icon": "⚓",
  "modules": [
    { "id": 1, "icon": "⚓", "name": { "gl": "A embarcación de pesca" } }
  ],
  "exam": {
    "questions": 30,
    "minutes": 50,
    "pass": {
      "minCorrect": 20,
      "maxWrongPerModule": { "2": 5 },
      "note": { "gl": "20+ acertos · Mód.2 ≤5 fallos" }
    },
    "sources": [
      { "key": "Xuño 2018", "label": { "gl": "Exame real — Xuño 2018" } }
    ]
  },
  "extras": [ { "type": "knots", "file": "knots.json" } ]
}
```

| Campo             | Tipo           | Obrigatorio | Descrición |
|-------------------|----------------|-------------|------------|
| `id`              | string         | si          | Debe coincidir co `id` do manifesto |
| `title`           | obxecto idioma | si          | |
| `description`     | obxecto idioma | non         | Parágrafo na portada do curso |
| `languages`       | array          | si          | Códigos de idioma dispoñibles, p.ex. `["gl","es"]` |
| `defaultLanguage` | string         | si          | Idioma de reserva cando falta unha tradución |
| `modules`         | array          | si          | Temas do curso. `id` numérico, `icon` emoji opcional, `name` obxecto idioma |
| `exam.questions`  | número         | si          | Preguntas por simulacro |
| `exam.minutes`    | número         | si          | Duración do simulacro |
| `exam.pass.minCorrect` | número    | non         | Acertos mínimos para APTO (por defecto: metade) |
| `exam.pass.maxWrongPerModule` | obxecto | non    | Límite de fallos por módulo, p.ex. `{"2": 5}` |
| `exam.pass.note`  | obxecto idioma | non         | Texto do criterio que se amosa nos resultados |
| `exam.sources`    | array          | non         | Exames reais fixos. `key` casa co campo `source` das preguntas; `label` é o texto do botón. Sempre se engade ademais a opción «Aleatorio». |
| `extras`          | array          | non         | Contido especial do curso. De momento só `{"type":"knots","file":"knots.json"}` |

## 3. `questions.json` — banco de preguntas

```json
{
  "questions": [
    {
      "id": "xuno2018-1",
      "module": 1,
      "source": "Xuño 2018",
      "text": { "gl": "Como se chaman…?", "es": "¿Cómo se llaman…?" },
      "options": {
        "gl": ["Varengas", "Sobrequilla", "Palmellares", "Vagras"],
        "es": ["Varengas", "Sobrequilla", "Palmejares", "Vagras"]
      },
      "answer": 2,
      "explanation": { "gl": "Os palmellares son…" }
    }
  ]
}
```

| Campo         | Tipo           | Obrigatorio | Descrición |
|---------------|----------------|-------------|------------|
| `id`          | string         | si          | Único dentro do curso. Usado para gardar acertos/fallos — non o cambies. |
| `module`      | número         | si          | Debe existir en `course.json → modules` |
| `source`      | string         | non         | De que exame/material vén (casa con `exam.sources[].key`) |
| `text`        | obxecto idioma | si          | Enunciado |
| `options`     | obxecto idioma de arrays | si | 2–6 opcións. Todos os idiomas deben ter o mesmo número de opcións. |
| `answer`      | número         | si          | Índice da opción correcta (0 = primeira) |
| `explanation` | obxecto idioma | non         | Amósase tras responder en modo práctica |

## 4. `knots.json` — extra de nós (opcional)

```json
{
  "exam_note": { "gl": "No exame práctico hai que realizar 9 nós…" },
  "knots": [
    {
      "key": "as_de_guia",
      "name": { "gl": "As de guía" },
      "image": "assets/knots/as_de_guia.png",
      "exam_required": true,
      "use": { "gl": "Forma unha gaza fixa…" },
      "steps": { "gl": ["Fai un seo…", "Pasa o chicote…"] }
    }
  ]
}
```

`image` é relativa á raíz da app. `steps` é un obxecto idioma cuxo valor é
unha lista de pasos.

---

## Como engadir un curso novo (checklist)

1. Crea a carpeta `data/courses/<id-do-curso>/`.
2. Escribe `course.json` (copia o de `seguridade-demo` como plantilla mínima).
3. Escribe `questions.json` co banco de preguntas.
4. Engade a entrada ao manifesto `data/courses.json`.
5. Executa `node tools/validate.js` e corrixe o que avise.
6. Engade os ficheiros novos á lista `ASSETS` de `sw.js` e sube a versión `CACHE`.
7. Proba en local: `python3 -m http.server 8000` → http://localhost:8000
