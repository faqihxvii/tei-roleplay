// Mode Sederhana from the first screen to "Main lagi" in Chromium: a host and four phones, one team left to
// the computer, a broken promise, a failed crisis, and a country that survives. Every screen is checked for
// accessibility, sideways scrolling, and (projector) content cut off at small window sizes.
//   TEI_BASE=http://127.0.0.1:8787 node web/e2e/sederhana.mjs [screenshot-dir]
import { mkdirSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const OUT = process.argv[2];
const BASE = process.env.TEI_BASE ?? 'http://127.0.0.1:5173';
if (OUT) mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-proxy-server'] });
const errors = [];
const WINDOWS = [{ width: 1366, height: 625 }, { width: 1280, height: 585 }, { width: 1024, height: 660 }];
const settle = page => page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => null))));

async function shot(page, name) {
  await page.waitForTimeout(700);
  await settle(page);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wide > 0) errors.push(`${name}: ${wide}px lebih lebar dari layar`);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  for (const v of violations) if (['serious', 'critical'].includes(v.impact)) errors.push(`${name}: ${v.id} ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
  if (OUT) await page.screenshot({ path: `${OUT}/${name}.png` });
  if (page !== host || !(await page.locator('.sd-tims').count())) return;
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await page.waitForTimeout(80);
    const cut = await page.evaluate(() => {
      const out = [];
      for (const e of document.querySelectorAll('.sd-tim > *, .sd-status > *, .sd-krisis h1, .sd-krisis p, .sd-ajakan p, .sd-hitung p, .sd-bar > *, .sd-penutup > *')) {
        const r = e.getBoundingClientRect();
        const box = (e.closest('.sd-tim') ?? e.closest('.sd-krisis') ?? e.closest('.sd-atas') ?? document.body).getBoundingClientRect();
        if (r.height && (r.bottom > Math.min(box.bottom, innerHeight) + 1 || r.top < box.top - 1 || r.right > innerWidth + 1)) out.push(e.className || e.tagName);
      }
      const muka = document.querySelector('.sd-muka');
      if (muka && muka.getBoundingClientRect().height < 40) out.push(`muka ${Math.round(muka.getBoundingClientRect().height)}px`);
      return [...new Set(out)];
    });
    if (cut.length) errors.push(`${name}: terpotong di ${size.width}x${size.height}: ${cut.join(', ')}`);
    if (OUT && size.width === 1280) await page.screenshot({ path: `${OUT}/${name}-kecil.png` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
const watch = (page, who) => {
  page.on('pageerror', e => errors.push(`${who}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${who} console: ${m.text()}`); });
};

const host = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: OUT ? 2 : 1 })).newPage();
watch(host, 'host');
await host.goto(`${BASE}/host`);
await shot(host, '01-buka');
await host.getByRole('button', { name: 'Buka ruangan' }).click();
const code = (await host.locator('.room-code').textContent()).trim();
const phones = [];
host.setDefaultTimeout(10_000);
for (const nama of ['Ani', 'Budi', 'Citra', 'Dodi']) {
  const viewport = nama === 'Dodi' ? { width: 360, height: 560 } : { width: 390, height: 844 };
  const p = await (await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  p.setDefaultTimeout(10_000);
  watch(p, nama);
  await p.goto(`${BASE}/?ruangan=${code}`);
  if (await p.getByLabel(/kode/i).count()) await p.getByLabel(/kode/i).first().fill(code);
  await p.getByLabel(/nama/i).first().fill(nama);
  await p.getByRole('button', { name: /masuk|gabung/i }).click();
  await p.getByText(/Kamu di tim/).waitFor();
  phones.push(p);
}
const kecil = phones[3];
await shot(host, '02-lobi');
await shot(phones[0], '02-hp-lobi');
await host.getByRole('button', { name: 'Mulai', exact: true }).click();
for (const [i, nama] of ['krisis', 'pilih', 'cukup', 'kurang', 'tujuan'].entries()) {
  await host.locator('.sd-langkah button').nth(i).click();
  await host.waitForTimeout(4400);
  if (nama === 'krisis' || OUT) await shot(host, `03-cara-${nama}`);
}
await shot(kecil, '03-hp-cara');
await host.getByRole('button', { name: 'Mulai Tahun 1' }).click();

/** One year: what each phone promises and then does. */
async function tahun(n, janji, pilih, foto) {
  for (const [i, p] of phones.entries()) if (janji[i]) await p.getByRole('radio', { name: janji[i] === 'bantu' ? /Kami akan bantu/ : /Kami mau ambil untung/ }).click();
  if (foto) { await shot(host, `y${n}-1-janji`); await shot(phones[0], `y${n}-1-hp-janji`); await shot(kecil, `y${n}-1-hp-kecil`); }
  await host.getByRole('button', { name: 'Mulai memilih' }).click();
  for (const [i, p] of phones.entries()) {
    await p.getByRole('radio', { name: pilih[i] === 'bantu' ? /Bantu negara: 0 koin/ : /Ambil untung: 1 koin/ }).check();
    if (foto && i === 3) { await shot(host, `y${n}-2-pilih`); await shot(kecil, `y${n}-2-hp-pilih`); }
    await p.getByRole('button', { name: 'Kirim pilihan' }).click();
  }
  await phones[0].getByText('Lihat layar depan').waitFor();
  if (foto) { await host.waitForTimeout(2600); if (OUT) await host.screenshot({ path: `${OUT}/y${n}-3-buka.png` }); }
  const lanjut = host.getByRole('button', { name: /^Lanjut ke Tahun|^Lihat hasil akhir/ });
  await lanjut.waitFor({ timeout: 15_000 });
  await phones[0].getByText('Lihat layar depan').waitFor({ state: 'detached', timeout: 5000 });
  if (foto) { await shot(host, `y${n}-4-hasil`); await shot(phones[0], `y${n}-4-hp-hasil`); await shot(kecil, `y${n}-4-hp-kecil`); }
  await lanjut.click();
}
const B = 'bantu', U = 'untung';
await tahun(1, [B, B, U, null], [U, B, U, B], true); // Ani's team breaks its promise
await tahun(2, [B, B, B, B], [U, U, U, U], true); // nobody helps
if (await host.locator('.sd-bar .nyawa-row svg.on').count() !== 2) errors.push('tahun 3: nyawa seharusnya 2');
await tahun(3, [B, B, B, B], [B, B, B, B], false);
await tahun(4, [B, B, B, B], [B, B, B, B], false);
await tahun(5, [B, B, B, B], [B, B, B, B], false);
await host.waitForTimeout(1800);
if (OUT) await host.screenshot({ path: `${OUT}/9-adegan.png` });
await host.locator('.sd-layar').waitFor({ state: 'detached' });
await shot(host, '9-akhir');
await shot(phones[0], '9-hp-akhir');
await host.getByRole('button', { name: 'Main lagi' }).click();
await phones[0].getByText('Kumpulkan 2 koin sebelum negara runtuh').waitFor();
await host.getByRole('button', { name: 'Mulai Tahun 1' }).click();
// The same class again: nobody helps, so the country falls in its third year. The facilitator skips every scene.
for (let y = 1; y <= 3; y++) {
  await host.getByRole('button', { name: 'Mulai memilih' }).click();
  for (const [i, p] of phones.entries()) {
    await p.getByRole('radio', { name: /Ambil untung: 1 koin/ }).check();
    if (y === 1 && i === 3) {
      // One team is still choosing: opening now asks first, and "no" changes nothing.
      let tanya = '';
      host.once('dialog', d => { tanya = d.message(); void d.dismiss(); });
      await host.getByRole('button', { name: 'Buka pilihan' }).click();
      if (!/Serikat Buruh belum memilih/.test(tanya)) errors.push(`konfirmasi: "${tanya}"`);
    }
    await p.getByRole('button', { name: 'Kirim pilihan' }).click();
  }
  await host.getByRole('button', { name: 'Lewati' }).click();
  await host.getByRole('button', { name: /^Lanjut ke Tahun|^Lihat hasil akhir/ }).click();
}
await host.getByRole('button', { name: 'Lewati' }).click();
await host.getByText('Negara runtuh. Semua tim kalah.').waitFor();
await host.getByText(/^Negara menyediakan 10 koin: .*hangus karena krisis gagal/).waitFor();
await host.getByText('Siapa yang kalian percaya, dan kenapa?').waitFor();
await shot(host, '9-akhir-runtuh');
await phones[0].reload();
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Mode Sederhana: selesai tanpa kesalahan.');
