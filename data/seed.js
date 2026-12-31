// The first machines and their starting schedules. `node data/seed.js` prints them as database writes.
// Intervals come from: Toyota's Sienna guides, dieselhub.com (LB7 Duramax), Husqvarna's ride-on guide and
// Kubota's BX-series table. "Common practice" marks the few that don't. VIN lookups will replace these.
const vehicles = {
  van: { name: 'Van', detail: '2012 Toyota Sienna', unit: 'mi', art: 'van', fuelType: 'Regular gas' },
  truck: { name: 'Truck', detail: '2001 Chevy Silverado 2500 HD diesel, crew cab', unit: 'mi', art: 'truck', fuelType: 'Diesel' },
  mower: { name: 'Mower', detail: 'Husqvarna zero-turn', unit: 'hr', art: 'mower', fuelType: 'Regular gas' },
  tractor: { name: 'Tractor', detail: 'Kubota with loader and backhoe', unit: 'hr', art: 'tractor', fuelType: 'Diesel' },
};
const CP = 'Common practice, not from the maker.', BX = 'From Kubota’s BX-series table. Your model may differ.';
const jobs = { // id: [name, every, months, note, on]
  van: { oil: ['Engine oil and filter', 10000, 12, 'With 0W-20 oil. Every 5,000 miles for towing, dusty roads or many short trips.'], tires: ['Rotate tires, check brakes and fluids', 5000, 6], cabin: ['Cabin air filter', 15000, 18], air: ['Engine air filter', 30000, 36], belts: ['Inspect drive belts', 15000, 18], coolant: ['Engine coolant', 50000, 60, 'The first change is at 100,000 miles, then every 50,000.'], plugs: ['Spark plugs', 120000, 144], trans: ['Transmission fluid', 60000, null, 'Toyota lists this only for towing or heavy loads, so it is off.', false], struts: ['Check shocks and struts', 50000, null, CP] },
  truck: { oil: ['Engine oil and filter', 10000, 12, 'Change it sooner if you tow heavy or idle a lot.'], fuel: ['Fuel filter, drain water separator', 15000], tires: ['Rotate tires', 7500, null, CP], air: ['Engine air filter', 45000, null, 'Sooner on dusty roads.'], trans: ['Transmission fluid and filters', 50000, null, 'Every 25,000 miles if you tow heavy.'], tcase: ['Transfer case fluid', 50000, null, 'Four-wheel drive only.'], front: ['Front differential fluid', 50000, null, 'Four-wheel drive only.'], rear: ['Rear differential fluid', 50000], coolant: ['Engine coolant', 50000, null, 'The first change is at 150,000 miles, then every 50,000.'], shocks: ['Check shocks', 50000, null, CP] },
  mower: { blades: ['Sharpen and balance blades', 25, null, CP], oil: ['Engine oil and filter', 50, 12], clean: ['Clean air filter and cutting deck', 50, 12], check: ['Check tires, battery, brakes and blade engagement', 50, 12], air: ['Replace air filter', 100], fuel: ['Replace fuel filter', 100], plug: ['Replace spark plug', 100], hydro: ['Check transmission oil', 100], dealer: ['Dealer service', 200] },
  tractor: { pins: ['Grease loader and backhoe pins', 10, null, CP], grease: ['Grease tractor fittings', 50, null, BX], bolts: ['Check wheel bolts and safety start system', 50, null, BX], air: ['Clean or replace air filter', 100, null, BX], batt: ['Check battery', 100, 12, BX], oil: ['Engine oil and filter', 200, null, BX], tfilter: ['Transmission oil filter', 200, null, BX], tfluid: ['Transmission fluid and strainer', 400, null, BX], axle: ['Front axle oil', 400, null, BX], fuel: ['Fuel filter', 400, null, CP], coolant: ['Coolant', null, 24, CP] },
};
const ops = Object.entries(vehicles).map(([id, v], i) => ({ op: 'set', path: `vehicles/${id}`, data: { ...v, order: i + 1 } }));
for (const [v, js] of Object.entries(jobs)) Object.entries(js).forEach(([k, [name, every, months, note, on]], i) => ops.push({ op: 'set', path: `jobs/${v}-${k}`, data: { v, name, ...(every && { every }), order: i + 1, ...(months && { months }), ...(note && { note }), ...(on === false && { on }) } }));
if (require.main === module) console.log(JSON.stringify(ops)); else module.exports = ops;
