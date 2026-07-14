#!/usr/bin/env node
'use strict';
// Validates data/courses.json and every course folder against the schema
// described in docs/SCHEMA.md. Run after editing any course data:
//   node tools/validate.js

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let errors = 0, warnings = 0;
const err = (msg) => { errors++; console.error('  ✗ ' + msg); };
const warn = (msg) => { warnings++; console.warn('  ⚠ ' + msg); };

const isLangObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0;
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

console.log('Validating data/courses.json…');
const manifest = readJson('data/courses.json');
if (!Array.isArray(manifest.courses) || !manifest.courses.length) err('courses.json: "courses" must be a non-empty array');

const seenIds = new Set();
for (const entry of manifest.courses || []) {
  console.log(`\nCourse "${entry.id}" (${entry.path})`);
  if (!entry.id) { err('manifest entry missing "id"'); continue; }
  if (seenIds.has(entry.id)) err(`duplicate course id "${entry.id}" in manifest`);
  seenIds.add(entry.id);
  if (!isLangObj(entry.title)) err('manifest "title" must be a language object, e.g. {"gl": "…"}');
  if (!entry.path) { err('manifest entry missing "path"'); continue; }

  let course, qs;
  try { course = readJson(entry.path + '/course.json'); }
  catch (e) { err(`cannot read ${entry.path}/course.json: ${e.message}`); continue; }
  try { qs = readJson(entry.path + '/questions.json'); }
  catch (e) { err(`cannot read ${entry.path}/questions.json: ${e.message}`); continue; }

  // course.json
  if (course.id !== entry.id) err(`course.json id "${course.id}" ≠ manifest id "${entry.id}"`);
  if (!isLangObj(course.title)) err('course.json "title" must be a language object');
  if (!Array.isArray(course.languages) || !course.languages.length) err('course.json "languages" must be a non-empty array');
  if (!course.defaultLanguage) err('course.json missing "defaultLanguage"');
  else if (course.languages && !course.languages.includes(course.defaultLanguage)) err(`defaultLanguage "${course.defaultLanguage}" not in languages [${course.languages}]`);
  if (!Array.isArray(course.modules) || !course.modules.length) err('course.json "modules" must be a non-empty array');
  const moduleIds = new Set();
  for (const m of course.modules || []) {
    if (typeof m.id !== 'number') err(`module id "${m.id}" must be a number`);
    if (moduleIds.has(m.id)) err(`duplicate module id ${m.id}`);
    moduleIds.add(m.id);
    if (!isLangObj(m.name)) err(`module ${m.id}: "name" must be a language object`);
  }
  const ex = course.exam || {};
  if (typeof ex.questions !== 'number' || ex.questions < 1) err('exam.questions must be a positive number');
  if (typeof ex.minutes !== 'number' || ex.minutes < 1) err('exam.minutes must be a positive number');
  if (ex.pass && ex.pass.maxWrongPerModule) {
    for (const m of Object.keys(ex.pass.maxWrongPerModule)) {
      if (!moduleIds.has(Number(m))) err(`exam.pass.maxWrongPerModule references unknown module "${m}"`);
    }
  }
  const sourceKeys = new Set((ex.sources || []).map((s) => s.key));
  for (const s of ex.sources || []) {
    if (!s.key) err('exam source missing "key"');
    if (!isLangObj(s.label)) err(`exam source "${s.key}": "label" must be a language object`);
  }

  // questions.json
  if (!Array.isArray(qs.questions) || !qs.questions.length) { err('questions.json "questions" must be a non-empty array'); continue; }
  const qIds = new Set();
  const perSource = {};
  for (const q of qs.questions) {
    const tag = `question "${q.id || '(no id)'}"`;
    if (!q.id) err(tag + ': missing "id"');
    else if (qIds.has(q.id)) err(tag + ': duplicate id');
    qIds.add(q.id);
    if (!moduleIds.has(q.module)) err(`${tag}: module ${q.module} not declared in course.json`);
    if (!isLangObj(q.text)) err(tag + ': "text" must be a language object');
    if (!isLangObj(q.options)) { err(tag + ': "options" must be a language object of arrays'); continue; }
    let optLen = null;
    for (const lang of Object.keys(q.options)) {
      const arr = q.options[lang];
      if (!Array.isArray(arr) || arr.length < 2 || arr.length > 6) err(`${tag}: options.${lang} must be an array of 2–6 strings`);
      if (optLen == null) optLen = arr.length;
      else if (arr.length !== optLen) err(`${tag}: options length differs between languages`);
    }
    if (typeof q.answer !== 'number' || q.answer < 0 || (optLen != null && q.answer >= optLen)) err(`${tag}: "answer" must be a valid option index (0–${(optLen || 1) - 1})`);
    if (q.explanation && !isLangObj(q.explanation)) err(tag + ': "explanation" must be a language object');
    if (q.source) perSource[q.source] = (perSource[q.source] || 0) + 1;
    // every declared language should be able to render the question
    for (const lang of course.languages || []) {
      const has = (o) => o && (o[lang] != null || o[course.defaultLanguage] != null);
      if (!has(q.text) || !has(q.options)) warn(`${tag}: no text/options for "${lang}" nor default "${course.defaultLanguage}"`);
    }
  }
  for (const key of Object.keys(perSource)) {
    if (!sourceKeys.has(key) && perSource[key] >= (ex.questions || 30)) {
      warn(`source "${key}" has ${perSource[key]} questions but is not listed in exam.sources (only reachable via practice/random)`);
    }
  }
  for (const key of sourceKeys) {
    const n = perSource[key] || 0;
    if (n === 0) err(`exam source "${key}" matches no questions (check the "source" field)`);
    else if (ex.questions && n !== ex.questions) warn(`exam source "${key}" has ${n} questions, exam.questions is ${ex.questions}`);
  }

  // extras
  for (const x of course.extras || []) {
    if (x.type === 'knots') {
      let knots;
      try { knots = readJson(entry.path + '/' + x.file); }
      catch (e) { err(`cannot read knots extra ${x.file}: ${e.message}`); continue; }
      for (const k of knots.knots || []) {
        if (!isLangObj(k.name)) err(`knot "${k.key}": "name" must be a language object`);
        if (!k.image || !fs.existsSync(path.join(root, k.image))) err(`knot "${k.key}": image "${k.image}" not found`);
        if (!isLangObj(k.steps)) err(`knot "${k.key}": "steps" must be a language object of arrays`);
      }
    } else {
      warn(`unknown extra type "${x.type}" (the app will ignore it)`);
    }
  }
  console.log(`  ${qs.questions.length} questions, ${course.modules.length} modules — checked`);
}

console.log(`\n${errors} error(s), ${warnings} warning(s).`);
process.exit(errors ? 1 : 0);
