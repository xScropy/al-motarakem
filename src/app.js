'use strict';

const P = window.Planner;
const DEFAULTS = { lang: 'ar', hoursPerDay: 3, daysOff: [], subjects: [], log: [] };
const DEFAULT_SPEED = 10;

let state;
let t; // strings of the current language
const ui = { tab: 'today', form: null }; // at most one form is open at a time
let shownDay;

const uid = () => crypto.randomUUID();
const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
const round = (n) => Math.round(n * 10) / 10;
const hoursText = (h) => t.hours(round(h));
const dateText = (s) => new Intl.DateTimeFormat(t.locale, {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
}).format(new Date(`${s}T00:00:00Z`));
const rangesText = (ranges) => ranges.map(([f, to]) => t.range(f, to)).join(t.join);
const subjectById = (id) => state.subjects.find((s) => s.id === id);
const materialById = (s, id) => s.materials.find((m) => m.id === id);

/** Builds an element. Text always goes in as text nodes, never as HTML. */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'value') el.value = value;
    else if (key === 'checked') el.checked = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const button = (label, onclick, cls) => h('button', { type: 'button', class: cls, onclick }, label);
const field = (label, props, cls) => h('label', { class: cls }, label, h('input', props));
const bdi = (text) => h('bdi', null, text);

function notify(message) {
  const box = document.getElementById('notice');
  box.textContent = message;
  box.hidden = !message;
}

async function save() {
  try {
    await window.api.save(state);
  } catch {
    notify(t.saveFailed);
  }
}

function commit() {
  save();
  render();
}

function openForm(form) {
  ui.form = form;
  render();
  document.querySelector('#view form input')?.focus();
}
const closeForm = () => openForm(null);

/** A form whose submit handler returns an error message, or nothing on success. */
function formEl(onsubmit, ...children) {
  const error = h('p', { class: 'error', role: 'alert' });
  return h('form', {
    novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      error.textContent = onsubmit(e.target) || '';
    },
  }, ...children, error,
  h('div', { class: 'row' },
    h('button', { type: 'submit' }, t.save),
    button(t.cancel, closeForm, 'ghost')));
}

/* ---------- progress ---------- */

function record(subjectId, materialId, pages) {
  const s = subjectById(subjectId);
  const m = materialById(s, materialId);
  m.done = (m.done || 0) + pages;
  state.log.push({ date: today(), subjectId, materialId, pages, hours: pages / s.speed });
  commit();
}

function undo(entry) {
  const m = materialById(subjectById(entry.subjectId), entry.materialId);
  m.done = Math.max(0, (m.done || 0) - entry.pages);
  state.log.splice(state.log.indexOf(entry), 1);
  commit();
}

/* ---------- shared blocks ---------- */

function warnings(plan) {
  const out = [];
  const missing = state.subjects
    .filter((s) => s.examDate > today())
    .flatMap((s) => s.materials)
    .filter((m) => !m.ranges.length).length;
  if (missing) out.push(h('div', { class: 'card warn' }, t.missing(missing)));
  if (plan.shortages.length) {
    out.push(h('div', { class: 'card warn' },
      h('strong', null, t.shortage),
      plan.shortages.map((x) => h('div', null, t.shortLine(subjectById(x.subjectId).name, t.pages(x.pages)))),
      h('div', null, plan.minHours ? t.needHours(hoursText(plan.minHours)) : t.impossible)));
  }
  return out;
}

const emptyState = () => h('div', { class: 'card' },
  h('p', null, t.noSubjects),
  button(t.goSubjects, () => { ui.tab = 'subjects'; openForm({ type: 'subject' }); }));

/* ---------- today ---------- */

function taskCard(task) {
  const s = subjectById(task.subjectId);
  const m = materialById(s, task.materialId);
  const input = h('input', { type: 'number', min: 1, 'aria-label': t.reached });
  const error = h('p', { class: 'error', role: 'alert' });
  const reached = () => {
    const pages = P.pagesUpTo(m.ranges, Number(input.value)) - (m.done || 0);
    if (!input.value || pages <= 0) { error.textContent = t.badPage; return; }
    record(s.id, m.id, pages);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') reached(); });

  return h('div', { class: 'card task' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' },
        h('h3', null, bdi(s.name)),
        h('div', { class: 'muted' }, bdi(m.name)),
        h('div', { class: 'big' }, rangesText(task.ranges)),
        h('div', { class: 'muted' }, `${t.pages(task.pages)} · ${t.about(hoursText(task.hours))}`)),
      button(t.done, () => record(s.id, m.id, task.pages))),
    h('div', { class: 'row' }, h('span', { class: 'muted' }, t.reached), input, button(t.record, reached, 'ghost')),
    error);
}

function todayView(plan) {
  if (!state.subjects.length) return [emptyState()];
  const date = today();
  const day = plan.days.find((d) => d.date === date);
  const entries = state.log.filter((e) => e.date === date);
  const tasks = day ? day.tasks : [];

  let message = null;
  if (!tasks.length) {
    if (plan.total > 0 && plan.left === 0) message = t.allDone;
    else if (state.daysOff.includes(P.weekday(date))) message = t.dayOff;
    else message = t.nothing;
  }

  return [
    h('h2', null, dateText(date)),
    ...warnings(plan),
    message && h('div', { class: 'card big' }, message),
    ...tasks.map(taskCard),
    entries.length > 0 && h('h2', null, t.doneToday),
    ...entries.map((e) => {
      const s = subjectById(e.subjectId);
      return h('div', { class: 'card row' },
        h('div', { class: 'grow' }, bdi(s.name), ' · ', bdi(materialById(s, e.materialId).name), ' · ', t.pages(e.pages)),
        button(t.undo, () => undo(e), 'ghost'));
    }),
  ];
}

/* ---------- summary ---------- */

function summaryView(plan) {
  if (!state.subjects.length) return [emptyState()];
  const rows = [...state.subjects].sort((a, b) => a.examDate.localeCompare(b.examDate));
  const info = new Map(plan.subjects.map((x) => [x.id, x]));
  const next = rows.map((s) => info.get(s.id)).find((x) => x.daysLeft >= 0);
  const tile = (label, value) => h('div', { class: 'card' }, h('span', { class: 'muted' }, label), h('strong', null, value));
  const daysText = (x) => (x.daysLeft < 0 ? t.passed : x.daysLeft === 0 ? t.examToday : t.days(x.daysLeft));

  return [
    ...warnings(plan),
    h('div', { class: 'tiles' },
      tile(t.totalPages, plan.total),
      tile(t.leftPages, plan.left),
      tile(t.donePages, plan.total - plan.left),
      tile(t.nextExam, next ? daysText(next) : '—')),
    h('h2', null, t.perSubject),
    h('div', { class: 'card scroll' }, h('table', null,
      h('thead', null, h('tr', null,
        [t.subject, t.exam, t.daysLeft, t.total, t.left, t.needTime].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((s) => {
        const x = info.get(s.id);
        return h('tr', null,
          h('td', null, bdi(s.name)),
          h('td', null, dateText(s.examDate)),
          h('td', null, daysText(x)),
          h('td', null, x.total),
          h('td', null, x.left),
          h('td', null, x.expired ? '—' : hoursText(x.left / s.speed)));
      })))),
    plan.days.length > 0 && h('h2', null, t.schedule),
    ...plan.days.map((d) => h('div', { class: 'card' },
      h('strong', null, dateText(d.date)),
      !d.tasks.length && h('div', { class: 'muted' }, d.off ? t.off : t.free),
      d.tasks.map((task) => {
        const s = subjectById(task.subjectId);
        return h('div', null,
          bdi(s.name), ' · ', bdi(materialById(s, task.materialId).name), ' · ',
          rangesText(task.ranges), ' ', h('span', { class: 'muted' }, `(${hoursText(task.hours)})`));
      }))),
  ];
}

/* ---------- subjects and material ---------- */

function subjectForm(subject) {
  return formEl((form) => {
    const name = form.elements.name.value.trim();
    const examDate = form.elements.examDate.value;
    const speed = Number(form.elements.speed.value);
    const firstBad = !name ? 'name' : !/^[1-9]\d{3}-/.test(examDate) ? 'examDate' : !(speed > 0) ? 'speed' : null;
    if (firstBad) {
      form.elements[firstBad].focus();
      return t.required({ name: t.name, examDate: t.examDate, speed: t.speed }[firstBad]);
    }
    if (subject) Object.assign(subject, { name, examDate, speed });
    else state.subjects.push({ id: uid(), name, examDate, speed, materials: [] });
    ui.form = null;
    commit();
  },
  h('div', { class: 'row end' },
    field(t.name, { name: 'name', value: subject?.name || '' }, 'grow'),
    field(t.examDate, { name: 'examDate', type: 'date', value: subject?.examDate || '' }),
    field(t.speed, { name: 'speed', type: 'number', min: 0.5, step: 'any', value: subject?.speed || DEFAULT_SPEED })));
}

/** Adds or edits material. Paper books take page ranges or a plain count. */
function materialForm(subject, material) {
  const paper = !material || material.type === 'paper';
  const ranges = material?.ranges || [];
  const plainCount = ranges.length === 1 && ranges[0][0] === 1 ? ranges[0][1] : '';
  const useRanges = paper && ranges.length > 0 && !plainCount;

  const rangeRows = h('div');
  const addRow = ([from, to] = ['', '']) => rangeRows.append(h('div', { class: 'row end range' },
    field(t.from, { type: 'number', min: 1, class: 'from', value: from }),
    field(t.to, { type: 'number', min: 1, class: 'to', value: to })));
  if (paper) (useRanges ? ranges : [undefined]).forEach(addRow);

  return formEl((form) => {
    const name = form.elements.name.value.trim();
    if (!name) return t.required(t.paperName);

    const typed = [...form.querySelectorAll('.range')]
      .map((row) => [row.querySelector('.from').value, row.querySelector('.to').value])
      .filter(([f, to]) => f || to);
    let next;
    try {
      if (typed.length) {
        next = P.normalizeRanges(typed.map(([f, to]) => [f ? Number(f) : NaN, to ? Number(to) : NaN]));
      } else {
        const count = form.elements.count.value;
        if (!count) return t.needPages;
        next = P.normalizeRanges([[1, Number(count)]]);
      }
    } catch {
      return t.badRange;
    }
    const done = Number(form.elements.done.value || 0);
    if (!Number.isInteger(done) || done < 0 || done > P.countPages(next)) return t.badDone;

    if (material) Object.assign(material, { name, ranges: next, done });
    else subject.materials.push({ id: uid(), type: 'paper', name, ranges: next, done });
    ui.form = null;
    commit();
  },
  field(t.paperName, { name: 'name', value: material?.name || '' }),
  paper && rangeRows,
  paper && h('div', null, button(t.addRange, () => addRow(), 'ghost')),
  h('div', { class: 'row end' },
    field(paper ? t.orCount : t.count, { name: 'count', type: 'number', min: 1, value: plainCount }),
    field(t.doneCount, { name: 'done', type: 'number', min: 0, value: material?.done || 0 })));
}

async function upload(subject) {
  const files = await window.api.pickFiles();
  if (!files.length) return;
  for (const f of files) {
    subject.materials.push({
      id: uid(), type: 'file', name: f.name, ranges: f.pages ? [[1, f.pages]] : [], done: 0,
    });
  }
  commit();
}

function materialRow(s, m) {
  if (ui.form?.type === 'material' && ui.form.id === m.id) {
    return h('div', { class: 'material' }, materialForm(s, m));
  }
  const count = P.countPages(m.ranges);
  return h('div', { class: 'material row' },
    h('div', { class: 'grow' },
      h('div', null, bdi(m.name)),
      count
        ? h('div', { class: 'muted' }, [
          m.type === 'paper' && rangesText(m.ranges),
          t.pages(count),
          t.finished(m.done || 0, count),
        ].filter(Boolean).join(' · '))
        : h('div', { class: 'error' }, t.needCount)),
    button(t.edit, () => openForm({ type: 'material', id: m.id }), 'ghost'),
    button(t.remove, () => {
      if (!confirm(t.confirmMaterial(m.name))) return;
      s.materials.splice(s.materials.indexOf(m), 1);
      state.log = state.log.filter((e) => e.materialId !== m.id);
      commit();
    }, 'danger'));
}

function subjectCard(s) {
  if (ui.form?.type === 'subject' && ui.form.id === s.id) return h('div', { class: 'card' }, subjectForm(s));
  const addingPaper = ui.form?.type === 'paper' && ui.form.id === s.id;
  return h('div', { class: 'card subject' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' },
        h('h3', null, bdi(s.name)),
        h('div', { class: 'muted' }, `${dateText(s.examDate)} · ${t.perHour(s.speed)}`)),
      button(t.edit, () => openForm({ type: 'subject', id: s.id }), 'ghost'),
      button(t.remove, () => {
        if (!confirm(t.confirmSubject(s.name))) return;
        state.subjects.splice(state.subjects.indexOf(s), 1);
        state.log = state.log.filter((e) => e.subjectId !== s.id);
        commit();
      }, 'danger')),
    s.materials.length ? s.materials.map((m) => materialRow(s, m))
      : h('div', { class: 'material muted' }, t.noMaterial),
    addingPaper
      ? h('div', { class: 'material' }, materialForm(s))
      : h('div', { class: 'material row' },
        button(t.upload, () => upload(s)),
        button(t.addPaper, () => openForm({ type: 'paper', id: s.id }), 'ghost')));
}

function subjectsView() {
  const adding = ui.form?.type === 'subject' && !ui.form.id;
  return [
    adding
      ? h('div', { class: 'card' }, subjectForm())
      : h('p', null, button(t.addSubject, () => openForm({ type: 'subject' }))),
    ...[...state.subjects].sort((a, b) => a.examDate.localeCompare(b.examDate)).map(subjectCard),
  ];
}

/* ---------- settings ---------- */

function settingsView() {
  const saved = h('span', { class: 'muted', role: 'status' });
  const store = () => { save(); saved.textContent = t.saved; };
  const weekdayName = (d) => new Intl.DateTimeFormat(t.locale, { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2023, 0, 1 + d))); // 1 January 2023 was a Sunday

  return [h('div', { class: 'card' },
    field(t.hoursPerDay, {
      type: 'number', min: 0.25, max: 24, step: 0.25, value: state.hoursPerDay,
      oninput: (e) => {
        const v = Number(e.target.value);
        if (v > 0 && v <= 24) { state.hoursPerDay = v; store(); } else saved.textContent = '';
      },
    }),
    h('h2', null, t.daysOff),
    h('div', { class: 'row' }, [6, 0, 1, 2, 3, 4, 5].map((d) => h('label', { class: 'check' },
      h('input', {
        type: 'checkbox',
        checked: state.daysOff.includes(d),
        onchange: (e) => {
          state.daysOff = state.daysOff.filter((x) => x !== d).concat(e.target.checked ? [d] : []);
          store();
        },
      }),
      weekdayName(d)))),
    saved)];
}

/* ---------- shell ---------- */

function render() {
  t = window.I18N[state.lang] || window.I18N.ar;
  shownDay = today();
  document.documentElement.lang = state.lang;
  document.documentElement.dir = t.dir;
  document.title = t.app;
  document.getElementById('title').textContent = t.app;
  document.getElementById('lang').textContent = t.other;
  document.getElementById('tabs').replaceChildren(...Object.entries(t.tabs).map(([id, label]) => h('button', {
    type: 'button',
    class: 'ghost',
    'aria-current': ui.tab === id ? 'page' : null,
    onclick: () => { ui.tab = id; ui.form = null; render(); window.scrollTo(0, 0); },
  }, label)));

  const views = { today: todayView, summary: summaryView, subjects: subjectsView, settings: settingsView };
  const needsPlan = ui.tab === 'today' || ui.tab === 'summary';
  const plan = needsPlan ? P.buildPlan(state, shownDay) : null;
  document.getElementById('view').replaceChildren(...views[ui.tab](plan).filter(Boolean));
}

document.getElementById('lang').addEventListener('click', () => {
  state.lang = state.lang === 'ar' ? 'en' : 'ar';
  notify('');
  commit();
});

// The app may stay open overnight.
window.addEventListener('focus', () => { if (state && !ui.form && today() !== shownDay) render(); });

window.api.load().then(({ state: stored, broken }) => {
  state = { ...structuredClone(DEFAULTS), ...stored };
  render();
  if (broken) notify(t.broken);
});
