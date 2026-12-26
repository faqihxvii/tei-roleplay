// How often a class of beginners keeps the country standing. Usage: npx tsx engine/sim/kelas.ts [games]
// Unlike run.ts, nobody here predicts the other teams: each team sees the board and its own three
// choices, as in a classroom. "kelas" is the mix to balance on: 60% of the choices help the country,
// 25% chase the mission, 15% are a guess. It should survive about 40-60% of its games.
import { PACK_CHOICES } from '../src/content/packList';
import { createGame, resolveYear } from '../src/game';
import { Rng } from '../src/rng';
import { ROLES, type Collapse, type Role } from '../src/types';
import { predictAll, type BotKind } from './bots';

const games = Number(process.argv[2] ?? 500);
const MIXES: Record<string, { rukun: number; egois: number }> = {
  rukun: { rukun: 1, egois: 0 },
  kelas: { rukun: 0.6, egois: 0.25 },
  egois: { rukun: 0, egois: 1 },
  asal: { rukun: 0, egois: 0 },
};

for (const pack of PACK_CHOICES) {
  console.log(`\nPaket ${pack.title}, ${games} permainan per campuran`);
  for (const [name, mix] of Object.entries(MIXES)) {
    let survived = 0;
    const fell: Partial<Record<Collapse, number>> = {};
    for (let i = 0; i < games; i++) {
      const rng = new Rng((i ^ 0x9e3779b9) >>> 0);
      let state = createGame({ seed: 1 + i * 7919, mode: 'pemula', crisisPack: pack.id });
      while (!state.ended) {
        const kinds = {} as Record<Role, BotKind>;
        for (const role of ROLES) {
          const x = rng.next();
          kinds[role] = x < mix.rukun ? 'kooperatif' : x < mix.rukun + mix.egois ? 'egois' : 'acak';
        }
        state = resolveYear(state, predictAll(state, kinds, rng));
      }
      if (!state.collapses.length) survived++;
      for (const type of state.collapses) fell[type] = (fell[type] ?? 0) + 1;
    }
    console.log(`  ${name.padEnd(6)} selamat ${Math.round((survived / games) * 100)}%   runtuh karena ${JSON.stringify(fell)}`);
  }
}
