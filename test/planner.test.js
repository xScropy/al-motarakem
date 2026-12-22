const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/planner');

const TODAY = '2026-12-22'; // a Tuesday
const mat = (id, pages, done = 0) => ({ id, ranges: [[1, pages]], done });
const sub = (id, examDate, speed, ...materials) => ({ id, examDate, speed, materials });
const state = (subjects, extra = {}) => ({ hoursPerDay: 3, daysOff: [], log: [], subjects, ...extra });
const planned = (plan, id) =>
  plan.days.flatMap((d) => d.tasks).filter((t) => t.subjectId === id).reduce((n, t) => n + t.pages, 0);

test('ranges: from-to, merging overlaps, rejecting bad input', () => {
  assert.strictEqual(P.countPages(P.normalizeRanges([[15, 80]])), 66);
  assert.deepStrictEqual(P.normalizeRanges([[50, 60], [1, 10], [5, 20], [21, 25]]), [[1, 25], [50, 60]]);
  for (const bad of [[80, 15], [0, 5], [1.5, 3], [NaN, 3]]) {
    assert.throws(() => P.normalizeRanges([bad]), RangeError);
  }
});

test('real page numbers survive gaps', () => {
  const r = [[15, 20], [40, 50]];
  assert.deepStrictEqual(P.sliceRanges(r, 4, 5), [[19, 20], [40, 42]]);
  assert.strictEqual(P.pagesUpTo(r, 42), 9);
  assert.strictEqual(P.pagesUpTo(r, 30), 6);
});

test('nearest exam first, everything finishes the day before its exam', () => {
  const plan = P.buildPlan(state([
    sub('late', '2026-12-30', 10, mat('b', 100)),
    sub('soon', '2026-12-25', 10, mat('a', 45)),
  ]), TODAY);
  assert.strictEqual(plan.total, 145);
  assert.strictEqual(plan.days[0].tasks[0].subjectId, 'soon');
  assert.deepStrictEqual(plan.days[1].tasks.map((t) => [t.subjectId, t.pages]), [['soon', 15], ['late', 15]]);
  assert.strictEqual(planned(plan, 'soon'), 45);
  assert.strictEqual(planned(plan, 'late'), 100);
  assert.deepStrictEqual(plan.shortages, []);
  assert.ok(plan.days.every((d) => d.tasks.reduce((n, t) => n + t.hours, 0) <= 3 + 1e-9));
});

test('not enough time: reports the shortage and the hours needed', () => {
  const plan = P.buildPlan(state([sub('x', '2026-12-24', 10, mat('a', 100))]), TODAY);
  assert.deepStrictEqual(plan.shortages, [{ subjectId: 'x', pages: 40 }]);
  assert.strictEqual(plan.minHours, 5);
});

test('exam today or passed is not scheduled or totalled', () => {
  const plan = P.buildPlan(state([
    sub('today', TODAY, 10, mat('a', 20)),
    sub('past', '2026-12-01', 10, mat('b', 20)),
  ]), TODAY);
  assert.strictEqual(plan.total, 0);
  assert.deepStrictEqual(plan.days, []);
  assert.ok(plan.subjects.every((s) => s.expired));
});

test('days off get no work; no study day at all means no minimum', () => {
  const s = [sub('x', '2026-12-24', 10, mat('a', 20))];
  const plan = P.buildPlan(state(s, { daysOff: [2] }), TODAY);
  assert.deepStrictEqual(plan.days[0].tasks, []);
  assert.strictEqual(planned(plan, 'x'), 20);
  const none = P.buildPlan(state(s, { daysOff: [2, 3] }), TODAY);
  assert.strictEqual(none.shortages[0].pages, 20);
  assert.strictEqual(none.minHours, null);
});

test('hours already studied today are not handed out again', () => {
  const plan = P.buildPlan(state([sub('x', '2026-12-30', 10, mat('a', 100, 20))], {
    log: [{ date: TODAY, hours: 2 }],
  }), TODAY);
  assert.strictEqual(plan.days[0].tasks[0].pages, 10);
  assert.deepStrictEqual(plan.days[0].tasks[0].ranges, [[21, 30]]);
});
