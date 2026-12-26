// Writes the scenes as the documents of a Claude Motion film, one JSON file each, so the film and the game
// always show the same source. Usage: node web/motion/build.mjs <out-dir>
// The portraits (web/public/art/peran) are uploaded to the film separately as assets/<file>.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DAFTAR } from './daftar.js';

const HERE = import.meta.dirname;
const OUT = process.argv[2];
if (!OUT) throw new Error('Sebutkan folder keluaran.');
mkdirSync(OUT, { recursive: true });
const read = file => readFileSync(path.join(HERE, file), 'utf8');
const write = (name, data) => writeFileSync(path.join(OUT, `${name.replace('/', '__')}.json`), JSON.stringify(data));

const colors = Object.fromEntries([...readFileSync(path.join(HERE, '../src/styles/tokens.css'), 'utf8').matchAll(/(--[\w-]+): (#[0-9a-f]{6});/g)].map(m => [m[1], m[2]]));
const stage = readFileSync(path.join(HERE, '../src/styles/sederhana.css'), 'utf8').match(/\.adegan-stage \{([^}]*)\}/)[1];
const vars = [...stage.matchAll(/(--[\w-]+): var\((--[\w-]+)\)/g)].map(([, name, token]) => {
  if (!colors[token]) throw new Error(`Warna ${token} tidak ada di tokens.css`);
  return `${name}:${colors[token]}`;
});
write('modules/base.css', { kind: 'css', text: `#stage { ${vars.join('; ')}; color:var(--ink); font-family:var(--sans, system-ui, sans-serif) }\n.ground { position:absolute; inset:0 }\n@layer film-reset { #stage * { box-sizing:border-box } }\n` });

const names = [];
const shared = read('gambar.js').replace(/^export (const|function) (\w+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
write('modules/shared.js', { kind: 'js', text: 'window.W ||= {};\n' });
write('modules/shared-1-gambar.js', { kind: 'js', text: `window.W ||= {};\n(() => {\n${shared}\nObject.assign(window.W, { ${names.join(', ')} });\n})();\n` });
for (const { id } of DAFTAR) {
  const body = read(`adegan/${id}.js`).replace('export default function adegan', 'function adegan');
  write(`modules/scene-${id}.js`, { kind: 'js', text: `(() => {\n${body}\nlet s;\nkit.scene('${id}', { init(k) { s = adegan(k, window.W); s.init(); }, render(t) { s.render(t); } });\n})();\n` });
}
write('modules/scenes.json', { kind: 'json', text: JSON.stringify({
  prompt: '2', stage: 'final', lang: 'id', width: 1920, height: 1080, fps: 60, background: colors['--tei-pink-100'],
  look: 'Flat colour with thick ink outlines, from the TEI game', palettes: [['--tei-pink-100', '--tei-red-600', '--neutral-900', '--tei-pink-300'].map(c => colors[c])], theirs: 1, brand: 'given',
  fonts: { sans: { family: 'Geist', or: 'manrope', weights: [400, 700, 800, 900] } }, scenes: DAFTAR,
}, null, 1) });
write('film/meta', { v: 1, title: 'TEI: cara main dan momen besar' });
write('film/script', { code: 'window.CUT = kit.scenes();' });
