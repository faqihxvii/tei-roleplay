import { useEffect, useRef, useState } from 'react';
import type { ClientMessage, ServerMessage } from '../../room/src/protocol';
import type { PemainSederhana } from '../../room/src/sederhana/tampilan';
import type { PlayerView } from '../../room/src/views';
import { useHaptics } from './haptics';
import { BriefingScreen } from './phone/Briefing';
import { Cast } from './phone/Cast';
import { GuessScreen } from './phone/Guess';
import { JoinForm } from './phone/Join';
import { ResultsScreen } from './phone/Results';
import { Screen } from './phone/Screen';
import { PhoneShell } from './phone/Shell';
import type { Send } from './phone/types';
import { WaitingScreen } from './phone/Waiting';
import { useTitleFocus } from './phone/year/useTitleFocus';
import { YearScreen } from './phone/year/YearScreen';
import { QuizForm } from './Quiz';
import { PhoneSederhana } from './sederhana/PhoneSederhana';
import { StepAnnouncer, TeiLogo } from './shared';
import { storage, useClockOffset, useRoomSocket } from './socket';
import { phaseOf, whereLabel } from './text';

// The phone controller: this file keeps the connection and the session, and picks the screen. The
// screens are in phone/ (around the game) and phone/year/ (the five steps of a year).

type Session = { code: string; nickname?: string; token?: string };

const tokenKey = (code: string) => `tei:pemain:${code}`;

function initialSession(): Session | null {
  const code = new URLSearchParams(location.search).get('r')?.trim().toUpperCase() ?? '';
  const token = code ? storage.get(tokenKey(code)) : null;
  return code && token ? { code, token } : null;
}

export function Phone() {
  const [session, setSession] = useState<Session | null>(initialSession);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [view, setView] = useState<PlayerView | PemainSederhana | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [kicked, setKicked] = useState(false);
  useHaptics(view && !('jenis' in view) ? view : null);
  const clock = useClockOffset();

  const hello = (): ClientMessage | null => {
    const s = sessionRef.current;
    if (!s) return null;
    return s.token ? { t: 'resume', code: s.code, token: s.token } : { t: 'join', code: s.code, nickname: s.nickname ?? '' };
  };

  const onMessage = (message: ServerMessage) => {
    switch (message.t) {
      case 'welcome':
        if (message.as === 'player') {
          const code = sessionRef.current!.code;
          storage.set(tokenKey(code), message.token);
          setSession({ code, token: message.token });
          history.replaceState(null, '', `/?r=${code}`);
          setError(null);
        }
        break;
      case 'player-state': {
        clock.sync(message.now);
        setView(message.view);
        break;
      }
      case 'left':
        if (sessionRef.current) storage.remove(tokenKey(sessionRef.current.code));
        setSession(null);
        setView(null);
        break;
      case 'kicked':
        if (sessionRef.current) storage.remove(tokenKey(sessionRef.current.code));
        setKicked(true);
        break;
      case 'error':
        if (!view || message.code === 'token-salah' || message.code === 'ruangan-tidak-ada') {
          if (sessionRef.current) storage.remove(tokenKey(sessionRef.current.code));
          setSession(null);
          setView(null);
          setError(message.message);
        } else {
          setNotice(message.message);
        }
        break;
    }
  };

  const { status, send } = useRoomSocket(hello, onMessage, !!session && !kicked);

  /** Gives the seat back. The form returns once the server says `left`, so no empty seat stays behind. */
  const leave = status === 'terhubung' ? () => send({ t: 'leave' }) : null;

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  if (kicked) {
    return (
      <main className="phone" data-phase="muda">
        <header className="masthead"><TeiLogo /></header>
        <Screen
          title="Kamu dikeluarkan dari ruangan"
          action={<button type="button" className="btn primary" onClick={() => { setKicked(false); setSession(null); setView(null); }}>Masuk lagi</button>}
        >
          <p>Kalau ini keliru, bicaralah dengan fasilitator, lalu masuk lagi.</p>
        </Screen>
      </main>
    );
  }

  // A phone that reloads is already in the room: no form to fill in, only a moment to reconnect.
  if (session?.token && !view) {
    return (
      <main className="phone" data-phase="muda">
        <header className="masthead"><TeiLogo /></header>
        <Screen title={`Kembali ke ruangan ${session.code}`}>
          <p role="status">{status === 'terputus' ? 'Sinyal putus. Menyambung ulang…' : 'Sebentar, sedang menyambung…'}</p>
          <Cast />
        </Screen>
      </main>
    );
  }

  if (!session || !view) {
    return <JoinForm busy={!!session} error={error} onJoin={(code, nickname) => { setError(null); setSession({ code, nickname }); }} />;
  }

  const banners = (
    <>
      {status !== 'terhubung' && <p className="banner" role="status">{status === 'terputus' ? 'Sinyal putus. Menyambung ulang…' : 'Menghubungkan…'}</p>}
      {notice && <p className="banner warn" role="alert">{notice}</p>}
    </>
  );
  if ('jenis' in view) {
    return (
      <main className="phone sederhana" data-phase={view.phase !== 'tahun' ? 'muda' : view.step === 'janji' ? 'rapat' : view.step === 'pilih' ? 'pengesahan' : 'lobi'}>
        {banners}
        <PhoneSederhana view={view} send={send} now={clock.now} onLeave={leave} />
      </main>
    );
  }

  return (
    <main className="phone" data-phase={phaseOf(view)}>
      {banners}
      <StepAnnouncer label={whereLabel(view)} />
      <PhoneShell view={view} now={clock.now}><CurrentScreen view={view} send={send} now={clock.now} onLeave={leave} /></PhoneShell>
    </main>
  );
}

function CurrentScreen({ view, send, now, onLeave }: { view: PlayerView; send: Send; now: () => number; onLeave: (() => void) | null }) {
  // The pre quiz runs from the waiting room into the briefing, so it is held here, above both.
  const [inQuiz, setInQuiz] = useState(false);
  const quiz = view.myQuiz?.open === 'pra' ? view.myQuiz : null;
  useTitleFocus(quiz && inQuiz ? 'kuis' : 'layar');
  if (quiz && inQuiz) return <QuizForm quiz={quiz} send={send} draftKey={`${view.code}:${view.me.id}`} onExit={() => setInQuiz(false)} />;
  const onQuiz = quiz ? () => setInQuiz(true) : undefined;
  if (!view.team || view.phase === 'gabung') return <WaitingScreen view={view} onQuiz={onQuiz} onLeave={onLeave} />;
  if (view.phase === 'briefing') return <BriefingScreen view={view} onQuiz={onQuiz} />;
  if (view.phase === 'tebak') return <GuessScreen view={view} send={send} />;
  if (view.phase === 'selesai') return <ResultsScreen view={view} send={send} />;
  return <YearScreen view={view} send={send} now={now} />;
}
