'use strict';

/*
 * Estuda — multi-course study app.
 * Courses are declared in data/courses.json; each course lives in its own
 * folder with course.json (metadata, modules, exam rules) + questions.json
 * (+ optional extras like knots.json). See docs/SCHEMA.md.
 */

/* ---------- State ---------- */
const S = {
  manifest: null,          // data/courses.json
  course: null,            // active course.json
  questions: null,         // active course question list
  knots: null,             // optional knots extra for active course
  lang: 'gl',
  audio: localStorage.getItem('audio') === '1' || localStorage.getItem('mp_audio') === '1',
  stats: {},               // per-course: id -> {seen, wrong}
  session: null,           // { mode, list, idx, answers[], examSource, timer, deadline }
  stack: [],               // view history
};

/* ---------- Helpers ---------- */
const $ = (id) => document.getElementById(id);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LET = ['A', 'B', 'C', 'D', 'E', 'F'];

// Resolve a language-keyed object ({gl: "...", es: "..."}) to a string/array
// in the active language, falling back to the course default, then to
// whatever language is available. Plain strings/arrays pass through untouched.
function L(obj) {
  if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  if (obj[S.lang] != null) return obj[S.lang];
  const dl = S.course && S.course.defaultLanguage;
  if (dl && obj[dl] != null) return obj[dl];
  const first = Object.keys(obj)[0];
  return first ? obj[first] : '';
}

/* ---------- UI strings (app chrome; course content comes from data) ---------- */
const UI = {
  appName: { gl: 'Estuda', es: 'Estuda' },
  practice: { gl: 'Practicar', es: 'Practicar' },
  practiceSub: { gl: 'Preguntas por módulo, con explicación', es: 'Preguntas por módulo, con explicación' },
  exam: { gl: 'Simulacro de exame', es: 'Simulacro de examen' },
  knots: { gl: 'Nós mariñeiros', es: 'Nudos marineros' },
  knotsSub: { gl: 'Diagramas, pasos e test de nós', es: 'Diagramas, pasos y test de nudos' },
  review: { gl: 'Repasar fallos', es: 'Repasar fallos' },
  reviewSub: { gl: 'As preguntas que máis fallas', es: 'Las preguntas que más fallas' },
  audioHint: { gl: 'Consello: activa 🔊 para escoitar as preguntas mentres camiñas.', es: 'Consejo: activa 🔊 para escuchar las preguntas mientras caminas.' },
  chooseModule: { gl: 'Escolle un módulo', es: 'Elige un módulo' },
  allModules: { gl: 'Todos os módulos', es: 'Todos los módulos' },
  nQuestions: { gl: 'preguntas', es: 'preguntas' },
  minutes: { gl: 'minutos', es: 'minutos' },
  randomExam: { gl: 'Aleatorio — preguntas mesturadas', es: 'Aleatorio — preguntas mezcladas' },
  question: { gl: 'Pregunta', es: 'Pregunta' },
  module: { gl: 'Módulo', es: 'Módulo' },
  result: { gl: 'Resultado', es: 'Resultado' },
  correctFb: { gl: '✓ Correcto', es: '✓ Correcto' },
  wrongFb: { gl: '✗ Incorrecto', es: '✗ Incorrecto' },
  next: { gl: 'Seguinte ›', es: 'Siguiente ›' },
  pass: { gl: 'APTO/A', es: 'APTO/A' },
  fail: { gl: 'NON APTO/A', es: 'NO APTO/A' },
  practiceDone: { gl: 'Práctica rematada', es: 'Práctica terminada' },
  hits: { gl: 'acertos', es: 'aciertos' },
  fails: { gl: 'fallos', es: 'fallos' },
  maxFails: { gl: 'máx. {n} fallos', es: 'máx. {n} fallos' },
  criterion: { gl: 'Criterio', es: 'Criterio' },
  reviewWrong: { gl: 'Revisar fallos', es: 'Revisar fallos' },
  home: { gl: 'Inicio', es: 'Inicio' },
  leaveExam: { gl: 'Saír do exame? Perderás o progreso.', es: '¿Salir del examen? Perderás el progreso.' },
  noWrongYet: { gl: 'Aínda non tes preguntas falladas. Fai algunha práctica primeiro.', es: 'Aún no tienes preguntas falladas. Haz alguna práctica primero.' },
  loadError: { gl: 'Erro cargando os datos. Recarga a páxina.', es: 'Error cargando los datos. Recarga la página.' },
  statsLine: { gl: 'Levas {seen} respostas · {wrong} preguntas para repasar', es: 'Llevas {seen} respuestas · {wrong} preguntas para repasar' },
};
const ui = (key, vars) => {
  let s = UI[key][S.lang] || UI[key].gl;
  if (vars) Object.keys(vars).forEach((k) => { s = s.replace('{' + k + '}', vars[k]); });
  return s;
};

/* ---------- Per-course storage ---------- */
function statsKey() { return 'stats:' + S.course.id; }
function loadStats() {
  // Migrate stats/lang from the original single-course app the first time.
  if (S.course.id === 'marineiro-pescador' && !localStorage.getItem(statsKey()) && localStorage.getItem('mp_stats')) {
    localStorage.setItem(statsKey(), localStorage.getItem('mp_stats'));
    if (localStorage.getItem('mp_lang')) localStorage.setItem('lang:' + S.course.id, localStorage.getItem('mp_lang'));
  }
  S.stats = JSON.parse(localStorage.getItem(statsKey()) || '{}');
}
function saveStats() { localStorage.setItem(statsKey(), JSON.stringify(S.stats)); }
function record(id, correct) {
  const s = S.stats[id] || { seen: 0, wrong: 0 };
  s.seen++; if (!correct) s.wrong++;
  S.stats[id] = s; saveStats();
}

/* ---------- Question accessors ---------- */
const qText = (q) => L(q.text);
const qOpts = (q) => L(q.options);
const qExpl = (q) => (q.explanation ? L(q.explanation) : '');
const moduleOf = (id) => S.course.modules.find((m) => m.id === id);
const moduleName = (id) => { const m = moduleOf(id); return m ? L(m.name) : ''; };

/* ---------- Text to speech (hands-free) ---------- */
let voices = [];
function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function pickVoice() {
  if (!voices.length) loadVoices();
  // Galician voices are rare; Portuguese is the closest fallback.
  const prefs = { gl: ['gl', 'pt-pt', 'pt', 'es'], es: ['es', 'gl', 'pt'] };
  const want = prefs[S.lang] || [S.lang, 'es'];
  for (const pref of want) {
    const v = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(pref));
    if (v) return v;
  }
  return voices[0] || null;
}
function speak(text) {
  if (!S.audio || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = S.lang + '-ES'; }
  u.rate = 0.95;
  speechSynthesis.speak(u);
}
function stopSpeak() { if (window.speechSynthesis) speechSynthesis.cancel(); }
function speakQuestion(q) {
  const opts = qOpts(q).map((o, i) => `${LET[i]}. ${o}`).join('. ');
  speak(`${qText(q)}. ${opts}`);
}

/* ---------- Router ---------- */
function viewTitle(view) {
  const titles = {
    courses: ui('appName'),
    home: S.course ? L(S.course.title) : ui('appName'),
    practice: ui('practice'), 'exam-setup': ui('exam'),
    quiz: ui('question'), results: ui('result'),
    knots: ui('knots'), knot: ui('knots'),
  };
  return titles[view] || ui('appName');
}
function show(view, push = true) {
  stopSpeak();
  document.querySelectorAll('.view').forEach((v) => (v.hidden = true));
  $('view-' + view).hidden = false;
  if (push && S.stack[S.stack.length - 1] !== view) S.stack.push(view);
  $('title').textContent = viewTitle(view);
  $('backBtn').hidden = view === 'courses';
  window.scrollTo(0, 0);
}
function goBack() {
  // leaving a running exam? confirm
  if (S.session && S.session.mode === 'exam' && S.stack[S.stack.length - 1] === 'quiz') {
    if (!confirm(ui('leaveExam'))) return;
    clearInterval(S.session.timer); S.session = null;
  }
  S.stack.pop();
  const prev = S.stack[S.stack.length - 1] || 'courses';
  show(prev, false);
  if (prev === 'courses') renderCourseList();
  if (prev === 'home') renderHome();
}

/* ---------- Course picker ---------- */
function renderCourseList() {
  const wrap = $('courseList'); wrap.innerHTML = '';
  S.manifest.courses.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'big-btn';
    b.innerHTML = `<span class="ico">${c.icon || '📘'}</span><span><b>${L(c.title)}</b><small>${L(c.subtitle) || ''}</small></span>`;
    b.onclick = () => openCourse(c);
    wrap.appendChild(b);
  });
}
function openCourse(entry) {
  const base = entry.path.replace(/\/$/, '');
  Promise.all([
    fetch(base + '/course.json').then((r) => r.json()),
    fetch(base + '/questions.json').then((r) => r.json()),
  ]).then(([course, qs]) => {
    S.course = course;
    S.questions = qs.questions;
    S.knots = null;
    localStorage.setItem('lastCourse', course.id);
    // language: per-course preference, else course default
    const saved = localStorage.getItem('lang:' + course.id);
    setLang(saved && course.languages.includes(saved) ? saved : course.defaultLanguage);
    loadStats();
    const knotsExtra = (course.extras || []).find((x) => x.type === 'knots');
    const ready = knotsExtra
      ? fetch(base + '/' + knotsExtra.file).then((r) => r.json()).then((k) => { S.knots = k; })
      : Promise.resolve();
    ready.then(() => { renderHome(); show('home'); });
  }).catch((e) => { alert(ui('loadError')); console.error(e); });
}

/* ---------- Course home ---------- */
function renderHome() {
  $('courseLead').textContent = L(S.course.description) || '';
  $('lblPractice').textContent = ui('practice');
  $('lblPracticeSub').textContent = ui('practiceSub');
  const ex = S.course.exam;
  $('lblExam').textContent = ui('exam');
  $('lblExamSub').textContent = `${ex.questions} ${ui('nQuestions')} · ${ex.minutes} ${ui('minutes')}`;
  $('lblReview').textContent = ui('review');
  $('lblReviewSub').textContent = ui('reviewSub');
  $('knotsBtn').hidden = !S.knots;
  if (S.knots) { $('lblKnots').textContent = ui('knots'); $('lblKnotsSub').textContent = ui('knotsSub'); }
  $('audioHint').textContent = ui('audioHint');
  const ids = Object.keys(S.stats);
  const seen = ids.reduce((n, id) => n + S.stats[id].seen, 0);
  const wrong = ids.filter((id) => S.stats[id].wrong > 0).length;
  $('statsLine').textContent = seen ? ui('statsLine', { seen, wrong }) : '';
}

/* ---------- Practice: module picker ---------- */
function renderModulePicker() {
  $('practiceHeading').textContent = ui('chooseModule');
  const wrap = $('moduleList'); wrap.innerHTML = '';
  const all = document.createElement('button');
  all.className = 'big-btn';
  all.innerHTML = `<span class="ico">🌊</span><span><b>${ui('allModules')}</b><small>${S.questions.length} ${ui('nQuestions')}</small></span>`;
  all.onclick = () => startQuiz({ mode: 'practice', list: shuffle(S.questions) });
  wrap.appendChild(all);
  S.course.modules.forEach((m) => {
    const qs = S.questions.filter((q) => q.module === m.id);
    const b = document.createElement('button');
    b.className = 'big-btn';
    b.innerHTML = `<span class="ico">${m.icon || '📘'}</span><span><b>${m.id}. ${L(m.name)}</b><small>${qs.length} ${ui('nQuestions')}</small></span>`;
    b.onclick = () => startQuiz({ mode: 'practice', list: shuffle(qs) });
    wrap.appendChild(b);
  });
}

/* ---------- Exam setup ---------- */
function renderExamSetup() {
  const ex = S.course.exam;
  $('examHeading').textContent = ui('exam');
  const note = ex.pass && ex.pass.note ? ` · ${L(ex.pass.note)}` : '';
  $('examLead').textContent = `${ex.questions} ${ui('nQuestions')} · ${ex.minutes} ${ui('minutes')}${note}`;
  const wrap = $('examSourceList'); wrap.innerHTML = '';
  const sources = (ex.sources || []).map((s) => ({ key: s.key, label: L(s.label) }));
  sources.push({ key: 'random', label: ui('randomExam') });
  sources.forEach((s) => {
    const b = document.createElement('button'); b.className = 'big-btn';
    b.innerHTML = `<span class="ico">📝</span><span><b>${s.label}</b><small>${ex.questions} ${ui('nQuestions')} · ${ex.minutes} ${ui('minutes')}</small></span>`;
    b.onclick = () => {
      let list;
      if (s.key === 'random') list = shuffle(S.questions).slice(0, ex.questions);
      else list = S.questions.filter((q) => q.source === s.key);
      startQuiz({ mode: 'exam', list, examSource: s.label });
    };
    wrap.appendChild(b);
  });
}

/* ---------- Quiz engine ---------- */
function startQuiz(opts) {
  S.session = { idx: 0, answers: [], ...opts };
  $('timer').hidden = opts.mode !== 'exam';
  if (opts.mode === 'exam') {
    S.session.deadline = Date.now() + S.course.exam.minutes * 60 * 1000;
    S.session.timer = setInterval(tickTimer, 1000);
    tickTimer();
  }
  show('quiz');
  renderQuestion();
}
function tickTimer() {
  const left = Math.max(0, Math.floor((S.session.deadline - Date.now()) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const el = $('timer'); el.textContent = `${mm}:${ss}`;
  el.classList.toggle('warn', left <= 300);
  if (left <= 0) { clearInterval(S.session.timer); finishExam(); }
}
function renderQuestion() {
  const ss = S.session, q = ss.list[ss.idx];
  $('progressBar').style.width = ((ss.idx) / ss.list.length * 100) + '%';
  $('qCounter').textContent = `${ss.idx + 1}/${ss.list.length}`;
  $('moduleTag').textContent = `${ui('module')} ${q.module}: ${moduleName(q.module)}`;
  $('questionText').textContent = qText(q);
  $('feedback').hidden = true;
  $('nextBtn').hidden = true;
  $('nextBtn').textContent = ui('next');
  $('replayAudio').hidden = !S.audio;
  const wrap = $('options'); wrap.innerHTML = '';
  qOpts(q).forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.innerHTML = `<span class="letter">${LET[i]}</span><span>${opt}</span>`;
    b.onclick = () => answer(i);
    wrap.appendChild(b);
  });
  if (S.audio) speakQuestion(q);
}
function answer(choice) {
  const ss = S.session, q = ss.list[ss.idx];
  if (ss.answers[ss.idx] != null) return;
  ss.answers[ss.idx] = choice;
  const btns = [...$('options').children];
  if (ss.mode === 'practice') {
    record(q.id, choice === q.answer);
    btns.forEach((b, i) => {
      b.disabled = true;
      if (i === q.answer) b.classList.add('correct');
      else if (i === choice) b.classList.add('wrong');
      else b.classList.add('dim');
    });
    const ok = choice === q.answer;
    const fb = $('feedback');
    fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
    const expl = qExpl(q);
    fb.innerHTML = `<b>${ok ? ui('correctFb') : ui('wrongFb')}</b>${expl ? '<span>' + expl + '</span>' : ''}`;
    fb.hidden = false;
    if (S.audio) speak((ok ? 'Correcto. ' : 'Incorrecto. ') + expl);
    $('nextBtn').hidden = false;
  } else {
    // exam: no feedback, just mark selection and advance
    btns.forEach((b, i) => { b.disabled = true; if (i === choice) b.style.borderColor = 'var(--sea)'; });
    setTimeout(next, 250);
  }
}
function next() {
  const ss = S.session;
  if (ss.idx + 1 >= ss.list.length) {
    if (ss.mode === 'exam') finishExam(); else finishPractice();
    return;
  }
  ss.idx++; renderQuestion();
}
function finishPractice() {
  const ss = S.session;
  const correct = ss.list.reduce((n, q, i) => n + (ss.answers[i] === q.answer ? 1 : 0), 0);
  showResults({ correct, total: ss.list.length, mode: 'practice' });
}
function finishExam() {
  const ss = S.session;
  clearInterval(ss.timer);
  let correct = 0; const perMod = {};
  ss.list.forEach((q, i) => {
    const ok = ss.answers[i] === q.answer;
    if (ok) correct++;
    record(q.id, ok);
    perMod[q.module] = perMod[q.module] || { ok: 0, total: 0, wrong: 0 };
    perMod[q.module].total++; perMod[q.module].ok += ok ? 1 : 0; perMod[q.module].wrong += ok ? 0 : 1;
  });
  const passCfg = S.course.exam.pass || {};
  const limits = passCfg.maxWrongPerModule || {};
  let pass = correct >= (passCfg.minCorrect != null ? passCfg.minCorrect : Math.ceil(ss.list.length / 2));
  Object.keys(limits).forEach((m) => {
    if ((perMod[m] || { wrong: 0 }).wrong > limits[m]) pass = false;
  });
  showResults({ correct, total: ss.list.length, mode: 'exam', pass, perMod, limits });
}

/* ---------- Results ---------- */
function showResults(r) {
  show('results');
  const wrong = r.total - r.correct;
  if (r.mode === 'exam') {
    $('resultBadge').textContent = r.pass ? '✅' : '❌';
    $('resultTitle').textContent = r.pass ? ui('pass') : ui('fail');
    $('resultScore').className = 'result-score ' + (r.pass ? 'pass' : 'fail');
    $('resultScore').textContent = `${r.correct}/${r.total} ${ui('hits')} · ${wrong} ${ui('fails')}`;
    const bd = $('resultBreakdown'); bd.innerHTML = '';
    Object.keys(r.perMod).sort().forEach((m) => {
      const pm = r.perMod[m];
      const row = document.createElement('div');
      const limit = r.limits[m];
      const fails = limit != null && pm.wrong > limit;
      row.className = 'brow ' + (fails ? 'fail' : 'pass');
      const limitTxt = limit != null ? ` (${ui('maxFails', { n: limit })})` : '';
      row.innerHTML = `<span>${ui('module')} ${m}${limitTxt}</span><b>${pm.ok}/${pm.total}</b>`;
      bd.appendChild(row);
    });
    const passCfg = S.course.exam.pass || {};
    if (passCfg.note) {
      const note = document.createElement('div'); note.className = 'brow';
      note.innerHTML = `<span>${ui('criterion')}</span><b>${L(passCfg.note)}</b>`;
      bd.appendChild(note);
    }
  } else {
    const pct = Math.round(r.correct / r.total * 100);
    $('resultBadge').textContent = pct >= 67 ? '🎉' : '💪';
    $('resultTitle').textContent = ui('practiceDone');
    $('resultScore').className = 'result-score ' + (pct >= 67 ? 'pass' : 'fail');
    $('resultScore').textContent = `${r.correct}/${r.total} ${ui('hits')} (${pct}%)`;
    $('resultBreakdown').innerHTML = '';
  }
  // Review wrong
  const ss = S.session;
  const wrongList = ss.list.filter((q, i) => ss.answers[i] !== q.answer);
  const rb = $('reviewWrongBtn');
  rb.textContent = ui('reviewWrong');
  rb.hidden = wrongList.length === 0;
  rb.onclick = () => startQuiz({ mode: 'practice', list: wrongList });
  $('resultHomeBtn').textContent = ui('home');
  S.session = null;
}

/* ---------- Knots (course extra) ---------- */
function renderKnots() {
  $('knotExamNote').textContent = L(S.knots.exam_note) || '';
  const grid = $('knotList'); grid.innerHTML = '';
  S.knots.knots.forEach((k) => {
    const c = document.createElement('div'); c.className = 'knot-card';
    c.innerHTML = `<img src="${k.image}" alt="${L(k.name)}" loading="lazy"><span>${L(k.name)}</span>${k.exam_required ? '<span class="req">Exame</span>' : ''}`;
    c.onclick = () => openKnot(k);
    grid.appendChild(c);
  });
}
function openKnot(k) {
  show('knot');
  $('knotName').textContent = L(k.name);
  $('knotReq').hidden = !k.exam_required;
  $('knotImg').src = k.image; $('knotImg').alt = L(k.name);
  $('knotUse').textContent = L(k.use);
  const ol = $('knotSteps'); ol.innerHTML = '';
  L(k.steps).forEach((s) => { const li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
  $('knotSpeak').onclick = () => {
    const on = S.audio; S.audio = true; // allow speaking even if global audio off
    speak(`${L(k.name)}. ${L(k.use)}. Pasos. ` + L(k.steps).map((s, i) => `${i + 1}. ${s}`).join(' '));
    S.audio = on;
  };
}
function renderKnotQuiz() {
  const area = $('knotQuizArea');
  const all = S.knots.knots;
  const target = all[Math.floor(Math.random() * all.length)];
  const byImage = Math.random() < 0.5;
  // 4 options
  const opts = shuffle([target, ...shuffle(all.filter((k) => k !== target)).slice(0, 3)]);
  area.innerHTML = '';
  if (byImage) {
    const img = document.createElement('img'); img.className = 'kq-img'; img.src = target.image; img.alt = '';
    area.appendChild(img);
    const p = document.createElement('div'); p.className = 'kq-prompt'; p.textContent = 'Cal é este nó?';
    area.appendChild(p);
  } else {
    const p = document.createElement('div'); p.className = 'kq-prompt';
    p.textContent = '¿Que nó usarías para…? ' + L(target.use);
    area.appendChild(p);
    if (S.audio) speak(p.textContent);
  }
  const wrap = document.createElement('div'); wrap.className = 'options';
  opts.forEach((k) => {
    const b = document.createElement('button'); b.className = 'opt';
    b.innerHTML = `<span>${L(k.name)}</span>`;
    b.onclick = () => {
      [...wrap.children].forEach((x) => x.disabled = true);
      if (k === target) b.classList.add('correct');
      else { b.classList.add('wrong'); [...wrap.children][opts.indexOf(target)].classList.add('correct'); }
      const nx = document.createElement('button'); nx.className = 'primary-btn'; nx.textContent = 'Outro nó ›';
      nx.style.marginTop = '1rem'; nx.onclick = renderKnotQuiz; area.appendChild(nx);
    };
    wrap.appendChild(b);
  });
  area.appendChild(wrap);
}

/* ---------- Wire up ---------- */
function setLang(l) {
  S.lang = l;
  if (S.course) localStorage.setItem('lang:' + S.course.id, l);
  const langs = S.course ? S.course.languages : ['gl'];
  $('langBtn').hidden = langs.length < 2;
  $('langBtn').textContent = l.toUpperCase();
  document.documentElement.lang = l;
  // re-render texts of the view we're on
  if (S.session) renderQuestion();
  else if (S.course && S.stack[S.stack.length - 1] === 'home') renderHome();
  const view = S.stack[S.stack.length - 1];
  if (view) $('title').textContent = viewTitle(view);
}
function cycleLang() {
  const langs = S.course ? S.course.languages : ['gl'];
  const i = langs.indexOf(S.lang);
  setLang(langs[(i + 1) % langs.length]);
}
function setAudio(on) {
  S.audio = on; localStorage.setItem('audio', on ? '1' : '0');
  $('audioBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
  if (!on) stopSpeak();
}

function init() {
  setAudio(S.audio);
  $('langBtn').onclick = cycleLang;
  $('audioBtn').onclick = () => setAudio(!S.audio);
  $('backBtn').onclick = goBack;
  $('nextBtn').onclick = next;
  $('replayAudio').onclick = () => speakQuestion(S.session.list[S.session.idx]);
  $('resultHomeBtn').onclick = () => { S.stack = ['courses', 'home']; show('home', false); renderHome(); };
  document.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => {
      const g = b.dataset.go;
      if (g === 'practice') { renderModulePicker(); show('practice'); }
      else if (g === 'exam-setup') { renderExamSetup(); show('exam-setup'); }
      else if (g === 'knots') { renderKnots(); show('knots'); }
      else if (g === 'review') {
        const wrong = S.questions.filter((q) => (S.stats[q.id] || {}).wrong > 0)
          .sort((a, b) => S.stats[b.id].wrong - S.stats[a.id].wrong);
        if (!wrong.length) { alert(ui('noWrongYet')); return; }
        startQuiz({ mode: 'practice', list: wrong });
      }
    };
  });
  // knot tabs
  document.querySelectorAll('[data-knottab]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-knottab]').forEach((x) => x.classList.toggle('active', x === b));
      const quiz = b.dataset.knottab === 'quiz';
      $('knotsLearn').hidden = quiz; $('knotsQuiz').hidden = !quiz;
      if (quiz) renderKnotQuiz();
    };
  });

  fetch('data/courses.json').then((r) => r.json()).then((m) => {
    S.manifest = m;
    S.stack = ['courses'];
    renderCourseList();
    show('courses', false);
  }).catch((e) => {
    $('view-courses').innerHTML = '<p>' + ui('loadError') + '</p>';
    console.error(e);
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
init();
