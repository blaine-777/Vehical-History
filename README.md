<!-- Vehicle log, version 1.4, 2026-12-30 -->
# Vehicle log

A log for vehicles and yard machines: work done, fuel used, and reminders by miles, hours or date.
It is a web page, so the same app opens on iPhone, Android, tablets and computers.

- `app/` is the app: `index.html`, `logic.js` (reminder and fuel calculations) and `app.js` (screens and saving).
- `app/versions.js` lists what changed in each version. It is the only place to change the
  number: add an entry there, then run `node scripts/version.js` to write it at the top of every file.
- `data/seed.js` holds the starting machines and service schedules, with where the intervals came from.
- `test/` checks the calculations. Run `node --test test/logic.test.js`.

The app runs as a private Claude artifact and saves to that artifact's database. Entries, photos, VINs and serial
numbers are kept there and never in this repository. All saving goes through `put`, `del` and `start`
in `app.js`, so the storage can be swapped later.
