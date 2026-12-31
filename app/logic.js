// Vehicle log, version 1.5, 2026-12-31
// Pure calculations for the log. No page or database code here, so test/ can run it in Node.
const Logic = (() => {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  function addMonths(s, n) {
    const d = parse(s), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return iso(d);
  }
  const has = x => typeof x === 'number' && isFinite(x);
  const byTime = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.meter || 0) - (b.meter || 0);

  // The newest dated entry that has a reading: {meter, date} or null.
  function current(vid, log) {
    return log.filter(e => e.v === vid && has(e.meter)).sort(byTime).pop() || null;
  }

  // When a job was last done: the newest logged service, or the "last done" typed on the job.
  function lastDone(task, log) {
    const c = log.filter(e => e.type === 'service' && e.v === task.v && (e.items || []).includes(task.id))
      
      .sort(byTime).map(e => ({ meter: e.meter, date: (task.tire && e.tireDate) || e.date }));
    // Tires age from the day they were made, so the newest set counts even if it was not made last.
    if (task.tire && c.length) return { meter: null, date: c[c.length - 1].date };
    if (has(task.lastMeter) || task.lastDate) c.push({ meter: task.lastMeter, date: task.lastDate });
    const m = c.filter(x => has(x.meter)).sort((a, b) => b.meter - a.meter)[0];
    const d = c.filter(x => x.date).map(x => x.date).sort().pop();
    return m || d ? { meter: m ? m.meter : null, date: d || null } : null;
  }

  // '2319' on a sidewall is week 23 of 2019. Returns that week's first day, or null.
  function tireDate(code) {
    const m = /^(\d\d)(\d\d)$/.exec(code); if (!m || +m[1] < 1 || +m[1] > 53) return null;
    return iso(new Date(2000 + +m[2], 0, 1 + (+m[1] - 1) * 7));
  }

  // state: off | unset (never told when it was last done) | noreading | due | soon | ok
  function status(task, unit, log, today) {
    if (task.on === false) return { state: 'off' };
    const last = lastDone(task, log), now = current(task.v, log);
    const r = { last, dueMeter: null, dueDate: null, left: null, daysLeft: null };
    if (last && has(task.every) && has(last.meter)) {
      r.dueMeter = last.meter + task.every;
      if (now) r.left = Math.round((r.dueMeter - now.meter) * 10) / 10;
    }
    if (last && has(task.months) && last.date) {
      r.dueDate = addMonths(last.date, task.months);
      r.daysLeft = days(today, r.dueDate);
    }
    if (r.dueMeter === null && r.dueDate === null) return { ...r, state: 'unset' };
    const warn = unit === 'mi' ? Math.min(1000, task.every * .1) : Math.max(1, Math.min(10, task.every * .1));
    const over = (r.left !== null && r.left <= 0) || (r.daysLeft !== null && r.daysLeft <= 0);
    const soon = (r.left !== null && r.left <= warn) || (r.daysLeft !== null && r.daysLeft <= 21);
    if (over) return { ...r, state: 'due' };
    if (soon) return { ...r, state: 'soon' };
    // A mileage job can't be called fine until the machine has a reading.
    return { ...r, state: r.dueMeter !== null && r.left === null ? 'noreading' : 'ok' };
  }

  // Economy is measured from one full tank to the next, adding any part fills between them.
  function fuel(vid, unit, log, year) {
    const fills = log.filter(e => e.type === 'fuel' && e.v === vid).sort(byTime);
    const rate = {}; let from = null, gal = 0, dist = 0, used = 0;
    for (const f of fills) {
      if (f.missed) { from = null; gal = 0; }
      gal += f.gallons || 0;
      if (f.full !== false && has(f.meter)) {
        if (from !== null && f.meter > from && gal > 0) {
          const d = f.meter - from;
          rate[f.id] = unit === 'mi' ? d / gal : gal / d;
          dist += d; used += gal;
        }
        from = f.meter; gal = 0;
      }
    }
    const yr = fills.filter(f => f.date.startsWith(String(year)));
    const sum = k => yr.reduce((s, f) => s + (f[k] || 0), 0);
    return { fills, rate, avg: used ? (unit === 'mi' ? dist / used : used / dist) : null, yearGallons: sum('gallons'), yearCost: sum('cost') };
  }

  // Cleans up what was read from a pump photo: only sensible numbers get through.
  function pump(x) {
    const n = (k, max) => { const y = typeof x?.[k] === 'string' ? Number(x[k].replace(/[$,\s]/g, '') || NaN) : x?.[k]; return has(y) && y > 0 && y < max ? y : null; };
    const t = k => typeof x?.[k] === 'string' && x[k].trim() ? x[k].trim().slice(0, 80) : null;
    const r = { gallons: n('gallons', 500), total: n('total', 3000), price: n('pricePerGallon', 30), meter: n('meter', 1e6), fuelType: t('fuelType'), station: t('station') };
    r.mismatch = !!(r.gallons && r.total && r.price) && Math.abs(r.gallons * r.price - r.total) > Math.max(.1, r.total * .01);
    return r;
  }

  // Flags a reading that goes backwards, or moves further than a machine could in the time (likely a typo).
  function oddReading(vid, unit, date, meter, log, skipId) {
    const o = log.filter(e => e.v === vid && has(e.meter) && e.id !== skipId).sort(byTime);
    const before = o.filter(e => e.date < date).pop(), after = o.find(e => e.date > date), same = o.filter(e => e.date === date).pop();
    const most = e => (unit === 'mi' ? 1000 : 24) * (Math.abs(days(e.date, date)) + 1);
    if (before && meter < before.meter) return { than: before, dir: 'lower' };
    if (after && meter > after.meter) return { than: after, dir: 'higher' };
    if (same && same.meter - meter > most(same)) return { than: same, dir: 'much lower' };
    const base = same || before;
    if (base && meter - base.meter > most(base)) return { than: base, dir: 'much higher' };
    return null;
  }

  const cell = x => { const s = x == null ? '' : String(x); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = rows => rows.map(r => r.map(cell).join(',')).join('\r\n');

  return { iso, parse, days, addMonths, current, lastDone, status, fuel, oddReading, tireDate, pump, csv, byTime, has };
})();
if (typeof module !== 'undefined') module.exports = Logic;
