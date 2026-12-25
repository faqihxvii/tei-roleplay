import assert from 'node:assert/strict';
import test from 'node:test';
import { getAgenda } from '../../engine/src/content/agendas';
import { createGame, INITIAL_STATS } from '../../engine/src/game';
import { emptyTally } from '../../engine/src/pacts';
import { getEnding, SCORE, scoreGame } from '../../engine/src/scoring';
import type { ResultsView } from '../../room/src/views';
import { briefingLines, countryLine, plainCause, promisedChoice, winnerLine } from '../src/hostText';
import { scoreParts } from '../src/score';

// Mode Pemula's sentences on the main screen, and the points it takes apart for the class.

type Team = ResultsView['teams'][number];
const team = (role: Team['role'], score: number) => ({ role, score }) as Team;

test('misi, negara and janji add up to the engine\'s score, for any ending and for an Oknum', () => {
  const pacts = emptyTally();
  pacts.pengusaha = { kept: 1, broken: 3 };
  pacts.buruh = { kept: 2, broken: 0 };
  for (const [collapses, index] of [[[], 9], [[], 5], [[], 1], [['anarki'], 1]] as const) {
    for (const oknum of [null, 'buruh'] as const) {
      const state = createGame({ seed: 3 });
      state.ended = true;
      state.collapses = [...collapses];
      state.stats = { ...INITIAL_STATS, kerja: index, kepercayaan: index, harga: 10 - index, keresahan: 10 - index };
      if (oknum) state.agendas = { ...state.agendas, [oknum]: 'oknum' };
      const ending = getEnding(state);
      for (const r of scoreGame(state, { pacts })) {
        const row = { ...r, reason: getAgenda(r.agenda).id, pactsKept: pacts[r.role].kept, pactsBroken: pacts[r.role].broken } as unknown as Team;
        const parts = scoreParts(row, { ending, oknum: oknum && ({ role: oknum } as ResultsView['oknum']) }, SCORE);
        assert.equal(parts.misi + parts.negara + parts.janji, r.score, `${r.role}, ${ending}, oknum ${oknum}`);
      }
    }
  }
});

test('the country line says how the country is doing before anything else', () => {
  const stats = { ...INITIAL_STATS, bunga: 3 };
  assert.equal(countryLine({ year: 1, ending: 'bertahan', stats, collapses: [] }), 'Tahun 1: negara bertahan.');
  assert.equal(countryLine({ year: 2, ending: 'bertahan', stats: { ...stats, kas: 2 }, collapses: [] }), 'Tahun 2: negara bertahan, tapi kas hampir habis.');
  assert.equal(countryLine({ year: 4, ending: 'kolaps', stats, collapses: ['bangkrut', 'anarki'] }), 'Tahun 4: negara runtuh. Kas negara habis dan warga terlalu resah.');
  assert.match(countryLine({ year: 0, ending: 'bertahan', stats, collapses: [] }), /^Latihan: /);
});

test('causes, promises and winners read as plain sentences', () => {
  const group = (cause: string, label: string) => ({ cause, label }) as Parameters<typeof plainCause>[0];
  assert.equal(plainCause(group('kartu', 'Pemerintah: Bangun gudang dingin')), 'Pemerintah: bangun gudang dingin');
  assert.equal(plainCause(group('lobi:berhasil', 'Lobi Pengusaha lolos')), 'Suap Pengusaha berhasil');
  assert.equal(plainCause(group('lobi:terbongkar', 'Lobi Pengusaha terbongkar')), 'Suap Pengusaha terbongkar');
  assert.equal(plainCause(group('lobi:terbongkarSusulan', 'Lobi tahun lalu terbongkar investigasi warga')), 'Suap Pengusaha tahun lalu terbongkar');
  assert.equal(plainCause(group('tunda', 'Efek tertunda: Pemerintah: Bangun gudang dingin')), 'Hasil tahun lalu: bangun gudang dingin');
  assert.equal(promisedChoice('Pemerintah memilih "Subsidi cabai"'), 'Subsidi cabai');
  assert.equal(winnerLine([team('buruh', 0), team('pengusaha', 0)], true), 'Tidak ada yang menang.');
  assert.equal(winnerLine([team('buruh', 4), team('pengusaha', 0)], true), 'Serikat Buruh menang dengan 4 poin.');
  assert.equal(winnerLine([team('buruh', 5), team('pengusaha', 3)]), 'Serikat Buruh menang dengan 5 poin.');
  assert.equal(winnerLine([team('buruh', 5), team('pengusaha', 5), team('pemerintah', 0)]), 'Seri! Serikat Buruh dan Pengusaha menang dengan 5 poin.');
});

test('the briefing keeps to three short lines', () => {
  const lines = briefingLines(SCORE);
  assert.ok(lines.length <= 3 && lines.every(line => line.split(' ').length <= 10), lines.join(' | '));
});
