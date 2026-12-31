// Vehicle log, version 1.5, 2026-12-31
// Newest first. Add an entry with every update; the app shows the first one's number at the top of each screen.
const VERSIONS = [
  { v: '1.5', date: '2026-12-31', changes: ['The version number is now large, right under the title on every screen, and in the name of the log.', 'Use your own picture of each machine in place of the drawing.'] },
  { v: '1.4', date: '2026-12-30', changes: ['The version number is now at the top of every file of the app.', 'Downloaded spreadsheets show the version in the file name and on the first line.'] },
  { v: '1.3', date: '2026-12-30', changes: ['Add fuel is now the first thing on the main screen, with one button for each machine.', 'Fill in fuel from a photo of the pump screen, receipt or odometer. You check the numbers before saving.', 'Gas stations you used before are listed with the latest first.', 'Each fill-up shows the price per gallon.'] },
  { v: '1.2', date: '2026-12-30', changes: ['Added the generator, pressure washer and wood chipper. Their hours are optional, because small engines often have no meter.', 'Added pictures for these and for other equipment you add yourself.', 'Added this version number and list of changes.'] },
  { v: '1.1', date: '2026-12-30', changes: ['Added photos for each machine, such as VIN plates and receipts.', 'Added the boat and its trailer.', 'Added a reminder to replace tires every 4 years, counted from the date code on the tire.'] },
  { v: '1.0', date: '2026-12-30', changes: ['First version: van, truck, mower and tractor, with work done, fuel, parts and reminders by miles, hours or date.'] },
];
if (typeof module !== 'undefined') module.exports = VERSIONS;
