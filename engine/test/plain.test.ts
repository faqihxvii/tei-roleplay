import assert from 'node:assert/strict';
import test from 'node:test';
import { PLAIN_NAMES, plainName } from '../src/content/plain';
import { POLICY_CARDS, RESPONSE_CARDS } from '../src/content/policies';

const BANNED = /\b(whatsapp|instagram|tiktok|facebook|twitter|gojek|grab|shopee|tokopedia|indomie|pertamina|pln|bi|ojk)\b/i;

test('every response card has a plain name, and no name is left over', () => {
  assert.deepEqual(Object.keys(PLAIN_NAMES).sort(), RESPONSE_CARDS.map(c => c.id).sort());
  for (const card of RESPONSE_CARDS) assert.ok(plainName(card.id), `${card.id} has no plain name`);
});

test('other cards have no plain name', () => {
  for (const card of POLICY_CARDS) assert.equal(plainName(card.id), null);
  assert.equal(plainName('toString'), null);
});

test('plain names are short sentence-case phrases', () => {
  for (const [id, name] of Object.entries(PLAIN_NAMES)) {
    const words = name.split(' ').length;
    assert.ok(name.length <= 28, `${id}: "${name}" is ${name.length} characters`);
    assert.ok(words >= 2 && words <= 4, `${id}: "${name}" is ${words} words`);
    assert.match(name, /^[A-Z][a-z]+( ([a-z]+|PHK|TV))+$/, `${id}: "${name}" is not plain sentence case`);
  }
});

test('plain names are distinct within a team and crisis', () => {
  const teams = new Map<string, Set<string>>();
  for (const { id } of RESPONSE_CARDS) {
    const team = id.slice(0, -1);
    teams.set(team, (teams.get(team) ?? new Set()).add(plainName(id)!.toLowerCase()));
  }
  for (const [team, names] of teams) assert.equal(names.size, 3, `${team}: two responses share a plain name`);
});

test('plain names use no banned words', () => {
  for (const [id, name] of Object.entries(PLAIN_NAMES)) assert.doesNotMatch(name, BANNED, id);
});
