/* Builds app/config.js, app/app.js and app/index.html from src/ and config.json.
 *   node tools/build-app.mjs [--check] */
import fs from 'node:fs';
import { transformSync } from 'esbuild';

const root = new URL('..', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8').replace(/\r\n/g, '\n');
const config = JSON.parse(read('config.json'));
if (!['imperial', 'metric'].includes(config.units)) throw new Error('config.json: units must be "imperial" or "metric"');
if (!['letter', 'a4'].includes(config.paper)) throw new Error('config.json: paper must be "letter" or "a4"');

if (config.accentColor && !/^#[0-9a-f]{6}$/i.test(config.accentColor)) throw new Error('config.json: accentColor must look like "#C8B89A"');

const FILES = ['units.js', 'acoustics.js', 'products.js', 'data.js', 'product-specs.js', 'product-filters.js', 'report-pdf.js',
  'kit-components.jsx', 'ui-components.jsx', 'quote-flow.jsx', 'result-components.jsx', 'calculator-app.jsx']
  .filter(f => fs.existsSync(new URL('src/' + f, root)));      // product-specs.js is optional
// Separate file, so the settings can also be changed in a finished website
const settings = `window.CONFIG = ${JSON.stringify(config, null, 2)};\n`;
const code = FILES.map(f =>
  transformSync(`(() => {\n${read('src/' + f)}\n})();`, { loader: 'jsx', minify: true, target: 'es2020', charset: 'utf8' }).code).join('');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// Netlify Forms reads the form fields from the HTML; the names are the headings in the mail
const nl = config.quoteLanguage === 'nl';
const formFields = (title, fields) => [`  <input type="hidden" name="subject" data-remove-prefix value="${title}">`,
  ...[...fields, 'bot-field'].map(f => (f.endsWith('*') ? `  <textarea name="${f.slice(0, -1)}"></textarea>` : `  <input type="${f === 'email' ? 'email' : 'text'}" name="${f}">`))].join('\n');
const forms = {
  quoteFields: nl ? formFields('Offerteaanvraag via de calculator', ['name', 'bedrijf', 'email', 'bericht*', 'project', 'lampen*', 'ruimte*', 'resultaat*'])
    : formFields('Quote request from the calculator', ['name', 'company', 'email', 'message*', 'project', 'fixtures*', 'room*', 'result*']),
  reportFields: nl ? formFields('Rapport gedownload via de calculator', ['bedrijf', 'email', 'project', 'lampen*', 'ruimte*', 'resultaat*'])
    : formFields('Report downloaded from the calculator', ['company', 'email', 'project', 'fixtures*', 'room*', 'result*']),
};
config.accentHex = (config.accentColor || '#C8B89A').slice(1);
const html = read('src/index.html').replace(/\{\{(\w+)\}\}/g, (_, k) => forms[k] || esc(config[k]));

for (const [path, text] of [['app/config.js', settings], ['app/app.js', code], ['app/index.html', html]]) {
  const out = new URL(path, root);
  if (!process.argv.includes('--check')) fs.writeFileSync(out, text);
  else if (!fs.existsSync(out) || read(path) !== text) { console.error(`${path} is out of date: run npm run build`); process.exit(1); }
}
console.log('app/ is up to date.');
