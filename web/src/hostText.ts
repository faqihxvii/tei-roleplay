import { ROLE_LABEL } from '../../engine/src/content/roles';
import type { Collapse, Indicator } from '../../engine/src/types';
import type { YearStep } from '../../room/src/room';
import type { HostView, PublicStats, ResultsView, RevealView } from '../../room/src/views';
import { upperFirst } from './plain/words';
import { ENDING_LABEL, signed, zoneOf } from './text';

// What the main screen tells the class to do in each step, and Mode Pemula's sentences for it.

/** One sentence on what teams should do now, always on the main screen in Lanjutan (GDD, "Onboarding"). */
export const STEP_HINT: Record<YearStep, string> = {
  krisis: 'Baca krisis tahun ini. Apa akibatnya bagi timmu?',
  rapat: 'Pilih satu kartu di HP. Kalau sepakat, Jubir menekan Tim kami selesai.',
  lobi: 'Datangi tim lain dan tawar-menawar: "kami lakukan ini, kalian lakukan itu". Jubir mengajukan lewat HP.',
  pengesahan: 'Jubir menahan tombol SAH untuk mengunci keputusan tim.',
  pengungkapan: 'Semua keputusan dibuka. Lihat siapa menyebabkan apa.',
  koran: 'Harian TEI terbit. Baca juga kata warga tentang tahun ini.',
};

/**
 * Year 0 coaching in Lanjutan: what each step is for, in a sentence or two (phones: phone/year/coach.ts).
 * The GDD wants no walls of tutorial text, so each line explains only the step on screen.
 */
export const PRACTICE_COACH: Record<YearStep, string> = {
  krisis: 'Setiap tahun dibuka dengan krisis. Angkanya langsung mengubah Papan Negara, dan aturan tahun ini berlaku untuk semua tim.',
  rapat: 'Rapat tim: setiap orang memilih satu kartu dan satu pilihan kebijakan untuk timnya. Panah menunjukkan arah dampak, bukan angka pasti.',
  lobi: 'Negosiasi: berdiri, datangi tim lain, tawar-menawar. Kesepakatan yang disetujui muncul di layar ini.',
  pengesahan: 'Pengesahan: Jubir menahan tombol SAH. Kalau tidak sempat, pilihan suara terbanyak yang dipakai.',
  pengungkapan: 'Semua keputusan dibuka. Setiap perubahan angka punya penyebab dan nama timnya. Tiket kesepakatan yang dilanggar robek.',
  koran: 'Setiap tahun ditutup Harian TEI. Setelah ini permainan sungguhan dimulai dari awal, dan hasil latihan dibuang.',
};

/**
 * Pemula: what the facilitator says aloud in each step. It stands in the console, so the projector can
 * keep to the problem, the meters and the clock.
 */
export function facilitatorCue(view: Pick<HostView, 'step' | 'year' | 'practice' | 'negosiasi' | 'aturanBaru'>): string {
  switch (view.step) {
    case 'krisis':
      return view.aturanBaru === 'efekTertunda'
        ? 'Bacakan masalahnya. Baru tahun ini: tanda jam artinya hasilnya baru datang tahun depan.'
        : 'Bacakan masalahnya. Tunjuk jarum yang bergerak, lalu tekan Lanjut.';
    case 'rapat': return 'Setiap orang memilih satu dari tiga tindakan di HP. Kalau tim sepakat, Jubir menekan Tim kami selesai.';
    case 'lobi': return `${view.aturanBaru === 'negosiasi' ? 'Baru tahun ini: tim boleh saling janji. ' : ''}Ajak tim berdiri dan mendatangi tim lain. Janji ditepati +1 poin, ingkar −1.`;
    case 'pengesahan': return 'Jubir menahan tombol SAH. Kalau tidak sempat, suara terbanyak yang dipakai.';
    case 'pengungkapan': return 'Biarkan semua pilihan terbuka dulu. Lalu tanyakan: kenapa negara berubah?';
    case 'koran': return view.practice ? 'Latihan selesai. Hasilnya dibuang, lalu Tahun 1 dimulai dari awal.' : 'Bacakan keadaan negara, lalu satu kata warga yang paling lucu.';
    default: return '';
  }
}

/** The three lines a Pemula class needs before it starts: what to do, and what counts. */
export const briefingLines = (points: HostView['points']) => [
  'Tiap tahun ada krisis. Pilih satu tindakan di HP.',
  `Misi rahasiamu tercapai: ${signed(points.agenda)} poin.`,
  `Negara bertahan: ${signed(points.bonus.bertahan)}. Sejahtera: ${signed(points.bonus.sejahtera)}. Runtuh: 0 poin.`,
];

/** "Pemerintah memilih "Subsidi cabai"" on a ticket that already names the team: "Subsidi cabai". */
export const promisedChoice = (text: string) => /"(.+)"/.exec(text)?.[1] ?? text;

const RUIN: Record<Collapse, string> = {
  bangkrut: 'kas negara habis',
  lengser: 'kepercayaan warga habis',
  anarki: 'warga terlalu resah',
  hiperinflasi: 'harga tidak terkendali',
};
/** What would have saved it: the lesson a class takes from a lost game. */
const SAVE: Record<Collapse, string> = {
  bangkrut: 'jaga kas, jangan sampai habis',
  lengser: 'jaga kepercayaan warga',
  anarki: 'redakan keresahan warga',
  hiperinflasi: 'tahan harga lebih awal',
};
/** Said when a meter stands in danger. The first ones can end the game, so they are named first. */
const DANGER: [Indicator, string][] = [
  ['kas', 'kas hampir habis'],
  ['kepercayaan', 'warga tidak percaya'],
  ['keresahan', 'warga sangat resah'],
  ['harga', 'harga terlalu tinggi'],
  ['kerja', 'banyak orang menganggur'],
];
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export const ruinText = (collapses: readonly Collapse[]) => collapses.map(c => RUIN[c]).join(' dan ');
export const lessonText = (collapses: readonly Collapse[]) => `Lain kali: ${SAVE[collapses[0]!]}.`;

/** How far a meter is from its bad end. */
const room = (stat: Indicator, value: number) => (stat === 'harga' || stat === 'keresahan' ? 10 - value : value);

/** The country in one line: "Tahun 2: negara bertahan, tapi kas hampir habis." */
export function countryLine({ year, ending, stats, collapses }: { year: number; ending: NonNullable<HostView['ending']>; stats: PublicStats; collapses: readonly Collapse[] }): string {
  const when = year === 0 ? 'Latihan' : `Tahun ${year}`;
  if (collapses.length) return `${when}: negara runtuh. ${upperFirst(ruinText(collapses))}.`;
  // The meter closest to its end; Lapangan kerja has none, so it speaks only when nothing else does.
  const worst = DANGER.filter(([stat]) => zoneOf(stat, stats[stat]) === 'bahaya')
    .sort(([a], [b]) => Number(a === 'kerja') - Number(b === 'kerja') || room(a, stats[a]) - room(b, stats[b]))[0];
  const state = lowerFirst(ENDING_LABEL[ending]);
  return `${when}: ${state}${worst ? `${ending === 'tertatih' ? ' dan' : ', tapi'} ${worst[1]}` : ''}.`;
}

/** The reveal's cause labels in Pemula's words: "Hasil tahun lalu: bangun gudang dingin". */
export function plainCause(group: RevealView['groups'][number]): string {
  if (group.cause.startsWith('krisis:')) return 'Krisisnya belum selesai';
  const delayed = /^Efek tertunda: (?:[^:]+: )?(.+)$/.exec(group.label);
  if (delayed) return `Hasil tahun lalu: ${lowerFirst(delayed[1]!)}`;
  const [team, choice] = group.label.split(': ');
  return choice ? `${team}: ${lowerFirst(choice)}` : group.label;
}

type TeamScore = ResultsView['teams'][number];

/** Where a team's points came from. The parts always add up to the engine's score (test/host-text.test.ts). */
export function scoreParts(team: TeamScore, results: Pick<ResultsView, 'ending' | 'oknum'>, points: HostView['points']) {
  const oknum = results.oknum?.role === team.role;
  const misi = team.achieved && (oknum || results.ending !== 'kolaps') ? points.agenda : 0;
  // A fallen country is worth nothing to anyone, and an Oknum lives by its mission alone.
  const counts = !oknum && results.ending !== 'kolaps';
  return {
    misi,
    negara: counts ? points.bonus[results.ending] : 0,
    janji: counts ? team.pactsKept * points.pactKept + team.pactsBroken * points.pactBroken : 0,
  };
}

/** "Bank Sentral menang dengan 9 poin.", shared or not. */
export function winnerLine(teams: readonly TeamScore[]): string {
  const top = Math.max(...teams.map(t => t.score));
  const names = teams.filter(t => t.score === top).map(t => ROLE_LABEL[t.role]);
  if (names.length === teams.length) return `Seri! Semua tim dapat ${top} poin.`;
  if (names.length === 1) return `${names[0]} menang dengan ${top} poin.`;
  return `Seri! ${names.slice(0, -1).join(', ')} dan ${names.at(-1)} menang dengan ${top} poin.`;
}

/** The promises behind the Janji points; empty when a team made none. */
export const promiseText = (team: Pick<TeamScore, 'pactsKept' | 'pactsBroken'>) =>
  [team.pactsKept && `${team.pactsKept} ditepati`, team.pactsBroken && `${team.pactsBroken} ingkar`].filter(Boolean).join(', ');
