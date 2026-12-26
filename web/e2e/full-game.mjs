// One host and four phones play a whole game in Chromium: join, teams, five years (choices with their
// preview, votes, a deal kept on one side and broken on the other, SAH, a team played from the console,
// reveal, front page), guesses, debrief, quiz, survey and downloads.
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
const PEMULA = MODE === 'pemula';
// Pemula has no Negosiasi in the practice and year 1, so its deal is made in year 2.
const DEAL_YEAR = PEMULA ? 2 : 1;
const GOAL = 'Jaga negara sampai tahun 5. Poin terbanyak menang.';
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
      return [...stage.querySelectorAll('.team-tile, .pact-card, .crisis-narrative, .crisis-chips, .crisis-rule, .bubble, .panel, .scene, .scene-words, .team-dots, .why-card')]
        .filter(e => e.getBoundingClientRect().bottom > bottom).map(e => e.className || e.tagName);
    });
    if (cut.length) errors.push(`${name}: terpotong di ${size.width}x${size.height}: ${cut.slice(0, 3).join(', ')}`);
  }
  await page.setViewportSize(own);
}
const shot = async (page, name, fullPage = false) => {
  await audit(page, name);
  // From the briefing until the results, Pemula says what the game is about on every screen.
  if (PEMULA && /^(y\d|briefing|phone-briefing)/.test(name)) await saysGoal(page, name);
  if (page === host && /^y\d/.test(name) && !name.includes('console')) await fits(page, name);
  if (!OUT) return;
  await settle(page);
  await page.screenshot({ path: `${OUT}/${name}`, fullPage });
};
async function saysGoal(page, name) {
  const line = page.locator(page === host ? '.topbar-goal' : '.goal-line');
  if (!(await line.isVisible())) errors.push(`${name}: tujuan permainan tidak terlihat`);
  else if ((await line.textContent()).trim() !== GOAL) errors.push(`${name}: tujuan berbunyi "${await line.textContent()}"`);
}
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
  const scan = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations;
  const violations = await scan();
  // The reveal opens a card every 1.5 s, so a scan can meet text halfway through its fade. Contrast is measured
  // again once that has passed; only text that is still on screen and now passes is let go.
  const contrast = violations.find(v => v.id === 'color-contrast');
  if (contrast) {
    await page.waitForTimeout(1000);
    const again = new Set((await scan()).filter(v => v.id === 'color-contrast').flatMap(v => v.nodes.map(n => n.target.join(' '))));
    const kept = [];
    for (const n of contrast.nodes) {
      const target = n.target.join(' ');
      if (again.has(target) || !(await page.locator(target).count())) kept.push(n);
    }
    contrast.nodes = kept;
    if (!kept.length) violations.splice(violations.indexOf(contrast), 1);
  }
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
/** Calls `read` with every room view the server sends this page; attach before the page connects. */
const onView = (page, read) => page.on('websocket', ws => ws.on('framereceived', ({ payload }) => {
  const message = String(payload);
  if (message.startsWith('{') && message.includes('"view"')) read(JSON.parse(message).view);
}));
// Everything the projector was sent while missions are still secret, for the check at the end of the game.
const hostViews = [];
onView(host, view => { if (view.phase !== 'selesai') hostViews.push(view); });
/** The newest view of each phone, and every mission it was dealt. */
const latest = new Map();
const secrets = new Map();
host.on('console', m => { if (m.type() === 'error') errors.push('host console: ' + m.text()); });
await host.goto(BASE + '/host?versi=lengkap');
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
  onView(p, view => {
    latest.set(p, view);
    const agenda = view.phase !== 'selesai' && view.team?.agenda;
    if (agenda) for (const text of [agenda.description, agenda.mission?.plain]) if (text) secrets.set(text, view.team.role);
  });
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
  if (PEMULA) {
    // One screen: how to win, and the secret mission.
    for (const phone of Object.values(phones)) await phone.locator('.mission-card').waitFor();
    await shot(p, 'phone-briefing.png', true);
    await shot(phones.Dodi, 'phone-briefing-kecil.png', true);
  } else {
    await walk(p, 'Kartu', 'Selesai', step => shot(p, `phone-briefing-${step}.png`, true));
    await p.getByRole('heading', { name: 'Siap bermain!' }).waitFor();
  }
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
const voted = (role, count) => host.locator('.team-tile, .team-dots li', { hasText: role }).getByText(`${count} dari 1 sudah memilih`);
/**
 * Pemula: opens the choices one by one until `want(name, preview)` accepts one, and confirms it. Every one
 * opened must first show what it would do, without anything being sent.
 */
const pickChoice = async (p, want, press) => {
  await p.locator('.choice-name').first().waitFor();
  const before = JSON.stringify(latest.get(p).decision.myProposal);
  for (const name of await p.locator('.choice-name').allTextContents()) {
    const button = p.getByRole('button', { name, exact: true });
    if (!(await button.isEnabled())) continue;
    if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
    const preview = p.locator('.choice.open .weigh');
    await preview.waitFor();
    await p.getByRole('heading', { name: 'Yakin pilih ini?' }).waitFor();
    const words = await preview.innerText();
    if (!/membaik|memburuk|tidak berubah/i.test(words)) errors.push(`pratinjau "${name}" tidak menyebut dampaknya: ${words}`);
    if (JSON.stringify(latest.get(p).decision.myProposal) !== before) errors.push(`membuka "${name}" sudah mengirim pilihan`);
    if (!(await want(name, words))) continue;
    await press(p.getByRole('button', { name: 'Ya, pilih ini' }));
    return true;
  }
  return false;
};
/** Browses to the first card that can be played and passes `want`, and picks it; false if there is none. */
const pickCard = async (p, want = async () => true, press = button => button.click()) => {
  if (PEMULA) return pickChoice(p, want, press);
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
  if (PEMULA) return;
  await p.locator('.stepper-head').waitFor();
  await walk(p, 'Pilihan', 'Kirim pilihan', async () => {
    const open = p.locator('.tile:not(.off)');
    if (await open.count()) await answer(open);
  }, press);
};
const RISES_WELL = { harga: false, keresahan: false, kerja: true, kas: true, kepercayaan: true };
/** How close the country is to falling; a meter near its bad end weighs far more than the others. */
const worry = stats => Object.entries(RISES_WELL).reduce((sum, [stat, up]) => {
  const left = up ? stats[stat] : 10 - stats[stat];
  return sum + (left <= 0 ? 1000 : 60 / left ** 2);
}, 0);
/** Accepts this team's choice that is easiest on the country, on top of what the other phones already chose. */
const calmest = p => {
  const stats = { ...latest.get(p).stats };
  const add = (to, card) => { for (const e of card?.effects ?? []) if (e.stat in to) to[e.stat] = Math.max(0, Math.min(10, to[e.stat] + e.amount)); return to; };
  for (const other of Object.values(roleOf)) {
    const d = latest.get(other).decision;
    if (other !== p && d?.myProposal) add(stats, d.hand.find(c => c.id === d.myProposal.cardId));
  }
  const [best] = latest.get(p).decision.hand.filter(c => c.playable).map(c => ({ name: c.name, worry: worry(add({ ...stats }, c)) })).sort((a, b) => a.worry - b.worry);
  return async name => name === best.name;
};
const chooseCalmly = async () => {
  for (const p of Object.values(roleOf)) {
    await p.locator('.choice-name').first().waitFor();
    if (!(await pickCard(p, calmest(p)))) throw new Error('tidak ada pilihan yang bisa dipilih');
    await p.getByRole('heading', { name: 'Pilihanmu terkirim' }).waitFor();
  }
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

/** Pemula's practice and year 1 go from Rapat straight to Pengesahan, on a rail of four steps. */
const withoutNegosiasi = async when => {
  await host.locator('.chapter-pengesahan').waitFor({ timeout: 5000 });
  await pemerintah.locator('button.hold').waitFor();
  for (const [page, rail] of [[host, '.year-rail']]) {
    const label = await page.locator(rail).getAttribute('aria-label');
    if (label !== 'Langkah 3 dari 4: Pengesahan') errors.push(`${when}: rel langkah berbunyi "${label}"`);
  }
};

// Year 0: a guided practice on a throwaway country. Krisis has no clock: the main screen offers "Lanjut".
await shot(host, 'y0-krisis.png');
if (await host.locator('.timer').count()) errors.push('krisis masih berwaktu');
await shot(pemerintah, 'y0-phone-krisis.png', true);
// An impatient double press moves one step, not two.
await host.locator('.topbar').getByRole('button', { name: 'Lanjut →' }).evaluate(b => { b.click(); b.click(); }); // rapat
await host.locator(PEMULA ? '.team-dots .timer' : '.chapter-hero .timer').waitFor();
await pemerintah.locator('.coach').waitFor();
await shot(pemerintah, 'y0-phone-rapat.png', true);
await shot(host, 'y0-rapat.png');
await pickCard(pemerintah);
await pickLevers(pemerintah);
if (PEMULA) {
  await next();
  await withoutNegosiasi('latihan');
} else {
  await next(); // lobi
  await buruh.getByRole('heading', { name: 'Mau barter dengan siapa?' }).waitFor();
  await shot(buruh, 'y0-phone-lobi-kecil.png', true);
  await next(); // pengesahan
}
for (let i = 0; i < 2; i++) await next(); // pengungkapan, koran
await host.locator('.linimasa').waitFor();
await shot(host, 'y0-koran.png', true);
await next(); // practice over
await host.locator(PEMULA ? '.scene h1' : '.crisis-title').waitFor();
if (await host.locator('.practice-tag').count()) errors.push('practice did not end');
if (!(await host.locator('.topbar-title').textContent()).includes('tahun 1')) errors.push('year 1 did not start');
await shot(host, 'y1-krisis.png');

await shot(pemerintah, 'y1-phone-krisis.png', true);
await shot(buruh, 'y1-phone-krisis-kecil.png', true);

await next(); // rapat
await host.locator('.chapter-rapat').waitFor();
// Looking through the cards sends no vote.
await pemerintah.locator('.card-name, .choice-name').first().waitFor();
await shot(pemerintah, 'y1-phone-rapat.png', true);
await shot(buruh, 'y1-phone-rapat-kecil.png', true);
if (PEMULA) {
  const count = await pemerintah.locator('.choice').count();
  if (count !== 3) errors.push(`Pemula menampilkan ${count} pilihan, bukan 3`);
  await pemerintah.locator('.choice-name').nth(1).click();
  await pemerintah.locator('.choice.open .weigh').waitFor();
  await shot(pemerintah, 'y1-phone-pratinjau.png', true);
  await buruh.locator('.choice-name').nth(2).click();
  await shot(buruh, 'y1-phone-pratinjau-kecil.png', true);
  await pemerintah.waitForTimeout(400);
  if (!(await voted('Pemerintah', 0).count())) errors.push('melihat pratinjau terhitung sebagai suara');
} else {
  const first = await cardOn(pemerintah);
  await pemerintah.getByRole('button', { name: 'Kartu lain' }).click();
  await pemerintah.getByText('Kartu 2 dari').waitFor();
  if (await cardOn(pemerintah) === first) errors.push('Kartu lain tidak mengganti kartu');
  await pemerintah.waitForTimeout(400);
  if (!(await voted('Pemerintah', 0).count())) errors.push('melihat kartu terhitung sebagai suara');
}
// "Kartu tim": the team's secrets and the country, over the task, which is still there afterwards.
{
  const onShow = () => (PEMULA ? pemerintah.locator('.choice.open .choice-name').textContent() : cardOn(pemerintah));
  const board = PEMULA ? '.plain-meters' : '.board';
  const card = await onShow();
  await pemerintah.getByRole('button', { name: /^Kartu tim/ }).click();
  const sheet = pemerintah.getByRole('dialog');
  await sheet.getByText('Jangan tunjukkan').waitFor();
  await sheet.locator(board).waitFor();
  await shot(pemerintah, 'y1-phone-kartu-tim.png');
  // The sheet scrolls inside itself, so its lower half needs its own picture.
  await sheet.locator(board).scrollIntoViewIfNeeded();
  await shot(pemerintah, 'y1-phone-kartu-tim-negara.png');
  await sheet.getByRole('button', { name: 'Tutup' }).click();
  await sheet.waitFor({ state: 'detached' });
  if (await onShow() !== card) errors.push('Kartu tim menghapus kartu yang sedang dilihat');
}
for (const p of Object.values(roleOf)) {
  // A double tap sends the choice once, and must not press "Tim kami selesai", which then stands there.
  if (!(await pickCard(p, PEMULA ? calmest(p) : undefined, button => button.dblclick()))) throw new Error('tidak ada kartu yang bisa dipilih');
  if (p === pemerintah && MODE === 'lanjutan') {
    // A card without its levers is only half a choice, so nothing has been sent yet.
    await p.locator('.stepper-head').waitFor();
    await shot(p, 'y1-phone-pilihan.png', true);
    if (!(await voted('Pemerintah', 0).count())) errors.push('pilihan setengah jadi terkirim');
  }
  await pickLevers(p, undefined, button => button.dblclick());
  await p.getByRole('heading', { name: 'Pilihanmu terkirim' }).waitFor();
}
await voted('Pemerintah', 1).waitFor();
if (await pemerintah.getByRole('button', { name: 'Batal, masih diskusi' }).count()) errors.push('ketukan ganda ikut menekan "Tim kami selesai"');
await shot(pemerintah, 'y1-phone-terkirim.png', true);
await shot(buruh, 'y1-phone-terkirim-kecil.png', true);
// Changing the choice: another card, sent again.
{
  const before = await sentCard(pemerintah);
  await pemerintah.getByRole('button', { name: PEMULA ? 'Ganti pilihan' : 'Ubah kebijakan' }).click();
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
const everyoneReady = async () => { for (const p of phonesList) await p.getByRole('button', { name: 'Tim kami selesai' }).click(); };
if (PEMULA) {
  // Year 1 has no Negosiasi. It is sealed and told here, then the class meets promises in year 2.
  await withoutNegosiasi('tahun 1');
  await shot(pemerintah, 'y1-phone-sahkan.png', true);
  for (const p of phonesList) await hold(p);
  await shot(host, 'y1-pengesahan.png');
  await next(); // pengungkapan, without the fifth team
  await host.locator('.reveal').waitFor();
  await next(); // koran
  await host.locator('.linimasa').waitFor();
  await next(); // krisis, tahun 2
  await shot(host, 'y2-krisis.png');
  await next(); // rapat
  await chooseCalmly();
  await everyoneReady();
}
const Y = `y${DEAL_YEAR}`;
await host.locator('.chapter-lobi').waitFor({ timeout: 5000 });
await shot(host, `${Y}-lobi-kosong.png`);
// Negosiasi: pick a team, look through the ready-made deals, offer one.
await shot(usaha, `${Y}-phone-lobi.png`, true);
await usaha.getByRole('button', { name: /^Serikat Buruh/ }).click();
await usaha.getByRole('heading', { name: 'Tawaran ke Serikat Buruh' }).waitFor();
// Lanjutan's first deal hangs on cards the teams may not hold; the second is about prices and wages.
if (MODE === 'lanjutan') {
  await usaha.getByRole('button', { name: 'Tawaran lain' }).click();
  await usaha.getByText('Tawaran 2 dari').waitFor();
}
await shot(usaha, `${Y}-phone-menawar.png`, true);
await usaha.getByRole('button', { name: 'Tawarkan ke Serikat Buruh' }).click();
await usaha.getByText('Menunggu jawaban').waitFor();
// The offer takes over the receiving team's screen; another team never hears of it.
await buruh.getByRole('heading', { name: PEMULA ? 'Tawaran Pengusaha' : 'Pengusaha mengajak barter' }).waitFor();
await shot(buruh, `${Y}-phone-tawaran.png`, true);
if (await pemerintah.getByText(/mengajak barter|^Tawaran Pengusaha/).count()) errors.push('tawaran bocor ke tim lain');
await buruh.getByRole('button', { name: /^Setuju/ }).click();
await host.locator('.pact-card').waitFor();
await usaha.getByText('Disepakati', { exact: true }).waitFor();
await shot(host, `${Y}-lobi.png`);
await shot(buruh, `${Y}-phone-negosiasi.png`, true);
await next(); // pengesahan
// The minute is for a class; the pictures below need more.
await host.keyboard.press('k');
await host.getByRole('dialog').getByRole('button', { name: 'Jeda' }).click();
await host.keyboard.press('k');
await host.getByRole('dialog').waitFor({ state: 'detached' });
// The Jubir seals the team's majority unless they change it here.
await pemerintah.getByRole('heading', { name: 'Sahkan keputusan tim?' }).waitFor();
await pemerintah.getByText('Suara terbanyak timmu, 1 dari 1 sudah memilih.').waitFor();
await shot(pemerintah, `${Y}-phone-sahkan.png`, true);
await shot(host, `${Y}-pengesahan-awal.png`);
/**
 * Changes this team's decision so that it breaks (or keeps) its promise, through the card when the
 * promise hangs on one, else through the lever tile that says so. False when no option does.
 */
const choosePromise = async (p, word) => {
  await p.getByRole('button', { name: PEMULA ? 'Ganti pilihan' : 'Ganti kebijakan' }).click();
  const says = new RegExp(`${word} janji ke`);
  if (PEMULA) {
    if (await pickCard(p, async (_, preview) => says.test(preview))) return true;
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
// An Oknum gets nothing for a promise, kept or broken, so its phone must say 0.
const worth = (p, points) => latest.get(p).team.agenda.name === 'Oknum' ? '0 poin' : points;
// One side keeps its word and the other breaks it, as far as the cards and the crisis allow.
await choosePromise(buruh, PEMULA ? 'Tepati' : 'Menepati');
const broken = await choosePromise(usaha, PEMULA ? 'Ingkar' : 'Mengingkari');
// In Pemula a promise is one of three choices, so it can always be kept or broken.
if (PEMULA && !broken) errors.push('tidak ada pilihan yang mengingkari janji');
await usaha.locator(PEMULA ? '.sealed-card .plain-effects' : '.promise-card').getByText(/janji/i).first().waitFor();
if (broken) {
  if (PEMULA) await usaha.locator('.sealed-card .plain-effect.buruk').getByText(`Ingkar janji ke Serikat Buruh: ${worth(usaha, '−1 poin')}`).waitFor();
  else await usaha.locator('.promise-card.broken').getByText('Awas, keputusan ini mengingkarinya').waitFor();
  await shot(usaha, `${Y}-phone-ingkar.png`, true);
} else console.log('Janji Pengusaha tidak bisa diingkari dengan pilihan tahun ini; peringatannya tidak diuji.');
await shot(buruh, `${Y}-phone-sahkan-kecil.png`, true);
const kept = await (PEMULA ? buruh.locator('.sealed-card .plain-effect.baik').getByText(`Tepati janji ke Pengusaha: ${worth(buruh, '+1 poin')}`) : buruh.locator('.promise-card:not(.broken)')).count() > 0;
if (PEMULA && !kept) errors.push('pilihan yang menepati janji tidak bisa dipilih');
for (const p of Object.values(roleOf)) await hold(p);
await shot(pemerintah, `${Y}-phone-sah.png`);
await shot(buruh, `${Y}-phone-sah-kecil.png`, true);
await shot(host, `${Y}-pengesahan.png`);
// offline team via console
await host.keyboard.press('k');
await host.getByRole('button', { name: 'Isi keputusan' }).click();
await shot(host, `${Y}-console.png`);
await host.getByRole('button', { name: /Sahkan untuk/ }).click();
await host.keyboard.press('Escape');
await host.locator('.reveal').waitFor();
// Nobody's phone runs ahead of the projector.
await usaha.getByRole('heading', { name: 'Lihat layar depan' }).waitFor();
if (await usaha.locator('.verdict, .meters, .outcome, .plain-meters').count()) errors.push('HP membuka hasil sebelum layar utama');
await shot(usaha, `${Y}-phone-hasil-tunggu.png`, true);
await host.waitForTimeout(6000);
await shot(host, `${Y}-pengungkapan-mid.png`);
// The verdict on the promise comes last: Pemula adds it to the team's own card, Lanjutan gives it its own.
const verdict = p => p.locator(PEMULA ? '.outcome .promise-results' : '.verdict');
await verdict(usaha).waitFor({ timeout: 90_000 });
// The sequence ends with the pills open for going back.
await host.waitForTimeout(3000);
await shot(host, `${Y}-pengungkapan.png`, true);
// The promise is judged as the seal screen said it would be.
if (await verdict(usaha).getByText(broken ? 'Janji ke Serikat Buruh diingkari' : 'Janji ke Serikat Buruh ditepati').count() !== 1) errors.push('nasib janji Pengusaha tidak sesuai');
if (await verdict(buruh).getByText(kept ? 'Janji ke Pengusaha ditepati' : 'Janji ke Pengusaha diingkari').count() !== 1) errors.push('nasib janji Serikat Buruh tidak sesuai');
await shot(usaha, `${Y}-phone-reveal.png`, true);
await shot(buruh, `${Y}-phone-reveal-kecil.png`, true);
const read = page => page.locator(PEMULA ? '.plain-meter' : '.meter').evaluateAll(all => all.map(m => m.getAttribute('aria-label')).join('; '));
// Pemula's phone tells the country in Hasil; in Linimasa only the main screen still does.
const told = PEMULA && await read(usaha);
await next(); // koran
await host.locator('.linimasa').waitFor();
// Phones show the same feed; a like and a reaction float up on the main screen.
{
  const p = usaha;
  await p.locator('.phone-feed').waitFor();
  await p.locator('.post-like').first().click();
  await host.locator('.reaction-count').waitFor({ timeout: 5000 });
  await shot(p, `${Y}-phone-linimasa.png`, true);
}
await shot(host, `${Y}-koran.png`, true);
// The main screen and the phones say the same about the year.
{
  // The phone adds up every push where the main screen names the main one, so in Pemula only the numbers and the state are compared.
  const said = text => PEMULA ? text.split('; ').map(m => m.split(', ').slice(0, 3).join(', ')).join('; ') : text;
  const [layar, hp] = [said(await read(host)), said(told || await read(usaha))];
  if (!layar || layar !== hp) errors.push(`angka negara berbeda: layar "${layar}", HP "${hp}"`);
}
// rest of the game
for (let i = 0; i < 40; i++) {
  if (await host.locator('.topbar-title', { hasText: 'Tebak agenda' }).count() || await host.locator('.results').count()) break;
  await next();
  if (PEMULA && await host.locator('.scene-row').count()) {
    // The later years are played too, or an idle class loses the country before their rules come up.
    const { year, aturanBaru } = latest.get(pemerintah);
    if (year === 3 && aturanBaru !== 'efekTertunda') errors.push('tahun 3 tidak memperkenalkan hasil tahun depan');
    await shot(pemerintah, `y${year}-phone-rapat.png`, true);
    await chooseCalmly();
  }
  await host.waitForTimeout(150);
}
// Until the debrief opens the missions, the projector never got one, nor a team's private number.
{
  const sent = hostViews.map(v => JSON.stringify(v));
  if (sent.length < 20 || secrets.size < 4) errors.push(`pemeriksaan rahasia hampir kosong: ${sent.length} tampilan, ${secrets.size} misi`);
  for (const [text, role] of secrets) if (sent.some(v => v.includes(JSON.stringify(text).slice(1, -1)))) errors.push(`misi ${role} terkirim ke layar utama: ${text}`);
  if (hostViews.some(v => v.teams.some(t => 'agenda' in t || 'resource' in t))) errors.push('kartu tim di layar utama memuat rahasia');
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
if (PEMULA) {
  const seen = await host.locator('.results').innerText();
  for (const [text, role] of secrets) if (seen.includes(text)) errors.push(`misi ${role} tampil di hasil akhir layar utama`);
  // The sum on a phone is the row on the projector; after a collapse without points there is no table.
  for (const [label, p] of Object.entries(roleOf)) {
    const row = host.locator('.points-table tbody tr', { hasText: label }).locator('.points-total');
    const own = (await p.locator('.score-total strong').innerText()).trim();
    const onHost = await row.count() ? (await row.innerText()).trim() : '0';
    if (own.replace('-', '−') !== onHost.replace('-', '−')) errors.push(`poin ${label}: HP ${own}, layar ${onHost}`);
  }
}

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
await host.getByRole('button', { name: PEMULA ? 'Buka misi berikutnya' : 'Buka agenda berikutnya' }).click();
await host.locator('.agenda-card.open').waitFor();
await host.getByRole('button', { name: PEMULA ? 'Buka misi berikutnya' : 'Buka agenda berikutnya' }).click();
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
