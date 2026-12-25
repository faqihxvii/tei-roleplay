import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_CRISIS_CARDS, CRISES_BY_ID } from '../src/content/crises';
import { CRISIS_PROBLEMS, crisisProblem } from '../src/content/problems';
import { INDICATORS, type Indicator } from '../src/types';

const BANNED = /\b(whatsapp|instagram|tiktok|facebook|twitter|gojek|grab|shopee|tokopedia|indomie|pertamina|pln|bi|ojk)\b/i;

/** How a sentence names a meter; the words after "jadi" must name exactly the country meters the crisis moves. */
const NAMED: Record<Indicator, RegExp> = {
  harga: /\bharga\b/, kerja: /\bkerja\b/, kas: /\bkas\b/, kepercayaan: /\bkepercayaan\b/, keresahan: /\bresah\b/,
};

test('every crisis has one plain sentence, and none is left over', () => {
  assert.deepEqual(Object.keys(CRISIS_PROBLEMS).sort(), [...CRISES_BY_ID.keys()].sort());
  assert.equal(ALL_CRISIS_CARDS.length + 1, 20);
  assert.equal(crisisProblem('toString'), null);
});

test('each sentence is short and names exactly what the crisis does when it opens', () => {
  for (const [id, text] of Object.entries(CRISIS_PROBLEMS)) {
    const words = text.split(/\s+/).length;
    assert.ok(words <= 12, `${id}: ${words} words`);
    assert.match(text, /^[A-Z][^.!?;:\u2013\u2014]+\.$/, `${id}: one plain sentence`);
    assert.doesNotMatch(text, BANNED, id);
    const effect = text.split(', jadi ')[1];
    assert.ok(effect, `${id}: says what follows with "jadi"`);
    const named = Object.entries(NAMED).filter(([, re]) => re.test(effect)).map(([stat]) => stat);
    assert.deepEqual(named.sort(), Object.keys(CRISES_BY_ID.get(id)!.effects).filter(stat => (INDICATORS as readonly string[]).includes(stat)).sort(), id);
    // A team's own number is not on the board, so the class would look for it in vain.
    assert.doesNotMatch(effect, /tabungan|modal|kekompakan|nama baik/, id);
  }
});
