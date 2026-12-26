import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getCard } from '../../engine/src/content/policies';
import { cardEffects, createGame, INITIAL_STATS, resolveYear } from '../../engine/src/game';
import { SCORE } from '../../engine/src/scoring';
import { ROLES, type Decision, type Indicator, type Role, type YearDecisions } from '../../engine/src/types';
import { neutralDecision } from '../../room/src/room';
import { comingEffects, type PactView, type PlayerView, type ResultsView } from '../../room/src/views';
import { GoalPoints } from '../src/phone/GoalBar';
import { MissionRows } from '../src/phone/Mission';
import { scoreLines } from '../src/phone/Results';
import { overruled } from '../src/phone/year/Outcome';
import { ReadyDock } from '../src/phone/year/Ready';
import { Effects } from '../src/plain/Effects';
import { alarms, ruins } from '../src/plain/words';
import { clashWith, promisedCard, promisePoints } from '../src/promises';

// Mode Pemula on the phone: what it warns about, what it calls certain, and who gets points.

const text = (el: ReactElement) => renderToStaticMarkup(el).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const calm = { ...INITIAL_STATS, harga: 4, kerja: 6, kas: 6, kepercayaan: 6, keresahan: 3 };

test('every meter in danger is on the problem card, with a warning when it is close to its end', () => {
  assert.deepEqual(alarms(calm), { stats: [], warn: {} });
  assert.deepEqual(alarms({ ...calm, kerja: 4, kas: 2 }), { stats: ['kerja', 'kas', 'keresahan'], warn: { kas: 'Kas hampir habis.', keresahan: 'Akhir tahun naik 1 karena pengangguran.' } });
  // Prices and unemployment push Keresahan up by themselves, so 6 is already close.
  const pushed = alarms({ ...calm, harga: 6, kerja: 4, keresahan: 6 });
  assert.ok(pushed.stats.includes('keresahan'));
  assert.equal(pushed.warn.keresahan, 'Akhir tahun naik 2 karena harga tinggi dan pengangguran.');
  assert.equal(alarms({ ...calm, keresahan: 8 }).warn.keresahan, 'Keresahan hampir mentok.');
  assert.equal(alarms({ ...calm, harga: 6, keresahan: 8 }).warn.keresahan, 'Hampir mentok! Akhir tahun naik 1 karena harga tinggi.');
  assert.equal(alarms({ ...calm, harga: 6 }, [{ stat: 'harga', amount: -1 }]).warn.keresahan, undefined);
  assert.equal(alarms({ ...calm, harga: 6, keresahan: 5 }).warn.keresahan, 'Akhir tahun naik 1 karena harga tinggi.');
});

const none = { krisis: [], tahunLalu: [] };

test('the warning agrees with the engine: a choice alone ends the country exactly when the phone says it may', () => {
  const only = (role?: Role, cardId?: string) => Object.fromEntries(ROLES.map(r => [r, { ...neutralDecision(r), cardId: r === role ? cardId! : null } as Decision])) as YearDecisions;
  const isBribe = (id: string) => getCard(id).tags.includes('lobi');
  let warned = 0;
  for (const crisisPack of ['2026-10', 'klasik']) for (let seed = 1; seed <= 150; seed++) {
    let game = createGame({ seed, mode: 'pemula', crisisPack });
    while (!game.ended) {
      const nanti = comingEffects(game);
      const picks = only();
      ROLES.forEach((role, i) => {
        const open = game.hands[role].filter(id => !isBribe(id));
        picks[role].cardId = open[(seed * 7 + i * 3 + game.year) % open.length]!;
        for (const id of open) {
          const changes = Object.entries(cardEffects(game, getCard(id)).now).map(([stat, amount]) => ({ stat: stat as Indicator, amount: amount! }));
          const fell = resolveYear(game, only(role, id)).collapses.length > 0;
          assert.equal(ruins(game.stats, changes, nanti).length > 0, fell, `${crisisPack}, seed ${seed}, year ${game.year}, ${id}`);
          warned += Number(fell);
        }
      });
      game = resolveYear(game, picks);
    }
  }
  assert.ok(warned > 50);
});

test('a choice warns of ruin with the rule of the crisis, last year\'s results and the unrest that comes by itself', () => {
  assert.deepEqual(ruins({ ...calm, kas: 2 }, [{ stat: 'kas', amount: -1 }], none), []);
  assert.deepEqual(ruins({ ...calm, kas: 2 }, [{ stat: 'kas', amount: -1 }], { ...none, krisis: [{ stat: 'kas', amount: -1 }] }), ['kas']);
  assert.deepEqual(ruins({ ...calm, kas: 1 }, [{ stat: 'kas', amount: -1 }], { ...none, tahunLalu: [{ stat: 'kas', amount: 1 }] }), []);
  // Added up before the scale stops it, as the engine does: 1 − 4 + 1 is still empty.
  assert.deepEqual(ruins({ ...calm, kas: 1 }, [{ stat: 'kas', amount: -4 }], { ...none, tahunLalu: [{ stat: 'kas', amount: 1 }] }), ['kas']);
  assert.deepEqual(ruins({ ...calm, harga: 5, keresahan: 9 }, [{ stat: 'harga', amount: 1 }], none), ['keresahan']);
});

test('a bribe reads as two outcomes, and its mission line says when', () => {
  const gamble = { berhasil: [{ stat: 'modal', amount: 2 }, { stat: 'kas', amount: -2 }], ketahuan: [{ stat: 'modal', amount: -3 }] } as never;
  assert.equal(text(createElement(Effects, { now: [{ stat: 'modal', amount: -1 }], gamble, role: 'pengusaha' })),
    '|Belum pasti: |Kalau berhasil: modalmu naik 2, kas turun 2|Buruk: |Kalau ketahuan: modalmu turun 3|');
  assert.match(text(createElement(MissionRows, { moves: [{ way: 'maju', text: 'suap berhasil 0 jadi 1', kalau: 'berhasil' }] })), /Kalau berhasil, misimu maju/);
  assert.match(text(createElement(MissionRows, { moves: [{ way: 'mundur', text: 'lapangan kerja 6 jadi 5' }, { way: 'maju', text: 'harga 8 jadi 7' }] })), /Misimu tetap belum tercapai: lapangan kerja 6 jadi 5, harga 8 jadi 7/);
});

test('a push that the year undid is said in few words', () => {
  const push = [{ stat: 'kas', amount: 2 }, { stat: 'harga', amount: -1 }] as const;
  assert.deepEqual(overruled(push, { before: calm, after: calm }), 'Akhirnya harga dan kas tetap, lihat bawah.');
  assert.deepEqual(overruled(push, { before: calm, after: { ...calm, kas: 5, harga: 3 } }), 'Akhirnya kas turun 1, lihat bawah.');
  assert.deepEqual(overruled(push, { before: calm, after: { ...calm, kas: 7, harga: 3 } }), null);
});

const team = (role: string, over: object) => ({ role, achieved: false, score: 0, pactsKept: 0, pactsBroken: 0, ...over }) as ResultsView['teams'][number];

test('the phone adds up the same points as the projector, also for an Oknum', () => {
  const oknum = { role: 'buruh', identified: false, votes: 0 } as const;
  const sum = (t: ResultsView['teams'][number], over: object) => scoreLines(t, { ending: 'bertahan', oknum: null, collapses: [], ...over } as unknown as ResultsView, SCORE).reduce((n, [, v]) => n + v, 0);
  const row = { achieved: true, pactsKept: 1, pactsBroken: 2 };
  assert.equal(sum(team('buruh', row), {}), SCORE.agenda + SCORE.bonus.bertahan + SCORE.pactKept + 2 * SCORE.pactBroken);
  assert.equal(sum(team('buruh', row), { oknum }), SCORE.agenda);
  assert.equal(scoreLines(team('buruh', row), { ending: 'bertahan', oknum } as unknown as ResultsView, SCORE).length, 1);
});

const phone = (over: object) => ({
  options: { mode: 'pemula', oknum: false }, step: 'koran', points: SCORE, index: 2, ending: 'kolaps', me: { role: 'buruh', isSpokesperson: true }, reveal: null, teams: [{ role: 'buruh', ready: false }], pacts: [],
  team: { role: 'buruh', agenda: { name: 'Barisan Solid', achieved: false, mission: null }, promises: { kept: 0, broken: 0 }, resource: null }, ...over,
}) as unknown as PlayerView;

test('after a fall the goal bar speaks for its own team when an Oknum may be scoring', () => {
  const bar = (over: object) => text(createElement(GoalPoints, { view: phone(over), now: () => 0 }));
  assert.match(bar({}), /Semua tim 0 poin/);
  assert.match(bar({ options: { mode: 'pemula', oknum: true } }), /Timmu 0 poin/);
  const mine = phone({}).team!;
  assert.match(bar({ team: { ...mine, agenda: { ...mine.agenda, name: 'Oknum' } } }), new RegExp(`Misimu: \\+${SCORE.agenda} poin`));
  assert.deepEqual([promisePoints(phone({}), false), promisePoints(phone({ team: { ...mine, agenda: { ...mine.agenda, name: 'Oknum' } } }), false)], ['−1 poin', '0 poin']);
});

test('a mission that this year would lose for good is not counted as points', () => {
  const mine = phone({}).team!;
  const goal = { name: 'lapangan kerja', value: 5, target: null, text: '', gap: 1, lost: false, everyYear: true };
  const bar = text(createElement(GoalPoints, { view: phone({ index: 6, ending: 'bertahan', team: { ...mine, agenda: { ...mine.agenda, achieved: true, mission: { plain: '', goals: [goal], before: null } } } }), now: () => 0 }));
  assert.match(bar, /Misi belum\|aman: \+4/);
});

test('"Tim kami selesai" is loud only once everyone has chosen and nothing comes first', () => {
  const loud = (decision: object, unsettled = false) => renderToStaticMarkup(createElement(ReadyDock, { view: phone({ decision }), send: () => {}, unsettled })).includes('btn primary');
  assert.equal(loud({ mode: 'pemula', proposers: 2, members: 2 }), true);
  assert.equal(loud({ mode: 'pemula', proposers: 1, members: 2 }), false);
  assert.equal(loud({ mode: 'pemula', proposers: 2, members: 2 }, true), false);
  assert.equal(loud({ mode: 'lanjutan', proposers: 1, members: 2 }), true);
});

test('a promise that differs from the choice offers the promised one, unless two promises clash', () => {
  const pact = (id: string, fromTerm: string) => ({ id, from: 'pengusaha', to: 'buruh', fromTerm, toTerm: 'pilihBrhA', status: 'disepakati' }) as unknown as PactView;
  const lobby = { choices: { pilihUshA: { cardId: 'rsp_berasUshA' }, pilihUshB: { cardId: 'rsp_berasUshB' } } } as unknown as PlayerView['lobby'];
  const pick = (cardId: string | null) => ({ ...neutralDecision('pengusaha'), cardId }) as Parameters<typeof promisedCard>[1];
  assert.equal(promisedCard({ pacts: [pact('1', 'pilihUshA')], lobby }, pick('rsp_berasUshB')), 'rsp_berasUshA');
  assert.equal(promisedCard({ pacts: [pact('1', 'pilihUshA')], lobby }, pick('rsp_berasUshA')), null);
  assert.equal(promisedCard({ pacts: [pact('1', 'pilihUshA')], lobby }, pick(null)), 'rsp_berasUshA');
  assert.equal(promisedCard({ pacts: [pact('1', 'pilihUshA'), pact('2', 'pilihUshB')], lobby }, pick('rsp_berasUshA')), null);
  assert.equal(clashWith([pact('1', 'pilihUshA')], 'pengusaha', 'pilihUshA'), null);
  assert.equal(clashWith([pact('1', 'pilihUshA')], 'pengusaha', 'pilihUshB'), 'buruh');
  assert.equal(clashWith([pact('1', 'pilihUshA')], 'masyarakat', 'pilihMsyA'), null);
});
