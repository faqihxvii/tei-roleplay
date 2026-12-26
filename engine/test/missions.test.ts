import assert from 'node:assert/strict';
import test from 'node:test';
import { agendasForRole, getAgenda } from '../src/content/agendas';
import { countCard, missionMoves, MISSIONS } from '../src/content/missions';
import { responseCardsFor, getCard } from '../src/content/policies';
import { CRISIS_CARDS } from '../src/content/crises';
import { createGame } from '../src/game';
import { ROLES, type AgendaId } from '../src/types';

const game = createGame({ seed: 1, mode: 'pemula' });
const ids = Object.keys(MISSIONS) as AgendaId[];

test('every agenda Pemula can deal has a mission in everyday words', () => {
  for (const role of ROLES) for (const { id } of agendasForRole(role, 'pemula')) assert.ok(MISSIONS[id], id);
});

test('a mission reads as reached exactly when its agenda counts', () => {
  for (const id of ids.filter(i => i !== 'oknum')) {
    for (let n = 0; n <= 10; n++) for (let harga = 0; harga <= 10; harga++) for (const flag of [false, true]) {
      const stats = { ...game.stats, harga, kerja: n, kepercayaan: n, modal: n, solidaritas: Math.min(5, n), kredibilitas: Math.min(5, n) };
      // The engine sets the flags at year end from the same board.
      const counters = { ...game.counters, infrastruktur: n, upahNaikTahun: n, lobiAman: n, hargaPernahBahaya: flag || harga >= 7, kerjaPernahRendah: flag || n <= 5 };
      const reached = MISSIONS[id]!.goals(stats, counters).every(g => !g.gap && !g.lost);
      assert.equal(reached, getAgenda(id).achieved({ ...game, stats, counters }), `${id} n=${n} harga=${harga}`);
    }
  }
});

test('a move says closer, further or still fine', () => {
  const goals = (modal: number) => MISSIONS.konglomerat!.goals({ ...game.stats, modal }, game.counters);
  assert.deepEqual(missionMoves(goals(5), goals(4)), [{ way: 'mundur', text: 'modalmu 5 jadi 4' }]);
  assert.equal(missionMoves(goals(5), goals(7))[0]!.way, 'maju');
  assert.equal(missionMoves(goals(10), goals(9))[0]!.way, 'aman');
  assert.deepEqual(missionMoves(goals(5), goals(5)), []);
});

test('a mission checked every year warns when this board would lose it for good', () => {
  const goals = (kerja: number, lost = false) => MISSIONS.kerjaAman!.goals({ ...game.stats, kerja }, { ...game.counters, kerjaPernahRendah: lost });
  assert.equal(goals(5)[0]!.text, 'Lapangan kerja 5, tahun ini harus 6');
  assert.deepEqual(missionMoves(goals(5), goals(4)), [{ way: 'gagal', text: 'lapangan kerja 5 jadi 4' }]);
  assert.deepEqual(missionMoves(goals(5), goals(5)), [{ way: 'gagal', text: 'lapangan kerja tetap 5' }]);
  assert.equal(missionMoves(goals(5), goals(6))[0]!.way, 'maju');
  assert.deepEqual(missionMoves(goals(5, true), goals(4, true)), []);
});

test('a card that builds counts one step for the mission, and back again', () => {
  const card = CRISIS_CARDS.flatMap(c => responseCardsFor(c.id, 'pemerintah')).map(getCard).find(c => c.tags.includes('infrastruktur'))!;
  const after = countCard(game.counters, card, 1);
  assert.equal(after.infrastruktur, 1);
  assert.deepEqual(countCard(after, card, -1), game.counters);
});
