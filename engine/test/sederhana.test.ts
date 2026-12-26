import assert from 'node:assert/strict';
import test from 'node:test';
import { Rng } from '../src/rng';
import { BUTUH, mainkanTahun, mulai, komputer, KOMPUTER_LICIN, nasibKoin, NYAWA_AWAL, pemenang, perTim, runtuh, TARGET_KOIN, type Permainan, type PerTim, type Pilihan } from '../src/sederhana/aturan';
import { DILEMA, DILEMA_IDS } from '../src/sederhana/krisis';
import { ROLES, type Role } from '../src/types';

const BANNED = /\b(whatsapp|instagram|tiktok|facebook|twitter|gojek|grab|shopee|tokopedia|indomie|pertamina|pln|bi|ojk)\b/i;
const untungOleh = (...roles: Role[]): PerTim<Pilihan> => perTim(r => (roles.includes(r) ? 'untung' : 'bantu'));

test('the places to profit are exactly enough for every team to win', () => {
  assert.equal(BUTUH.reduce((sum, k) => sum + ROLES.length - k, 0), ROLES.length * TARGET_KOIN);
  // One way to share them, played out: everyone wins and no life is lost.
  const jatah: Role[][] = [['pemerintah', 'bankSentral', 'pengusaha'], ['buruh', 'masyarakat'], ['pemerintah', 'bankSentral'], ['pengusaha', 'buruh'], ['masyarakat']];
  const p = jatah.reduce((g, roles) => mainkanTahun(g, untungOleh(...roles), {}), mulai(1, DILEMA_IDS));
  assert.deepEqual(pemenang(p), [...ROLES]);
  assert.equal(p.nyawa, NYAWA_AWAL);
});

test('too few helpers: nobody gets a coin and one life is gone; three times ends the game', () => {
  let p = mulai(1, DILEMA_IDS);
  for (const nyawa of [2, 1, 0]) {
    p = mainkanTahun(p, untungOleh(...ROLES), {});
    assert.equal(p.nyawa, nyawa);
    assert.deepEqual(p.koin, perTim(() => 0));
  }
  assert.ok(p.selesai && runtuh(p));
  assert.deepEqual(pemenang(p), []);
  assert.throws(() => mainkanTahun(p, untungOleh(), {}));
});

test('no choice is always right: whether profit pays depends on the others', () => {
  const base = mainkanTahun(mulai(1, DILEMA_IDS), untungOleh(), {});
  const cukup = mainkanTahun(base, untungOleh('buruh', 'pengusaha'), {});
  const kurang = mainkanTahun(base, untungOleh('buruh', 'pengusaha', 'masyarakat'), {});
  assert.equal(cukup.koin.buruh, 1);
  assert.equal(kurang.koin.buruh, 0);
  assert.equal(kurang.nyawa, NYAWA_AWAL - 1);
});

test('only a promise to help can be broken', () => {
  const p = mainkanTahun(mulai(1, DILEMA_IDS), untungOleh('buruh', 'pengusaha'), { buruh: 'bantu', pengusaha: 'untung', masyarakat: 'untung' });
  assert.deepEqual(p.riwayat[0]!.ingkar, ['buruh']);
});

test('computer teams keep their word, except the two sly ones now and then', () => {
  let janjiBantu = 0, ingkar = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const rng = new Rng(seed);
    let p: Permainan = mulai(seed, DILEMA_IDS);
    while (!p.selesai) {
      const { janji, pilihan } = komputer(p, rng);
      const h = mainkanTahun(p, pilihan, janji).riwayat.at(-1)!;
      assert.ok(h.ingkar.every(r => KOMPUTER_LICIN.includes(r)));
      janjiBantu += KOMPUTER_LICIN.filter(r => janji[r] === 'bantu' && p.koin[r] < TARGET_KOIN).length;
      ingkar += h.ingkar.length;
      p = mainkanTahun(p, pilihan, janji);
    }
  }
  assert.ok(ingkar / janjiBantu > 0.15 && ingkar / janjiBantu < 0.25, `${ingkar} of ${janjiBantu}`);
});

test('among computers a player who keeps promises wins more often than one who lies, and neither always wins', () => {
  const menang = (bohong: boolean) => {
    let n = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const rng = new Rng(seed);
      const aku = ROLES[seed % ROLES.length]!;
      let p: Permainan = mulai(seed, DILEMA_IDS);
      while (!p.selesai) {
        const k = komputer(p, rng);
        // Takes a coin whenever the others' promises make it look safe; the liar promises to help all the same.
        const aman = ROLES.filter(r => r !== aku && k.janji[r] === 'bantu').length >= BUTUH[p.tahun - 1]!;
        const ambil: Pilihan = aman && p.koin[aku] < TARGET_KOIN ? 'untung' : 'bantu';
        p = mainkanTahun(p, { ...k.pilihan, [aku]: ambil }, { ...k.janji, [aku]: bohong ? 'bantu' : ambil });
      }
      if (pemenang(p).includes(aku)) n++;
    }
    return n / 3000;
  };
  const jujur = menang(false), pembohong = menang(true);
  assert.ok(jujur > pembohong + 0.08, `honest ${jujur}, liar ${pembohong}`);
  assert.ok(jujur > 0.6 && jujur < 0.9, `honest ${jujur}`);
});

test('the end accounts for every coin the country offered', () => {
  let p = mulai(1, DILEMA_IDS);
  p = mainkanTahun(p, untungOleh('buruh'), {});
  assert.deepEqual(nasibKoin(p), { total: 10, diambil: 1, gagal: 0, sisa: 2, takSempat: 7 });
  for (let i = 0; i < 3; i++) p = mainkanTahun(p, untungOleh(...ROLES), {});
  assert.ok(runtuh(p));
  assert.deepEqual(nasibKoin(p), { total: 10, diambil: 1, gagal: 6, sisa: 2, takSempat: 1 });
});

test('every crisis is complete, short and free of real names', () => {
  assert.equal(new Set(DILEMA_IDS).size, DILEMA.length);
  assert.ok(DILEMA.length >= BUTUH.length * 2, 'a second game in the same class still has new crises');
  for (const d of DILEMA) {
    assert.doesNotMatch(JSON.stringify(d), BANNED, d.id);
    assert.ok(d.judul.length <= 24, d.judul);
    assert.ok(d.cerita.length <= 130, `${d.id}: ${d.cerita.length}`);
    for (const line of [d.teratasi, d.gagal]) assert.ok(line.length <= 75, `${line} (${line.length})`);
    for (const c of Object.values(d.cuitan)) assert.ok(c.isi.length <= 75, `${c.isi} (${c.isi.length})`);
    for (const role of ROLES) for (const label of Object.values(d.opsi[role])) assert.ok(label.length <= 28, `${label} (${label.length})`);
  }
  const labels = DILEMA.flatMap(d => ROLES.flatMap(r => Object.values(d.opsi[r])));
  assert.equal(new Set(labels).size, labels.length, 'no action appears twice');
});
