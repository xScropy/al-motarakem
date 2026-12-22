(function (root) {
  'use strict';

  const DAY = 86400000;
  const EPS = 1e-9;

  const toUTC = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  const fromUTC = (t) => new Date(t).toISOString().slice(0, 10);
  const addDays = (s, n) => fromUTC(toUTC(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY);
  const weekday = (s) => new Date(toUTC(s)).getUTCDay();

  /** Sorts and merges [from, to] page ranges. Throws on an invalid range. */
  function normalizeRanges(ranges) {
    const clean = ranges.map(([from, to]) => {
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
        throw new RangeError('invalid range');
      }
      return [from, to];
    });
    clean.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const r of clean) {
      const last = out[out.length - 1];
      if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
      else out.push(r);
    }
    return out;
  }

  const countPages = (ranges) => ranges.reduce((n, [f, t]) => n + t - f + 1, 0);

  /** The real page numbers of `take` pages, after skipping the first `skip`. */
  function sliceRanges(ranges, skip, take) {
    const out = [];
    for (const [f, t] of ranges) {
      if (take <= 0) break;
      const len = t - f + 1;
      if (skip >= len) { skip -= len; continue; }
      const start = f + skip;
      const end = Math.min(t, start + take - 1);
      out.push([start, end]);
      take -= end - start + 1;
      skip = 0;
    }
    return out;
  }

  /** How many pages are finished once the reader has reached page `page`. */
  function pagesUpTo(ranges, page) {
    return ranges.reduce((n, [f, t]) => n + Math.max(0, Math.min(t, page) - f + 1), 0);
  }

  const total = (m) => countPages(m.ranges);
  const left = (m) => Math.max(0, total(m) - (m.done || 0));
  const subjectTotal = (s) => s.materials.reduce((n, m) => n + total(m), 0);
  const subjectLeft = (s) => s.materials.reduce((n, m) => n + left(m), 0);
  const spentOn = (state, date) =>
    (state.log || []).filter((e) => e.date === date).reduce((n, e) => n + e.hours, 0);

  function simulate(state, today, hoursPerDay) {
    const live = state.subjects
      .filter((s) => s.examDate > today)
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
    const remaining = new Map(live.map((s) => [s.id, subjectLeft(s)]));
    const queues = new Map(live.map((s) => [
      s.id,
      s.materials.filter((m) => left(m) > 0).map((m) => ({ m, done: m.done || 0 })),
    ]));
    const days = [];
    const last = live.length ? live[live.length - 1].examDate : today;

    for (let date = today; date < last; date = addDays(date, 1)) {
      const off = (state.daysOff || []).includes(weekday(date));
      let capacity = off ? 0 : hoursPerDay;
      if (date === today) capacity = Math.max(0, capacity - spentOn(state, today));
      const day = { date, off, tasks: [] };

      for (const s of live) {
        if (s.examDate <= date) continue;
        let pages = Math.min(remaining.get(s.id), Math.floor(capacity * s.speed + EPS));
        if (pages <= 0) continue;
        remaining.set(s.id, remaining.get(s.id) - pages);
        capacity -= pages / s.speed;

        const queue = queues.get(s.id);
        while (pages > 0 && queue.length) {
          const item = queue[0];
          const take = Math.min(pages, total(item.m) - item.done);
          day.tasks.push({
            subjectId: s.id,
            materialId: item.m.id,
            pages: take,
            ranges: sliceRanges(item.m.ranges, item.done, take),
            hours: take / s.speed,
          });
          item.done += take;
          pages -= take;
          if (item.done >= total(item.m)) queue.shift();
        }
      }
      days.push(day);
    }

    const shortages = live
      .filter((s) => remaining.get(s.id) > 0)
      .map((s) => ({ subjectId: s.id, pages: remaining.get(s.id) }));
    return { days, shortages };
  }

  /** Smallest daily hours (quarter-hour steps) that finishes everything in time. */
  function minDailyHours(state, today) {
    for (let q = 1; q <= 96; q++) {
      if (!simulate(state, today, q / 4).shortages.length) return q / 4;
    }
    return null;
  }

  function buildPlan(state, today) {
    const { days, shortages } = simulate(state, today, state.hoursPerDay);
    const subjects = state.subjects.map((s) => ({
      id: s.id,
      total: subjectTotal(s),
      left: subjectLeft(s),
      daysLeft: daysBetween(today, s.examDate),
      expired: s.examDate <= today,
    }));
    const active = subjects.filter((s) => !s.expired);
    return {
      days,
      shortages,
      minHours: shortages.length ? minDailyHours(state, today) : null,
      subjects,
      total: active.reduce((n, s) => n + s.total, 0),
      left: active.reduce((n, s) => n + s.left, 0),
    };
  }

  const api = {
    addDays, daysBetween, weekday, normalizeRanges, countPages, sliceRanges,
    pagesUpTo, buildPlan, spentOn,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Planner = api;
})(this);
