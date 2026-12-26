// Shared drawings of the Mode Sederhana scenes: SVG and HTML strings for a 1920×1080 stage, flat colour
// with a thick ink outline like the rest of the game. Used as they are by the game (web/src/sederhana/
// Adegan.tsx) and by the Claude Motion film (web/motion/build.mjs writes them there as shared-1-gambar.js).

const INK = 'stroke="var(--ink)" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';

/** Ease out past the end and back: things that land. */
export const eob = (p, over = 1.4) => 1 + (over + 1) * (p - 1) ** 3 + over * (p - 1) ** 2;

export const TIM = ['pemerintah', 'bankSentral', 'pengusaha', 'buruh', 'masyarakat'];
const NAMA = { pemerintah: 'Pemerintah', bankSentral: 'Bank Sentral', pengusaha: 'Pengusaha', buruh: 'Serikat Buruh', masyarakat: 'Masyarakat' };
const WARNA = { pemerintah: 'var(--t1)', bankSentral: 'var(--t2)', pengusaha: 'var(--emas)', buruh: 'var(--red)', masyarakat: 'var(--t5)' };

const kotak = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${INK}/>`;
const poli = (d, fill) => `<path d="${d}" fill="${fill}" ${INK}/>`;
const jendela = (x, y, cols, rows, dx, dy, w, h) => Array.from({ length: cols * rows }, (_, i) =>
  `<rect class="jendela" x="${x + (i % cols) * dx}" y="${y + Math.floor(i / cols) * dy}" width="${w}" height="${h}" fill="var(--lampu)" stroke="var(--ink)" stroke-width="5"/>`).join('');
/** One building in a group that turns around its own foot. */
const gedung = (kakiX, isi) => `<g class="gedung" data-x="${kakiX}">${isi}</g>`;

/** The town: far roofs, then a factory, a shop-house, the state house, a flat and a home, on a street. */
export function kota() {
  return `<svg class="kota" viewBox="0 0 1920 1080" width="1920" height="1080" style="position:absolute;inset:0;overflow:visible">
  <path d="M0 640 H120 V560 H230 V610 H330 V520 H450 V600 H610 V540 H720 V620 H1190 V530 H1330 V600 H1440 V500 H1570 V590 H1700 V550 H1810 V620 H1920 V860 H0 Z" fill="var(--jauh)"/>
  ${gedung(230, `${kotak(330, 350, 58, 200, 'var(--maroon)')}${kotak(334, 390, 50, 26, 'var(--paper)')}
    ${poli('M70 830 V560 L160 490 V560 L250 490 V560 L340 490 V560 L410 500 V830 Z', 'var(--pink)')}
    ${poli('M340 560 L410 500 V830 H340 Z', 'var(--rose)')}${jendela(100, 610, 3, 1, 78, 0, 50, 56)}${kotak(170, 715, 110, 115, 'var(--maroon)')}
    <path d="M170 745 H280 M170 775 H280 M170 805 H280" ${INK} stroke-width="4" fill="none"/>`)}
  ${gedung(535, `${kotak(440, 520, 190, 310, 'var(--paper)')}${poli('M425 520 L470 455 H600 L645 520 Z', 'var(--bata)')}
    ${jendela(468, 556, 2, 1, 82, 0, 52, 70)}${kotak(462, 700, 146, 130, 'var(--maroon)')}
    ${poli('M425 700 L445 645 H625 L645 700 Z', 'var(--blush)')}<path d="M478 645 L466 700 M518 645 L512 700 M556 645 L560 700 M594 645 L606 700" ${INK} fill="none"/>`)}
  ${gedung(955, `${poli('M690 540 L955 400 L1220 540 Z', 'var(--bata)')}<path d="M955 400 V290" ${INK} fill="none"/>
    <path class="bendera" d="M955 292 H1050 L1030 322 L1050 352 H955 Z" fill="var(--pink)" ${INK}/>
    ${kotak(715, 540, 480, 50, 'var(--paper)')}${kotak(745, 590, 420, 200, 'var(--blush)')}
    ${[770, 850, 1012, 1092].map(x => kotak(x, 590, 44, 200, 'var(--paper)')).join('')}${kotak(915, 650, 80, 140, 'var(--maroon)', 0)}
    <circle cx="955" cy="495" r="24" fill="var(--paper)" ${INK}/>
    ${kotak(700, 790, 510, 24, 'var(--paper)')}${kotak(675, 814, 560, 24, 'var(--paper)')}`)}
  ${gedung(1385, `${kotak(1285, 380, 200, 450, 'var(--rose)')}${poli('M1440 380 H1485 V830 H1440 Z', 'var(--bata)')}${jendela(1308, 420, 2, 5, 64, 72, 42, 44)}${kotak(1310, 330, 60, 50, 'var(--paper)')}`)}
  ${gedung(1690, `${kotak(1560, 660, 270, 170, 'var(--paper)')}${poli('M1530 660 L1620 560 H1780 L1860 660 Z', 'var(--bata)')}
    ${jendela(1590, 700, 1, 1, 0, 0, 66, 62)}${kotak(1710, 700, 72, 130, 'var(--maroon)')}<circle cx="1768" cy="768" r="6" fill="var(--paper)"/>`)}
  <path d="M1905 830 C1896 760 1900 700 1890 640" ${INK} stroke-width="16" fill="none"/>
  <path d="M1890 645 C1850 600 1810 610 1790 640 C1830 625 1860 640 1890 645 C1880 590 1840 560 1810 562 C1850 580 1870 610 1890 645 C1910 590 1940 570 1970 575 V640 Z" fill="var(--daun)" ${INK}/>
  <rect x="-40" y="832" width="2000" height="300" fill="var(--jalan)" ${INK}/>
  <path d="M-20 900 H1940" ${INK} fill="none"/><path d="M60 1000 H240 M420 1000 H600 M780 1000 H960 M1140 1000 H1320 M1500 1000 H1680 M1860 1000 H1960" stroke="var(--paper)" stroke-width="14"/>
  </svg>`;
}

/** Leans every building around its foot; `runtuh` 0..1 also sinks them, one after the other. */
export function goyang(root, miring, runtuh = 0) {
  root.querySelectorAll('.gedung').forEach((g, i) => {
    const x = Number(g.dataset.x), arah = i % 2 ? 1 : -1, p = Math.max(0, Math.min(1, runtuh * 1.9 - i * 0.2));
    g.setAttribute('transform', `translate(0 ${p * p * 210}) rotate(${arah * (miring + p * 15)} ${x} 832)`);
  });
}

/** A food cart with its chilli crate; the price board is HTML, drawn by the scene. */
export const gerobak = (x, y, s = 1) => `<svg viewBox="0 0 420 380" width="${420 * s}" height="${380 * s}" style="position:absolute;left:${x}px;top:${y}px;overflow:visible">
  <path d="M70 90 V230 M350 90 V230" ${INK} fill="none"/>${poli('M30 95 L60 25 H360 L390 95 Z', 'var(--red)')}
  <path d="M112 25 L96 95 M164 25 L156 95 M256 25 L264 95 M308 25 L324 95" stroke="var(--paper)" stroke-width="22"/>${poli('M30 95 L60 25 H360 L390 95 Z', 'none')}
  <g>${[110, 150, 190, 230, 270, 310].map((cx, i) => `<path d="M${cx - 16} 188 C${cx - 6} ${158 - (i % 2) * 14} ${cx + 18} ${162 - (i % 2) * 14} ${cx + 20} 190 Z" fill="var(--red)" ${INK}/><path d="M${cx + 2} ${166 - (i % 2) * 12} l8 -14" stroke="var(--daun)" stroke-width="9" stroke-linecap="round"/>`).join('')}</g>
  ${kotak(45, 186, 330, 120, 'var(--paper)')}${kotak(45, 186, 330, 34, 'var(--pink)')}
  <circle cx="110" cy="325" r="38" fill="var(--maroon)" ${INK}/><circle cx="110" cy="325" r="10" fill="var(--paper)"/><circle cx="310" cy="325" r="38" fill="var(--maroon)" ${INK}/><circle cx="310" cy="325" r="10" fill="var(--paper)"/></svg>`;

/** A life of the country. The two halves carry classes, so a scene can break it. */
export const hati = (kelas, x, y, w) => `<svg class="${kelas}" viewBox="0 0 200 180" width="${w}" height="${w * 0.9}" style="position:absolute;left:${x}px;top:${y}px;overflow:visible">
  <g class="kiri"><path d="M100 168 C20 110 10 74 14 52 C20 10 76 4 100 42 L84 74 L112 98 L90 128 Z" fill="var(--red)" ${INK}/><path d="M36 58 C38 42 50 34 62 36" stroke="var(--paper)" stroke-width="11" stroke-linecap="round" fill="none"/></g>
  <g class="kanan"><path d="M100 168 C180 110 190 74 186 52 C180 10 124 4 100 42 L84 74 L112 98 L90 128 Z" fill="var(--red)" ${INK}/></g>
  <g class="utuh"><path d="M100 168 C20 110 10 74 14 52 C20 10 76 4 100 42 C124 4 180 10 186 52 C190 74 180 110 100 168 Z" fill="var(--red)" ${INK}/><path d="M36 58 C38 42 50 34 62 36" stroke="var(--paper)" stroke-width="11" stroke-linecap="round" fill="none"/></g></svg>`;
/** Breaks a heart in two; whole at 0. */
export function pecahkan(hati, p) {
  hati.querySelector('.utuh').style.opacity = p > 0 ? 0 : 1;
  const buka = 1 - (1 - p) ** 3, jatuh = p ** 3 * 60;
  hati.querySelector('.kiri').setAttribute('transform', `translate(${-44 * buka} ${jatuh}) rotate(${-17 * buka} 100 170)`);
  hati.querySelector('.kanan').setAttribute('transform', `translate(${44 * buka} ${jatuh}) rotate(${17 * buka} 100 170)`);
}

export const koin = (kelas, x, y, w) => `<div class="${kelas}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px;border:7px solid var(--ink);border-radius:50%;background:var(--lampu);box-shadow:inset ${w * 0.06}px ${w * 0.06}px 0 var(--paper), inset ${-w * 0.07}px ${-w * 0.07}px 0 var(--emas);display:flex;align-items:center;justify-content:center;font-size:${w * 0.4}px;font-weight:900;color:var(--ink)"><span>Rp</span></div>`;

/** A team: its caricature on its own colour, with its name. */
export const kartuTim = (kit, role, mood, x, y, w) => `<div class="tim" data-tim="${role}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;border:7px solid var(--ink);border-radius:30px;overflow:hidden;background:var(--paper);box-shadow:0 12px 0 var(--ink)">
  <div style="position:relative;height:${w * 0.86}px;background:${WARNA[role]};overflow:hidden">
    ${['tenang', mood].map((m, i) => `<img class="${i ? 'muka-akhir' : 'muka-awal'}" src="${kit.assets.url(`${role}-${m}.svg`)}" alt="" style="position:absolute;left:4%;bottom:0;width:92%;opacity:${i ? 0 : 1}">`).join('')}</div>
  <p style="margin:0;padding:12px 4px 14px;border-top:7px solid var(--ink);text-align:center;font-size:${w * 0.118}px;line-height:1.1;font-weight:800">${NAMA[role]}</p></div>`;

/** Swaps every face from calm to the scene's mood. */
export function muka(root, p) {
  root.querySelectorAll('.muka-awal').forEach(e => { e.style.opacity = p < 0.5 ? 1 : 0; });
  root.querySelectorAll('.muka-akhir').forEach(e => { e.style.opacity = p < 0.5 ? 0 : 1; });
}

/** The scene's one sentence, on a clear plate at the top. */
export const kalimat = teks => `<div class="words" style="position:absolute;left:110px;right:110px;top:64px;display:flex;flex-direction:column;align-items:center"><h2 class="line" style="margin:0;padding:22px 48px 26px;max-width:1700px;border:7px solid var(--ink);border-radius:34px;background:var(--paper);box-shadow:0 12px 0 var(--ink);text-align:center;text-wrap:balance;font-size:74px;line-height:1.08;font-weight:900;letter-spacing:-.03em">${teks}</h2></div>`;

/** A secret choice: closed first, then turned over. */
export const pilihan = (bantu, x, y, w) => `<div class="pilihan" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w * 0.42}px;border:7px solid var(--ink);border-radius:22px;background:${bantu ? 'var(--paper)' : 'var(--lampu)'};display:flex;align-items:center;justify-content:center;font-size:${w * 0.17}px;font-weight:900">
  <span class="tutup" style="position:absolute;inset:0;border-radius:14px;background:var(--maroon);color:var(--paper);display:flex;align-items:center;justify-content:center">?</span><span class="isi" style="opacity:0">${bantu ? 'Bantu' : 'Untung'}</span></div>`;
export function buka(root, i, p) {
  const e = root.querySelectorAll('.pilihan')[i];
  e.style.transform = `scaleX(${Math.max(0.02, Math.abs(1 - 2 * p))})`;
  e.querySelector('.tutup').style.opacity = p < 0.5 ? 1 : 0;
  e.querySelector('.isi').style.opacity = p < 0.5 ? 0 : 1;
}
