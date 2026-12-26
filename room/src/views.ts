import { agendasForRole, getAgenda } from '../../engine/src/content/agendas';
import { getCrisis } from '../../engine/src/content/crises';
import { countCard, missionMoves, missionText, MISSIONS, type MissionGoal, type MissionMove } from '../../engine/src/content/missions';
import { getCard } from '../../engine/src/content/policies';
import { crisisProblem } from '../../engine/src/content/problems';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import { applyDeltas, canBelanja, canMogok, canPlay, cardEffects, INITIAL_STATS, isLeverFrozen, isPemula } from '../../engine/src/game';
import { PACT_TERMS, pactTermText, SUGGESTED_DEALS, termsForRole, type PactTermId } from '../../engine/src/pacts';
import { RULES } from '../../engine/src/rules';
import { endingAt, getEnding, indexNegara, SCORE, type Ending } from '../../engine/src/scoring';
import { INDICATORS, ROLES, type Collapse, type Decision, type Delta, type Effects, type GameMode, type GameState, type Indicator, type Lever, type PolicyCard, type Role, type Stat, type Stats } from '../../engine/src/types';
import { debriefView, history, type DebriefView, type YearHistory } from './debrief';
import type { FrontPage } from './koran';
import { cardLabel, causeRole, describeDecision, groupDeltas, isIndicator, OWN_RESOURCE, STAT_NAME, type CauseGroup } from './labels';
import { QUIZ, quizScore } from './content/quiz';
import { SURVEY } from './content/survey';
import { sessionReport, surveySummary, type SessionReport, type SurveySummary } from './report';
import { REAL_WORLD } from './content/realWorld';
import { DECIDING_STEPS, MAX_PACTS_PER_TEAM, type QuizStage, type FinalVote, type LockSource, type PactRecord, type Room, type RoomOptions, type RoomPhase, type Tempo, type YearStep } from './room';
import { noteOn, yearWhy, type YearWhy } from './why';

// What each screen may see. The projected host screen never receives agendas, hands or private
// resources; a phone receives only its own team's (GDD, "UX/UI": secrets never reach the main screen).
// The facilitator console rides on the host connection and gets team hands only for its decision form.

export type PublicStats = Record<Indicator, number> & { bunga: number };

export interface PlayerSummary {
  id: string;
  nickname: string;
  role: Role | null;
  connected: boolean;
}

export interface Clock {
  phaseEndsAt: number | null;
  pausedMs: number | null;
  /** When the current step or phase began (server clock), so phones can follow the projector's reveal. */
  stepStartedAt: number | null;
}

export interface PactView {
  id: string;
  from: Role;
  to: Role;
  /** Term ids beside the texts, so a phone can check its own draft against PACT_TERMS[id].holds. */
  fromTerm: PactTermId;
  toTerm: PactTermId;
  fromText: string;
  toText: string;
  status: PactRecord['status'];
  result: { keptFrom: boolean; keptTo: boolean } | null;
}

export interface RevealTeam {
  role: Role;
  /** What it decided; in Pemula one line, the response's plain name. */
  lines: string[];
  /** Pemula: the response's satirical name and description, told only now, as the citizens' reaction. */
  joke: { name: string; description: string } | null;
  cancelled: boolean;
  source: LockSource;
}

export interface RevealView {
  year: number;
  /** Least impactful first, so the biggest card is revealed last (GDD, "Momen kunci"). */
  teams: RevealTeam[];
  groups: CauseGroup[];
  events: string[];
  collapses: Collapse[];
  statsBefore: PublicStats;
  statsAfter: PublicStats;
  /** The country index and ending on `statsBefore`, for screens that hold the result back until it is shown. */
  indexBefore: number;
  endingBefore: Ending;
  /** Pemula: what changed on the country's meters and what did most of it; null in Lanjutan. */
  why: YearWhy | null;
  pacts: PactView[];
}

export interface EffectView {
  stat: Stat;
  amount: number;
  label: string;
  arrows: string;
  up: boolean;
  /** Whether the change is good news: falling Harga or Keresahan is. */
  good: boolean;
}

export interface CardView {
  id: string;
  /** Pemula: the same as `plain`. */
  name: string;
  /** Pemula: what the choice literally does; the satirical name is told at the reveal (RevealTeam.joke). */
  plain: string;
  /** Empty in Pemula, where it is part of the joke. */
  description: string;
  effects: EffectView[];
  delayed: EffectView[];
  /** Pemula: a bribe may work or be caught, so it has two sums instead of `effects`, each with everything in it. */
  gamble: Gamble | null;
  playable: boolean;
  requires: string | null;
  note: string | null;
}

export interface Gamble { berhasil: EffectView[]; ketahuan: EffectView[] }

export interface DecisionContext {
  role: Role;
  hand: CardView[];
  bunga: number;
  frozen: Lever[];
  canMogok: boolean;
  canBelanja: boolean;
  viralTargets: Role[];
  locked: { decision: Decision; source: LockSource } | null;
  tally: Record<string, { value: unknown; count: number }[]>;
  proposers: number;
  members: number;
  /** What the team plays if nobody locks in time. */
  majority: Decision;
  /** Pemula: the hand is this crisis's three responses and there are no levers or powers. */
  mode: GameMode;
}

export interface ResultsView {
  ending: Ending;
  index: number;
  collapses: Collapse[];
  teams: {
    role: Role;
    agendaName: string;
    agendaDescription: string;
    achieved: boolean;
    score: number;
    correctGuesses: number;
    pactsKept: number;
    pactsBroken: number;
  }[];
  oknum: { role: Role; identified: boolean; votes: number } | null;
  timeline: { year: number; stats: PublicStats }[];
  headlines: { year: number; headline: string }[];
}

interface Common extends Clock {
  code: string;
  phase: RoomPhase;
  step: YearStep | null;
  year: number;
  maxYears: number;
  options: RoomOptions;
  tempo: Tempo;
  stats: PublicStats | null;
  /** Indeks Negara of `stats`, 0–10, and how the game would end on it now. */
  index: number | null;
  ending: Ending | null;
  crisis: {
    /** Card id, for the illustration slot (public/art/manifest.json). */
    id: string;
    title: string;
    /** Pemula: the crisis in one plain sentence; null in Lanjutan. */
    problem: string | null;
    ruleText: string;
    category: string;
    narrative: string;
    question: string;
    concepts: string[];
    /** "Tahukah Anda": the real event behind the card, by title and source only; the debrief tells it in full. */
    didYouKnow: { title: string; source: string; url: string } | null;
    opening: { stat: Stat; amount: number }[];
    statsBefore: PublicStats;
    /** Pemula: what still lands on the country at year end whatever the teams choose. */
    nanti: { krisis: EffectView[]; tahunLalu: EffectView[] };
  } | null;
  /** Whether this year has a Negosiasi step (Pemula: from year 2). */
  negosiasi: boolean;
  /** Pemula: the one rule that starts this year, introduced when it first matters. */
  aturanBaru: 'negosiasi' | 'efekTertunda' | null;
  /** What each thing is worth, so every screen quotes the same points as the engine. */
  points: typeof SCORE;
  /** Year 0: a guided practice whose results are thrown away. */
  practice: boolean;
  /** Year 5 opens with Kepercayaan read out as an election poll (GDD, "Busur cerita lima tahun"). */
  pemilu: boolean;
  /** `ready`: done talking in Rapat or Lobi (said so, sealed, or played without phones). */
  teams: { role: Role; label: string; offline: boolean; locked: boolean; ready: boolean; proposers: number; members: number; finalDone: boolean }[];
  pacts: PactView[];
  reveal: RevealView | null;
  frontPage: FrontPage | null;
  /** Every indicator from the start to this year, for the growth chart beside the Linimasa. */
  growth: { year: number; stats: PublicStats }[] | null;
  results: ResultsView | null;
  debrief: DebriefView | null;
  quiz: QuizSummary | null;
}

export interface QuizQuestionResult {
  id: string;
  concept: string;
  text: string;
  /** Share of takers who answered right, 0–100; null before anyone has. */
  praPct: number | null;
  pascaPct: number | null;
  /** Only once the facilitator reveals the answers. */
  answer: { option: string; explanation: string } | null;
}

/** Class-level numbers only: the main screen never shows who scored what. */
export interface QuizSummary {
  eligible: number;
  praDone: number;
  pascaDone: number;
  /** After the game: per question, and the mean gain for players who took both. */
  results: { questions: QuizQuestionResult[]; praMean: number | null; pascaMean: number | null; paired: number; gain: number | null } | null;
}

export interface HostView extends Common {
  players: PlayerSummary[];
  offlineRoles: Role[];
  spokespeople: Partial<Record<Role, string>>;
  /** After the game: the full record for the export and the Edisi Khusus. */
  history: YearHistory[] | null;
  /** After the game, for the teacher's CSV only (never drawn on the main screen): quiz rows per nickname. */
  quizRows: { nickname: string; role: Role | null; pra: number[] | null; pasca: number[] | null; praScore: number | null; pascaScore: number | null }[] | null;
  /** End-of-session survey: the count for the main screen; scores and comments for the console. */
  survey: (SurveySummary & { comments: string[] }) | null;
  /** After the game: the anonymous session report for the facilitator's download (with comments). */
  report: SessionReport | null;
  /** Console only: every team's decision form during the deciding steps. */
  console: { decisions: Partial<Record<Role, DecisionContext>>; agendaOptions: Record<Role, { id: string; name: string }[]> } | null;
}

export interface PlayerView extends Common {
  me: { id: string; nickname: string; role: Role | null; isSpokesperson: boolean };
  team: {
    role: Role;
    label: string;
    members: string[];
    spokesperson: string | null;
    /** `achieved`: the mission would count if the game ended on the board now on screen. */
    agenda: {
      name: string; description: string; status: string; achieved: boolean;
      /** Pemula: the mission in everyday words and its progress; `before` is where the year's choices started, on year-end screens. */
      mission: { plain: string; goals: MissionGoal[]; before: { goals: MissionGoal[]; achieved: boolean } | null } | null;
    } | null;
    /** Pemula, on year-end screens: what the team's own choice did, apart from everything else that year. */
    choice: {
      effects: EffectView[];
      delayed: EffectView[];
      /** Set when the choice was a bribe; `effects` already counts how it went. */
      suap: keyof Gamble | null;
      /** Last year's bribe came out this year: what that did, on top of this year's choice. */
      susulan: EffectView[];
    } | null;
    /** Kesepakatan so far, in points: the only score known before the end. */
    promises: { kept: number; broken: number; points: number };
    resource: { stat: Stat; label: string; value: number; change: number | null; /** Pemula, on year-end screens: what moved it, to follow "karena". */ why: string | null } | null;
  } | null;
  /** `missions`: Pemula, per card of the hand, what it would do to the team's own mission. */
  decision: (DecisionContext & { myProposal: Decision | null; missions: Record<string, MissionMove[]> }) | null;
  myQuiz: {
    open: QuizStage | null;
    questions: { id: string; text: string; options: string[] }[];
    done: { pra: boolean; pasca: boolean };
    /** Own scores, shown once the post quiz is in so the pre score teaches nothing early. */
    scores: { pra: number | null; pasca: number | null } | null;
    /** Own answers against the key, after the facilitator reveals it. */
    review: { text: string; correct: string; explanation: string; pra: number | null; pasca: number | null; right: number }[] | null;
  } | null;
  lobby: {
    terms: Record<Role, { id: string; text: string }[]>;
    /** Ready-made deals with each other team, written from this team's side. */
    suggestions: { to: Role; fromTerm: string; toTerm: string; fromText: string; toText: string }[];
    /** Pemula: the response behind each term and what it does, the same words every class reads; no team's numbers. */
    choices: Record<string, { cardId: string; name: string; effects: EffectView[]; delayed: EffectView[]; gamble: Gamble | null }>;
    maxPacts: number;
  } | null;
  /** End-of-session survey, from the debrief's Penutup on. */
  mySurvey: { open: boolean; done: boolean; questions: { id: string; text: string; low: string; high: string }[] } | null;
  final: { options: Record<Role, { id: string; name: string; description: string }[]>; mine: FinalVote | null } | null;
}

const publicStats = (stats: Stats, bunga: number): PublicStats => {
  const out = { bunga } as PublicStats;
  for (const stat of INDICATORS) out[stat] = stats[stat];
  return out;
};

function effectViews(effects: Effects): EffectView[] {
  return (Object.entries(effects) as [Stat, number][])
    .filter(([, n]) => n)
    .map(([stat, n]) => ({ stat, amount: n, label: STAT_NAME[stat], arrows: (n > 0 ? '▲' : '▼').repeat(Math.min(3, Math.abs(n))), up: n > 0, good: (stat === 'harga' || stat === 'keresahan') ? n < 0 : n > 0 }));
}

const isBribe = (card: PolicyCard) => card.tags.includes('lobi');

/** Effects added up, a stat that ends on 0 left out by effectViews. */
function addUp(...all: Effects[]): Effects {
  const out: Effects = {};
  for (const effects of all) for (const [stat, n] of Object.entries(effects) as [Stat, number][]) out[stat] = (out[stat] ?? 0) + n;
  return out;
}

function cardView(game: GameState, role: Role, id: string): CardView {
  const card = getCard(id);
  const modifier = getCrisis(game.crisisId).modifier;
  const notes: string[] = [];
  // Pemula shows the finished sum; Lanjutan prints the card and says what changes it.
  const pemula = isPemula(game);
  const { now, later } = pemula ? cardEffects(game, card) : { now: card.effects, later: card.delayed ?? [] };
  if (!pemula && modifier.kind === 'scaleTag' && card.tags.includes(modifier.tag)) notes.push(`×${modifier.factor} tahun ini karena krisis`);
  if (!pemula && game.austerity && card.tags.includes('belanja')) notes.push('Setengah efek: Kas sedang dihemat');
  const requires = Object.entries(card.requires ?? {}).map(([stat, min]) => `Butuh ${STAT_NAME[stat as Stat]} ≥ ${min}`).join(', ');
  return {
    id,
    name: cardLabel(id),
    plain: cardLabel(id),
    description: pemula ? '' : card.description,
    effects: effectViews(now),
    delayed: later.flatMap(d => effectViews(d.effects)),
    gamble: pemula && isBribe(card) ? { berhasil: effectViews(addUp(now, RULES.suap.berhasil)), ketahuan: effectViews(addUp(now, RULES.suap.ketahuan)) } : null,
    playable: canPlay(game, role, id),
    requires: requires || null,
    note: notes.join('. ') || null,
  };
}

const dueEffects = (game: GameState) => addUp(...game.pipeline.filter(e => e.dueYear === game.year).map(e => e.effects));

/**
 * What still lands at this year's end whatever the teams choose: the crisis's own rule, and choices of
 * earlier years. Both are public, and only the country's meters are told.
 */
export function comingEffects(game: GameState): { krisis: EffectView[]; tahunLalu: EffectView[] } {
  const { modifier } = getCrisis(game.crisisId);
  const country = (effects: Effects) => effectViews(effects).filter(e => isIndicator(e.stat));
  return {
    krisis: modifier.kind === 'endOfYear' ? country(modifier.effects) : [],
    tahunLalu: country(dueEffects(game)),
  };
}

function decisionContext(room: Room, role: Role): DecisionContext {
  const s = room.state;
  const game = s.game!;
  return {
    role,
    hand: game.hands[role].map(id => cardView(game, role, id)),
    bunga: game.bunga,
    frozen: (['pajak', 'bunga', 'harga', 'upah', 'konsumsi'] as Lever[]).filter(lever => isLeverFrozen(game, lever)),
    canMogok: canMogok(game),
    canBelanja: canBelanja(game),
    viralTargets: isPemula(game) ? [] : ROLES.filter(r => r !== 'masyarakat'),
    locked: s.locked[role] ?? null,
    tally: room.tally(role),
    proposers: room.members(role).filter(p => s.proposals[p.id]).length,
    members: room.members(role).length,
    majority: room.majority(role),
    mode: game.mode ?? 'lanjutan',
  };
}

/** The crisis of a given year, so a Pemula kesepakatan reads with the response names of its year. */
function crisisOfYear(room: Room, year: number): string | null {
  const game = room.state.game;
  if (!game) return null;
  return game.log.find(l => l.year === year)?.crisisId ?? game.crisisId;
}

function pactView(room: Room, pact: PactRecord): PactView {
  const record = room.state.years.find(y => y.year === pact.year);
  const result = record?.pactResults.find(r => r.pactId === pact.id) ?? null;
  return {
    id: pact.id,
    from: pact.from,
    to: pact.to,
    fromTerm: pact.fromTerm,
    toTerm: pact.toTerm,
    fromText: pactTermText(pact.fromTerm, crisisOfYear(room, pact.year)),
    toText: pactTermText(pact.toTerm, crisisOfYear(room, pact.year)),
    status: pact.status,
    result: result && { keptFrom: result.keptFrom, keptTo: result.keptTo },
  };
}

function revealView(room: Room): RevealView | null {
  const s = room.state;
  const game = s.game;
  const record = s.years.at(-1);
  const log = game?.log.at(-1);
  if (!game || !record || !log || log.year !== record.year) return null;
  const previous = game.log.at(-2);
  const impact = (role: Role) => log.deltas.filter(d => isIndicator(d.stat) && causeRole(d.cause) === role).reduce((sum, d) => sum + Math.abs(d.amount), 0);
  const pemula = isPemula(game);
  const joke = (id: string | null) => {
    if (!pemula || !id) return null;
    const { name, description } = getCard(id);
    return { name, description };
  };
  // The board as teams decided: last year's end plus this year's crisis.
  const before = afterCrisis(previous?.statsAfter ?? INITIAL_STATS, log.openingDeltas);
  const teams = ROLES.map(role => ({
    role,
    lines: describeDecision(log.decisions[role], log.bungaAfter, pemula),
    joke: joke(log.decisions[role].cardId),
    cancelled: !!log.decisions[role].cardId && log.cancelled.includes(log.decisions[role].cardId!),
    source: record.lockSource[role],
    impact: impact(role),
  })).sort((a, b) => a.impact - b.impact).map(({ impact: _impact, ...team }) => team);
  return {
    year: log.year,
    teams,
    groups: groupDeltas(log.deltas, log.decisions, isIndicator),
    events: log.events,
    collapses: game.log.at(-1) === log ? game.collapses : [],
    statsBefore: publicStats(before, previous?.bungaAfter ?? 3),
    statsAfter: publicStats(log.statsAfter, log.bungaAfter),
    indexBefore: indexNegara(before),
    endingBefore: endingAt(indexNegara(before)),
    why: pemula ? yearWhy(log, before) : null,
    pacts: s.pacts.filter(p => p.year === log.year && p.status === 'disepakati').map(p => pactView(room, p)),
  };
}

function afterCrisis(stats: Stats, opening: Delta[]): Stats {
  const out = { ...stats };
  applyDeltas(out, opening);
  return out;
}

function resultsView(room: Room): ResultsView | null {
  const s = room.state;
  if (!s.results || !s.game) return null;
  const game = s.game;
  return {
    ending: getEnding(game),
    index: indexNegara(game.log.at(-1)!.statsAfter),
    collapses: game.collapses,
    teams: s.results.teams.map(t => ({
      role: t.role,
      agendaName: getAgenda(t.agenda).name,
      agendaDescription: missionText(t.agenda, game.mode),
      achieved: t.achieved,
      score: t.score,
      correctGuesses: t.correctGuesses,
      pactsKept: t.pactsKept,
      pactsBroken: t.pactsBroken,
    })),
    oknum: s.results.oknum,
    timeline: [{ year: 0, stats: publicStats(INITIAL_STATS, 3) }, ...game.log.map(l => ({ year: l.year, stats: publicStats(l.statsAfter, l.bungaAfter) }))],
    headlines: s.years.map(y => ({ year: y.year, headline: y.frontPage.headline })),
  };
}

function common(room: Room): Common {
  const s = room.state;
  const game = s.game;
  const resolvedView = s.step === 'pengungkapan' || s.step === 'koran' || s.phase === 'tebak' || s.phase === 'selesai';
  const last = game?.log.at(-1);
  let stats: PublicStats | null = null;
  if (game) stats = resolvedView && last ? publicStats(last.statsAfter, last.bungaAfter) : publicStats(game.stats, game.bunga);

  let crisis: Common['crisis'] = null;
  if (game && s.phase === 'tahun' && !resolvedView) {
    const card = getCrisis(game.crisisId);
    crisis = {
      id: card.id,
      title: card.title,
      problem: s.options.mode === 'pemula' ? crisisProblem(card.id) : null,
      ruleText: card.ruleText,
      category: card.category,
      narrative: card.narrative,
      question: card.question,
      concepts: card.concepts,
      didYouKnow: REAL_WORLD[card.id] ? { title: REAL_WORLD[card.id]!.title, source: REAL_WORLD[card.id]!.source, url: REAL_WORLD[card.id]!.url } : null,
      opening: game.openingDeltas.filter(d => isIndicator(d.stat)).map(d => ({ stat: d.stat, amount: d.amount })),
      statsBefore: publicStats(last?.statsAfter ?? INITIAL_STATS, last?.bungaAfter ?? 3),
      nanti: s.options.mode === 'pemula' ? comingEffects(game) : { krisis: [], tahunLalu: [] },
    };
  }

  // The practice country is shown as year 0; internally it is its own year 1.
  const year = room.inPractice ? 0 : room.year;
  const pemula = s.options.mode === 'pemula';
  const index = stats && indexNegara(stats);
  // Negosiasi needs two teams with a phone; Room.canNegotiate skips the step by the same count.
  const talks = ROLES.length - s.offlineRoles.length >= 2;
  return {
    code: s.code,
    phase: s.phase,
    step: s.step,
    year,
    maxYears: game?.maxYears ?? 5,
    negosiasi: talks && (!pemula || year >= RULES.pemulaBertahap.negosiasi),
    aturanBaru: !pemula ? null : talks && year === RULES.pemulaBertahap.negosiasi ? 'negosiasi' : year === RULES.pemulaBertahap.efekTertunda ? 'efekTertunda' : null,
    points: SCORE,
    practice: room.inPractice,
    options: { ...s.options },
    tempo: s.tempo,
    phaseEndsAt: s.phaseEndsAt,
    pausedMs: s.pausedMs,
    stepStartedAt: s.telemetry.current?.startedAt ?? null,
    stats,
    index,
    ending: !game || index === null ? null : game.collapses.length ? 'kolaps' : endingAt(index),
    crisis,
    pemilu: !!game && s.phase === 'tahun' && !room.inPractice && year === game.maxYears && !resolvedView,
    teams: ROLES.map(role => ({
      role,
      label: ROLE_LABEL[role],
      offline: s.offlineRoles.includes(role),
      locked: !!s.locked[role],
      ready: room.isReady(role),
      proposers: room.members(role).filter(p => s.proposals[p.id]).length,
      members: room.members(role).length,
      finalDone: !!s.finals[role],
    })),
    // The Meja Lobi is public: everyone sees agreed pacts, and broken ones are torn up at the reveal.
    pacts: s.phase === 'tahun' ? room.pactsThisYear().filter(p => p.status === 'disepakati').map(p => pactView(room, p)) : [],
    reveal: resolvedView && s.phase === 'tahun' ? asYear(revealView(room), year) : null,
    frontPage: s.step === 'koran' ? asYear(s.years.at(-1)?.frontPage ?? null, year) : null,
    growth: s.step === 'koran' && game && !room.inPractice
      ? [{ year: 0, stats: publicStats(INITIAL_STATS, 3) }, ...game.log.map(l => ({ year: l.year, stats: publicStats(l.statsAfter, l.bungaAfter) }))]
      : null,
    results: resultsView(room),
    debrief: s.phase === 'selesai' ? debriefView(s, room.pactTally()) : null,
    quiz: quizSummary(room),
  };
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : null);

export function quizSummary(room: Room): QuizSummary | null {
  const s = room.state;
  if (!s.options.kuis) return null;
  const entries = Object.values(s.quiz);
  const pra = entries.filter(e => e.pra).map(e => e.pra!);
  const pasca = entries.filter(e => e.pasca).map(e => e.pasca!);
  let results: QuizSummary['results'] = null;
  if (s.phase === 'selesai') {
    const reveal = !!s.debrief?.quizReveal;
    const paired = entries.filter(e => e.pra && e.pasca);
    const mean = (list: number[][]) => (list.length ? Math.round((list.reduce((a, l) => a + quizScore(l), 0) / list.length / QUIZ.length) * 100) : null);
    results = {
      questions: QUIZ.map((q, i) => ({
        id: q.id,
        concept: q.concept,
        text: q.text,
        praPct: pct(pra.filter(a => a[i] === q.correct).length, pra.length),
        pascaPct: pct(pasca.filter(a => a[i] === q.correct).length, pasca.length),
        answer: reveal ? { option: q.options[q.correct]!, explanation: q.explanation } : null,
      })),
      praMean: mean(pra),
      pascaMean: mean(pasca),
      paired: paired.length,
      gain: paired.length ? mean(paired.map(e => e.pasca!))! - mean(paired.map(e => e.pra!))! : null,
    };
  }
  return { eligible: s.players.length, praDone: pra.length, pascaDone: pasca.length, results };
}

/** Stamps the displayed year on a record, so the practice reads as year 0. */
const asYear = <T extends { year: number }>(record: T | null, year: number): T | null => (record ? { ...record, year } : null);

const deciding = (room: Room) => room.phase === 'tahun' && !!room.step && DECIDING_STEPS.includes(room.step);

export function hostView(room: Room): HostView {
  const s = room.state;
  const spokespeople: Partial<Record<Role, string>> = {};
  for (const role of ROLES) {
    const spokesperson = room.spokesperson(role);
    if (spokesperson) spokespeople[role] = spokesperson.id;
  }
  let console: HostView['console'] = null;
  if (deciding(room) || s.phase === 'tebak') {
    const decisions: Partial<Record<Role, DecisionContext>> = {};
    if (deciding(room)) for (const role of ROLES) decisions[role] = decisionContext(room, role);
    const agendaOptions = {} as Record<Role, { id: string; name: string }[]>;
    for (const role of ROLES) agendaOptions[role] = agendasForRole(role).map(a => ({ id: a.id, name: a.name }));
    console = { decisions, agendaOptions };
  }
  return {
    ...common(room),
    players: s.players.map(p => ({ id: p.id, nickname: p.nickname, role: p.role, connected: p.connections > 0 })),
    offlineRoles: [...s.offlineRoles],
    spokespeople,
    history: s.phase === 'selesai' ? history(s) : null,
    quizRows: s.phase === 'selesai' && s.options.kuis
      ? s.players.map(p => {
          const q = s.quiz[p.id] ?? {};
          return { nickname: p.nickname, role: p.role, pra: q.pra ?? null, pasca: q.pasca ?? null, praScore: q.pra ? quizScore(q.pra) : null, pascaScore: q.pasca ? quizScore(q.pasca) : null };
        })
      : null,
    survey: s.phase === 'selesai' && s.surveyOpen
      ? { ...surveySummary(room), comments: Object.values(s.survey).map(e => e.comment).filter((c): c is string => !!c) }
      : null,
    report: s.phase === 'selesai' ? sessionReport(room, { includeComments: true }) : null,
    console,
  };
}

/** Parts every phone shares, built once per broadcast instead of once per phone. */
export interface ViewCache {
  common?: Common;
  decisions: Map<Role, DecisionContext>;
}

export const newViewCache = (): ViewCache => ({ decisions: new Map() });

export function playerView(room: Room, playerId: string, cache: ViewCache = newViewCache()): PlayerView {
  const s = room.state;
  const player = room.player(playerId);
  const role = player.role;
  const game = s.game;
  const base = (cache.common ??= common(room));
  const spokesperson = role ? room.spokesperson(role) : undefined;

  let team: PlayerView['team'] = null;
  if (role) {
    const agendaId = game && s.phase !== 'gabung' ? game.agendas[role] : null;
    const agenda = agendaId ? getAgenda(agendaId) : null;
    const resolvedView = s.step === 'pengungkapan' || s.step === 'koran' || s.phase === 'tebak' || s.phase === 'selesai';
    // The engine opens the next year at once; the year-end screens still show the one that just ended.
    const onScreen = game && resolvedView && game.log.length ? { ...game, stats: game.log.at(-1)!.statsAfter } : game;
    const tally = room.pactTally()[role];
    const resourceStat = OWN_RESOURCE[role];
    let resource: NonNullable<PlayerView['team']>['resource'] = null;
    if (resourceStat && game) {
      const last = game.log.at(-1);
      const value = resolvedView && last ? last.statsAfter[resourceStat] : game.stats[resourceStat];
      // Counted like the board in the reveal: from what the crisis left, which is what the phone showed until now.
      const change = resolvedView && s.phase === 'tahun' && last
        ? last.statsAfter[resourceStat] - afterCrisis(game.log.at(-2)?.statsAfter ?? INITIAL_STATS, last.openingDeltas)[resourceStat] : null;
      const pemulaChange = isPemula(game) ? change : null;
      resource = { stat: resourceStat, label: STAT_NAME[resourceStat], value, change, why: pemulaChange === null ? null : noteOn(resourceStat, pemulaChange, last!) };
    }
    team = {
      role,
      label: ROLE_LABEL[role],
      members: room.members(role).map(p => p.nickname),
      spokesperson: spokesperson?.nickname ?? null,
      agenda: agenda && onScreen ? {
        name: agenda.name, description: agenda.description, status: agenda.status(onScreen), achieved: agenda.achieved(onScreen),
        mission: missionView(onScreen, role, resolvedView && s.phase === 'tahun'),
      } : null,
      choice: game && resolvedView && s.phase === 'tahun' ? choiceView(game, role) : null,
      promises: { ...tally, points: tally.kept * SCORE.pactKept + tally.broken * SCORE.pactBroken },
      resource,
    };
  }

  let decision: PlayerView['decision'] = null;
  if (role && deciding(room)) {
    let context = cache.decisions.get(role);
    if (!context) cache.decisions.set(role, (context = decisionContext(room, role)));
    decision = { ...context, myProposal: s.proposals[playerId]?.decision ?? null, missions: missionPreviews(s.game!, role) };
  }

  let lobby: PlayerView['lobby'] = null;
  if (role && s.phase === 'tahun' && s.step === 'lobi') {
    const terms = {} as Record<Role, { id: string; text: string }[]>;
    const mode = game?.mode ?? 'lanjutan';
    const crisisId = game?.crisisId ?? null;
    for (const r of ROLES) terms[r] = termsForRole(r, mode).map(t => ({ id: t.id, text: pactTermText(t.id, crisisId) }));
    const suggestions: NonNullable<PlayerView['lobby']>['suggestions'] = [];
    const add = (mine: PactTermId, theirs: PactTermId) =>
      suggestions.push({ to: PACT_TERMS[theirs].role, fromTerm: mine, toTerm: theirs, fromText: pactTermText(mine, crisisId), toText: pactTermText(theirs, crisisId) });
    if (mode === 'pemula' && game) {
      // A promise already made comes before the choice so far: a second one of something else could not be kept.
      const promised = s.pacts.filter(p => p.year === game.year && p.status === 'disepakati').map(p => (p.from === role ? p.fromTerm : p.to === role ? p.toTerm : null)).find(term => term);
      const chosen = game.hands[role].find(id => slotTerm(role, id) === promised) ?? (room.members(role).some(p => s.proposals[p.id]) ? room.majority(role).cardId : null);
      for (const other of ROLES.filter(r => r !== role)) for (const [mine, theirs] of goodPairs(game, role, other, chosen)) add(mine, theirs);
    } else {
      for (const deal of SUGGESTED_DEALS) {
        const [mine, theirs] = PACT_TERMS[deal.a].role === role ? [deal.a, deal.b] : PACT_TERMS[deal.b].role === role ? [deal.b, deal.a] : [null, null];
        if (mine && theirs) add(mine, theirs);
      }
    }
    const choices: NonNullable<PlayerView['lobby']>['choices'] = {};
    if (mode === 'pemula' && game) {
      for (const r of ROLES) {
        for (const cardId of game.hands[r]) {
          const { name, effects, delayed, gamble } = cardView(game, r, cardId);
          choices[slotTerm(r, cardId)] = { cardId, name, effects, delayed, gamble };
        }
      }
    }
    lobby = { terms, suggestions, choices, maxPacts: MAX_PACTS_PER_TEAM };
  }

  let final: PlayerView['final'] = null;
  if (role && s.phase === 'tebak') {
    const options = {} as Record<Role, { id: string; name: string; description: string }[]>;
    for (const r of ROLES) if (r !== role) options[r] = agendasForRole(r).map(a => ({ id: a.id, name: a.name, description: a.description }));
    final = { options, mine: s.finals[role] ?? null };
  }

  // A team sees its own pending offers as well as the public table.
  const ownPacts = role && s.phase === 'tahun'
    ? room.pactsThisYear().filter(p => (p.from === role || p.to === role) && p.status !== 'disepakati').map(p => pactView(room, p))
    : [];

  let myQuiz: PlayerView['myQuiz'] = null;
  if (s.options.kuis) {
    const mine = s.quiz[playerId] ?? {};
    const open = room.openQuiz(playerId);
    const scores = mine.pasca ? { pra: mine.pra ? quizScore(mine.pra) : null, pasca: quizScore(mine.pasca) } : null;
    myQuiz = {
      open,
      questions: open ? QUIZ.map(q => ({ id: q.id, text: q.text, options: q.options })) : [],
      done: { pra: !!mine.pra, pasca: !!mine.pasca },
      scores,
      review: mine.pasca && s.debrief?.quizReveal
        ? QUIZ.map((q, i) => ({ text: q.text, correct: q.options[q.correct]!, explanation: q.explanation, pra: mine.pra?.[i] ?? null, pasca: mine.pasca![i]!, right: q.correct }))
        : null,
    };
  }

  const mySurvey: PlayerView['mySurvey'] = s.phase === 'selesai' && s.surveyOpen
    ? { open: room.surveyOpenFor(playerId), done: !!s.survey[playerId], questions: SURVEY.map(q => ({ ...q })) }
    : null;

  return {
    ...base,
    myQuiz,
    mySurvey,
    pacts: [...base.pacts, ...ownPacts],
    me: { id: player.id, nickname: player.nickname, role, isSpokesperson: !!role && spokesperson?.id === player.id },
    team,
    decision,
    lobby,
    final,
  };
}

const slotTerm = (role: Role, cardId: string) => termsForRole(role, 'pemula').find(t => t.slot === cardId.slice(-1))!.id;

type MissionView = NonNullable<NonNullable<PlayerView['team']>['agenda']>['mission'];

/** The team's mission on the board on screen and, at the year's end, on the board its choices started from. */
function missionView(onScreen: GameState, role: Role, yearEnd: boolean): MissionView {
  const mission = isPemula(onScreen) ? MISSIONS[onScreen.agendas[role]] : undefined;
  if (!mission) return null;
  const log = onScreen.log.at(-1);
  let before: NonNullable<MissionView>['before'] = null;
  if (yearEnd && log) {
    const earlier = onScreen.log.slice(0, -1);
    const stats = afterCrisis(earlier.at(-1)?.statsAfter ?? INITIAL_STATS, log.openingDeltas);
    const cardId = log.decisions[role].cardId;
    // A bribe that came out was never counted.
    const counted = cardId && !(isBribe(getCard(cardId)) && !log.deltas.some(d => d.cause === 'lobi:berhasil'));
    // One that worked last year still counted when this year's choices were made, even if it came out since.
    const exposed = log.deltas.some(d => d.cause === 'lobi:terbongkarSusulan') ? 1 : 0;
    const played = counted ? countCard(onScreen.counters, getCard(cardId), -1) : onScreen.counters;
    const counters = {
      ...played,
      lobiAman: played.lobiAman + exposed,
      hargaPernahBahaya: earlier.some(l => l.statsAfter.harga >= 7),
      kerjaPernahRendah: earlier.some(l => l.statsAfter.kerja <= 5),
    };
    before = { goals: mission.goals(stats, counters), achieved: getAgenda(onScreen.agendas[role]).achieved({ ...onScreen, stats, counters, collapses: [] }) };
  }
  return { plain: mission.plain, goals: mission.goals(onScreen.stats, onScreen.counters), before };
}

function missionPreviews(game: GameState, role: Role): Record<string, MissionMove[]> {
  const mission = isPemula(game) ? MISSIONS[game.agendas[role]] : undefined;
  if (!mission) return {};
  const now = mission.goals(game.stats, game.counters);
  return Object.fromEntries(game.hands[role].map(id => {
    const card = getCard(id);
    const effects = cardEffects(game, card).now;
    const { modifier } = getCrisis(game.crisisId);
    const moves = (all: Effects, counters: GameState['counters']) => {
      const goalsAfter = (...rounds: Effects[]) => {
        const stats = { ...game.stats };
        for (const round of rounds) applyDeltas(stats, (Object.entries(round) as [Stat, number][]).map(([stat, amount]) => ({ stat, amount, cause: id })));
        return mission.goals(stats, counters);
      };
      const own = goalsAfter(all);
      // A mission checked at year end is won or lost with what lands by itself, so that decides it when it differs.
      const landed = goalsAfter(addUp(all, dueEffects(game)), modifier.kind === 'endOfYear' ? modifier.effects : {});
      return missionMoves(now, own.map((goal, i) => (goal.everyYear && goal.gap > 0 !== landed[i]!.gap > 0 ? landed[i]! : goal)));
    };
    const played = countCard(game.counters, card, 1);
    if (!isBribe(card)) return [id, moves(effects, played)];
    // Nobody knows beforehand how a bribe goes, so the mission is told both ways.
    return [id, [
      ...moves(addUp(effects, RULES.suap.berhasil), played).map(m => ({ ...m, kalau: 'berhasil' as const })),
      ...moves(addUp(effects, RULES.suap.ketahuan), game.counters).map(m => ({ ...m, kalau: 'ketahuan' as const })),
    ]];
  }));
}

/** What the team's own response did in the year that just ended, and what it still has coming. */
function choiceView(game: GameState, role: Role): NonNullable<PlayerView['team']>['choice'] {
  const log = game.log.at(-1);
  const cardId = log?.decisions[role].cardId;
  if (!isPemula(game) || !log) return null;
  const did = (...causes: string[]) => effectViews(addUp(...log.deltas.filter(d => causes.includes(d.cause)).map(d => ({ [d.stat]: d.amount }))));
  const susulan = role === 'pengusaha' ? did('lobi:terbongkarSusulan') : [];
  if (!cardId) return susulan.length ? { effects: [], delayed: [], suap: null, susulan } : null;
  const cause = `kartu:${cardId}`;
  const bribe = isBribe(getCard(cardId));
  return {
    effects: bribe ? did(cause, 'lobi:berhasil', 'lobi:terbongkar') : did(cause),
    delayed: game.pipeline.filter(e => e.cause === cause).flatMap(e => effectViews(e.effects)),
    suap: !bribe ? null : log.deltas.some(d => d.cause === 'lobi:berhasil') ? 'berhasil' : 'ketahuan',
    susulan,
  };
}

const GOOD_WHEN_UP: Partial<Record<Stat, number>> = { harga: -1, kerja: 1, kas: 1, kepercayaan: 1, keresahan: -1 };

/** How good a response is for the country, from the effects printed on it. */
function countryScore(cardId: string): number {
  const card = getCard(cardId);
  const all = [card.effects, ...(card.delayed ?? []).map(d => d.effects)];
  return all.reduce((sum, fx) => sum + Object.entries(fx).reduce((a, [stat, n]) => a + (GOOD_WHEN_UP[stat as Stat] ?? 0) * (n ?? 0), 0), 0);
}

/**
 * Pemula suggestions: the two pairings of this team's and the other team's responses best for the country.
 * Once the team has chosen, it offers that choice: a ready-made deal should not cost it its own plan.
 */
function goodPairs(game: GameState, mine: Role, theirs: Role, chosen: string | null): [PactTermId, PactTermId][] {
  const pairs = (chosen ? [chosen] : game.hands[mine]).flatMap(a => game.hands[theirs].map(b => ({ a, b, score: countryScore(a) + countryScore(b) })));
  return pairs.sort((x, y) => y.score - x.score).slice(0, 2).map(p => [slotTerm(mine, p.a), slotTerm(theirs, p.b)]);
}
