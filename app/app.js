// Vehicle log, version 1.5, 2026-12-31
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => Logic.iso(new Date());
const num = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const money = n => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const day = s => Logic.parse(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const U = v => v.unit === 'hr' ? 'hours' : v.unit === 'mi' ? 'miles' : '';
const SMALL = ['generator', 'washer', 'chipper', 'small'];
const optional = v => SMALL.includes(v.art); // small engines often have no hour meter, so readings can be left blank
const metered = v => v.unit !== 'date'; // a trailer has no meter, so its jobs go by date alone
const amt = (n, v) => `${num(n, v.unit === 'hr' ? 1 : 0)} ${U(v)}`;
const has = Logic.has;
const idName = v => v.art === 'boat' ? 'Hull ID' : v.unit === 'mi' || v.art === 'trailer' ? 'VIN' : 'Serial number';

let db = null, downloads = null, assets = null, sample = null, dlg = null, note = '', shown = false;
const data = { vehicles: [], jobs: [], log: [], parts: [], photos: [] }, got = {};
const veh = id => data.vehicles.find(v => v.id === id);
const jobsOf = v => data.jobs.filter(j => j.v === v.id).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
const statusOf = j => Logic.status(j, veh(j.v).unit, data.log, today());

/* Starting choices for the drop-downs. Anything typed in is kept with its entry and joins the list. */
const COMMON = {
  work: ['Battery', 'Belts', 'Brake pads and rotors', 'Engine oil and filter', 'Air filter', 'Fuel filter', 'Hoses', 'Lights', 'Tires', 'Wiper blades', 'Welding or body repair'],
  by: ['Me', 'Dealer', 'Local shop'],
  parts: ['Engine oil', 'Oil filter', 'Air filter', 'Fuel filter', 'Coolant', 'Grease', 'Hydraulic fluid', 'Spark plugs', 'Blades', 'Battery'],
  label: ['VIN plate', 'Model and serial number plate', 'Hull ID plate', 'Motor serial number plate', 'Trailer VIN plate', 'Tire date code', 'Engine label', 'Door sticker', 'Receipt', 'Odometer or hour meter'],
  place: [], fuelType: ['Regular gas', 'Mid-grade gas', 'Premium gas', 'Ethanol-free gas', 'Diesel', 'Off-road diesel'],
};
const uniq = a => [...new Map(a.filter(Boolean).map(x => [x.trim().toLowerCase(), x.trim()])).values()].sort((a, b) => a.localeCompare(b));
// Gas stations, the most recently used first.
const stations = () => [...new Set(data.log.filter(e => e.place).sort((a, b) => Logic.byTime(b, a)).map(e => e.place))];
const choices = f => uniq([...COMMON[f], ...(f === 'parts' ? data.parts.map(p => p.name) : f === 'label' ? data.photos.map(p => p.label) : []), ...data.log.map(e => e[f]).filter(x => typeof x === 'string'), ...(f === 'fuelType' ? data.vehicles.map(v => v.fuelType) : f === 'by' ? data.vehicles.flatMap(v => v.people || []) : [])]);
const otherWork = v => { const own = new Set(jobsOf(v).map(j => j.name.toLowerCase())); return uniq([...COMMON.work, ...data.log.flatMap(e => e.other || [])]).filter(n => !own.has(n.toLowerCase())); };

/* Side views, drawn facing right. */
const wheel = (x, r, hub = '#d6d7d9') => `<circle cx="${x}" cy="${104 - r}" r="${r}" fill="#1b1c1e"/><circle cx="${x}" cy="${104 - r}" r="${r * .52}" fill="${hub}"/><circle cx="${x}" cy="${104 - r}" r="${r * .16}" fill="#1b1c1e"/>`;
const ART = {
  van: `<path d="M12 88V52Q14 25 40 21L122 19Q146 19 162 32L186 51Q216 55 225 68Q229 76 227 88Z" fill="#8d99a3"/><path d="M12 74H228L227 88H12Z" fill="#74808a"/><path d="M24 50Q26 32 42 29H66V50ZM71 29H108V50H71ZM113 28Q138 27 152 37L168 50H113Z" fill="var(--glass)"/><path d="M69 28V84M111 28V84M160 54V84" stroke="#5f6a73" stroke-width="1.5"/><path d="M78 57H90M118 57H130" stroke="#4d565e" stroke-width="3"/><path d="M212 58L225 68H214Z" fill="#fff3c4"/><path d="M12 54H18V68H12Z" fill="#c22"/>${wheel(54, 17)}${wheel(188, 17)}`,
  truck: `<path d="M6 84V48H78L83 23Q85 18 92 18H141Q149 18 153 24L166 46L220 50Q231 52 232 64V84Z" fill="#a3262c"/><path d="M6 72H232V84H6Z" fill="#7f1a20"/><path d="M89 25H113V45H85ZM118 25H140Q145 25 148 30L157 45H118Z" fill="var(--glass)"/><path d="M80 46V82M115.5 24V82M160 47V82" stroke="#6b1418" stroke-width="1.5"/><path d="M88 53H98M122 53H132" stroke="#4e0e12" stroke-width="3"/><path d="M222 54H232V64H222Z" fill="#fff3c4"/><path d="M4 80H236V87H4Z" fill="#c9cbce"/>${wheel(46, 20)}${wheel(192, 20)}`,
  mower: `<path d="M66 60V14H74V60Z" fill="var(--dk)"/><path d="M44 62H92L88 44Q70 36 48 42Z" fill="var(--dk)"/><path d="M50 74H170L188 82V88H60Z" fill="#f26a1b"/><path d="M88 62H140Q152 62 158 74H84Z" fill="#d4560d"/><path d="M92 60V34Q92 28 98 28H103L107 54H136V62H92Z" fill="var(--dk)"/><path d="M140 72L132 36H146" stroke="var(--dk)" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M96 84H176L182 95H92Z" fill="#c74e0a"/><path d="M186 78H200V88" stroke="var(--dk)" stroke-width="5" fill="none"/>${wheel(66, 25, '#e9e9e6')}${wheel(200, 11, '#e9e9e6')}`,
  tractor: `<path d="M64 66L38 26L16 44L12 66" stroke="#e8590c" stroke-width="7" fill="none" stroke-linejoin="round"/><path d="M4 64H20L24 80Q12 86 4 78Z" fill="var(--dk)"/><path d="M80 62V8H86V62Z" fill="var(--dk)"/><path d="M62 66H126L128 46H172Q184 48 184 62V76H62Z" fill="#f26a1b"/><path d="M128 58H184V62H128Z" fill="#c74e0a"/><path d="M92 58V38H98L101 52H116V58Z" fill="var(--dk)"/><path d="M126 46L118 34" stroke="var(--dk)" stroke-width="4" stroke-linecap="round"/><path d="M150 46V26H154V46Z" fill="var(--dk)"/><path d="M124 70L140 40L196 58L208 84" stroke="#d4560d" stroke-width="7" fill="none" stroke-linejoin="round"/><path d="M204 76L214 74Q210 90 232 97L206 100Q198 90 204 76Z" fill="var(--dk)"/>${wheel(100, 29, '#f7f2e8')}${wheel(168, 17, '#f7f2e8')}`,
};
ART.boat = `<path d="M22 60Q120 66 224 48L206 82Q200 90 188 90H34Q26 90 25 82Z" fill="#5f7a55"/><path d="M22 60Q120 66 224 48L222 54Q120 72 23 67Z" fill="#c9cdd0"/><path d="M25 82H206Q200 90 188 90H34Q26 90 25 82Z" fill="#48603f"/><path d="M92 62V40H122L128 62Z" fill="#c9cdd0"/><path d="M118 40L126 26" stroke="var(--dk)" stroke-width="3" stroke-linecap="round"/><path d="M66 62V46H82V62ZM60 62V32H66V62Z" fill="var(--dk)"/><path d="M4 34Q6 26 16 26H24Q31 28 30 38V52H6Z" fill="var(--dk)"/><path d="M10 52H24V88H34V93H22L18 102H10Z" fill="#8a8f94"/><path d="M0 97Q20 92 40 97T80 97T120 97T160 97T200 97T240 97V108H0Z" fill="#3f8fb0"/>`;
ART.trailer = `<path d="M14 84H176L228 90" stroke="#8a8f94" stroke-width="7" fill="none" stroke-linejoin="round"/><path d="M222 84H236V94H222Z" fill="var(--dk)"/><path d="M200 88V60H208V88Z" fill="#8a8f94"/><path d="M196 52H212V62H196Z" fill="var(--dk)"/><path d="M22 84V70H30V84M150 84V72H158V84" fill="#8a8f94"/><path d="M18 64H162V71H18Z" fill="#3f6f9a"/><path d="M10 74H16V88H10Z" fill="#c22"/><path d="M44 82Q46 58 72 58T100 82H92Q90 66 72 66T52 82Z" fill="var(--dk)"/>${wheel(72, 17)}`;
const box = `<path d="M60 96V34Q60 28 66 28H176Q182 28 182 34V96" fill="none" stroke="var(--dk)" stroke-width="6"/>`;
Object.assign(ART, {
  generator: `${box}<path d="M72 38H170V54H72Z" fill="#c4312b"/><path d="M72 58H118V92H72Z" fill="#8a8f94"/><path d="M80 66H110M80 74H110M80 82H110" stroke="var(--dk)" stroke-width="3"/><path d="M122 58H174V92H122Z" fill="#e2b714"/><circle cx="136" cy="72" r="6" fill="var(--dk)"/><circle cx="156" cy="72" r="6" fill="var(--dk)"/><path d="M130 84H164" stroke="var(--dk)" stroke-width="3"/>${wheel(72, 13)}<path d="M166 92H178V104H166Z" fill="var(--dk)"/>`,
  washer: `<path d="M84 92L70 24Q68 16 58 18" fill="none" stroke="var(--dk)" stroke-width="6" stroke-linecap="round"/><path d="M76 82H168V90H76Z" fill="var(--dk)"/><path d="M92 48H142V82H92Z" fill="#8a8f94"/><path d="M88 36H146V50H88Z" fill="#c4312b"/><path d="M144 60H168V82H144Z" fill="#3f6f9a"/><path d="M168 70Q206 70 200 88T226 92" fill="none" stroke="var(--dk)" stroke-width="4"/><path d="M156 60L214 24" stroke="#c9cdd0" stroke-width="4"/><path d="M150 64L166 54" stroke="var(--dk)" stroke-width="9"/>${wheel(92, 16)}<path d="M156 88H166V104H156Z" fill="var(--dk)"/>`,
  chipper: `<path d="M20 46L78 58V84L20 92Z" fill="#e8851b"/><path d="M20 46L30 48V91L20 92Z" fill="var(--dk)"/><path d="M78 50H134V90H78Z" fill="#c96c0e"/><path d="M96 50V26Q98 12 116 12H142L148 24H124Q116 24 116 32V50Z" fill="#e8851b"/><path d="M134 56H178V88H134Z" fill="#8a8f94"/><path d="M130 48H182V58H130Z" fill="var(--dk)"/><path d="M70 90H222" stroke="var(--dk)" stroke-width="6"/>${wheel(110, 17)}<path d="M206 90V104" stroke="var(--dk)" stroke-width="5"/>`,
  small: `<path d="M64 90H176V98H64Z" fill="var(--dk)"/><path d="M80 50H140V90H80Z" fill="#8a8f94"/><path d="M88 60H132M88 68H132M88 76H132" stroke="var(--dk)" stroke-width="3"/><path d="M76 34H146V52H76Z" fill="#c4312b"/><path d="M140 60H166V84H140Z" fill="var(--dk)"/><path d="M100 26H118V36H100Z" fill="var(--dk)"/>`,
});
const drawing = v => `<svg viewBox="0 0 240 110" role="img" aria-label="Drawing of ${esc(v.name)}"><path d="M0 105H240" stroke="var(--line)" stroke-width="2"/>${ART[v.art] || ART.van}</svg>`;
// Your own picture of the machine once there is one. The drawing stays underneath in case the picture can't load.
const art = v => v.photo ? `<div class="own">${drawing(v)}<img src="${esc(src({ asset: v.photo }))}" alt="${esc(v.name)}" data-own-img></div>` : drawing(v);
const snapArt = v => assets ? `<label class="mine"><span>${v.photo ? 'Change picture' : 'Use my own picture'}</span><input type="file" accept="image/*" data-own="${esc(v.id)}" aria-label="${v.photo ? 'Change the picture' : 'Use my own picture'} for ${esc(v.name)}"></label>` : '';

function odo(v) {
  if (!metered(v)) return '';
  const c = Logic.current(v.id, data.log);
  if (!c) return `<button data-do="reading" data-v="${esc(v.id)}"${optional(v) ? '' : ' class="go"'}>Enter current ${U(v)}</button>${optional(v) ? '<div class="soft small" style="margin-top:6px">No hour meter? Leave this. Jobs come due by date.</div>' : ''}`.replace(/^(.*)$/s, '<div>$1</div>');
  const hr = v.unit === 'hr', s = hr ? c.meter.toFixed(1).replace('.', '') : String(Math.round(c.meter)), all = s.padStart(hr ? 5 : 6, '0');
  return `<div><span class="odo" role="img" aria-label="${amt(c.meter, v)}">${[...all].map((d, i) => `<i class="${hr && i === all.length - 1 ? 't' : i < all.length - s.length ? 'z' : ''}">${d}</i>`).join('')}</span><span class="unit">${U(v)}</span><div class="soft small">Read ${day(c.date)}</div></div>`;
}
const TAG = { due: 'Due now', soon: 'Coming up', ok: 'OK', unset: 'Last done?', noreading: 'Needs a reading', off: 'Off' };
function when(j, s) {
  const v = veh(j.v), a = [];
  if (s.left != null) a.push(s.left < 0 ? `${amt(-s.left, v)} past due` : s.left === 0 ? 'Due at this reading' : `${amt(s.left, v)} to go`);
  else if (s.dueMeter != null) a.push(`Due at ${amt(s.dueMeter, v)}`);
  if (s.dueDate) a.push(s.daysLeft < 0 ? `was due ${day(s.dueDate)}` : `by ${day(s.dueDate)}`);
  return a.join(', ') || every(j);
}
const every = j => { const v = veh(j.v); return 'Every ' + [has(j.every) && amt(j.every, v), has(j.months) && `${j.months} months`].filter(Boolean).join(' or '); };
const RANK = { due: 0, soon: 1, noreading: 2, unset: 3, ok: 4, off: 5 };
const ranked = js => js.map(j => ({ j, s: statusOf(j) })).sort((a, b) => RANK[a.s.state] - RANK[b.s.state] || (a.s.left ?? 1e9) - (b.s.left ?? 1e9));

function jobRow({ j, s }, withName) {
  const v = veh(j.v);
  return `<li class="job"><div class="row"><div class="grow"><b>${esc(j.name)}</b>${withName ? `<div>${esc(v.name)}</div>` : ''}<div class="soft">${esc(when(j, s))}</div>${!withName && j.note ? `<div class="soft small">${esc(j.note)}</div>` : ''}</div><span class="tag ${s.state}">${TAG[s.state]}</span></div>
  <div class="row">${s.state === 'unset' ? `<button data-do="last" data-id="${esc(j.id)}">Set last done</button>` : ''}${s.state !== 'off' ? `<button data-do="service" data-v="${esc(v.id)}" data-job="${esc(j.id)}">Mark done</button>` : ''}${withName ? '' : `<button class="text" data-do="job" data-id="${esc(j.id)}">Edit</button>`}</div></li>`;
}

// Machines that take fuel, the ones you fill most often first.
function quick() {
  const n = v => data.log.filter(e => e.type === 'fuel' && e.v === v.id).length;
  return data.vehicles.filter(metered).sort((a, b) => n(b) - n(a) || (a.order ?? 99) - (b.order ?? 99));
}
function home() {
  const all = ranked(data.jobs.filter(j => veh(j.v))), need = all.filter(x => x.s.state === 'due' || x.s.state === 'soon');
  const due = need.filter(x => x.s.state === 'due').length, blank = data.vehicles.filter(v => metered(v) && !optional(v) && !Logic.current(v.id, data.log)).length;
  const line = blank ? `Enter a reading for ${blank === 1 ? 'one more machine' : blank + ' machines'} to start the reminders.` : due ? `${due} ${due === 1 ? 'job is' : 'jobs are'} due now.` : need.length ? `Nothing overdue. ${need.length} coming up.` : 'Nothing is due.';
  $('#head').innerHTML = `<h1>Vehicle log</h1><p>${line}</p>`;
  $('#main').innerHTML = `${note ? `<section><p class="err">${esc(note)}</p></section>` : ''}
  <section><h2>Add fuel</h2><div class="quick">${quick().map(v => `<button class="go" data-do="fuel" data-v="${esc(v.id)}">${esc(v.name)}</button>`).join('')}</div></section>
  ${need.length ? `<section><h2>Needs doing</h2><ul>${need.map(x => jobRow(x, true)).join('')}</ul></section>` : ''}
  <section><h2>Your machines</h2><div class="cards">${data.vehicles.map(v => {
    const r = ranked(jobsOf(v)), un = r.filter(x => x.s.state === 'unset').length, next = r.find(x => ['due', 'soon', 'ok'].includes(x.s.state));
    return `<article class="card">${art(v)}${v.photo ? '' : snapArt(v)}<div><h3>${esc(v.name)}</h3><p class="soft">${esc(v.detail || '')}</p></div>${odo(v)}
    ${next ? `<p><span class="tag ${next.s.state}">${next.s.state === 'ok' ? 'Next' : TAG[next.s.state]}</span> ${esc(next.j.name)}: ${esc(when(next.j, next.s))}</p>` : ''}
    ${un ? `<p class="soft small">${un} ${un === 1 ? 'job needs' : 'jobs need'} a “last done” before reminders can start.</p>` : ''}
    <button class="go" data-go="${esc(v.id)}">Open ${esc(v.name)}</button></article>`; }).join('')}</div></section>
  <section class="row"><button data-do="vehicle">Add a machine</button>${downloads ? '<button data-do="export">Download as spreadsheet</button>' : ''}</section>`;
}

const what = (e, v) => e.type === 'fuel' ? 'Fuel' : e.type === 'reading' ? 'Reading' : [...(e.items || []).map(i => data.jobs.find(j => j.id === i)?.name || e.names?.[i] || 'Removed job'), ...(e.other || [])].join(', ') || 'Work';
let find = '';
function history(v) {
  const q = find.toLowerCase(), l = data.log.filter(e => e.v === v.id && e.type !== 'fuel').sort((a, b) => Logic.byTime(b, a))
    .filter(e => !q || [what(e, v), e.note, e.parts, e.by, day(e.date)].join(' ').toLowerCase().includes(q));
  return l.map(e => `<li><div class="row"><div class="grow"><b>${esc(what(e, v))}</b><div class="soft">${[day(e.date), has(e.meter) && amt(e.meter, v), e.by, has(e.cost) && money(e.cost)].filter(Boolean).map(esc).join(', ')}</div>${e.parts ? `<div class="small">Parts: ${esc(e.parts)}</div>` : ''}${e.note ? `<div class="small">${esc(e.note)}</div>` : ''}</div><button class="text" data-do="edit" data-id="${esc(e.id)}">Edit</button></div></li>`).join('') || `<li class="soft">${q ? 'Nothing matches that search.' : 'No work logged yet. Tap Log work after your next job.'}</li>`;
}
function fuelTab(v) {
  const y = new Date().getFullYear(), f = Logic.fuel(v.id, v.unit, data.log, y), u = v.unit === 'mi' ? 'mpg' : 'gal per hour';
  const r = n => num(n, v.unit === 'mi' ? 1 : 2);
  return `<div class="figs"><div><b>${f.avg == null ? 'None yet' : r(f.avg)}</b>Average ${u}</div><div><b>${num(f.yearGallons, 1)}</b>Gallons in ${y}</div><div><b>${money(f.yearCost)}</b>Fuel cost in ${y}</div></div>
  ${f.avg == null ? `<p class="soft">Usage shows after two full fill-ups with a reading.</p>` : ''}<ul>${f.fills.slice().reverse().map(e => `<li><div class="row"><div class="grow"><b>${num(e.gallons, 3)} gallons${f.rate[e.id] ? `, ${r(f.rate[e.id])} ${u}` : ''}</b><div class="soft">${[day(e.date), has(e.meter) && amt(e.meter, v), has(e.cost) && money(e.cost), has(e.cost) && e.gallons && `${money(e.cost / e.gallons)} a gallon`, e.fuelType, e.place, e.full === false && 'part fill'].filter(Boolean).map(esc).join(', ')}</div>${e.note ? `<div class="small">${esc(e.note)}</div>` : ''}</div><button class="text" data-do="edit" data-id="${esc(e.id)}">Edit</button></div></li>`).join('') || '<li class="soft">No fill-ups yet. Tap Add fuel at your next one.</li>'}</ul>`;
}
const src = p => '/_blob/' + encodeURIComponent(p.asset);
function photos(v) {
  const l = data.photos.filter(p => p.v === v.id).sort((a, b) => (a.label || '').localeCompare(b.label || ''));
  if (!l.length && !assets) return '';
  return `<section><h2>Photos</h2><div class="pics">${l.map(p => `<button data-do="photo" data-id="${esc(p.id)}"><img src="${esc(src(p))}" alt="" loading="lazy"><span>${esc(p.label)}</span></button>`).join('')}</div>${assets ? `<button data-do="photo" data-v="${esc(v.id)}">Add a photo</button>` : ''}</section>`;
}
// Redraws the picture as a JPEG up to 2400 pixels, or the size asked for: small enough to store, sharp enough to read a plate.
// That also drops the location a phone hides in its photos.
async function shrink(file, max = 2400) {
  const url = URL.createObjectURL(file), im = new Image();
  try {
    im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); if (!b) throw Error(); return b;
  } catch { throw Error('That picture could not be opened. Try a different one.'); } finally { URL.revokeObjectURL(url); }
}
function partsTab(v) {
  const l = data.parts.filter(p => p.v === v.id).sort((a, b) => a.name.localeCompare(b.name));
  return `<p class="soft">Keep the numbers for parts you buy again, like filters, belts and blades.</p><ul>${l.map(p => `<li><div class="row"><div class="grow"><b>${esc(p.name)}</b>${p.number ? `<div>Part number: ${esc(p.number)}</div>` : ''}${p.serial ? `<div>Serial number: ${esc(p.serial)}</div>` : ''}<div class="soft">${[p.brand, p.where, has(p.cost) && money(p.cost), p.date && 'put on ' + day(p.date), has(p.meter) && 'at ' + amt(p.meter, v)].filter(Boolean).map(esc).join(', ')}</div>${p.note ? `<div class="small">${esc(p.note)}</div>` : ''}</div><button class="text" data-do="part" data-id="${esc(p.id)}">Edit</button></div></li>`).join('')}</ul><button data-do="part" data-v="${esc(v.id)}">Add a part</button>`;
}
let tab = 'jobs';
function machine(v) {
  $('#head').innerHTML = `<button class="text" data-go="">All machines</button><h1>${esc(v.name)}</h1><p>${esc(v.detail || '')}</p>`;
  if (!metered(v) && tab === 'fuel') tab = 'jobs';
  const T = { jobs: 'Schedule', history: 'Work done', fuel: 'Fuel', parts: 'Parts' }, js = ranked(jobsOf(v)), un = js.filter(x => x.s.state === 'unset' && !x.j.tire).length, c = Logic.current(v.id, data.log);
  $('#main').innerHTML = `<section><div class="cards"><div class="card">${art(v)}${snapArt(v)}${v.photo && assets ? `<button class="text" data-noown="${esc(v.id)}">Go back to the drawing</button>` : ''}</div><div class="card">${odo(v)}${metered(v) ? `<button class="go" data-do="fuel" data-v="${esc(v.id)}">Add fuel</button>` : ''}<p>${v.model ? `Model: ${esc(v.model)}<br>` : ''}${idName(v)}: ${v.vin ? esc(v.vin) : '<span class="soft">not entered</span>'}${[['engine', 'Engine'], ['engineSerial', 'Engine serial number'], ['oil', 'Oil'], ['tires', 'Tires'], ['fuelType', 'Fuel']].map(([k, l]) => v[k] ? `<br>${l}: ${esc(v[k])}` : '').join('')}</p><button data-do="vehicle" data-id="${esc(v.id)}">${v.vin ? 'Edit details' : `Add ${v.art === 'boat' ? 'hull ID and motor details' : idName(v) === 'VIN' ? 'VIN' : 'model and serial number'}`}</button></div></div></section>
  ${photos(v)}
  <nav class="tabs" role="tablist">${Object.keys(T).filter(k => k !== 'fuel' || metered(v)).map(k => `<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${T[k]}</button>`).join('')}</nav>
  ${tab === 'jobs' ? `<section>${un && (c || !metered(v) || optional(v)) ? `<p>${un} ${un === 1 ? 'job has' : 'jobs have'} no “last done” yet. Set each one, or count them all from now.</p><p style="margin:10px 0"><button data-do="startall" data-v="${esc(v.id)}">Count all from ${c ? amt(c.meter, v) : 'today'}</button></p>` : ''}<ul>${js.map(x => jobRow(x)).join('') || '<li class="soft">No scheduled jobs yet.</li>'}</ul><button data-do="job" data-v="${esc(v.id)}">Add a scheduled job</button></section>`
  : tab === 'history' ? `<section><label>Search work done<input id="find" type="search" value="${esc(find)}"></label><ul id="hist" style="margin-top:14px">${history(v)}</ul></section>` : tab === 'parts' ? `<section>${partsTab(v)}</section>` : `<section>${fuelTab(v)}</section>`}`;
}
const here = () => { const m = /^#m-(.+)$/.exec(location.hash); return m && veh(m[1]); };
function render() {
  if (!got.vehicles || !got.jobs || !got.log || !got.parts || !got.photos) return;
  const v = here(), f = document.activeElement?.id === 'find' ? document.activeElement.selectionStart : null;
  $('#bar').hidden = !data.vehicles.length;
  v ? machine(v) : home();
  if (f !== null && $('#find')) { $('#find').focus(); $('#find').setSelectionRange(f, f); }
  if (!shown) { shown = true; if (held) { const h = held; held = null; openDlg(h.kind, h.args, h.vals); } }
}

/* ---- forms ---- */
const F = {
  date: (x = '') => `<label>Date<input type="date" id="f-date" required max="${today()}" value="${esc(x || today())}"></label>`,
  n: (id, label, x, o = '') => `<label>${label}<input id="f-${id}" inputmode="decimal" autocomplete="off" value="${esc(x ?? '')}" ${o}></label>`,
  t: (id, label, x, o = '') => `<label>${label}<input id="f-${id}" autocomplete="off" value="${esc(x ?? '')}" ${o}></label>`,
  meter: (v, x) => `<label id="mbox"${metered(v) ? '' : ' hidden'}><span>Reading (<span data-unit>${U(v)}</span>)</span><input id="f-meter" inputmode="decimal" autocomplete="off" value="${esc(x ?? '')}"></label>`,
  code: `<label>Tire date code<input id="f-code" inputmode="numeric" maxlength="4" placeholder="2319" autocomplete="off"></label><p class="hint">The last 4 digits of the DOT number on the sidewall. 2319 means week 23 of 2019.</p>`,
  note: x => `<label>Notes<textarea id="f-note" rows="2">${esc(x ?? '')}</textarea></label>`,
  // A drop-down that remembers: "Type a new one" opens a box, and the saved value is listed next time.
  pick: (id, label, list, x, blank = 'Choose one') => { const l = x && !list.includes(x) ? [x, ...list] : list; return `<label>${label}<select id="f-${id}" data-pick><option value="">${blank}</option>${l.map(o => `<option${o === x ? ' selected' : ''}>${esc(o)}</option>`).join('')}<option value="+new">Type a new one…</option></select></label><label hidden>New choice for “${label.toLowerCase()}”<input id="f-${id}-new" autocomplete="off"></label>`; },
  veh: (x, all) => `<label>Machine<select id="f-v">${data.vehicles.filter(v => all || metered(v)).map(v => `<option value="${esc(v.id)}"${v.id === x ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>`,
};
const val = id => $('#f-' + id)?.value.trim() ?? '';
const picked = id => val(id) === '+new' ? val(id + '-new') : val(id);
function number(id, label, need) {
  const s = val(id).replace(/[,$\s]/g, '');
  if (!s) { if (need) throw Error(`Enter ${label}.`); return null; }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) throw Error(`${label[0].toUpperCase() + label.slice(1)} should be a number.`);
  return parseFloat(s);
}
const clean = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== null && x !== '' && x !== undefined));
const dateVal = () => { const d = val('date'); if (!/^\d{4}-\d\d-\d\d$/.test(d)) throw Error('Enter the date.'); if (d > today()) throw Error('That date is in the future.'); return d; };

function tireCode() {
  const c = val('code'); if (!c) return null;
  const d = Logic.tireDate(c); if (!d || d > today()) throw Error('A tire date code is 4 digits: the week, then the year, like 2319.'); return d;
}
function chips() {
  $('#tirebox').hidden = !dlg.jobs.some(x => data.jobs.find(j => j.id === x.id)?.tire);
  $('#chips').innerHTML = dlg.jobs.map((x, i) => `<div class="chip"><span>${esc(x.name)}</span><button type="button" data-drop="${i}" aria-label="Remove ${esc(x.name)}">Remove</button></div>`).join('');
}
function jobMenu() {
  const v = veh(val('v')), inUse = new Set(dlg.jobs.map(x => x.name.toLowerCase())), o = (n, val) => inUse.has(n.toLowerCase()) ? '' : `<option value="${esc(val)}">${esc(n)}</option>`;
  $('#f-jobs').innerHTML = `<option value="">${dlg.jobs.length ? 'Add another job' : 'Choose the work done'}</option><optgroup label="On the schedule">${jobsOf(v).map(j => o(j.name, 'j:' + j.id)).join('')}</optgroup><optgroup label="Other work">${otherWork(v).map(n => o(n, 'o:' + n)).join('')}</optgroup><option value="+new">Type a new one…</option>`;
}
function addTyped() {
  const n = val('jobs-new'); if (!n) return;
  const j = jobsOf(veh(val('v'))).find(j => j.name.toLowerCase() === n.toLowerCase());
  if (!dlg.jobs.some(x => x.name.toLowerCase() === n.toLowerCase())) dlg.jobs.push(j ? { id: j.id, name: j.name } : { name: n });
  $('#f-jobs-new').value = ''; $('#newjob').hidden = true; chips(); jobMenu();
}

const entry = (e, a, k) => { let v = veh(e?.v || a.v || here()?.id) || data.vehicles[0]; if (k && !metered(v)) v = data.vehicles.find(metered) || v; return { e: e || {}, v }; };
const KIND = {
  fuel: {
    title: a => a.id ? 'Edit fuel' : 'Add fuel',
    html(a) { const { e, v } = entry(data.log.find(x => x.id === a.id), a, true); return F.veh(v.id) + (sample && !a.id ? `<label class="snap"><span>Fill this in from photos</span><input type="file" id="f-snap" accept="image/*" multiple></label><p class="hint" id="snapmsg" role="status">Take the pump screen or the receipt. You can add the odometer too.</p>` : '') + `<div class="two">${F.date(e.date)}${F.meter(v, e.meter)}</div><div class="two">${F.n('gallons', 'Gallons', e.gallons)}${F.n('cost', 'Total cost ($)', e.cost)}</div>${F.pick('fuelType', 'Fuel type', choices('fuelType'), a.id ? e.fuelType : v.fuelType)}${F.pick('place', 'Where you filled up', stations(), e.place)}<label class="ck"><input type="checkbox" id="f-full" ${e.full === false ? '' : 'checked'}>Filled the tank to full</label><label class="ck"><input type="checkbox" id="f-missed" ${e.missed ? 'checked' : ''}>I skipped logging a fill-up before this</label>${F.note(e.note)}`; },
    read: () => ({ type: 'fuel', v: val('v'), date: dateVal(), meter: number('meter', 'the reading', !optional(veh(val('v')))), gallons: number('gallons', 'gallons', true), cost: number('cost', 'the cost'), fuelType: picked('fuelType'), place: picked('place'), full: $('#f-full').checked, missed: $('#f-missed').checked || null, note: val('note') }),
  },
  service: {
    title: a => a.id ? 'Edit work' : 'Log work',
    html(a) { const { e, v } = entry(data.log.find(x => x.id === a.id), a); return F.veh(v.id, true) + `<fieldset><label>Work done<select id="f-jobs"></select></label><div id="newjob" class="row" hidden><input id="f-jobs-new" class="grow" style="width:auto" aria-label="Type the work done" placeholder="Type the work done"><button type="button" data-addjob>Add</button></div><div id="chips" style="display:grid;gap:6px"></div></fieldset><div id="tirebox" hidden>${F.code}</div><div class="two">${F.date(e.date)}${F.meter(v, e.meter)}</div>${F.pick('parts', 'Parts or fluid used', choices('parts'), e.parts)}${F.pick('by', 'Done by', choices('by'), e.by)}${F.n('cost', 'Cost ($)', e.cost)}${F.note(e.note)}`; },
    after(a) {
      const e = data.log.find(x => x.id === a.id);
      dlg.jobs = dlg.jobs || (e ? [...(e.items || []).map(id => ({ id, name: data.jobs.find(j => j.id === id)?.name || e.names?.[id] || 'Removed job' })), ...(e.other || []).map(name => ({ name }))] : a.job ? data.jobs.filter(j => j.id === a.job).map(j => ({ id: j.id, name: j.name })) : []);
      chips(); jobMenu();
    },
    read(a) {
      addTyped(); if (!dlg.jobs.length) throw Error('Choose the work you did.');
      const sch = dlg.jobs.filter(x => x.id);
      const tire = sch.some(x => data.jobs.find(j => j.id === x.id)?.tire), old = data.log.find(x => x.id === a?.id);
      return { type: 'service', v: val('v'), date: dateVal(), meter: metered(veh(val('v'))) ? number('meter', 'the reading', !optional(veh(val('v')))) : null, tireDate: tire ? tireCode() || old?.tireDate : null, items: sch.map(x => x.id), names: Object.fromEntries(sch.map(x => [x.id, x.name])), other: dlg.jobs.filter(x => !x.id).map(x => x.name), parts: picked('parts'), by: picked('by'), cost: number('cost', 'the cost'), note: val('note') };
    },
  },
  reading: {
    title: a => a.id ? 'Edit reading' : 'Enter a reading',
    html(a) { const { e, v } = entry(data.log.find(x => x.id === a.id), a, true); return F.veh(v.id) + F.n('meter', `Current <span data-unit>${U(v)}</span>`, e.meter) + F.date(e.date); },
    read: () => ({ type: 'reading', v: val('v'), date: dateVal(), meter: number('meter', 'the reading', true) }),
  },
  last: {
    title: () => 'When was it last done?',
    html(a) { const j = data.jobs.find(j => j.id === a.id), v = veh(j.v), c = Logic.current(v.id, data.log); if (j.tire) return `<p>${esc(j.name)}, ${esc(v.name)}</p>${F.code}<label>Or the date they were put on<input type="date" id="f-lastDate" max="${today()}" value="${esc(j.lastDate || '')}"></label>`;
      if (!metered(v)) return `<p>${esc(j.name)}, ${esc(v.name)}</p><label>Date last done<input type="date" id="f-lastDate" max="${today()}" value="${esc(j.lastDate || '')}"></label><p class="hint">A close guess is fine.</p>`;
      return `<p>${esc(j.name)}, ${esc(v.name)}</p>${F.n('lastMeter', `${U(v)[0].toUpperCase() + U(v).slice(1)} when last done`, j.lastMeter)}<label>Date last done<input type="date" id="f-lastDate" max="${today()}" value="${esc(j.lastDate || '')}"></label><p class="hint">A close guess is fine.${c || has(j.months) ? '' : ' If you don’t know, enter a current reading first.'}</p>${c || has(j.months) ? `<button type="button" data-fromnow="${c ? c.meter : ''}">I don’t know, count from now</button>` : ''}`; },
    read(a) {
      const j = data.jobs.find(j => j.id === a.id), m = number('lastMeter', 'the reading'), d = (j.tire && tireCode()) || val('lastDate');
      if (m === null && !d) throw Error($('#f-lastMeter') ? 'Enter a reading, a date or both.' : j.tire ? 'Enter the date code or a date.' : 'Enter the date.');
      if (has(j.every) && m === null && !has(j.months)) throw Error(`This job goes by ${U(veh(j.v))}, so enter that reading.`);
      const { id, ...rest } = j; return { ...rest, lastMeter: m, lastDate: d };
    },
  },
  job: {
    title: a => a.id ? 'Edit scheduled job' : 'Add a scheduled job',
    html(a) { const j = data.jobs.find(j => j.id === a.id) || {}, v = veh(j.v || a.v); return `<p>${esc(v.name)}</p>${a.id ? F.t('name', 'Job', j.name) : F.pick('name', 'Job', otherWork(v))}${metered(v) ? `<div class="two">${F.n('every', `Every how many ${U(v)}`, j.every)}${F.n('months', 'Or how many months', j.months)}</div><p class="hint">Whichever comes first. Leave one blank if it doesn’t apply.</p>` : F.n('months', 'Every how many months', j.months)}<div${metered(v) ? ' class="two"' : ''}>${metered(v) ? F.n('lastMeter', `Last done at (${U(v)})`, j.lastMeter) : ''}<label>Last done on<input type="date" id="f-lastDate" max="${today()}" value="${esc(j.lastDate || '')}"></label></div>${F.note(j.note)}<label class="ck"><input type="checkbox" id="f-on" ${j.on === false ? '' : 'checked'}>Remind me about this job</label>`; },
    read(a) {
      const j = data.jobs.find(j => j.id === a.id) || {}, name = a.id ? val('name') : picked('name'), every = number('every', 'the interval'), months = number('months', 'the months');
      if (!name) throw Error('Name the job.'); if (!every && !months) throw Error('Enter how often it is due.');
      if (months && !Number.isInteger(months)) throw Error('Use whole months.');
      const { id, ...rest } = j; return { ...rest, v: j.v || a.v, name, every: every || null, months: months || null, lastMeter: number('lastMeter', 'the last reading'), lastDate: val('lastDate'), note: val('note'), on: $('#f-on').checked };
    },
  },
  part: {
    title: a => a.id ? 'Edit part' : 'Add a part',
    html(a) { const p = data.parts.find(p => p.id === a.id) || {}, v = veh(p.v || a.v); return `<p>${esc(v.name)}</p>${F.pick('name', 'Part', choices('parts'), p.name)}<div class="two">${F.t('number', 'Part number', p.number)}${F.t('serial', 'Serial number', p.serial)}</div>${F.pick('brand', 'Brand', uniq(data.parts.map(p => p.brand)), p.brand)}${F.pick('where', 'Where you got it', uniq(data.parts.map(p => p.where)), p.where)}${F.n('cost', 'Cost ($)', p.cost)}<div class="two"><label>Date put on<input type="date" id="f-pdate" max="${today()}" value="${esc(p.date || '')}"></label>${metered(v) ? F.n('meter', `Put on at (${U(v)})`, p.meter) : ''}</div>${F.note(p.note)}`; },
    read(a) {
      const name = picked('name'), date = val('pdate'); if (!name) throw Error('Choose the part.'); if (date > today()) throw Error('That date is in the future.');
      return { v: data.parts.find(p => p.id === a.id)?.v || a.v, name, number: val('number'), serial: val('serial'), brand: picked('brand'), where: picked('where'), cost: number('cost', 'the cost'), date, meter: number('meter', 'the reading'), note: val('note') };
    },
  },
  photo: {
    title: a => a.id ? 'Photo' : 'Add a photo',
    html(a) { const p = data.photos.find(p => p.id === a.id) || {}, v = veh(p.v || a.v); return `<p>${esc(v.name)}</p>${a.id ? `<img src="${esc(src(p))}" alt="${esc(p.label)}" style="width:100%;border-radius:6px">` : `<label>Take or choose a photo<input type="file" id="f-file" accept="image/*"></label>`}${F.pick('label', 'What it shows', choices('label'), p.label)}${F.note(p.note)}`; },
    read(a) {
      const p = data.photos.find(p => p.id === a.id), file = $('#f-file')?.files[0], label = picked('label');
      if (!p && !file) throw Error('Take or choose a photo first.'); if (!label) throw Error('Choose what the photo shows.');
      return { v: p?.v || a.v, asset: p?.asset, date: p?.date || today(), label, note: val('note'), file };
    },
  },
  vehicle: {
    title: a => a.id ? 'Machine details' : 'Add a machine',
    html(a) { const v = veh(a.id) || {}, sel = (id, l, os, x) => `<label>${l}<select id="f-${id}">${os.map(([k, t]) => `<option value="${k}"${k === x ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`; return F.t('name', 'Name', v.name) + F.t('detail', 'Year and make', v.detail) + F.t('model', 'Model number or trim', v.model) + F.t('vin', v.id ? idName(v) : 'VIN, hull ID or serial number', v.vin, 'autocapitalize="characters" spellcheck="false"') + F.t('engine', 'Engine or motor model', v.engine) + F.t('engineSerial', 'Engine or motor serial number', v.engineSerial) + `<div class="two">${F.t('oil', 'Oil type and amount', v.oil)}${F.t('tires', 'Tire size', v.tires)}</div>` + `<div class="two">${sel('unit', 'Tracked by', [['mi', 'Miles'], ['hr', 'Hours'], ['date', 'Dates only']], v.unit)}${sel('art', 'Picture', [['van', 'Van or car'], ['truck', 'Truck'], ['mower', 'Mower'], ['tractor', 'Tractor'], ['boat', 'Boat'], ['trailer', 'Trailer'], ['generator', 'Generator'], ['washer', 'Pressure washer'], ['chipper', 'Wood chipper'], ['small', 'Other equipment']], v.art)}</div>` + F.pick('fuelType', 'Usual fuel', choices('fuelType'), v.fuelType) + F.note(v.note); },
    read(a) {
      const v = veh(a.id) || { order: data.vehicles.length + 1 }, name = val('name'), vin = val('vin').toUpperCase(), unit = val('unit');
      if (!name) throw Error('Give it a name.');
      const { id, ...rest } = v; return { ...rest, name, detail: val('detail'), model: val('model'), vin, unit, engine: val('engine'), engineSerial: val('engineSerial'), oil: val('oil'), tires: val('tires'), art: val('art'), fuelType: picked('fuelType'), note: val('note') };
    },
    warn(o) { return o.unit === 'mi' && o.art !== 'boat' && o.vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(o.vin) ? 'A VIN has 17 letters and numbers, with no I, O or Q. Check it, or tap Save again to keep it as typed.' : ''; },
  },
};
const COL = { fuel: 'log', service: 'log', reading: 'log', last: 'jobs', job: 'jobs', part: 'parts', photo: 'photos', vehicle: 'vehicles' };

$('#ver').textContent = 'Version ' + VERSIONS[0].v;
$('#ver').onclick = () => {
  $('#dlg').innerHTML = `<form><h2 id="dlgt">What changed</h2>${VERSIONS.map(x => `<div><h3>Version ${esc(x.v)}</h3><p class="soft">${day(x.date)}</p><ul>${x.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>`).join('')}<button type="button" class="go" data-close>Close</button></form>`;
  $('#dlg').showModal();
};
function openDlg(kind, args = {}, vals) {
  dlg = { kind, args, sure: '', jobs: vals?.jobs };
  const k = KIND[kind], canDel = args.id && (COL[kind] === 'log' || kind === 'job' || kind === 'part' || kind === 'photo' || (kind === 'vehicle' && ![...data.log, ...data.parts, ...data.photos].some(e => e.v === args.id)));
  $('#dlg').innerHTML = `<form novalidate><h2 id="dlgt">${k.title(args)}</h2>${k.html(args)}<p class="err" id="err" role="alert" hidden></p><div class="row"><button class="go grow" id="save">Save</button><button type="button" data-close>Cancel</button>${canDel ? '<button type="button" class="bad" data-del>Delete</button>' : ''}</div></form>`;
  if (vals) for (const [id, x] of vals.f) { const el = document.getElementById(id); if (el) el.type === 'checkbox' ? el.checked = x : el.value = x; }
  k.after?.(args);
  $('#dlg').querySelectorAll('[data-pick]').forEach(s => s.parentElement.nextElementSibling.hidden = s.value !== '+new');
  $('#dlg').showModal();
}
const fail = m => { $('#err').textContent = m; $('#err').hidden = false; $('#err').scrollIntoView({ block: 'nearest' }); };
const oops = e => e?.code === 'quota_exceeded' ? 'The log is full, so nothing was saved.' : e?.code === 'invalid_argument' ? 'You can view this log but not change it.' : e?.code === 'quota_or_state' ? 'There is no room for more photos.' : 'That did not save. Check your connection and try again.';
async function put(col, id, o) { await (id ? db.doc(`${col}/${id}`) : db.collection(col).doc()).set(clean(o)); }

async function save() {
  const { kind, args } = dlg, k = KIND[kind]; let o;
  try { o = k.read(args); } catch (e) { return fail(e.message); }
  let w = k.warn?.(o) || '';
  if (COL[kind] === 'log' && has(o.meter)) { const b = Logic.oddReading(o.v, veh(o.v).unit, o.date, o.meter, data.log, args.id); if (b) w = `That is ${b.dir} than the ${amt(b.than.meter, veh(o.v))} logged on ${day(b.than.date)}. Check it, or tap Save again to keep it.`; }
  if (w && dlg.sure !== w) { dlg.sure = w; return fail(w); }
  $('#save').disabled = true;
  try {
    if (kind === 'photo') {
      const { file, ...row } = o; o = row;
      if (file) { let b; try { b = await shrink(file); } catch (e) { $('#save').disabled = false; return fail(e.message); } o.asset = (await assets.upload(b)).id; }
    }
    await put(COL[kind], args.id, o); $('#dlg').close(); toast('Saved');
  } catch (e) { if ($('#save')) $('#save').disabled = false; fail(oops(e)); }
}
async function del() {
  const { kind, args } = dlg, col = COL[kind], { id, ...old } = data[col].find(x => x.id === args.id);
  try { await db.doc(`${col}/${id}`).delete(); $('#dlg').close(); if (kind === 'vehicle') location.hash = ''; 
    // The picture itself goes once the chance to undo has passed.
    const gone = kind === 'photo' ? old.asset : old.photo, drop = gone && assets ? setTimeout(() => assets.delete(gone).catch(() => {}), 12000) : 0;
    toast('Deleted', () => { clearTimeout(drop); return put(col, id, old); });
  } catch (e) { fail(oops(e)); }
}
// Sets or clears a machine's own picture. The replaced file goes once the chance to undo has passed.
async function setOwn(id, asset, m) {
  const { id: _, ...old } = veh(id), was = old.photo;
  await put('vehicles', id, { ...old, photo: asset });
  const unused = a => a && !data.photos.some(p => p.asset === a) && !data.vehicles.some(v => v.photo === a);
  const drop = setTimeout(() => unused(was) && assets?.delete(was).catch(() => {}), 12000);
  toast(m, async () => {
    clearTimeout(drop); const { id: _, ...now } = veh(id);
    await put('vehicles', id, { ...now, photo: was });
    setTimeout(() => unused(asset) && assets?.delete(asset).catch(() => {}), 1000);
  });
}
async function ownPicture(input) {
  const id = input.dataset.own, file = input.files[0]; if (!file) return;
  input.disabled = true; toast('Saving your picture…');
  let b; try { b = await shrink(file, 1400); } catch (e) { input.disabled = false; input.value = ''; return toast(e.message); }
  try { await setOwn(id, (await assets.upload(b)).id, 'Picture saved'); } catch (e) { input.disabled = false; input.value = ''; toast(oops(e)); }
}
let tt; function toast(m, undo) {
  clearTimeout(tt); const t = $('#toast'); t.textContent = m; t.hidden = false;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => undo().then(() => toast('Put back'), e => toast(oops(e))); t.append(b); }
  tt = setTimeout(() => t.hidden = true, undo ? 9000 : 3500);
}
async function startAll(vid) {
  const v = veh(vid), c = Logic.current(vid, data.log), js = jobsOf(v).filter(j => statusOf(j).state === 'unset' && !j.tire && (c || has(j.months)));
  const set = async (f) => { for (const { id, ...j } of js) await put('jobs', id, f(j)); };
  try { await set(j => ({ ...j, lastMeter: c?.meter, lastDate: c?.date || today() })); toast(`${js.length} jobs now count from ${c ? amt(c.meter, v) : 'today'}`, () => set(j => j)); } catch (e) { toast(oops(e)); }
}
async function exportCsv() {
  const rows = [[`Vehicle log, version ${VERSIONS[0].v}`, `Downloaded ${today()}`], ['Date', 'Machine', 'Type', 'Work', 'Reading', 'Unit', 'Gallons', 'Fuel type', 'Place', 'Cost', 'Parts', 'Done by', 'Notes']];
  for (const e of data.log.slice().sort(Logic.byTime)) { const v = veh(e.v); if (v) rows.push([e.date, v.name, e.type, e.type === 'service' ? what(e, v) : '', e.meter, U(v), e.gallons, e.fuelType, e.place, e.cost, e.parts, e.by, e.note]); }
  try { await downloads.save({ filename: `vehicle-log-v${VERSIONS[0].v}-${today()}.csv`, data: Logic.csv(rows) }); } catch { toast('The download did not go through.'); }
}

/* Claude reads the photos and fills in the form. Nothing is saved until the person checks it and taps Save. */
async function readPump(files) {
  const mine = dlg, v = veh(val('v')), say = m => { if (dlg === mine && $('#snapmsg')) $('#snapmsg').textContent = m; };
  mine.stop?.abort(); mine.stop = new AbortController(); const stop = mine.stop;
  $('#dlg').querySelectorAll('.read').forEach(e => e.classList.remove('read'));
  say('Reading your photo. This can take up to a minute.');
  try {
    const images = []; for (const f of [...files].slice(0, 3)) images.push(await shrink(f));
    const x = await sample.json(`These photos were taken while filling a tank. They may show a gas pump screen, a receipt, or an odometer or hour meter.
Read only what is clearly shown. Use null for anything missing, blurred or uncertain. Never guess or work out a number.
Reply with only this JSON: {"gallons": number|null, "total": number|null, "pricePerGallon": number|null, "meter": number|null, "fuelType": string|null, "station": string|null}
"total" is the dollars paid. "meter" is the main odometer or hour meter reading in ${U(v)}, not a trip meter.
"fuelType" must be exactly one of ${JSON.stringify(choices('fuelType'))} or null.
"station" is the brand, plus the street or town if a receipt shows it.${stations().length ? ' If it is one of these, use that exact name: ' + JSON.stringify(stations().slice(0, 30)) : ''}`, { images, signal: stop.signal, cache: false });
    if (dlg !== mine || stop.signal.aborted) return;
    const got = Logic.pump(x), put = (id, value) => { const e = $('#f-' + id); if (value == null || !e) return; e.value = value; e.classList.add('read'); };
    put('gallons', got.gallons); put('cost', got.total); if (metered(veh(val('v')))) put('meter', got.meter);
    if (choices('fuelType').includes(got.fuelType)) put('fuelType', got.fuelType);
    if (got.station) {
      const s = $('#f-place'), known = [...s.options].find(o => o.value && o.value !== '+new' && o.value.toLowerCase() === got.station.toLowerCase());
      put('place', known ? known.value : '+new'); s.parentElement.nextElementSibling.hidden = !!known; if (!known) put('place-new', got.station);
    }
    const n = $('#dlg').querySelectorAll('.read').length;
    say(!n ? 'I couldn’t read any numbers in that photo. Try a closer one without glare, or type them in.' : got.mismatch ? 'The gallons, price and total I read don’t agree, so one is wrong. Check the highlighted boxes against the pump.' : 'Check the highlighted boxes against the pump, then tap Save.');
  } catch (e) {
    if (e?.code === 'cancelled') return;
    say(e instanceof Error ? e.message : e?.code === 'not_granted' ? 'Reading photos needs your OK for Claude. You can still type the numbers in.' : e?.code === 'rate_limited' ? 'You’ve reached a Claude usage limit for now. Please type the numbers in.' : 'The photo could not be read just now. Try again, or type the numbers in.');
  }
}

/* ---- events ---- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('go' in d) { tab = 'jobs'; find = ''; location.hash = d.go ? 'm-' + d.go : ''; scrollTo(0, 0); }
  else if (d.tab) { tab = d.tab; render(); }
  else if (d.do === 'export') exportCsv();
  else if (d.do === 'startall') startAll(d.v);
  else if (d.do === 'edit') openDlg(data.log.find(e => e.id === d.id).type, { id: d.id });
  else if (d.do) openDlg(d.do, clean({ id: d.id, v: d.v, job: d.job }));
  else if (d.noown) setOwn(d.noown, null, 'Back to the drawing').catch(e => toast(oops(e)));
  else if ('close' in d) $('#dlg').close();
  else if ('del' in d) del();
  else if ('addjob' in d) addTyped();
  else if (d.drop) { dlg.jobs.splice(+d.drop, 1); chips(); jobMenu(); }
  else if ('fromnow' in d) { $('#f-lastMeter').value = d.fromnow; $('#f-lastDate').value = today(); save(); }
});
$('#dlg').addEventListener('submit', e => { e.preventDefault(); if (document.activeElement?.id === 'f-jobs-new') addTyped(); else if (dlg && !$('#save').disabled) save(); });
$('#dlg').addEventListener('close', () => { dlg?.stop?.abort(); dlg = null; $('#dlg').innerHTML = ''; });
$('#dlg').addEventListener('change', e => {
  const t = e.target; t.classList.remove('read');
  if (t.id === 'f-snap') { if (t.files.length) readPump(t.files); return; }
  if ('pick' in t.dataset) { const n = t.parentElement.nextElementSibling; n.hidden = t.value !== '+new'; if (!n.hidden) n.querySelector('input').focus(); }
  if (t.id === 'f-v') {
    const v = veh(t.value), u = $('#dlg [data-unit]'); if (u) u.textContent = U(v); if ($('#mbox')) $('#mbox').hidden = !metered(v);
    if (dlg.kind === 'fuel' && v.fuelType) $('#f-fuelType').value = v.fuelType;
    if (dlg.kind === 'service') { // scheduled jobs belong to one machine, so match them by name on the new one
      dlg.jobs = dlg.jobs.map(x => { const j = jobsOf(v).find(j => j.name === x.name); return j ? { id: j.id, name: j.name } : { name: x.name }; }); chips(); jobMenu();
    }
  }
  if (t.id === 'f-jobs' && t.value) {
    if (t.value === '+new') { $('#newjob').hidden = false; $('#f-jobs-new').focus(); }
    else { const id = t.value.slice(2); dlg.jobs.push(t.value[0] === 'j' ? { id, name: data.jobs.find(j => j.id === id).name } : { name: id }); chips(); jobMenu(); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'find') { find = e.target.value; $('#hist').innerHTML = history(here()); } });
document.addEventListener('change', e => { if (e.target.dataset.own) ownPicture(e.target); });
document.addEventListener('error', e => { if (e.target.dataset && 'ownImg' in e.target.dataset) e.target.remove(); }, true);
addEventListener('hashchange', render);

/* ---- start ---- */
let held = null;
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ tab, dlg: dlg && { kind: dlg.kind, args: dlg.args, vals: { jobs: dlg.jobs, f: [...$('#dlg').querySelectorAll('input:not([type=file]),select,textarea')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]) } } }));
async function start(s) {
  if (s?.tab) tab = s.tab; held = s?.dlg || null;
  const say = m => { note = m; shown ? render() : $('#head p').textContent = m; };
  db = await window.claude?.use?.('db');
  if (!db) return say('Your log can’t open here. Open this page in the Claude app or on claude.ai while signed in.');
  const slow = setTimeout(() => say('Can’t reach your saved log yet. Still trying.'), 10000);
  for (const col of Object.keys(data)) db.collection(col).onSnapshot(q => {
    data[col] = q.docs.map(d => ({ ...d.data(), id: d.id }));
    if (col === 'vehicles') data[col].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    if (!q.metadata.fromCache) { got[col] = 1; if (got.vehicles && got.jobs && got.log && got.parts && got.photos) { clearTimeout(slow); note = ''; } }
    render();
  }, () => { clearTimeout(slow); say('Lost the connection to your saved log. Close this page and open it again.'); });
  for (const [n, set] of [['assets', x => assets = x], ['downloads', x => downloads = x], ['sample', async x => { if (x && (await x.limits().catch(() => null))?.images) { sample = x; render(); } }]]) window.claude.use(n).then(x => { set(x); render(); }, () => {});
}
hot?.ready ? hot.ready(start) : start(hot?.data);
}
