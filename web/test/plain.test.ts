import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ROLES } from '../../engine/src/types';
import { OWN_RESOURCE } from '../../room/src/labels';
import type { PlayerView } from '../../room/src/views';
import { Effects } from '../src/plain/Effects';
import { PlainMeter, PlainMeters } from '../src/plain/PlainMeter';
import { goodAndBad, levelWord, meterText, phrase, previewStats, PRIVATE_NAME } from '../src/plain/words';
import { shownNow } from '../src/reveal';
import { INDICATOR_ORDER, STATUS_WORD, statusOf } from '../src/text';

// Mode Pemula's words: a consequence must read the same way everywhere, and agree with the board.

test('changes read as one short phrase, grouped by verb', () => {
  assert.equal(phrase([{ stat: 'harga', amount: -1 }, { stat: 'keresahan', amount: -1 }, { stat: 'kepercayaan', amount: 1 }]), 'Harga dan keresahan turun 1, kepercayaan naik 1');
  assert.equal(phrase([{ stat: 'harga', amount: 1 }, { stat: 'kas', amount: 1 }, { stat: 'kerja', amount: 1 }]), 'Harga, kas, dan lapangan kerja naik 1');
  assert.equal(phrase([{ stat: 'kas', amount: -2 }, { stat: 'kerja', amount: 5 }]), 'Kas turun 2, lapangan kerja naik 5');
  assert.equal(phrase([{ stat: 'harga', amount: -3 }, { stat: 'kas', amount: -3 }]), 'Harga dan kas turun 3');
  assert.equal(phrase([{ stat: 'kas', amount: 0 }]), '');
});

test('good and bad stand apart, and private numbers are named from the reader\'s side', () => {
  const changes = [{ stat: 'harga', amount: 1 }, { stat: 'modal', amount: 2 }, { stat: 'keresahan', amount: -1 }] as const;
  assert.deepEqual(goodAndBad(changes, 'pengusaha'), { good: 'Modalmu naik 2, keresahan turun 1', bad: 'Harga naik 1' });
  assert.equal(goodAndBad(changes, 'buruh').good, 'Keresahan turun 1');
  for (const role of ROLES) {
    const own = OWN_RESOURCE[role];
    if (own) assert.equal(PRIVATE_NAME[own as keyof typeof PRIVATE_NAME].owner, role);
  }
});

test('the level words are the board\'s own; only the collapse end is worded differently', () => {
  for (const stat of INDICATOR_ORDER) {
    for (let v = 0; v <= 10; v++) {
      const { level } = statusOf(stat, v);
      if (level !== 'kolaps') assert.equal(levelWord(stat, v), STATUS_WORD[level], `${stat} ${v}`);
    }
  }
  assert.deepEqual([levelWord('kas', 0), levelWord('harga', 10), levelWord('kerja', 0)], ['Habis', 'Mentok', 'Bahaya']);
});

test('a meter says what happened, and a preview which way it would go', () => {
  assert.equal(meterText('harga', 4, 4), 'Tetap, aman');
  assert.equal(meterText('harga', 4, 5), 'Naik 1, waspada');
  assert.equal(meterText('harga', 6, 4, true), 'membaik jadi 4');
  assert.equal(meterText('kas', 5, 2, true), 'memburuk jadi 2, bahaya');
  assert.equal(meterText('kerja', 2, 3, true), 'membaik jadi 3, masih bahaya');
  assert.equal(meterText('kas', 1, 0, true), 'memburuk jadi 0, habis');
  assert.equal(meterText('harga', 0, 0, true), 'tetap');
});

test('a preview stays on the scale and leaves everything else alone', () => {
  const stats = { harga: 1, kerja: 9, kas: 5, kepercayaan: 5, keresahan: 3, bunga: 3 };
  assert.deepEqual(previewStats(stats, [{ stat: 'harga', amount: -2 }, { stat: 'kerja', amount: 4 }, { stat: 'modal', amount: 3 }]), { ...stats, harga: 0, kerja: 10 });
});

test('a meter draws its old position only when it moved, and speaks its words', () => {
  const moved = renderToStaticMarkup(createElement(PlainMeter, { stat: 'kas', value: 2, from: 4, note: 'krisis' }));
  assert.match(moved, /aria-label="Kas negara 2 dari 10, turun 2, bahaya, karena krisis"/);
  assert.match(moved, /plain-meter-was/);
  assert.match(moved, /--meter-danger:27\.27/); // kas 0–2: three of eleven cells
  const still = renderToStaticMarkup(createElement(PlainMeter, { stat: 'kerja', value: 6 }));
  assert.doesNotMatch(still, /plain-meter-was/);
  assert.match(still, /no-end/);
  const five = renderToStaticMarkup(createElement(PlainMeters, { stats: { harga: 4, kerja: 6, kas: 5, kepercayaan: 5, keresahan: 3 }, legend: true }));
  assert.equal(five.match(/role="meter"/g)!.length, 5);
});

test('the effects list says good or bad in words too, and never comes out empty', () => {
  const html = (props: Parameters<typeof Effects>[0]) => renderToStaticMarkup(createElement(Effects, props)).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  assert.equal(html({ now: [{ stat: 'harga', amount: -1 }, { stat: 'kas', amount: -2 }], later: [{ stat: 'kerja', amount: 1 }] }), '|Baik: |Harga turun 1|Buruk: |Kas turun 2|Nanti: |Tahun depan: lapangan kerja naik 1|');
  assert.match(html({ now: [], later: [{ stat: 'kerja', amount: 1 }], lastYear: true }), /setelah permainan selesai/);
  assert.equal(html({ now: [] }), '|Tidak mengubah negara|');
});

test('the index and ending wait for the projector like the board does', () => {
  const view = { step: 'pengungkapan', stats: { harga: 9 }, index: 3, ending: 'tertatih', team: null, reveal: { statsBefore: { harga: 4 }, indexBefore: 6, endingBefore: 'bertahan' } } as unknown as PlayerView;
  const hidden = shownNow(view, { mine: null, board: null, pacts: [] });
  assert.deepEqual([hidden.index, hidden.ending], [6, 'bertahan']);
  const shown = shownNow({ ...view, step: 'koran' } as PlayerView, { mine: null, board: null, pacts: [] });
  assert.deepEqual([shown.index, shown.ending], [3, 'tertatih']);
});
