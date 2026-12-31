// Vehicle log, version 1.5, 2026-12-31
// Writes the newest version number from app/versions.js at the top of every file,
// and in the web page's title and header. Run `node scripts/version.js` after adding a version. `--check` only reports files that disagree.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..');
const { v, date } = require('../app/versions.js')[0];
const text = `Vehicle log, version ${v}, ${date}`, any = 'Vehicle log, version [\\d.]+, [\\d-]+';
const STYLE = { '.js': ['// ', ''], '.html': ['<!-- ', ' -->'], '.md': ['<!-- ', ' -->'] };

const files = execSync('git ls-files --cached --others --exclude-standard', { cwd: root, encoding: 'utf8' }).split('\n').filter(f => f && fs.existsSync(path.join(root, f)));
const wrong = [];
for (const f of files) {
  const style = STYLE[path.extname(f)];
  if (!style) { wrong.push(`${f} (no way to stamp this kind of file, add one to STYLE)`); continue; }
  const file = path.join(root, f), old = fs.readFileSync(file, 'utf8'), stamp = style[0] + text + style[1];
  const body = old.replace(new RegExp(`^${style[0]}${any}${style[1]}\\n`, 'm'), '');
  // A web page must start with its doctype, so its stamp goes on the second line.
  const page = body.replace(/<title>Vehicle log[^<]*/, `<title>Vehicle log v${v}`).replace(/(<button id="ver">Version )[\d.]+/, `$1${v}`);
  const now = /^<!DOCTYPE[^\n]*\n/i.test(body) ? page.replace(/\n/, () => `\n${stamp}\n`) : `${stamp}\n${body}`;
  if (now === old) continue;
  wrong.push(f);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, now);
}
if (!process.argv.includes('--check')) console.log(`Version ${v}: updated ${wrong.length} of ${files.length} files.`);
else if (wrong.length) { console.error(`Not on version ${v}: ${wrong.join(', ')}`); process.exit(1); }
else console.log(`All ${files.length} files are on version ${v}.`);
