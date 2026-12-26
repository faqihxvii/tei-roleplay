import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// The design system stays closed. web/src/styles/tokens.css (a Tailwind theme) is the only place raw
// type, colour and spacing values live; the other stylesheets use them through var(), and the
// components use them through Tailwind utilities, never arbitrary values like `p-[13px]`.

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = (...p: string[]) => readFileSync(path.join(SRC, ...p), 'utf8');
const tokens = read('styles', 'tokens.css');
// Every stylesheet but the tokens themselves, and every component in every folder, so a new file is covered.
const sheets = readdirSync(path.join(SRC, 'styles')).filter(f => f.endsWith('.css') && f !== 'tokens.css');
const styles = sheets.map(f => read('styles', f)).join('\n');
const components = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx')).map(f => [f, read(f)] as const);

test('the rules cover every stylesheet and every component folder', () => {
  const imported = [...read('styles', 'index.css').matchAll(/@import '\.\/([a-z-]+\.css)'/g)].map(m => m[1]!);
  assert.deepEqual([...sheets, 'tokens.css'].filter(f => f !== 'index.css').sort(), imported.sort());
  assert.ok(components.some(([f]) => f.includes(path.join('phone', 'year'))), 'subfolders are read');
});

/** Declarations as [selector, property, value], skipping comments and unwrapping @layer/@media. */
function declarations(css: string): [string, string, string][] {
  const out: [string, string, string][] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]!.trim();
    for (const decl of m[2]!.split(/;(?![^(]*\))/)) {
      const i = decl.indexOf(':');
      if (i > 0 && !decl.trim().startsWith('--')) out.push([selector, decl.slice(0, i).trim(), decl.slice(i + 1).trim()]);
    }
  }
  return out;
}

const decls = declarations(styles);
// The logo lockup is drawn in em so it scales as one piece; its proportions are part of the mark.
const isLogo = (selector: string) => /\.tei-/.test(selector);
const important = '( !important)?';

test('font sizes, weights, tracking, line heights and families all come from tokens', () => {
  const bad = decls.filter(([selector, prop, value]) => {
    if (isLogo(selector) || value === 'inherit') return false;
    if (prop === 'font-size') return !new RegExp(`^var\\(--(text|svg-text)-[a-z0-9-]+\\)${important}$`).test(value) && value !== 'var(--unit-size)';
    if (prop === 'font-weight') return !new RegExp(`^var\\(--font-weight-[a-z]+\\)${important}$`).test(value);
    if (prop === 'letter-spacing') return !/^var\(--tracking-[a-z]+\)$/.test(value);
    if (prop === 'line-height') return !/^var\(--leading-[a-z]+\)$/.test(value);
    if (prop === 'font-family') return !/^var\(--font-(sans|serif|mono)\)$/.test(value);
    return false;
  });
  assert.deepEqual(bad, [], 'raw typography values outside the tokens');
});

test('colours are tokens, apart from the role pattern overlays', () => {
  const bad = decls.filter(([selector, , value]) => /#[0-9a-f]{3,8}\b/i.test(value) || (/rgba?\(/.test(value) && !selector.startsWith('[data-role')));
  assert.deepEqual(bad, [], 'literal colours outside the tokens');
});

test('padding, margin, gap and offsets use the spacing scale', () => {
  const spacing = /^(padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)(-[a-z-]+)?$/;
  const bad = decls.filter(([selector, prop, value]) => {
    if (!spacing.test(prop) || isLogo(selector)) return false;
    const rest = value.replace(/var\(--[a-z0-9_-]+\)/g, '').replace(/env\([^)]*\)/g, '');
    return /\d(\.\d+)?(px|rem|em|vh|vw|ch)\b/.test(rest);
  });
  assert.deepEqual(bad, [], 'raw lengths in spacing: use var(--spacing-*)');
});

test('components use theme utilities, never Tailwind arbitrary values', () => {
  const bad = components.flatMap(([file, src]) =>
    [...src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
      .flatMap(m => (m[1] ?? m[2] ?? '').split(/\s+/))
      .filter(c => /-\[[^\]]*\]/.test(c) || /^\[[^\]]*\]$/.test(c))
      .map(c => `${file}: ${c}`));
  assert.deepEqual(bad, []);
});

test('the scale stays small', () => {
  // Names, not declarations: the projector and the phone each give some steps their own value.
  const count = (prefix: string) => new Set([...tokens.matchAll(new RegExp(`^\\s*--${prefix}-[a-z0-9-]+:`, 'gm'))].map(m => m[0].trim()).filter(m => !m.includes('--line-height'))).size;
  assert.ok(count('text') <= 11, 'type sizes');
  assert.equal(count('font-weight'), 4, 'weights');
  assert.equal(count('font') - count('font-weight'), 2, 'families');
  assert.ok(count('spacing') <= 20, 'spacing steps');
});

test('every token the stylesheets use is defined', () => {
  const defined = new Set([...tokens.matchAll(/(--[a-z0-9_-]+):/g)].map(m => m[1]));
  // Set per element from the engine's role palette or by components at runtime.
  for (const runtime of ['--role', '--role-ink', '--role-pattern', '--hold-ms', '--level', '--meter-from', '--meter-to', '--meter-left', '--meter-span', '--meter-danger', '--meter-warning']) defined.add(runtime);
  const local = [...styles.matchAll(/(--(?:bad|stripes|rest|warn)):/g)].map(m => m[1]!); // plain.css's bar, set on the bar itself
  for (const name of local) defined.add(name);
  const used = new Set([...styles.matchAll(/var\((--[a-z0-9_-]+)/g)].map(m => m[1]!));
  assert.deepEqual([...used].filter(u => !defined.has(u)), []);
});

// ---------- contrast (WCAG 2.1 AA) ----------

/** A colour token's hex value, following var() references through the primitives. */
function colour(name: string): string {
  const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens)?.[1]?.trim();
  assert.ok(value, `--${name} is not defined`);
  const ref = /^var\(--([a-z0-9-]+)\)$/.exec(value);
  return ref ? colour(ref[1]!) : value;
}
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(colour(a)), lum(colour(b))].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

test('every text colour meets 4.5:1 on the surfaces it is used on', () => {
  const light = ['color-bg', 'color-surface', 'color-sunken', 'color-soft', 'color-paper'];
  const pairs: [string, string[]][] = [
    ['color-ink', light],
    ['color-copy', light],
    ['color-muted', light],
    ['color-brand', light],
    ['color-brand-strong', light],
    ['color-success', ['color-bg', 'color-surface', 'color-sunken']],
    ['color-warning', ['color-bg', 'color-surface']],
    ['color-placeholder', ['color-surface']],
    ['color-on-inverse', ['color-inverse', 'color-brand', 'color-ink']],
    ['color-on-inverse-muted', ['color-inverse']],
    ['color-brand-soft', ['color-inverse']],
    ['color-on-highlight', ['color-highlight']],
    // Phase fields: ink or cream only, except the pink ones around the year, which carry quiet text too.
    ['color-ink', ['color-phase-rapat', 'color-phase-lobi', 'color-phase-pengesahan', 'color-highlight', 'color-brand-soft']],
    ['color-on-inverse', ['color-phase-krisis', 'color-phase-hasil', 'color-brand-deep', 'green-700', 'tei-red-800', 'amber-800']],
    ['color-copy', ['color-phase-lobi', 'color-phase-pengesahan']],
    ['color-muted', ['color-phase-lobi', 'color-phase-pengesahan']],
    ['color-brand', ['color-phase-pengesahan']],
    ['color-brand-strong', ['color-phase-pengesahan']],
    ['color-success', ['color-phase-pengesahan']],
    ['color-warning', ['color-phase-pengesahan']],
    // Meters: the change above a column.
    ['color-danger', ['color-surface', 'color-sunken']],
  ];
  const failing = pairs.flatMap(([fg, bgs]) => bgs.filter(bg => ratio(fg, bg) < 4.5).map(bg => `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`));
  assert.deepEqual(failing, []);
});

test('controls are outlined at 3:1 or more, so their edges show', () => {
  // Inputs, answers and buttons draw --border-strong (ink); hairlines are only for decoration.
  assert.match(tokens, /--border-strong: 3px solid var\(--color-ink\)/);
  for (const bg of ['color-bg', 'color-surface']) assert.ok(ratio('color-ink', bg) >= 3);
  for (const selector of ['.field input', '.seg {', '.tile {', '.btn {']) {
    const rule = styles.slice(styles.indexOf(selector)).split('}')[0]!;
    assert.ok(!/border: var\(--border-hairline\)/.test(rule), `${selector} uses a hairline border`);
  }
});

test('nothing on a translucent layer: opacity is never used to quieten text', () => {
  const bad = decls.filter(([selector, prop, value]) => prop === 'opacity' && /^0\.[3-9]/.test(value) && !/(off|disabled|:disabled|seg input|hit|hatch|dio-)/.test(selector));
  assert.deepEqual(bad, []);
});
