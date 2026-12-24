import assert from 'node:assert/strict';
import test from 'node:test';
import { responseCardId } from '../../engine/src/content/policies';
import { CRISIS_CARDS } from '../../engine/src/content/crises';
import { ROLES, type Decision } from '../../engine/src/types';
import { neutralDecision } from '../../room/src/room';
import type { DecisionContext, PactView, PlayerView } from '../../room/src/views';
import { leverQuestions, leverSummary, leverValue, withLever } from '../src/levers';
import { ownPromises } from '../src/promises';
import { revealProgress } from '../src/reveal';
import { changesBetween, changeWord, isGood, phaseOf, stepTitle } from '../src/text';

// What the phone works out for itself: promises, the levers' questions, and how much of Hasil to show.

const pact = (over: Partial<PactView>): PactView => ({
  id: 'p', year: 1, from: 'pengusaha', to: 'buruh', fromTerm: 'usahaTahanHarga', toTerm: 'buruhUpahModerat',
  fromText: 'Pengusaha menahan harga', toText: 'Serikat Buruh tidak menuntut upah tinggi', status: 'disepakati', result: null, ...over,
}) as PactView;

test('a team is warned when its own decision breaks its own side of an agreed deal', () => {
  const usaha = (hargaNaik: boolean): Decision => ({ role: 'pengusaha', cardId: null, hargaNaik });
  const [kept] = ownPromises([pact({})], usaha(false));
  assert.deepEqual([kept!.holds, kept!.partner, kept!.give, kept!.get], [true, 'buruh', 'Pengusaha menahan harga', 'Serikat Buruh tidak menuntut upah tinggi']);
  assert.equal(ownPromises([pact({})], usaha(true))[0]!.holds, false);
  // The same deal from the other side.
  const buruh = ownPromises([pact({})], { role: 'buruh', cardId: null, upah: 2, mogok: false })[0]!;
  assert.deepEqual([buruh.holds, buruh.partner, buruh.give], [false, 'pengusaha', 'Serikat Buruh tidak menuntut upah tinggi']);
  // Offers that were not agreed, and other teams' deals, bind nobody here.
  assert.deepEqual(ownPromises([pact({ status: 'diajukan' }), pact({ from: 'pemerintah', to: 'bankSentral' })], usaha(true)), []);
});

test('Pemula promises name a response, and hold only for that response', () => {
  const crisis = CRISIS_CARDS[0]!.id;
  const deal = pact({ fromTerm: 'pilihUshA' });
  const promise = ownPromises([deal], { role: 'pengusaha', cardId: responseCardId(crisis, 'pengusaha', 'A'), hargaNaik: false })[0]!;
  assert.equal(promise.holds, true);
  assert.equal(ownPromises([deal], { role: 'pengusaha', cardId: responseCardId(crisis, 'pengusaha', 'B'), hargaNaik: false })[0]!.holds, false);
});

const context = (over: Partial<DecisionContext>) => ({ role: 'pengusaha', mode: 'lanjutan', frozen: [], hand: [], bunga: 3, canMogok: true, canBelanja: true, viralTargets: [], tally: {}, ...over }) as unknown as DecisionContext;

test('every lever question covers the neutral decision and sets exactly its own field', () => {
  for (const role of ROLES) {
    const neutral = neutralDecision(role);
    const ctx = context({ role, viralTargets: ROLES.filter(r => r !== 'masyarakat') });
    const questions = leverQuestions(ctx);
    const fields = Object.keys(neutral).filter(k => k !== 'role' && k !== 'cardId');
    assert.deepEqual(questions.map(q => q.field).sort(), fields.sort(), role);
    for (const q of questions) {
      assert.ok(q.options.some(o => o.value === leverValue(neutral, q.field)), `${role} ${q.field}`);
      for (const o of q.options) assert.deepEqual(withLever(neutral, q.field, o.value), { ...neutral, [q.field]: o.value });
    }
    assert.ok(leverSummary(ctx, neutral).every(s => s.label), role);
  }
  assert.deepEqual(leverQuestions(context({ mode: 'pemula' })), []);
});

test('a frozen lever is marked and a blocked option says why', () => {
  assert.equal(leverQuestions(context({ frozen: ['harga'] }))[0]!.frozen, true);
  const strike = leverQuestions(context({ role: 'buruh', canMogok: false })).find(q => q.field === 'mogok')!;
  assert.match(strike.options.find(o => o.value === true)!.blocked!, /Solidaritas/);
  assert.ok(leverQuestions(context({ role: 'bankSentral', bunga: 5 }))[0]!.options.find(o => o.value === 1)!.blocked);
});

test('the phone opens Hasil in the projector\'s order: teams, causes, then deals', () => {
  const stats = { harga: 4, kerja: 5, kas: 5, kepercayaan: 5, keresahan: 3 };
  const after = { ...stats, harga: 6 };
  const reveal = {
    teams: ROLES.map(role => ({ role })), groups: [{}, {}], statsBefore: stats, statsAfter: after,
    pacts: [pact({ id: 'lain', from: 'pemerintah', to: 'bankSentral' }), pact({ id: 'kita' })],
  } as unknown as NonNullable<PlayerView['reveal']>;
  const at = (shown: number) => revealProgress(reveal, 'pengusaha', shown);
  const own = ROLES.indexOf('pengusaha');
  assert.equal(at(own).mine, null);
  assert.equal(at(own + 1).mine!.role, 'pengusaha');
  assert.equal(at(6).board, null);
  assert.deepEqual(at(7).board, { before: stats, after });
  assert.deepEqual(at(8).pacts, []); // the first deal is another pair's
  assert.deepEqual(at(9).pacts.map(p => p.id), ['kita']);
  assert.deepEqual(revealProgress(null, 'pengusaha', Infinity), { mine: null, board: null, pacts: [] });
});

test('changes read as words, and good or bad follows the indicator', () => {
  assert.deepEqual([changeWord(1), changeWord(-2), changeWord(0)], ['naik 1', 'turun 2', 'tetap']);
  assert.equal(isGood('harga', 1), false);
  assert.equal(isGood('kas', 1), true);
  const zero = { harga: 1, kerja: 1, kas: 1, kepercayaan: 1, keresahan: 1 };
  assert.deepEqual(changesBetween(zero, { ...zero, kas: 3 }), { harga: 0, kerja: 0, kas: 2, kepercayaan: 0, keresahan: 0 });
});

test('every step has its field and its title', () => {
  assert.equal(phaseOf({ phase: 'tahun', step: 'rapat' }), 'rapat');
  assert.equal(phaseOf({ phase: 'tahun', step: 'koran' }), 'hasil');
  assert.equal(phaseOf({ phase: 'briefing', step: null }), 'kanvas');
  assert.equal(stepTitle({ step: 'rapat', year: 2, practice: false }), 'Rapat tim, tahun 2');
  assert.equal(stepTitle({ step: 'pengungkapan', year: 0, practice: true }), 'Hasil, latihan');
});
