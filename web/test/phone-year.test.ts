import assert from 'node:assert/strict';
import test from 'node:test';
import { CRISIS_CARDS } from '../../engine/src/content/crises';
import { ROLES, type Decision, type Role } from '../../engine/src/types';
import { neutralDecision } from '../../room/src/room';
import type { CardView, DecisionContext, PactView } from '../../room/src/views';
import { answersOf, cardChoices, completeDecision, decisionRows, preview, promisesOn, sameDecision, unconfirmed } from '../src/phone/year/draft';
import { splitStory } from '../src/phone/year/story';
import { alreadyOnTable, partnersOf, rowStatus, tableOf } from '../src/phone/year/table';

// The phone's year loop, apart from its drawing: when a decision is whole enough to send, which
// choice breaks which promise, and what the negotiation table says from one team's side.

const card = (id: string, playable = true) => ({ id, name: `Kartu ${id}`, playable }) as CardView;
const context = (role: Role, over: Partial<DecisionContext> = {}) => ({
  role, mode: 'lanjutan', frozen: [], hand: [card('a'), card('b', false)], bunga: 3, canMogok: true, canBelanja: true,
  viralTargets: ROLES.filter(r => r !== 'masyarakat'), tally: {}, majority: neutralDecision(role), ...over,
}) as unknown as DecisionContext;
const pact = (over: Partial<PactView>): PactView => ({
  id: 'p', from: 'pengusaha', to: 'buruh', fromTerm: 'usahaTahanHarga', toTerm: 'buruhUpahModerat', fromText: 'x', toText: 'y', status: 'disepakati', result: null, ...over,
});

test('a decision is whole only when the card and every open question are answered', () => {
  const ctx = context('bankSentral');
  assert.equal(completeDecision(ctx, {}), null);
  assert.equal(completeDecision(ctx, { cardId: 'a' }), null);
  assert.equal(completeDecision(ctx, { cardId: 'a', bunga: 1 }), null);
  assert.deepEqual(completeDecision(ctx, { cardId: 'a', bunga: 1, tolakCetakUang: false }), { role: 'bankSentral', cardId: 'a', bunga: 1, tolakCetakUang: false });
  // Playing no card is an answer in Lanjutan; an unplayable or unknown card is not.
  assert.ok(completeDecision(ctx, { cardId: null, bunga: 0, tolakCetakUang: true }));
  for (const cardId of ['b', 'zzz']) assert.equal(completeDecision(ctx, { cardId, bunga: 0, tolakCetakUang: true }), null);
  // A blocked option does not count either.
  assert.equal(completeDecision(context('bankSentral', { bunga: 5 }), { cardId: 'a', bunga: 1, tolakCetakUang: false }), null);
});

test('a frozen lever is not asked and stays neutral, whatever an old answer said', () => {
  const ctx = context('pemerintah', { frozen: ['pajak'] });
  assert.deepEqual(completeDecision(ctx, { cardId: 'a', pajak: 1 }), { role: 'pemerintah', cardId: 'a', pajak: 0 });
});

test('Pemula is one card of three, and never none', () => {
  const ctx = context('buruh', { mode: 'pemula' });
  assert.deepEqual(cardChoices(ctx).map(c => c?.id), ['a', 'b']);
  assert.deepEqual(cardChoices(context('buruh')).map(c => c?.id ?? null), ['a', 'b', null]);
  assert.deepEqual(completeDecision(ctx, { cardId: 'a' }), { ...neutralDecision('buruh'), cardId: 'a' });
  assert.equal(completeDecision(ctx, { cardId: null }), null);
});

test('a proposal comes back from the server as the same answers', () => {
  for (const role of ROLES) {
    const decision: Decision = { ...neutralDecision(role), cardId: 'a' };
    assert.deepEqual(completeDecision(context(role), answersOf(decision)), decision, role);
    assert.ok(sameDecision(decision, { ...decision }));
    assert.ok(!sameDecision(decision, neutralDecision(role)));
  }
  assert.ok(!sameDecision(neutralDecision('buruh'), null));
});

test('going back to the choice the server already has leaves nothing to resend', () => {
  const a = { ...neutralDecision('buruh'), cardId: 'a' };
  const b = { ...a, cardId: 'b' };
  assert.deepEqual(unconfirmed(b, a), { decision: b, tries: 0 });
  assert.equal(unconfirmed(a, a), null);
  assert.deepEqual(unconfirmed(a, null), { decision: a, tries: 0 });
});

test('unanswered questions preview what the team has so far', () => {
  const ctx = context('pemerintah', { majority: { role: 'pemerintah', cardId: null, pajak: -1 } });
  assert.deepEqual(preview(ctx, { cardId: 'a' }), { role: 'pemerintah', cardId: 'a', pajak: -1 });
});

test('a line names the team\'s leading choice only when it is another one with votes', () => {
  const ctx = context('pemerintah', {
    majority: { role: 'pemerintah', cardId: 'a', pajak: 1 }, tally: { cardId: [{ value: 'a', count: 2 }], pajak: [{ value: 1, count: 2 }, { value: 0, count: 1 }] },
  });
  const rows = decisionRows(ctx, { role: 'pemerintah', cardId: 'a', pajak: 0 });
  assert.deepEqual(rows.map(r => [r.name, r.label, r.leading]), [['Kebijakan', 'Kartu a', null], ['Pajak', 'Tetap', { label: 'Naik', votes: 2 }]]);
  assert.equal(decisionRows(context('pemerintah'), { role: 'pemerintah', cardId: 'a', pajak: 0 })[0]!.leading, null);
});

test('a promise is pinned on the field that decides it, not on every choice', () => {
  const usaha = (hargaNaik: boolean): Decision => ({ role: 'pengusaha', cardId: null, hargaNaik });
  const price = (d: Decision) => promisesOn([pact({})], d, 'hargaNaik', [false, true]).map(p => p.holds);
  assert.deepEqual([price(usaha(false)), price(usaha(true))], [[true], [false]]);
  assert.deepEqual(promisesOn([pact({})], usaha(true), 'cardId', [null]), []);
});

test('the table lists offers to answer, agreed deals and own offers, and counts open ones', () => {
  const pacts = [
    pact({ id: 'kirim', status: 'diajukan' }), pact({ id: 'tolak', status: 'ditolak' }), pact({ id: 'sah' }),
    pact({ id: 'masuk', from: 'buruh', to: 'pengusaha', status: 'diajukan' }),
    pact({ id: 'batal', from: 'buruh', to: 'pengusaha', status: 'ditarik' }),
    pact({ id: 'kami-tolak', from: 'buruh', to: 'pengusaha', status: 'ditolak' }),
    pact({ id: 'orang', from: 'pemerintah', to: 'bankSentral' }),
  ];
  const table = tableOf(pacts, 'pengusaha', 3);
  assert.deepEqual(table.incoming.map(p => p.id), ['masuk']);
  assert.deepEqual(table.rows.map(p => p.id), ['sah', 'kirim', 'tolak']);
  // A withdrawn offer is news only until something newer happens at the table.
  assert.equal(table.withdrawn, null);
  assert.equal(tableOf([pact({ id: 'sah' }), ...pacts.slice(0, 2), pacts[4]!], 'pengusaha', 3).withdrawn!.id, 'batal');
  assert.deepEqual([table.agreed, table.live, table.full], [1, 3, true]);
  assert.equal(tableOf(pacts, 'pengusaha', 4).full, false);
  // The step can show before its lobby data; then nothing is ever "full".
  assert.equal(tableOf(pacts, 'pengusaha', undefined).full, false);
  assert.deepEqual(table.rows.map(p => rowStatus(p, 'pengusaha')), ['Disepakati', 'Menunggu jawaban', 'Ditolak Serikat Buruh']);
});

test('a deal on the table is not offered twice, from either side; a refused one may be', () => {
  assert.equal(alreadyOnTable([pact({ status: 'diajukan' })], 'usahaTahanHarga', 'buruhUpahModerat'), true);
  assert.equal(alreadyOnTable([pact({})], 'buruhUpahModerat', 'usahaTahanHarga'), true);
  assert.equal(alreadyOnTable([pact({ status: 'ditolak' })], 'usahaTahanHarga', 'buruhUpahModerat'), false);
});

test('a team without phones or with all its deals made cannot be offered anything', () => {
  const teams = ROLES.map(role => ({ role, offline: role === 'masyarakat' })) as Parameters<typeof partnersOf>[0]['teams'];
  const pacts = [pact({ from: 'pemerintah', to: 'buruh' })];
  const blocked = Object.fromEntries(partnersOf({ teams, pacts }, 'pengusaha', 1).map(p => [p.role, !!p.blocked]));
  assert.deepEqual(blocked, { pemerintah: true, bankSentral: false, buruh: true, masyarakat: true });
});

test('the crisis card shows whole sentences and loses none of the story', () => {
  for (const { id, narrative } of CRISIS_CARDS) {
    const { lead, rest } = splitStory(narrative);
    assert.equal([lead, rest].filter(Boolean).join(' '), narrative, id);
    assert.match(lead, /[.!?]"?$/, id);
    assert.ok(lead.length <= 170 || !/[.!?] [A-Z]/.test(lead), `${id}: ${lead.length}`);
  }
});
