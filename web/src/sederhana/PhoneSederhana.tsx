import { useEffect, useState, type ReactNode } from 'react';
import type { Pilihan } from '../../../engine/src/sederhana/aturan';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import type { PemainSederhana } from '../../../room/src/sederhana/tampilan';
import { focusTitle, Screen } from '../phone/Screen';
import type { Send } from '../phone/types';
import { ReactionBar } from '../Reactions';
import { FaceCard, OptionTile, StepAnnouncer, Timer } from '../shared';
import { BUKA_MS, JEDA_AWAL_MS, Koin, NAMA_PILIHAN, Nyawa } from './bagian';

// The phone of Mode Sederhana: one question per step. Everything the whole class shares is on the
// projector; the phone holds the promise, the secret choice, and what it brought this team.

const JUDUL = { janji: 'Bicara dan berjanji', pilih: 'Pilih diam-diam', hasil: 'Hasil' } as const;
/** The scene after the reveal lasts this long on the projector (web/motion/daftar.js: teratasi, gagal). */
const ADEGAN_MS = 3500;

export function PhoneSederhana({ view, send, now, onLeave }: { view: PemainSederhana; send: Send; now: () => number; onLeave: (() => void) | null }) {
  const key = `${view.phase}:${view.step}:${view.tahun}`;
  useEffect(() => { const id = setTimeout(() => focusTitle()); return () => clearTimeout(id); }, [key]);
  const tunggu = useTunggu(view.step === 'hasil' ? key : view.phase === 'selesai' ? 'selesai' : null, view.step === 'hasil' ? JEDA_AWAL_MS + BUKA_MS * 5 + ADEGAN_MS : 4000);
  const koinku = view.tim.find(t => t.role === view.timku?.role);
  const h = view.hasil;
  // Nothing on the phone gives the result away before the projector does.
  const koin = koinku ? koinku.koin - Number(tunggu && view.step === 'hasil' && !!h?.dapatKoin.includes(koinku.role)) : 0;
  const nyawa = view.nyawa + Number(tunggu && view.step === 'hasil' && !!h && !h.teratasi);
  return (
    <>
      <StepAnnouncer label={view.step ? `Tahun ${view.tahun} · ${JUDUL[view.step]}` : view.phase === 'aturan' ? 'Cara main' : view.phase === 'selesai' ? 'Hasil akhir' : `Ruangan ${view.code}`} />
      <header className="phone-head">
        <div className="phone-head-row">
          <div className="phone-where"><p>{view.phase === 'tahun' ? `Tahun ${view.tahun} dari ${view.tahunAkhir}` : view.phase === 'aturan' ? 'Cara main' : view.phase === 'selesai' ? 'Hasil akhir' : `Ruangan ${view.code}`}</p></div>
          <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} />
        </div>
        {(view.phase === 'tahun' || view.phase === 'selesai') && <div className="sd-kantong"><Koin punya={koin} target={view.target} /><Nyawa sisa={nyawa} dari={view.nyawaAwal} /></div>}
      </header>
      <div className="phone-page"><Layar key={key} view={view} send={send} tunggu={tunggu} onLeave={onLeave} /></div>
    </>
  );
}

/** True for `ms` after `key` changes to something. */
function useTunggu(key: string | null, ms: number): boolean {
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const id = setTimeout(() => setDone(key), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return key !== null && done !== key;
}

function Layar({ view, send, tunggu, onLeave }: { view: PemainSederhana; send: Send; tunggu: boolean; onLeave: (() => void) | null }) {
  const tim = view.timku;
  if (!tim) return <Screen title={`Halo, ${view.aku.nickname}.`}><p>Tunggu fasilitator membagi tim.</p></Screen>;
  if (view.phase === 'gabung') {
    return (
      <Screen title={`Kamu di tim ${ROLE_LABEL[tim.role]}`} action={<><p className="dock-note">Tunggu fasilitator memulai.</p><button type="button" className="btn small" disabled={!onLeave} onClick={onLeave ?? undefined}>Bukan {view.aku.nickname}? Masuk dengan nama lain</button></>}>
        <FaceCard role={tim.role} expression="senang" tint="peran"><Anggota view={view} /></FaceCard>
      </Screen>
    );
  }
  if (view.phase === 'aturan') {
    return (
      <Screen title="Kumpulkan 2 koin sebelum negara runtuh" action={<p className="dock-note">Contohnya ada di layar depan.</p>}>
        <dl className="card sd-aturan-hp">
          <div><dt>Bantu negara</dt><dd>0 koin.</dd></div>
          <div><dt>Ambil untung</dt><dd>1 koin, kalau cukup tim lain membantu.</dd></div>
          <div><dt>Kurang yang membantu</dt><dd>Semua 0 koin, dan negara kehilangan 1 dari 3 nyawa.</dd></div>
        </dl>
        <p>Semua tim bisa menang bersama. Kalau negara runtuh, semua kalah.</p>
      </Screen>
    );
  }
  if (view.phase === 'selesai') return <Akhir view={view} send={send} tunggu={tunggu} />;
  if (view.step === 'janji') return <Janji view={view} send={send} />;
  if (view.step === 'pilih') return <Pilih view={view} send={send} />;
  return <Hasil view={view} send={send} tunggu={tunggu} />;
}

function Anggota({ view }: { view: PemainSederhana }) {
  return <ul className="members">{view.timku!.anggota.map(a => <li key={a.nickname}>{a.nickname}{a.aku && ' (kamu)'}</li>)}</ul>;
}

const Krisis = ({ view }: { view: PemainSederhana }) => (
  <p className="card sd-soal"><strong>{view.krisis!.judul}.</strong> Butuh {view.butuh} tim membantu.</p>
);

function Janji({ view, send }: { view: PemainSederhana; send: Send }) {
  const { role, opsi } = view.timku!;
  const janji = view.tim.find(t => t.role === role)!.janji;
  return (
    <Screen title="Apa janji timmu?" action={<p className="dock-note">Janji terlihat semua tim. Boleh diingkari, tetapi akan dicatat.</p>}>
      <Krisis view={view} />
      <fieldset className="tiles">
        <legend className="sr-only">Janji tim</legend>
        <OptionTile name="janji" checked={janji === 'bantu'} onChange={() => send({ t: 'janji', pilihan: 'bantu' })} title="Kami akan bantu" note={opsi!.bantu} />
        <OptionTile name="janji" checked={janji === 'untung'} onChange={() => send({ t: 'janji', pilihan: 'untung' })} title="Kami mau ambil untung" note={opsi!.untung} />
      </fieldset>
      <p>{view.tahun === view.tahunAkhir ? 'Ini tahun terakhir. Bicara dulu dengan tim lain: siapa yang membantu?' : 'Bicara dulu dengan tim lain: siapa membantu tahun ini, siapa tahun depan?'}</p>
    </Screen>
  );
}

function Pilih({ view, send }: { view: PemainSederhana; send: Send }) {
  const { opsi, suaraku, anggota, role } = view.timku!;
  const [draf, setDraf] = useState<Pilihan | null>(suaraku);
  const janji = view.tim.find(t => t.role === role)!.janji;
  const terkirim = suaraku !== null && draf === suaraku;
  // Between the tap and the room's answer; given up after a while, so a lost message can be sent again.
  const [mengirim, setMengirim] = useState(false);
  useEffect(() => {
    if (!mengirim) return;
    if (terkirim) return setMengirim(false);
    const id = setTimeout(() => setMengirim(false), 3000);
    return () => clearTimeout(id);
  }, [mengirim, terkirim]);
  const teman = anggota.filter(a => !a.aku);
  const suara = (p: Pilihan) => teman.filter(a => a.suara === p).length;
  return (
    <Screen
      title="Pilih diam-diam"
      action={<button type="button" className="btn primary" disabled={!draf || terkirim || mengirim} onClick={() => { if (draf) { send({ t: 'pilih', pilihan: draf }); setMengirim(true); } }}>{!draf ? 'Pilih salah satu dulu' : terkirim ? 'Terkirim' : mengirim ? 'Mengirim…' : suaraku ? 'Ganti pilihan' : 'Kirim pilihan'}</button>}
    >
      <Krisis view={view} />
      <fieldset className="tiles">
        <legend className="sr-only">Pilihan rahasia</legend>
        <OptionTile name="pilih" checked={draf === 'bantu'} onChange={() => setDraf('bantu')} title={opsi!.bantu} note="Bantu negara: 0 koin" votes={suara('bantu')} />
        <OptionTile name="pilih" checked={draf === 'untung'} onChange={() => setDraf('untung')} title={opsi!.untung} note={`Ambil untung: 1 koin, kalau ${view.butuh} tim lain membantu`} votes={suara('untung')} />
      </fieldset>
      <p role="status">{terkirim ? 'Terkirim. Masih bisa diganti sampai semua selesai memilih.' : janji ? `Tadi timmu berjanji: ${NAMA_PILIHAN[janji].toLowerCase()}.` : 'Timmu belum berjanji apa-apa.'}</p>
      {teman.length > 0 && <p className="text-xs">Suara terbanyak di timmu yang dipakai. Kalau seri, yang lebih dulu dipilih.</p>}
    </Screen>
  );
}

const Tunggu = ({ judul }: { judul: string }) => <Screen big title={judul}><p>Pilihan semua tim sedang dibuka.</p></Screen>;

function Hasil({ view, send, tunggu }: { view: PemainSederhana; send: Send; tunggu: boolean }) {
  if (tunggu) return <Tunggu judul="Lihat layar depan" />;
  const h = view.hasil!;
  const { role } = view.timku!;
  const bantu = h.pilihan[role] === 'bantu';
  const dapat = h.dapatKoin.includes(role);
  const judul = dapat ? 'Kamu dapat 1 koin' : h.teratasi ? 'Krisis teratasi berkat kamu juga' : 'Krisis gagal diatasi';
  let sebab: ReactNode;
  if (dapat) sebab = `${h.pembantu} tim membantu, jadi untungmu aman.`;
  else if (h.teratasi) sebab = `Timmu membantu, jadi 0 koin tahun ini.${view.tahun < view.tahunAkhir ? ' Tagih giliranmu tahun depan.' : ''}`;
  else sebab = `Hanya ${h.pembantu} dari ${h.butuh} tim yang membantu. Semua 0 koin, dan negara kehilangan satu nyawa.`;
  return (
    <Screen title={judul} action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <FaceCard role={role} expression={!h.teratasi ? 'panik' : dapat ? 'senang' : 'tenang'}>
        <p className="card-title">{h.aksi[role]}</p>
        <p>{NAMA_PILIHAN[bantu ? 'bantu' : 'untung']}. {sebab}</p>
        {h.ingkar.includes(role) && <p><strong>Timmu ingkar janji.</strong> Semua tim melihatnya.</p>}
      </FaceCard>
    </Screen>
  );
}

function Akhir({ view, send, tunggu }: { view: PemainSederhana; send: Send; tunggu: boolean }) {
  if (tunggu) return <Screen big title="Lihat layar depan"><p>Nasib negara sedang diumumkan.</p></Screen>;
  const a = view.akhir!;
  const { role } = view.timku!;
  const menang = a.pemenang.includes(role);
  const koin = view.tim.find(t => t.role === role)!.koin;
  return (
    <Screen title={menang ? 'Timmu menang!' : a.runtuh ? 'Negara runtuh' : 'Timmu belum menang'} action={<ReactionBar onReact={kind => send({ t: 'react', kind })} />}>
      <FaceCard role={role} expression={menang ? 'senang' : a.runtuh ? 'panik' : 'marah'}>
        <p>{a.runtuh ? 'Nyawa negara habis, jadi semua tim kalah.' : menang ? `Negara selamat dan timmu punya ${koin} koin.` : `Negara selamat, tetapi timmu hanya punya ${koin} dari ${view.target} koin.`}</p>
      </FaceCard>
    </Screen>
  );
}
