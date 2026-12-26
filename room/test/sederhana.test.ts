import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { ROLES } from '../../engine/src/types';
import { parseClientMessage } from '../src/protocol';
import { LANGKAH_MS, RuangSederhana } from '../src/sederhana/ruang';
import { tampilanHost, tampilanPemain } from '../src/sederhana/tampilan';
import { createRoomServer } from '../src/server';
import { MemoryStore } from '../src/store';

const T0 = 1_000_000;
/** A room where players 0..n-1 have joined and are connected; five players fill the five teams in order. */
function ruang(n = 5, seed = 7) {
  const room = RuangSederhana.create({ code: 'ABCD', hostToken: 'h', seed, now: T0 });
  for (let i = 0; i < n; i++) { room.join(`P${i}`, { id: `p${i}`, token: `t${i}` }, T0 + i); room.connect(`p${i}`); }
  return room;
}
function keTahun1(room: RuangSederhana) { room.mulaiAturan(T0); room.next(T0); return room; }

test('a whole game with five players: promise, choose, reveal, five years, then again', () => {
  const room = keTahun1(ruang());
  for (let y = 1; y <= 5; y++) {
    assert.equal(room.step, 'janji');
    ROLES.forEach((_, i) => room.janji(`p${i}`, 'bantu', T0));
    room.next(T0);
    // Nobody waits for the clock: the last vote opens the result.
    ROLES.forEach((_, i) => { assert.equal(room.step, 'pilih'); room.pilih(`p${i}`, i === y - 1 ? 'untung' : 'bantu', T0); });
    assert.equal(room.step, 'hasil');
    assert.equal(tampilanHost(room).hasil!.ingkar.length, 1);
    room.next(T0);
  }
  assert.equal(room.phase, 'selesai');
  assert.deepEqual(tampilanHost(room).akhir!.pemenang, [], 'one coin each is not enough');
  const before = room.state.game!.dek;
  room.mainLagi(T0);
  room.next(T0);
  assert.equal(room.phase, 'tahun');
  assert.equal(room.state.players.length, 5);
  assert.notDeepEqual(room.state.game!.dek, before);
});

test('a secret stays secret until the reveal', () => {
  const room = keTahun1(ruang(6)); // p0 and p5 share a team
  room.next(T0);
  room.pilih('p0', 'untung', T0);
  assert.doesNotMatch(JSON.stringify(tampilanHost(room)), /"(suara|pilihan)"/);
  assert.equal(tampilanHost(room).tim[0]!.sudahMemilih, true);
  assert.equal(tampilanPemain(room, 'p5').timku!.anggota[0]!.suara, 'untung', 'team mates see it');
  assert.doesNotMatch(JSON.stringify(tampilanPemain(room, 'p1')), /"suara":"/);
  assert.doesNotMatch(JSON.stringify([tampilanHost(room), tampilanPemain(room, 'p1')]), /"token"|"seed"|"komputer":\{/);
});

test('the team decides by majority; a tie goes to the first vote; silence helps', () => {
  const room = keTahun1(ruang(10));
  room.next(T0);
  room.pilih('p5', 'untung', T0);
  room.pilih('p0', 'bantu', T0);
  assert.equal(room.pilihanTim(ROLES[0]), 'untung');
  room.pilih('p5', 'bantu', T0);
  assert.equal(room.pilihanTim(ROLES[0]), 'bantu');
  assert.equal(room.pilihanTim(ROLES[1]), 'bantu');
  room.next(T0);
  assert.equal(room.step, 'hasil');
});

test('empty teams are played by the computer; the screens say which ones may break a promise, never that one will', () => {
  const room = keTahun1(ruang(2));
  const view = tampilanHost(room);
  assert.deepEqual(view.tim.map(t => t.komputer), [false, false, true, true, true]);
  assert.ok(view.tim.slice(2).every(t => t.janji));
  assert.deepEqual(view.tim.map(t => t.licin), [false, false, true, false, false]);
  room.next(T0);
  room.pilih('p0', 'bantu', T0);
  room.pilih('p1', 'bantu', T0);
  const h = tampilanHost(room).hasil!;
  for (const r of ROLES.slice(3)) assert.equal(h.pilihan[r], h.janji[r]);
  // Another year where the sly team does break its word: the promise shown before the reveal gives nothing away.
  let ingkar = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const r2 = keTahun1(ruang(2, seed));
    if (r2.state.janji.pengusaha !== 'bantu' || r2.state.komputer!.pengusaha !== 'untung') continue;
    ingkar++;
    assert.equal(tampilanHost(r2).tim[2]!.janji, 'bantu');
    assert.equal(tampilanHost(r2).hasil, null);
  }
  assert.ok(ingkar > 0);
});

test('a phone that dropped out does not hold up the class', () => {
  const room = keTahun1(ruang(5));
  room.next(T0);
  room.disconnect('p4');
  for (let i = 0; i < 4; i++) room.pilih(`p${i}`, 'bantu', T0);
  assert.equal(room.step, 'hasil');
});

test('the clock moves the talk to the choice to the result; pause and more time work', () => {
  const room = keTahun1(ruang());
  assert.equal(room.tick(T0 + LANGKAH_MS.janji! - 1), false);
  room.pause(T0);
  assert.equal(room.tick(T0 + 10 * LANGKAH_MS.janji!), false);
  room.resume(T0);
  room.addTime(T0);
  assert.equal(room.tick(T0 + LANGKAH_MS.janji!), false);
  assert.equal(room.tick(T0 + LANGKAH_MS.janji! + 30_000), true);
  assert.equal(room.step, 'pilih');
  assert.equal(room.tick(T0 + 10 * LANGKAH_MS.janji!), true);
  assert.equal(room.step, 'hasil');
  assert.throws(() => room.addTime(T0));
});

test('late joiners get a team; wrong steps are refused; a snapshot brings the room back', () => {
  const room = keTahun1(ruang(4));
  assert.throws(() => room.pilih('p0', 'bantu', T0));
  assert.throws(() => room.leave('p0', T0));
  assert.equal(room.join('Telat', { id: 'x', token: 'x' }, T0).role, ROLES[4]);
  assert.throws(() => room.join('telat', { id: 'y', token: 'y' }, T0));
  const again = RuangSederhana.restore(JSON.parse(JSON.stringify(room.snapshot())));
  assert.equal(again.step, 'janji');
  assert.deepEqual(again.state.game, room.state.game);
  assert.ok(again.state.players.every(p => p.connections === 0));
  assert.throws(() => RuangSederhana.create({ code: 'A', hostToken: 'h', seed: 1, now: T0 }).mulaiAturan(T0));
});

test('messages are checked', () => {
  assert.deepEqual(parseClientMessage('{"t":"pilih","pilihan":"untung","x":1}'), { t: 'pilih', pilihan: 'untung' });
  assert.equal(parseClientMessage('{"t":"janji","pilihan":"curang"}'), null);
  assert.deepEqual(parseClientMessage('{"t":"mainLagi"}'), { t: 'mainLagi' });
});

test('over real sockets: create, join, play a step, restart the server', async () => {
  const store = new MemoryStore();
  const start = async () => {
    const app = await createRoomServer({ store });
    await new Promise<void>(r => app.server.listen(0, '127.0.0.1', r));
    return { app, port: (app.server.address() as AddressInfo).port };
  };
  const buka = async (port: number) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const got: { t: string; code?: string; token?: string; view?: { phase: string; step: string } }[] = [];
    ws.onmessage = e => got.push(JSON.parse(String(e.data)));
    await new Promise(r => { ws.onopen = r; });
    const until = async (ok: (m: (typeof got)[number]) => boolean) => {
      for (let i = 0; i < 300; i++) { const m = got.find(ok); if (m) return m; await new Promise(r => setTimeout(r, 10)); }
      throw new Error(`nothing matched in ${JSON.stringify(got).slice(0, 400)}`);
    };
    return { ws, until, send: (m: object) => ws.send(JSON.stringify(m)) };
  };
  let { app, port } = await start();
  const { code, hostToken } = await (await fetch(`http://127.0.0.1:${port}/api/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"mode":"sederhana"}' })).json() as { code: string; hostToken: string };
  const host = await buka(port);
  host.send({ t: 'host', code, token: hostToken });
  await host.until(m => m.t === 'host-state');
  const phone = await buka(port);
  phone.send({ t: 'join', code, nickname: 'Ani' });
  const { token } = await phone.until(m => !!m.token);
  phone.send({ t: 'next' });
  assert.equal((await phone.until(m => m.t === 'error')).code, 'bukan-host');
  host.send({ t: 'startBriefing' });
  host.send({ t: 'next' });
  await phone.until(m => m.view?.step === 'janji');
  phone.send({ t: 'janji', pilihan: 'bantu' });
  host.send({ t: 'next' });
  await phone.until(m => m.view?.step === 'pilih');
  phone.send({ t: 'pilih', pilihan: 'untung' });
  await host.until(m => m.view?.step === 'hasil');
  phone.send({ t: 'vote', kind: 'x' });
  host.ws.close(); phone.ws.close();
  await app.close();
  ({ app, port } = await start());
  const back = await buka(port);
  back.send({ t: 'resume', code, token });
  await back.until(m => m.view?.step === 'hasil');
  back.ws.close();
  await app.close();
});
