import assert from 'node:assert/strict';
import test from 'node:test';
import { applyDeltas, createGame, resolveYear } from '../../engine/src/game';
import { responseCardId } from '../../engine/src/content/policies';
import { INDICATORS, ROLES, type Delta, type GameState, type Stats, type YearDecisions, type YearLog } from '../../engine/src/types';
import { neutralDecision } from '../src/room';
import { MAX_WHY_LINES, yearWhy } from '../src/why';

const STATS: Stats = { harga: 5, kerja: 5, kas: 5, kepercayaan: 6, keresahan: 4, modal: 5, solidaritas: 2, kredibilitas: 3, tabungan: 3 };
const id = (role: typeof ROLES[number], slot: 'A' | 'B' | 'C', crisis = 'c_cabai') => responseCardId(crisis, role, slot);

const neutral = () => Object.fromEntries(ROLES.map(role => [role, neutralDecision(role)])) as YearDecisions;

function year(deltas: Delta[], decisions = neutral()) {
  const statsAfter = { ...STATS };
  applyDeltas(statsAfter, deltas);
  return yearWhy({ deltas, statsAfter, decisions } as YearLog, STATS);
}

test('a line names the meters one choice moved, biggest first, and the team behind it', () => {
  const cause = `kartu:${id('pemerintah', 'A')}`;
  const { lines, notes } = year([{ stat: 'harga', amount: -2, cause }, { stat: 'keresahan', amount: -3, cause }, { stat: 'kas', amount: -2, cause }]);
  assert.deepEqual(lines, [
    { good: true, changes: [{ stat: 'keresahan', amount: -3 }, { stat: 'harga', amount: -2 }], cause: 'Pemerintah: subsidi cabai', roles: ['pemerintah'] },
    { good: false, changes: [{ stat: 'kas', amount: -2 }], cause: 'Pemerintah: subsidi cabai', roles: ['pemerintah'] },
  ]);
  assert.deepEqual(notes, { harga: 'Pemerintah', kas: 'Pemerintah', keresahan: 'Pemerintah' });
});

test('two teams share the line when neither did more than half, and one that did more takes it', () => {
  const a = `kartu:${id('bankSentral', 'A')}`;
  const b = `kartu:${id('pengusaha', 'A')}`;
  const shared = year([{ stat: 'harga', amount: -1, cause: a }, { stat: 'harga', amount: -1, cause: b }]).lines[0]!;
  assert.deepEqual([shared.cause, shared.roles], ['Bank Sentral dan Pengusaha', ['bankSentral', 'pengusaha']]);
  const single = year([{ stat: 'harga', amount: -1, cause: a }, { stat: 'harga', amount: -2, cause: b }, { stat: 'harga', amount: 1, cause: 'krisis:c_cabai' }]).lines[0]!;
  assert.equal(single.cause, 'Pengusaha: jual sambal murah');
});

test('a third team is not left out, and a level meter says who pulled against whom', () => {
  const by = (role: typeof ROLES[number]) => `kartu:${id(role, 'A')}`;
  const up = (...roles: typeof ROLES[number][]) => roles.map(role => ({ stat: 'kerja' as const, amount: 1, cause: by(role) }));
  assert.equal(year(up('bankSentral', 'pengusaha', 'buruh')).notes.kerja, 'Bank Sentral, Pengusaha, dan lainnya');
  const level = year([...up('masyarakat'), { stat: 'kerja', amount: -1, cause: by('buruh') }]);
  assert.deepEqual([level.lines, level.notes], [[], { kerja: 'Masyarakat menaikkan, Serikat Buruh menurunkan' }]);
});

test('the phone gets the whole sum behind a meter, and is told when the bar itself stopped it', () => {
  const by = (role: typeof ROLES[number]) => `kartu:${id(role, 'A')}`;
  assert.equal(year([{ stat: 'kerja', amount: 2, cause: by('masyarakat') }, { stat: 'kerja', amount: -1, cause: by('buruh') }]).sums.kerja, 'Masyarakat +2, Serikat Buruh −1');
  assert.equal(year([{ stat: 'keresahan', amount: 1, cause: by('buruh') }, { stat: 'keresahan', amount: 1, cause: 'sistem:hargaTinggi' }]).sums.keresahan, 'Serikat Buruh +1, harga tinggi +1');
  assert.equal(year([{ stat: 'keresahan', amount: -9, cause: by('buruh') }]).sums.keresahan, 'Serikat Buruh −9, batangnya mentok');
});

test('last year\'s choices, the crisis and the country\'s own rules are named in plain words', () => {
  const { lines } = year([
    { stat: 'kerja', amount: 1, cause: `jalur:kartu:${id('pemerintah', 'B')}` },
    { stat: 'kas', amount: -1, cause: 'krisis:c_minyak' },
    { stat: 'keresahan', amount: 1, cause: 'sistem:hargaTinggi' },
  ]);
  assert.deepEqual(lines.map(l => l.cause).sort(), ['Harga tinggi membuat warga resah', 'Hasil tahun lalu: bangun gudang dingin', 'Krisisnya belum selesai']);
});

test('a bribe that worked reads as Pengusaha\'s own choice, and one that failed as exposed', () => {
  const card = id('pengusaha', 'C', 'c_pupuk');
  const decisions = { ...neutral(), pengusaha: { role: 'pengusaha', cardId: card, hargaNaik: false } } as YearDecisions;
  assert.equal(year([{ stat: 'kas', amount: -2, cause: 'lobi:berhasil' }], decisions).lines[0]!.cause, 'Pengusaha: suap demi jatah pupuk');
  assert.equal(year([{ stat: 'kepercayaan', amount: -2, cause: 'lobi:terbongkar' }], decisions).lines[0]!.cause, 'Suap Pengusaha terbongkar');
});

test('danger is told first, three lines at most, and every meter keeps a note', () => {
  const role = (r: typeof ROLES[number]) => `kartu:${id(r, 'A')}`;
  const { lines, notes } = year([
    { stat: 'harga', amount: 1, cause: role('buruh') }, // 6: into danger with the smallest step
    { stat: 'kerja', amount: 3, cause: role('pemerintah') },
    { stat: 'kas', amount: 2, cause: role('bankSentral') },
    { stat: 'kepercayaan', amount: 1, cause: role('masyarakat') },
  ]);
  assert.equal(lines.length, MAX_WHY_LINES);
  assert.equal(lines[0]!.changes[0]!.stat, 'harga');
  assert.deepEqual(notes, { harga: 'Serikat Buruh', kerja: 'Pemerintah', kas: 'Bank Sentral', kepercayaan: 'Masyarakat' });
});

test('in whole games every moved meter is explained once, in the direction it moved', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let game: GameState = createGame({ seed, mode: 'pemula', crisisPack: seed % 2 ? '2026-10' : 'klasik' });
    while (!game.ended) {
      const before = { ...game.stats };
      const decisions = neutral();
      ROLES.forEach((role, i) => { decisions[role].cardId = game.hands[role][(seed + i * game.year) % 3]!; });
      game = resolveYear(game, decisions);
      const log = game.log.at(-1)!;
      const { lines, notes } = yearWhy(log, before);
      const moved = INDICATORS.filter(stat => log.statsAfter[stat] !== before[stat]);
      for (const stat of moved) assert.ok(notes[stat], `seed ${seed}, year ${log.year}, ${stat}`);
      // A level meter speaks only when it was pushed both ways.
      for (const stat of INDICATORS) if (!moved.includes(stat) && notes[stat]) assert.match(notes[stat], / menaikkan(, | lalu ).+menurunkan$|menaikkan lalu menurunkan$/);
      const told = lines.flatMap(l => l.changes.map(c => c.stat));
      assert.ok(told.length === new Set(told).size && told.every(stat => moved.includes(stat)), `seed ${seed}, year ${log.year}`);
      for (const { cause, changes } of lines) {
        assert.doesNotMatch(cause, /undefined|:\s*$|kartu:|sistem:|jalur:/);
        for (const c of changes) assert.equal(c.amount, log.statsAfter[c.stat] - before[c.stat]);
      }
    }
  }
});
