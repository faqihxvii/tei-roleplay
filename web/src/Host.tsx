import { useEffect, useRef, useState } from 'react';
import { LATEST_PACK, PACK_CHOICES } from '../../engine/src/content/packList';
import { ROLES } from '../../engine/src/types';
import type { ClientMessage, ServerMessage } from '../../room/src/protocol';
import type { HostSederhana as SederhanaView } from '../../room/src/sederhana/tampilan';
import type { HostView } from '../../room/src/views';
import { useHostAudio } from './audio/useHostAudio';
import { AvControls, Console, useConsoleToggle } from './Console';
import { DebriefScreen } from './Debrief';
import { QuizCount } from './QuizResults';
import { Portrait, usePreloadedPhotos } from './art';
import { Diorama } from './Diorama';
import { ReactionLayer, useReactionLayer } from './Reactions';
import { Board, BoardLegend, StepAnnouncer, TeiLogo } from './shared';
import { phaseOf, whereLabel } from './text';
import { EdisiKhusus } from './EdisiKhusus';
import { briefingLines } from './hostText';
import { GuessScreen, TopBar, YearScreen } from './MainScreens';
import { PemulaYear } from './PemulaYear';
import { JoinPanel, Teams } from './lobi';
import { Adegan } from './sederhana/Adegan';
import { fase, HostSederhana } from './sederhana/HostSederhana';
import { storage, useClockOffset, useRoomSocket } from './socket';

// The projected main screen. Before the game it doubles as the team console (room code, QR,
// drag-and-drop teams); once the game runs, facilitator controls live in the K overlay.

const hostKey = (code: string) => `tei:host:${code}`;
const codeFromUrl = () => new URLSearchParams(location.search).get('r')?.toUpperCase() ?? '';

/** Said by CSS alone, on a window too narrow for the main screen. */
export function Host() {
  return <><p className="narrow-note" role="note">Layar ini untuk laptop atau proyektor. Lebarkan jendelanya; pemain masuk lewat kode QR.</p><HostApp /></>;
}

function HostApp() {
  usePreloadedPhotos();
  const [code, setCode] = useState(codeFromUrl);
  const token = code ? storage.get(hostKey(code)) : null;

  if (!code || !token) {
    return <CreateRoom onCreated={(newCode, hostToken) => {
      storage.set(hostKey(newCode), hostToken);
      history.replaceState(null, '', `/host?r=${newCode}`);
      setCode(newCode);
    }} />;
  }
  return <HostRoom code={code} token={token} onLost={() => { storage.remove(hostKey(code)); history.replaceState(null, '', '/host'); setCode(''); }} />;
}

/** The simple game first; the full one stays a link away (`?versi=lengkap`) until this one has proven itself. */
function CreateRoom(props: { onCreated: (code: string, hostToken: string) => void }) {
  return new URLSearchParams(location.search).get('versi') === 'lengkap' ? <CreateLengkap {...props} /> : <CreateSederhana {...props} />;
}

function CreateSederhana({ onCreated }: { onCreated: (code: string, hostToken: string) => void }) {
  const { busy, error, create } = useCreate(onCreated);
  return (
    <main className="host create" data-phase="muda">
      <div className="create-intro">
        <TeiLogo />
        <h1 className="chapter-question">Bantu negara, atau ambil untung?</h1>
        <p className="chapter-hint">Lima tim, lima krisis, sekitar 20 menit. Kumpulkan 2 koin sebelum nyawa negara habis.</p>
        {error && <p className="text-danger font-bold" role="alert">{error}</p>}
        <button type="button" className="btn primary big" onClick={() => create({ mode: 'sederhana' })} disabled={busy}>{busy ? 'Membuka…' : 'Buka ruangan'}</button>
        <a href="/host?versi=lengkap">Buka versi lengkap (lama)</a>
      </div>
      <Adegan id="tujuan" />
    </main>
  );
}

function useCreate(onCreated: (code: string, hostToken: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async (options: object) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(options) });
      const body = (await res.json()) as { code?: string; hostToken?: string; message?: string };
      if (!res.ok || !body.code || !body.hostToken) throw new Error(body.message ?? 'Ruangan gagal dibuat.');
      onCreated(body.code, body.hostToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ruangan gagal dibuat.');
      setBusy(false);
    }
  };
  return { busy, error, create };
}

function CreateLengkap({ onCreated }: { onCreated: (code: string, hostToken: string) => void }) {
  const [mode, setMode] = useState<'pemula' | 'lanjutan'>('pemula');
  const [crisisPack, setCrisisPack] = useState(LATEST_PACK);
  const [oknum, setOknum] = useState(false);
  const [santai, setSantai] = useState(false);
  const [latihan, setLatihan] = useState(true);
  const [kuis, setKuis] = useState(false);
  const { busy, error, create } = useCreate(onCreated);

  return (
    <main className="host create" data-phase="muda">
      <div className="create-intro">
        <TeiLogo />
        <h1 className="chapter-question">Buka ruangan baru</h1>
        <p className="chapter-hint">Lima tim memerintah satu negara selama lima tahun. Pilih cara bermain kelas ini.</p>
        <div className="cast-row" aria-hidden="true">
          {ROLES.map(role => <Portrait key={role} role={role} className="cast-face" />)}
        </div>
        {error && <p className="text-danger font-bold" role="alert">{error}</p>}
        <button className="btn primary big" onClick={() => create({ mode, crisisPack, oknum, latihan, kuis, tempo: santai ? 'santai' : 'normal' })} disabled={busy}>{busy ? 'Membuka…' : 'Buka ruangan'}</button>
      </div>
      <div className="create-options">
        <fieldset>
          <legend>Tingkat kesulitan</legend>
          <div className="check-grid">
            <label className="check">
              <input type="radio" name="mode" checked={mode === 'pemula'} onChange={() => setMode('pemula')} />
              <span><strong>Pemula.</strong> Setiap tim memilih satu dari tiga tindakan, dengan akibat yang tertulis jelas. Aturan baru muncul satu per satu: saling janji di tahun 2, hasil tahun depan di tahun 3.</span>
            </label>
            <label className="check">
              <input type="radio" name="mode" checked={mode === 'lanjutan'} onChange={() => setMode('lanjutan')} />
              <span><strong>Lanjutan.</strong> Kartu kebijakan, pajak, bunga, harga, upah dan konsumsi, kekuatan khusus, lalu tebak agenda di akhir.</span>
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Paket krisis</legend>
          <div className="check-grid">
            {PACK_CHOICES.map(pack => (
              <label key={pack.id} className="check">
                <input type="radio" name="crisisPack" checked={crisisPack === pack.id} onChange={() => setCrisisPack(pack.id)} />
                <span><strong>{pack.title}.</strong> {pack.blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Tambahan</legend>
          <div className="check-grid">
            <label className="check">
              <input type="checkbox" checked={latihan} onChange={e => setLatihan(e.target.checked)} />
              <span><strong>Tahun 0 latihan.</strong> {mode === 'pemula' ? 'Satu putaran percobaan, sekitar 2 menit.' : 'Satu putaran terpandu 3 menit.'} Hasilnya dibuang.</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={kuis} onChange={e => setKuis(e.target.checked)} />
              <span><strong>Kuis pra/pasca.</strong> Lima soal di HP sebelum dan sesudah bermain.</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={santai} onChange={e => setSantai(e.target.checked)} />
              <span><strong>Tempo Santai.</strong> Waktu diskusi tim 50% lebih lama.</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={oknum} onChange={e => setOknum(e.target.checked)} />
              <span><strong>Mode Oknum.</strong> Satu tim diam-diam ingin negara kolaps.</span>
            </label>
          </div>
        </fieldset>
      </div>
    </main>
  );
}

function HostRoom({ code, token, onLost }: { code: string; token: string; onLost: () => void }) {
  const [anyView, setView] = useState<HostView | SederhanaView | null>(null);
  const sederhana = anyView && 'jenis' in anyView ? anyView : null;
  const view = anyView && !('jenis' in anyView) ? anyView : null;
  const [notice, setNotice] = useState<string | null>(null);
  const clock = useClockOffset();
  const [consoleOpen, setConsoleOpen] = useConsoleToggle();
  const reactions = useReactionLayer();

  const onMessage = (message: ServerMessage) => {
    if (message.t === 'reaction') {
      reactions.push(message.kind, message.role);
    } else if (message.t === 'host-state') {
      clock.sync(message.now);
      setView(message.view);
    } else if (message.t === 'error') {
      if (message.code === 'ruangan-tidak-ada' || message.code === 'bukan-host') onLost();
      else setNotice(message.message);
    }
  };
  const { status, send: sendNow } = useRoomSocket((): ClientMessage => ({ t: 'host', code, token }), onMessage, true);
  // Over the internet the next step takes a moment to appear, and an impatient second press on
  // "Lanjut" would skip a whole step. One press per step; after 3 seconds without an answer, try again.
  const moved = useRef({ from: '', at: 0 });
  const send = (message: ClientMessage) => {
    if (message.t === 'next' && (view || sederhana)) {
      const from = view ? [view.phase, view.practice, view.year, view.step].join('/') : [sederhana!.phase, sederhana!.tahun, sederhana!.step].join('/');
      if (moved.current.from === from && Date.now() - moved.current.at < 3000) return;
      moved.current = { from, at: Date.now() };
    }
    sendNow(message);
  };
  const printing = new URLSearchParams(location.search).get('cetak') === 'edisi';
  // The print tab stays silent; only the projected screen plays sound (GDD, "Audio").
  useHostAudio(view, clock.now, !printing);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  if (sederhana) {
    return (
      <main className="host sederhana" data-phase={fase(sederhana)}>
        {status !== 'terhubung' && <p className="banner" role="status">Koneksi server putus. Menyambung ulang…</p>}
        {notice && <p className="banner warn" role="alert">{notice}</p>}
        <ReactionLayer floating={reactions.floating} counts={reactions.counts} />
        <HostSederhana view={sederhana} now={clock.now} send={send} />
      </main>
    );
  }
  if (!view) return <main className="host items-center justify-center" data-phase="muda"><p className="chapter-hint">Menghubungkan ke ruangan {code}…</p></main>;
  if (printing) return <EdisiKhusus view={view} />;

  return (
    <main className="host" data-phase={phaseOf(view)}>
      {status !== 'terhubung' && <p className="banner" role="status">Koneksi server putus. Menyambung ulang…</p>}
      {notice && <p className="banner warn" role="alert">{notice}</p>}
      <StepAnnouncer label={whereLabel(view)} />
      <ReactionLayer floating={reactions.floating} counts={reactions.counts} />
      {view.phase === 'gabung' && <Lobby view={view} send={send} />}
      {view.phase === 'briefing' && <Briefing view={view} send={send} />}
      {view.phase === 'tahun' && (view.options.mode === 'pemula' ? <PemulaYear view={view} now={clock.now} send={send} /> : <YearScreen view={view} now={clock.now} send={send} />)}
      {view.phase === 'tebak' && <GuessScreen view={view} send={send} />}
      {view.phase === 'selesai' && view.debrief && <DebriefScreen view={view} send={send} consoleOpen={consoleOpen} />}
      {view.phase !== 'gabung' && (
        <button className="console-toggle" onClick={() => setConsoleOpen(!consoleOpen)} aria-expanded={consoleOpen}>
          Konsol <kbd>K</kbd>
        </button>
      )}
      <Console view={view} send={send} open={consoleOpen} onOpenChange={setConsoleOpen} />
    </main>
  );
}

function Lobby({ view, send }: { view: HostView; send: (m: ClientMessage) => void }) {
  const offline = view.players.filter(p => !p.connected).length;
  return (
    <>
      <div className="lobby-top">
        <JoinPanel code={view.code} />
        <section className="card lobby-start">
          <div>
            <p className="count"><strong>{view.players.length}</strong> pemain{offline > 0 && `, ${offline} terputus`}</p>
            <QuizCount view={view} stage="pra" />
          </div>
          <p className="chips-row">
            <span className="tag soft">{view.options.mode === 'lanjutan' ? 'Lanjutan' : 'Pemula'}</span>
            <span className="tag soft">{PACK_CHOICES.find(pack => pack.id === (view.options.crisisPack ?? 'klasik'))?.title ?? 'Klasik'}</span>
            {view.options.oknum && <span className="tag">Mode Oknum</span>}
          </p>
          <div className="lobby-assign">
            <button className="btn" onClick={() => send({ t: 'assign', mode: 'acak' })} disabled={!view.players.length}>Bagi acak</button>
            <button className="btn" onClick={() => send({ t: 'assign', mode: 'seimbang' })} disabled={!view.players.length}>Bagi seimbang</button>
          </div>
          <button className="btn primary big" onClick={() => send({ t: 'startBriefing' })} disabled={!view.players.length}>Mulai briefing peran</button>
          <AvControls compact />
        </section>
      </div>
      <Teams view={view} editable send={send} />
      <p className="lobby-help">Seret nama ke tim lain, atau tekan ⇄ di samping nama. Bagi seimbang mempertahankan tim yang sudah diatur. Pemain tanpa tim masuk ke tim terkecil.</p>
    </>
  );
}

function Briefing({ view, send }: { view: HostView; send: (m: ClientMessage) => void }) {
  const actions = (
    <div className="briefing-actions">
      {view.options.latihan ? (
        <>
          <button className="btn primary big" onClick={() => send({ t: 'begin', practice: true })}>Mulai Tahun 0 (latihan)</button>
          <button className="btn big" onClick={() => send({ t: 'begin', practice: false })}>Lewati latihan</button>
        </>
      ) : (
        <button className="btn primary big" onClick={() => send({ t: 'begin', practice: false })}>Mulai Tahun 1</button>
      )}
      <QuizCount view={view} stage="pra" />
    </div>
  );
  if (view.options.mode === 'pemula') {
    // Goal, rules and points only; the meters explain themselves once the first crisis moves them.
    return (
      <>
        <TopBar view={view} />
        <section className="briefing-plain">
          <h1 className="chapter-question">Lima tim, satu negara.</h1>
          <ol>{briefingLines(view.points).map((line, i) => <li key={line}><span className="slot" aria-hidden="true">{i + 1}</span>{line}</li>)}</ol>
          {actions}
        </section>
        <div className="briefing-teams"><Teams view={view} /></div>
      </>
    );
  }
  return (
    <>
      <TopBar view={view} />
      <section className="briefing-hero">
        <div className="chapter-words">
          <h1 className="chapter-question">Baca kartu peranmu</h1>
          <p className="chapter-hint">Agenda rahasiamu ada di HP. Jangan perlihatkan ke tim lain.</p>
          {actions}
        </div>
        {view.stats && <Diorama stats={view.stats} />}
      </section>
      <Teams view={view} />
      {view.stats && (
        <section className="country-strip lesson" aria-label="Cara membaca papan negara">
          <BoardLegend />
          <Board stats={view.stats} strip />
        </section>
      )}
    </>
  );
}
