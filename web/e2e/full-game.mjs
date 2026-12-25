// One host and four phones play a whole game in Chromium: join, teams, five years (cards, votes, a deal
// kept on one side and broken on the other, SAH, a team played from the console, reveal, front page),
// guesses, debrief, quiz, survey and downloads.
// Needs the server running: `npm run room` with `npm run room:web`, or a production build
// (`npm run build && npm start`, then TEI_BASE=http://127.0.0.1:8787). CI runs it this way. Usage:
//   TEI_BASE=http://<lan-ip>:5173 node web/e2e/full-game.mjs [screenshot-dir]
// Open the host through a LAN address, not localhost, as a facilitator would.
import { mkdirSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const OUT = process.argv[2];
const BASE = process.env.TEI_BASE ?? 'http://127.0.0.1:5173';
// Pemula (crisis responses only) by default; TEI_MODE=lanjutan plays the full rules with levers and guessing.
const MODE = process.env.TEI_MODE === 'lanjutan' ? 'lanjutan' : 'pemula';
if (OUT) mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-proxy-server'] });
const errors = [];
// Settle finite animations (paper, stamp, ink) first so the picture shows the resting layout.
const settle = page => page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => null))));
// A laptop's browser bars leave far less height than its screen has, and 4:3 projectors are narrow:
// everything on the year's screens must still stand above the strip at the foot.
const WINDOWS = [{ width: 1366, height: 625 }, { width: 1280, height: 585 }, { width: 1024, height: 660 }];
async function fits(page, name) {
  const own = page.viewportSize();
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await settle(page);
    const cut = await page.evaluate(() => {
      const stage = document.querySelector('.chapter');
      if (!stage) return [];
      const bottom = stage.getBoundingClientRect().bottom + 2;
      return [...stage.querySelectorAll('.team-tile, .pact-card, .crisis-narrative, .crisis-chips, .crisis-rule, .bubble, .panel')]
        .filter(e => e.getBoundingClientRect().bottom > bottom).map(e => e.className || e.tagName);
    });
    if (cut.length) errors.push(`${name}: terpotong di ${size.width}x${size.height}: ${cut.slice(0, 3).join(', ')}`);
  }
  await page.setViewportSize(own);
}
const shot = async (page, name, fullPage = false) => {
  await audit(page, name);
  if (page === host && /^y\d/.test(name) && !name.includes('console')) await fits(page, name);
  if (!OUT) return;
  await settle(page);
  await page.screenshot({ path: `${OUT}/${name}`, fullPage });
};
// WCAG 2.1 AA through axe on every screen that gets a picture; serious and critical findings fail the run.
// A phone page wider than its screen fails too.
const audited = new Set();
const a11y = [];
async function audit(page, name) {
  await settle(page);
  await page.waitForTimeout(800); // Motion's JS-driven entrances (up to ~0.8 s) are not in getAnimations()
  const wider = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (wider > 0) errors.push(`${name}: halaman ${wider}px lebih lebar dari layar`);
  const dock = await page.evaluate(() => (document.querySelector('.phone-dock')?.offsetHeight ?? 0) / innerHeight);
  if (dock > 0.35) errors.push(`${name}: tombol bawah menutup ${Math.round(dock * 100)}% layar`);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  for (const v of violations) {
    const key = `${v.id} ${v.nodes.map(n => n.target.join(' ')).join(', ')}`;
    if (audited.has(key)) continue;
    audited.add(key);
    const first = v.nodes[0];
    a11y.push(`${name}: [${v.impact}] ${v.id}: ${v.help} → ${v.nodes.slice(0, 4).map(n => n.target.join(' ')).join(' | ')}\n    ${first.html.slice(0, 160)}\n    ${(first.failureSummary ?? '').split('\n').slice(1, 3).join(' ')}`);
    if (v.impact === 'serious' || v.impact === 'critical') errors.push(`a11y ${name}: ${v.id} (${v.nodes.length}×) ${v.nodes[0].target.join(' ')}`);
  }
}
const host = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })).newPage();
host.on('pageerror', e => errors.push('host: ' + e.message));
host.on('console', m => { if (m.type() === 'error') errors.push('host console: ' + m.text()); });
await host.goto(BASE + '/host');
await host.locator('input[name=mode]').nth(MODE === 'pemula' ? 0 : 1).check();
// Pemula plays the newest crisis pack (the default), Lanjutan the Klasik one, so CI covers both.
if (MODE === 'lanjutan') await host.getByLabel(/^Klasik/).check();
await host.getByLabel(/Mode Oknum/).check();
await host.getByLabel(/Tahun 0 latihan/).check();
await host.getByLabel(/Kuis pra\/pasca/).check();
await host.getByRole('button', { name: 'Buka ruangan' }).click();
await host.waitForSelector('.room-code');
const code = (await host.textContent('.room-code')).trim();

const names = ['Ani', 'Budi', 'Citra', 'Dodi'];
const phones = {};
for (const name of names) {
  // The last phone is a small one with its browser bars showing, where long content has to scroll above the docked buttons.
  const viewport = name === 'Dodi' ? { width: 360, height: 560 } : { width: 390, height: 844 };
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(name + ': ' + e.message));
  await p.goto(`${BASE}/?r=${code}`);
  await p.getByLabel('Nama panggilan').fill(name);
  await p.getByRole('button', { name: 'Masuk' }).click();
  await p.getByText(`Halo, ${name}.`).waitFor();
  phones[name] = p;
}
/** The Stepper: answers "<noun> 1 dari n" to the last one with `answer(step)`, then presses `done`. */
const walk = async (p, noun, done, answer = () => {}, press = button => button.click()) => {
  const count = p.locator('.stepper-head p');
  const steps = Number((await count.textContent()).match(/dari (\d+)/)[1]);
  for (let i = 1; i <= steps; i++) {
    await count.getByText(`${noun} ${i} dari ${steps}`).waitFor();
    await answer(i);
    const button = p.locator('.phone-dock .btn.primary').getByText(i === steps ? done : /^(Lanjut|Lewati)$/, { exact: true });
    await (i === steps ? press(button) : button.click());
  }
};
// Pre quiz on every phone: first option everywhere, except one player who doesn't know.
for (const [i, p] of Object.values(phones).entries()) {
  if (i === 1) await shot(p, 'phone-menunggu.png', true);
  await p.getByRole('button', { name: 'Mulai kuis awal' }).click();
  await walk(p, 'Soal', 'Kirim jawaban', async step => {
    await p.locator('.tile').nth(i === 0 ? 4 : 0).click();
    if (i === 1 && step === 2) {
      await shot(p, 'phone-kuis-pra.png', true);
      // Going back keeps the answer.
      await p.getByRole('button', { name: 'Kembali' }).click();
      if (await p.locator('.tile input:checked').count() !== 1) errors.push('kuis: jawaban hilang setelah Kembali');
      await p.getByRole('button', { name: 'Lanjut' }).click();
      await p.getByText('Soal 2 dari').waitFor();
    }
  });
  await p.getByText('Kuis awal terkirim').waitFor();
}
await host.getByText('dari 4 pemain selesai').waitFor();
await host.getByRole('button', { name: 'Bagi seimbang' }).click();
await shot(host, 'lobi.png', true);
await host.getByRole('button', { name: 'Mulai briefing peran' }).click();
await host.getByRole('button', { name: 'Mulai Tahun 0 (latihan)' }).waitFor();
if (await host.locator('.timer').count()) errors.push('briefing masih berwaktu');
await shot(host, 'briefing.png', true);
{
  const p = Object.values(phones)[0];
  await walk(p, 'Kartu', 'Selesai', step => shot(p, `phone-briefing-${step}.png`, true));
  await p.getByRole('heading', { name: 'Siap bermain!' }).waitFor();
}
await host.getByRole('button', { name: 'Mulai Tahun 0 (latihan)' }).click();
await host.locator('.practice-tag').waitFor();

// who plays what
const ROLE = { PEM: 'Pemerintah', BS: 'Bank Sentral', USH: 'Pengusaha', BRH: 'Serikat Buruh', MSY: 'Masyarakat' };
const roleOf = {};
for (const p of Object.values(phones)) roleOf[ROLE[(await p.locator('.team-button').getAttribute('aria-label')).split(', ')[1]]] = p;
console.log('teams', Object.keys(roleOf));
const { 'Pemerintah': pemerintah, 'Pengusaha': usaha, 'Serikat Buruh': buruh } = roleOf;
const cardOn = async p => (await p.locator('.card-name > span:last-child').textContent()).trim();
const sentCard = p => p.locator('.decision-lines .card-title').textContent();
const voted = (role, count) => host.locator('.team-tile', { hasText: role }).getByText(`${count} dari 1 sudah memilih`);
/** Browses to the first card that can be played and passes `want`, and presses "Pilih ini"; false if there is none. */
const pickCard = async (p, want = async () => true) => {
  await p.locator('.card-name').waitFor();
  const seen = new Set();
  for (;;) {
    const name = await cardOn(p);
    if (seen.has(name)) return false;
    seen.add(name);
    const choose = p.getByRole('button', { name: 'Pilih ini' });
    if (await choose.isEnabled() && await want(name)) { await choose.click(); return true; }
    await p.getByRole('button', { name: 'Kartu lain' }).click();
    await p.locator('.card-name').getByText(name, { exact: true }).waitFor({ state: 'detached' });
  }
};
/** Lanjutan asks one question per lever or power after the card; a frozen one is only explained. */
const pickLevers = async (p, answer = async open => open.last().click(), press) => {
  if (MODE === 'pemula') return;
  await p.locator('.stepper-head').waitFor();
  await walk(p, 'Pilihan', 'Kirim pilihan', async () => {
    const open = p.locator('.tile:not(.off)');
    if (await open.count()) await answer(open);
  }, press);
};
const hold = async p => {
  const button = p.locator('button.hold');
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down(); await p.waitForTimeout(1200); await p.mouse.up();
  await p.locator('.stamp').waitFor();
};
// Moves on from the console: "Lewati fase" on a running clock, "Lanjut" on a step without one.
const next = async () => {
  const from = await host.title();
  await host.keyboard.press('k');
  await host.getByRole('dialog').getByRole('button', { name: /^(Lewati fase|Lanjut) →$/ }).click();
  await host.keyboard.press('k');
  await host.getByRole('dialog').waitFor({ state: 'detached' });
  // The tab's title names the phase, year and step. A press before it changes would be ignored.
  await host.waitForFunction(was => document.title !== was, from);
};

// Year 0: a guided practice on a throwaway country. Krisis has no clock: the main screen offers "Lanjut".
await shot(host, 'y0-krisis.png');
if (await host.locator('.timer').count()) errors.push('krisis masih berwaktu');
await shot(pemerintah, 'y0-phone-krisis.png', true);
// An impatient double press moves one step, not two.
await host.locator('.topbar').getByRole('button', { name: 'Lanjut →' }).evaluate(b => { b.click(); b.click(); }); // rapat
await host.locator('.chapter-hero .timer').waitFor();
await pemerintah.locator('.coach').waitFor();
await shot(pemerintah, 'y0-phone-rapat.png', true);
await shot(host, 'y0-rapat.png');
await pickCard(pemerintah);
await pickLevers(pemerintah);
await next(); // lobi
await buruh.getByRole('heading', { name: 'Mau barter dengan siapa?' }).waitFor();
await shot(buruh, 'y0-phone-lobi-kecil.png', true);
for (let i = 0; i < 3; i++) await next(); // pengesahan, pengungkapan, koran
await host.locator('.linimasa').waitFor();
await shot(host, 'y0-koran.png', true);
await next(); // practice over
await host.locator('.crisis-title').waitFor();
if (await host.locator('.practice-tag').count()) errors.push('practice did not end');
if (!(await host.locator('.topbar-title').textContent()).includes('tahun 1')) errors.push('year 1 did not start');
await shot(host, 'y1-krisis.png');

await shot(pemerintah, 'y1-phone-krisis.png', true);
await shot(buruh, 'y1-phone-krisis-kecil.png', true);

await next(); // rapat
await host.locator('.chapter-rapat').waitFor();
// Looking through the cards sends no vote.
await pemerintah.locator('.card-name').waitFor();
await shot(pemerintah, 'y1-phone-rapat.png', true);
await shot(buruh, 'y1-phone-rapat-kecil.png', true);
{
  const first = await cardOn(pemerintah);
  await pemerintah.getByRole('button', { name: 'Kartu lain' }).click();
  await pemerintah.getByText('Kartu 2 dari').waitFor();
  if (await cardOn(pemerintah) === first) errors.push('Kartu lain tidak mengganti kartu');
  await pemerintah.waitForTimeout(400);
  if (!(await voted('Pemerintah', 0).count())) errors.push('melihat kartu terhitung sebagai suara');
}
// "Kartu tim": the team's secrets and the country, over the task, which is still there afterwards.
{
  const card = await cardOn(pemerintah);
  await pemerintah.getByRole('button', { name: /^Kartu tim/ }).click();
  const sheet = pemerintah.getByRole('dialog');
  await sheet.getByText('Jangan tunjukkan').waitFor();
  await sheet.locator('.board').waitFor();
  await shot(pemerintah, 'y1-phone-kartu-tim.png');
  // The sheet scrolls inside itself, so its lower half needs its own picture.
  await sheet.locator('.board').scrollIntoViewIfNeeded();
  await shot(pemerintah, 'y1-phone-kartu-tim-negara.png');
  await sheet.getByRole('button', { name: 'Tutup' }).click();
  await sheet.waitFor({ state: 'detached' });
  if (await cardOn(pemerintah) !== card) errors.push('Kartu tim menghapus kartu yang sedang dilihat');
}
for (const p of Object.values(roleOf)) {
  if (!(await pickCard(p))) throw new Error('tidak ada kartu yang bisa dipilih');
  if (p === pemerintah && MODE === 'lanjutan') {
    // A card without its levers is only half a choice, so nothing has been sent yet.
    await p.locator('.stepper-head').waitFor();
    await shot(p, 'y1-phone-pilihan.png', true);
    if (!(await voted('Pemerintah', 0).count())) errors.push('pilihan setengah jadi terkirim');
  }
  // A double tap sends the choice once, and must not press "Tim kami selesai", which then stands there.
  await pickLevers(p, undefined, button => button.dblclick());
  await p.getByRole('heading', { name: 'Pilihanmu terkirim' }).waitFor();
}
await voted('Pemerintah', 1).waitFor();
await shot(pemerintah, 'y1-phone-terkirim.png', true);
await shot(buruh, 'y1-phone-terkirim-kecil.png', true);
// Changing the choice: another card, sent again.
{
  const before = await sentCard(pemerintah);
  await pemerintah.getByRole('button', { name: MODE === 'pemula' ? 'Ganti pilihan' : 'Ubah kebijakan' }).click();
  if (await pickCard(pemerintah, async name => name !== before)) {
    await pemerintah.getByRole('heading', { name: 'Pilihanmu terkirim' }).waitFor();
    if (await sentCard(pemerintah) === before) errors.push('Ganti pilihan tidak mengganti kartu');
  } else errors.push('tidak ada kartu kedua untuk mengganti pilihan');
}
await shot(host, 'y1-rapat.png');
// Every Jubir says the team is done (the fifth team has no phone and counts as done): Rapat
// ends without waiting for its clock.
const phonesList = Object.values(roleOf);
for (const [i, p] of phonesList.entries()) {
  await p.getByRole('button', { name: 'Tim kami selesai' }).click();
  if (i === 0) {
    await p.getByRole('button', { name: 'Batal, masih diskusi' }).waitFor();
    await shot(p, 'y1-phone-selesai.png', true);
    await shot(host, 'y1-rapat-selesai.png');
  }
}
await host.locator('.chapter-lobi').waitFor({ timeout: 5000 });
await shot(host, 'y1-lobi-kosong.png');
// Negosiasi: pick a team, look through the ready-made deals, offer one.
await shot(usaha, 'y1-phone-lobi.png', true);
await usaha.getByRole('button', { name: /^Serikat Buruh/ }).click();
await usaha.getByRole('heading', { name: 'Tawaran ke Serikat Buruh' }).waitFor();
// Lanjutan's first deal hangs on cards the teams may not hold; the second is about prices and wages.
if (MODE === 'lanjutan') {
  await usaha.getByRole('button', { name: 'Tawaran lain' }).click();
  await usaha.getByText('Tawaran 2 dari').waitFor();
}
await shot(usaha, 'y1-phone-menawar.png', true);
await usaha.getByRole('button', { name: 'Tawarkan ke Serikat Buruh' }).click();
await usaha.getByText('Menunggu jawaban').waitFor();
// The offer takes over the receiving team's screen; another team never hears of it.
await buruh.getByRole('heading', { name: 'Pengusaha mengajak barter' }).waitFor();
await shot(buruh, 'y1-phone-tawaran.png', true);
if (await pemerintah.getByText('mengajak barter').count()) errors.push('tawaran bocor ke tim lain');
await buruh.getByRole('button', { name: 'Setuju' }).click();
await host.locator('.pact-card').waitFor();
await usaha.getByText('Disepakati', { exact: true }).waitFor();
await shot(host, 'y1-lobi.png');
await shot(buruh, 'y1-phone-negosiasi.png', true);
await next(); // pengesahan
// The minute is for a class; the pictures below need more.
await host.keyboard.press('k');
await host.getByRole('dialog').getByRole('button', { name: 'Jeda' }).click();
await host.keyboard.press('k');
await host.getByRole('dialog').waitFor({ state: 'detached' });
// The Jubir seals the team's majority unless they change it here.
await pemerintah.getByRole('heading', { name: 'Sahkan keputusan tim?' }).waitFor();
await pemerintah.getByText('Suara terbanyak timmu, 1 dari 1 sudah memilih.').waitFor();
await shot(pemerintah, 'y1-phone-sahkan.png', true);
await shot(host, 'y1-pengesahan-awal.png');
/**
 * Changes this team's decision so that it breaks (or keeps) its promise, through the card when the
 * promise hangs on one, else through the lever tile that says so. False when no option does.
 */
const choosePromise = async (p, word) => {
  await p.getByRole('button', { name: 'Ganti kebijakan' }).click();
  const says = new RegExp(`${word} janji ke`);
  if (MODE === 'pemula') {
    if (await pickCard(p, async () => await p.locator('.face-card').getByText(says).count() > 0)) return true;
    await p.getByRole('button', { name: 'Batal' }).click();
    return false;
  }
  await pickCard(p);
  let found = false;
  await pickLevers(p, async open => {
    const match = open.filter({ hasText: says });
    if (await match.count()) { await match.first().click(); found = true; } else if (!(await p.locator('.tile input:checked').count())) await open.first().click();
  });
  return found;
};
// One side keeps its word and the other breaks it, as far as the cards and the crisis allow.
await choosePromise(buruh, 'Menepati');
const broken = await choosePromise(usaha, 'Mengingkari');
await usaha.locator('.promise-card').waitFor();
if (broken) {
  await usaha.locator('.promise-card.broken').getByText('Awas, keputusan ini mengingkarinya').waitFor();
  await shot(usaha, 'y1-phone-ingkar.png', true);
} else console.log('Janji Pengusaha tidak bisa diingkari dengan pilihan tahun ini; peringatannya tidak diuji.');
await shot(buruh, 'y1-phone-sahkan-kecil.png', true);
const kept = await buruh.locator('.promise-card:not(.broken)').count() > 0;
for (const p of Object.values(roleOf)) await hold(p);
await shot(pemerintah, 'y1-phone-sah.png');
await shot(buruh, 'y1-phone-sah-kecil.png', true);
await shot(host, 'y1-pengesahan.png');
// offline team via console
await host.keyboard.press('k');
await host.getByRole('button', { name: 'Isi keputusan' }).click();
await shot(host, 'y1-console.png');
await host.getByRole('button', { name: /Sahkan untuk/ }).click();
await host.keyboard.press('Escape');
await host.locator('.reveal').waitFor();
// Nobody's phone runs ahead of the projector.
await usaha.getByRole('heading', { name: 'Lihat layar depan' }).waitFor();
if (await usaha.locator('.verdict, .meters').count()) errors.push('HP membuka hasil sebelum layar utama');
await shot(usaha, 'y1-phone-hasil-tunggu.png', true);
await host.waitForTimeout(6000);
await shot(host, 'y1-pengungkapan-mid.png');
await usaha.locator('.verdict').waitFor({ timeout: 90_000 });
// The sequence ends with the pills open for going back.
await host.waitForTimeout(3000);
await shot(host, 'y1-pengungkapan.png', true);
// The promise is judged as the seal screen said it would be.
if (await usaha.locator('.verdict').getByText(broken ? 'Janji ke Serikat Buruh diingkari' : 'Janji ke Serikat Buruh ditepati').count() !== 1) errors.push('nasib janji Pengusaha tidak sesuai');
if (await buruh.locator('.verdict').getByText(kept ? 'Janji ke Pengusaha ditepati' : 'Janji ke Pengusaha diingkari').count() !== 1) errors.push('nasib janji Serikat Buruh tidak sesuai');
await shot(usaha, 'y1-phone-reveal.png', true);
await shot(buruh, 'y1-phone-reveal-kecil.png', true);
await next(); // koran
await host.locator('.linimasa').waitFor();
// Phones show the same feed; a like and a reaction float up on the main screen.
{
  const p = usaha;
  await p.locator('.phone-feed').waitFor();
  await p.locator('.post-like').first().click();
  await host.locator('.reaction-count').waitFor({ timeout: 5000 });
  await shot(p, 'y1-phone-linimasa.png', true);
}
await shot(host, 'y1-koran.png', true);
// The main screen and the phones say the same about the year.
{
  const read = page => page.locator('.meter').evaluateAll(all => all.map(m => m.getAttribute('aria-label')).join('; '));
  const [layar, hp] = [await read(host), await read(usaha)];
  if (!layar || layar !== hp) errors.push(`angka negara berbeda: layar "${layar}", HP "${hp}"`);
}
// rest of the game
for (let i = 0; i < 40; i++) {
  if (await host.locator('.topbar-title', { hasText: 'Tebak agenda' }).count() || await host.locator('.results').count()) break;
  await next();
  await host.waitForTimeout(150);
}
if (MODE === 'lanjutan') {
  await shot(host, 'tebak.png');
  // One target team at a time; every guess may be skipped, so one team skips its second.
  for (const [label, p] of Object.entries(roleOf)) {
    await walk(p, 'Tebakan', 'Kirim', async step => {
      if (label === 'Pemerintah' && step === 2) return;
      await p.locator('.tile').first().click();
      if (label === 'Pemerintah' && step === 1) await shot(p, 'phone-tebak.png', true);
      if (label === 'Serikat Buruh' && step === 1) await shot(p, 'phone-tebak-kecil.png', true);
    });
    if (label === 'Pemerintah') {
      await p.locator('.stamp').getByText('Terkirim').waitFor();
      await shot(p, 'phone-tebak-terkirim.png', true);
      await shot(host, 'tebak-sebagian.png');
      // The team without phones guesses from the console.
      await host.keyboard.press('k');
      await host.getByRole('button', { name: 'Kirim tebakan Masyarakat' }).click();
      await host.getByText('Tidak ada tim tanpa HP yang perlu diisi.').waitFor();
      await host.keyboard.press('Escape');
    }
  }
} else if (await host.locator('.topbar-title', { hasText: 'Tebak agenda' }).count()) {
  errors.push('Pemula tidak boleh punya fase tebak agenda');
}
await host.locator('.results').waitFor({ timeout: 10000 });
await host.waitForTimeout(3000); // the score bars grow one after another
await shot(host, 'debrief-1-hasil.png', true);
await shot(pemerintah, 'phone-hasil.png', true);

// Guided debrief: every section, driven from the main screen.
await host.getByRole('button', { name: 'Garis waktu' }).click();
await host.locator('.multiples').waitFor();
await host.locator('.panel').first().locator('.hit').first().hover();
await host.locator('.tip').waitFor();
await shot(host, 'debrief-2-garis-waktu.png', true);
await host.locator('.panel').nth(3).locator('.hit').last().click(); // Kepercayaan, last year
await host.locator('.chain-title').waitFor();
await shot(host, 'debrief-3-sebab.png', true);
await shot(buruh, 'phone-sebab.png', true);
await host.keyboard.press('ArrowRight');
await host.getByRole('button', { name: 'Buka agenda berikutnya' }).click();
await host.locator('.agenda-card.open').waitFor();
await host.getByRole('button', { name: 'Buka agenda berikutnya' }).click();
await host.locator('.agenda-card.open').nth(1).waitFor();
await shot(host, 'debrief-4-agenda.png', true);
await shot(pemerintah, 'phone-agenda.png', true);
await host.keyboard.press('ArrowRight');
await host.getByRole('tab', { name: /2\. Mengapa/ }).click();
await host.locator('.question').getByText('Mengapa terjadi?').waitFor();
await shot(host, 'debrief-5-diskusi.png', true);
await usaha.getByRole('heading', { name: 'Mengapa terjadi?' }).waitFor();
await shot(usaha, 'phone-diskusi.png', true);
await host.keyboard.press('ArrowRight');
await host.locator('.topbar-title').getByText('Di Dunia Nyata').waitFor();
await shot(host, 'debrief-6-dunia-nyata.png', true);
await shot(pemerintah, 'phone-dunia-nyata.png', true);

// Post quiz: the same five questions, answered by every phone.
await host.keyboard.press('ArrowRight');
await host.locator('.dumbbells').waitFor();
for (const p of Object.values(phones)) {
  await p.locator('.stepper-head').waitFor();
  await walk(p, 'Soal', 'Kirim jawaban', () => p.locator('.tile').nth(1).click());
}
await host.locator('.quiz-head').getByText(/Kuis akhir: 4 dari 4/).waitFor();
await host.getByRole('button', { name: 'Tampilkan jawaban benar' }).click();
await host.locator('.db-answer').first().waitFor();
await shot(host, 'debrief-7-kuis.png', true);
await shot(pemerintah, 'phone-kuis-hasil.png', true);
await pemerintah.getByRole('button', { name: 'Lihat pembahasan' }).click();
await pemerintah.getByText('Jawaban yang benar').waitFor();
await shot(pemerintah, 'phone-kuis-pembahasan.png', true);

// Two quick arrow presses move two sections, even before the server has answered the first.
await host.keyboard.press('ArrowLeft');
await host.keyboard.press('ArrowLeft');
await host.locator('.topbar-title').getByText('Diskusi').waitFor();

// Penutup: the closing survey on every phone; the main screen shows only the count.
await host.getByRole('button', { name: 'Penutup', exact: true }).click();
await host.locator('.closing').waitFor();
let score = 3;
let commented = false;
for (const p of Object.values(phones)) {
  await p.getByText('Pertanyaan 1 dari').waitFor();
  await walk(p, 'Pertanyaan', 'Kirim', async step => {
    if (step <= 3) await p.locator('.scale-pick').nth(score - 1).click();
    else if (score === 5 && !commented) {
      await p.getByRole('textbox').fill('Lobi paling seru, tapi waktunya kurang.');
      commented = true;
    }
    if (score === 3 && step === 1) await shot(p, 'phone-survei.png', true);
  });
  await p.getByText('Jawabanmu terkirim.').waitFor();
  score = Math.min(5, score + 1);
}
await host.locator('.closing .count').getByText(/4\s*dari 4/).waitFor();
await shot(host, 'debrief-8-penutup.png', true);
await shot(usaha, 'phone-survei-terkirim.png', true);
if (await host.locator('.closing').getByText('Lobi paling seru').count()) errors.push('komentar survei tampil di layar utama');

// Export: CSV files, the session report and the printable Edisi Khusus.
await host.keyboard.press('k');
await host.locator('.survey-table').waitFor();
await shot(host, 'console-survei.png');
{
  const [download] = await Promise.all([host.waitForEvent('download'), host.getByRole('button', { name: 'Laporan sesi (JSON)' }).click()]);
  const { readFileSync } = await import('node:fs');
  const report = JSON.parse(readFileSync(await download.path(), 'utf8'));
  if (report.survey?.n !== 4) errors.push(`laporan: survei ${report.survey?.n}`);
  if (!report.timings?.length) errors.push('laporan: tanpa catatan waktu');
  if (!report.practicePlayed) errors.push('laporan: latihan tidak tercatat');
  if (report.comments?.length !== 1) errors.push('laporan: komentar fasilitator hilang');
  for (const name of ['Ani', 'Budi', 'Citra', 'Dodi', 'Eka', 'Fajar']) if (JSON.stringify(report).includes(`"${name}"`)) errors.push(`laporan memuat nama ${name}`);
}
for (const name of ['Garis waktu (CSV)', 'Keputusan per tim (CSV)', 'Log kesepakatan (CSV)', 'Kuis pra/pasca (CSV)', 'Survei (CSV)']) {
  const [download] = await Promise.all([host.waitForEvent('download'), host.getByRole('button', { name }).click()]);
  const path = await download.path();
  const { readFileSync } = await import('node:fs');
  const text = readFileSync(path, 'utf8');
  if (!text.startsWith('\uFEFF') || text.split('\r\n').length < 2) errors.push(`CSV ${name} kosong`);
}
const [edisi] = await Promise.all([host.context().waitForEvent('page'), host.getByRole('link', { name: /Edisi Khusus/ }).click()]);
await edisi.locator('.edisi .frontpage').first().waitFor();
// Every year's photo is self-hosted and must load before printing.
await edisi.locator('.fp-photo img').first().waitFor({ timeout: 10_000 }).catch(() => errors.push('Edisi Khusus tanpa foto'));
await edisi.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => errors.push('foto Edisi Khusus tidak termuat'));
await shot(edisi, 'edisi-khusus.png', true);
// Every cue the main screen asked for, file or not. The print tab stays silent.
const heard = new Set((await host.evaluate(() => window.__teiAudio ?? [])).map(c => c.cue));
for (const cue of ['gabung', 'briefing', 'fase.krisis', 'fase.rapat', 'fase.lobi', 'fase.pengesahan', 'sah', 'fase.pengungkapan', 'kartu.buka', 'fase.koran', ...(MODE === 'lanjutan' ? ['tebak'] : []), 'halaman', 'kuis.jawaban']) {
  if (!heard.has(cue)) errors.push(`cue ${cue} tidak terdengar`);
}
if (!heard.has('akhir.baik') && !heard.has('akhir.kolaps')) errors.push('cue akhir tidak terdengar');
// With the synthesized set installed, cues must actually reach Howler, not just be requested.
const played = new Set((await host.evaluate(() => window.__teiAudio ?? [])).filter(c => c.played).map(c => c.cue));
for (const cue of ['fase.krisis', 'sah', 'fase.koran']) if (!played.has(cue)) errors.push(`cue ${cue} tidak diputar`);
if ((await edisi.evaluate(() => window.__teiAudio ?? null)) !== null) errors.push('tab cetak memutar suara');
await browser.close();
if (a11y.length) console.log(`Aksesibilitas (axe), ${a11y.length} temuan:\n  ${a11y.join('\n  ')}`);
// The only expected console error is the missing favicon.
const real = errors.filter(e => !e.includes('404'));
if (real.length) {
  console.error('Errors:', real);
  process.exit(1);
}
console.log('Permainan penuh selesai tanpa error.');
