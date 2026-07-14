#!/usr/bin/env node
'use strict';
// One-off migration: converts the legacy single-course data files
// (data/questions.json + data/knots.json, fields q_gl/q_es/options_gl/…)
// into the multi-course v2 schema under data/courses/marineiro-pescador/.
// Kept only as a reference: the legacy files were removed after migrating,
// so re-running it requires restoring them from the original repo
// (homielea/test-, branch claude/practical-brahmagupta-27xwtx).

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const legacyQ = JSON.parse(fs.readFileSync(path.join(root, 'data/questions.json'), 'utf8'));
const legacyK = JSON.parse(fs.readFileSync(path.join(root, 'data/knots.json'), 'utf8'));
const outDir = path.join(root, 'data/courses/marineiro-pescador');
fs.mkdirSync(outDir, { recursive: true });

// Drop keys whose value is undefined so optional fields disappear cleanly.
const clean = (o) => JSON.parse(JSON.stringify(o));

const questions = legacyQ.questions.map((q) => clean({
  id: q.id,
  module: q.module,
  source: q.exam || undefined,
  text: { gl: q.q_gl, es: q.q_es || undefined },
  options: {
    gl: q.options_gl,
    es: q.options_es && q.options_es.length ? q.options_es : undefined,
  },
  answer: q.answer,
  explanation: q.explanation_gl ? { gl: q.explanation_gl } : undefined,
}));

const course = {
  id: 'marineiro-pescador',
  title: { gl: 'Mariñeiro/a Pescador/a', es: 'Marinero/a Pescador/a' },
  description: {
    gl: 'Estuda para o exame de Mariñeiro/a Pescador/a en galego. Funciona sen conexión.',
    es: 'Estudia para el examen de Marinero/a Pescador/a. Funciona sin conexión.',
  },
  languages: ['gl', 'es'],
  defaultLanguage: 'gl',
  icon: '⚓',
  modules: legacyQ.modules.map((m) => ({
    id: m.id,
    icon: ['', '⚓', '🚦', '🐟', '🧊'][m.id] || '📘',
    name: { gl: m.gl, es: m.es },
  })),
  exam: {
    questions: 30,
    minutes: 50,
    pass: {
      minCorrect: 20,
      maxWrongPerModule: { 2: 5 },
      note: { gl: '20+ acertos · Mód.2 ≤5 fallos' },
    },
    sources: [
      { key: 'Xuño 2018', label: { gl: 'Exame real — Xuño 2018' } },
      { key: 'Marzo 2018', label: { gl: 'Exame real — Marzo 2018' } },
    ],
  },
  extras: [{ type: 'knots', file: 'knots.json' }],
};

const knots = {
  exam_note: { gl: legacyK.exam_note_gl },
  knots: legacyK.knots.map((k) => clean({
    key: k.key,
    name: { gl: k.name_gl, es: k.name_es !== k.name_gl ? k.name_es : undefined },
    image: k.image,
    exam_required: k.exam_required,
    use: { gl: k.use_gl },
    steps: { gl: k.steps_gl },
  })),
};

fs.writeFileSync(path.join(outDir, 'course.json'), JSON.stringify(course, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'questions.json'), JSON.stringify({ questions }, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'knots.json'), JSON.stringify(knots, null, 2) + '\n');
console.log(`Migrated ${questions.length} questions, ${course.modules.length} modules, ${knots.knots.length} knots.`);
