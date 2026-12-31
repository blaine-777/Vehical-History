// Vehicle log, version 1.4, 2026-12-30
const test = require('node:test'), assert = require('node:assert');
const L = require('../app/logic.js');
const read = (v, date, meter, x = {}) => ({ id: date + meter, v, type: 'reading', date, meter, ...x });
const oil = { id: 'oil', v: 'van', every: 10000, months: 12, lastMeter: 100000, lastDate: '2026-06-01' };
const at = (meter, today = '2026-07-01', t = oil) => L.status(t, 'mi', [read('van', '2026-06-20', meter)], today).state;

test('mileage reminders: ok, soon, due', () => {
  assert.equal(at(105000), 'ok'); assert.equal(at(109000), 'soon');
  assert.equal(at(108999), 'ok'); assert.equal(at(110000), 'due');
});
test('time reminders fire even when miles are low', () => {
  assert.equal(at(101000, '2027-05-20'), 'soon'); assert.equal(at(101000, '2027-06-01'), 'due');
});
test('hours reminders', () => {
  const t = { id: 'g', v: 'm', every: 50, lastMeter: 100 };
  const s = h => L.status(t, 'hr', [read('m', '2026-06-01', h)], '2026-06-02');
  assert.equal(s(144.9).state, 'ok'); assert.equal(s(145).state, 'soon'); assert.equal(s(150.2).left, -.2);
  assert.equal(s(150.2).state, 'due');
});
test('logging the job resets it; other vehicles and jobs do not', () => {
  const svc = (v, items) => ({ id: 's', v, type: 'service', date: '2026-06-25', meter: 111000, items });
  const s = e => L.status(oil, 'mi', [read('van', '2026-06-20', 110500), e], '2026-07-01').state;
  assert.equal(s(svc('van', ['oil'])), 'ok'); assert.equal(s(svc('van', ['tires'])), 'due');
  assert.equal(s(svc('truck', ['oil'])), 'due');
});
test('unknown history is never reported as fine', () => {
  assert.equal(L.status({ id: 'x', v: 'van', every: 5000 }, 'mi', [read('van', '2026-06-20', 9)], '2026-07-01').state, 'unset');
  assert.equal(L.status(oil, 'mi', [], '2026-07-01').state, 'noreading');
  assert.equal(L.status({ ...oil, on: false }, 'mi', [], '2026-07-01').state, 'off');
});
test('fuel: part fills are added, a missed fill restarts', () => {
  const f = (id, date, meter, gallons, x) => ({ id, v: 'van', type: 'fuel', date, meter, gallons, cost: 10, ...x });
  const log = [f('a', '2026-01-01', 1000, 15), f('b', '2026-01-05', 1100, 5, { full: false }), f('c', '2026-01-09', 1400, 15),
    f('d', '2026-02-09', 2400, 15, { missed: true }), f('e', '2026-02-19', 2700, 10)];
  const r = L.fuel('van', 'mi', log, 2026);
  assert.deepEqual(r.rate, { c: 20, e: 30 }); assert.equal(r.avg, 700 / 30);
  assert.equal(r.yearGallons, 60); assert.equal(r.yearCost, 50);
  assert.equal(L.fuel('van', 'hr', [f('a', '2026-01-01', 10, 5), f('b', '2026-01-02', 20, 8)], 2026).avg, .8);
});
test('month ends, typo check, csv', () => {
  assert.equal(L.addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(L.addMonths('2026-11-15', 3), '2027-02-15');
  const log = [read('van', '2026-01-01', 100), read('van', '2026-03-01', 200)];
  assert.equal(L.oddReading('van', 'mi', '2026-04-01', 150, log).dir, 'lower');
  assert.equal(L.oddReading('van', 'mi', '2026-02-01', 1500, log).dir, 'higher');
  assert.equal(L.oddReading('van', 'mi', '2026-02-01', 150, log), null);
  assert.equal(L.oddReading('van', 'mi', '2026-03-01', 15130, log).dir, 'much higher');
  assert.equal(L.oddReading('van', 'hr', '2026-03-01', 210, log), null);
  assert.equal(L.oddReading('van', 'hr', '2026-03-01', 150, log).dir, 'much lower');
  assert.equal(L.csv([['a,b', 'c"d', null]]), '"a,b","c""d",');
});
test('tires count from the date code, not the day they were put on', () => {
  assert.equal(L.tireDate('2319'), '2019-06-04'); assert.equal(L.tireDate('6019'), null); assert.equal(L.tireDate('12'), null);
  const t = { id: 't', v: 'tr', months: 48, tire: true, lastDate: '2020-01-01' }, e = { id: 's', v: 'tr', type: 'service', items: ['t'], date: '2025-05-01' };
  assert.equal(L.status(t, 'date', [], '2026-01-01').state, 'due');
  assert.equal(L.status(t, 'date', [e], '2026-01-01').dueDate, '2029-05-01');
  assert.equal(L.status(t, 'date', [{ ...e, tireDate: '2024-03-01' }], '2026-01-01').dueDate, '2028-03-01');
});
test('pump photo numbers are checked before they reach the form', () => {
  const ok = L.pump({ gallons: 15.204, total: '$47.12', pricePerGallon: 3.099, meter: null, station: ' Wawa ', fuelType: 'Diesel' });
  assert.deepEqual([ok.gallons, ok.total, ok.meter, ok.station, ok.mismatch], [15.204, 47.12, null, 'Wawa', false]);
  assert.equal(L.pump({ gallons: 15.204, total: 74.12, pricePerGallon: 3.099 }).mismatch, true);
  assert.deepEqual([L.pump(null).gallons, L.pump({ gallons: -2 }).gallons, L.pump({ gallons: 'n/a' }).gallons, L.pump({ gallons: '' }).gallons], [null, null, null, null]);
});
test('every file carries the current version', () => {
  require('node:child_process').execFileSync(process.execPath, [require('node:path').join(__dirname, '../scripts/version.js'), '--check'], { stdio: 'pipe' });
});
