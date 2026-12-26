import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ROLE_LABEL } from '../../../engine/src/content/roles';
import type { ClientMessage } from '../../../room/src/protocol';
import type { HostSederhana as View, TimView } from '../../../room/src/sederhana/tampilan';
import { CARA_MAIN, DAFTAR, type AdeganId } from '../../motion/index.js';
import { cueBus } from '../audio/bus';
import { CrisisArt, Portrait, usePreloadedCrises, type Expression } from '../art';
import { AvControls } from '../Console';
import { JoinPanel, Teams } from '../lobi';
import { roleProps, StepAnnouncer, TeiLogo, Timer, useSequence } from '../shared';
import { Adegan } from './Adegan';
import { BUKA_MS, Koin, NAMA_PILIHAN, Nyawa, TUJUAN } from './bagian';

// The projector of Mode Sederhana: how to play, then per year one crisis, one row of five teams, and
// the reveal. The facilitator needs one button, "Lanjut".

type Send = (m: ClientMessage) => void;

export const fase = (view: { phase: string; step: string | null }) =>
  (view.phase !== 'tahun' ? 'muda' : view.step === 'janji' ? 'rapat' : view.step === 'pilih' ? 'pengesahan' : 'lobi');

export function HostSederhana({ view, now, send }: { view: View; now: () => number; send: Send }) {
  useSuara(view);
  usePreloadedCrises();
  if (view.phase === 'gabung') return <Lobi view={view} send={send} />;
  if (view.phase === 'aturan') return <Aturan view={view} send={send} />;
  if (view.phase === 'selesai') return <Akhir view={view} send={send} />;
  if (view.step === 'hasil') return <Hasil key={view.tahun} view={view} send={send} />;
  return <Tahun view={view} now={now} send={send} />;
}

/** One sound per change the class can see. */
function useSuara(view: View) {
  const prev = useRef<View | null>(null);
  useEffect(() => {
    const before = prev.current;
    prev.current = view;
    if (!before) return;
    if (view.players.length > before.players.length) cueBus.emit(['gabung']);
    if (view.phase === 'aturan' && before.phase !== 'aturan') cueBus.emit(['briefing']);
    if (view.step !== before.step && view.step === 'janji') cueBus.emit(['fase.krisis']);
    if (view.step !== before.step && view.step === 'pilih') cueBus.emit(['fase.pengesahan']);
    if (view.step === before.step && view.tim.some((t, i) => t.janji !== before.tim[i]!.janji)) cueBus.emit(['pakta.sepakat']);
    if (view.step === 'pilih' && view.tim.some((t, i) => t.sudahMemilih && !before.tim[i]!.sudahMemilih)) cueBus.emit(['sah']);
  }, [view]);
}

function Bar({ view, nyawa = view.nyawa, children }: { view: View; nyawa?: number; children?: ReactNode }) {
  return (
    <header className="topbar sd-bar">
      <p className="sd-tahun">{view.phase === 'tahun' ? `Tahun ${view.tahun} dari ${view.tahunAkhir}` : 'Hasil akhir'}</p>
      <Nyawa sisa={nyawa} dari={view.nyawaAwal} />
      <p className="sd-tujuan">{TUJUAN}</p>
      <div className="topbar-end">{children}</div>
    </header>
  );
}

function Jam({ view, send }: { view: View; send: Send }) {
  return (
    <>
      <button type="button" className="btn" onClick={() => send({ t: view.pausedMs === null ? 'pause' : 'resume-clock' })}>{view.pausedMs === null ? 'Jeda' : 'Teruskan'}</button>
      <button type="button" className="btn" onClick={() => send({ t: 'addTime' })}>+30 detik</button>
    </>
  );
}

function Lobi({ view, send }: { view: View; send: Send }) {
  return (
    <>
      <StepAnnouncer label="Lobi" />
      <div className="lobby-top">
        <JoinPanel code={view.code} />
        <section className="card lobby-start">
          <p className="count"><strong>{view.players.length}</strong> pemain</p>
          <button type="button" className="btn" onClick={() => send({ t: 'assign', mode: 'acak' })} disabled={!view.players.length}>Acak tim</button>
          <button type="button" className="btn primary big" onClick={() => send({ t: 'startBriefing' })} disabled={!view.players.length}>Mulai</button>
          <AvControls compact />
        </section>
      </div>
      <Teams view={{ players: view.players, spokespeople: {}, offlineRoles: [] }} editable send={send} />
      <p className="lobby-help">Pemain otomatis masuk ke tim terkecil. Seret nama untuk memindahkannya. Tim yang kosong dimainkan komputer, yang mendahulukan tim yang menepati janji.</p>
    </>
  );
}

function Aturan({ view, send }: { view: View; send: Send }) {
  const [ke, setKe] = useState(0);
  const id = CARA_MAIN[ke]!;
  return (
    <>
      <StepAnnouncer label="Cara main" />
      <header className="topbar sd-bar">
        <TeiLogo />
        <p className="sd-tahun">Cara main</p>
        <div className="topbar-end"><span className="room-tag">Ruangan <strong>{view.code}</strong></span><button type="button" className="btn primary" onClick={() => send({ t: 'next' })}>Mulai Tahun 1</button></div>
      </header>
      <section className="sd-aturan">
        <Adegan key={id} id={id} onSelesai={() => setKe(n => (n + 1) % CARA_MAIN.length)} />
        <ol className="sd-langkah">
          {CARA_MAIN.map((a, i) => (
            <li key={a}><button type="button" className={`btn${i === ke ? ' on' : ''}`} aria-current={i === ke ? 'step' : undefined} onClick={() => setKe(i)}>{i + 1}. {DAFTAR.find(d => d.id === a)!.name}</button></li>
          ))}
        </ol>
      </section>
    </>
  );
}

/** One team: face, name, coins and broken promises, with this step's words below. */
function Kotak({ tim, view, koin = tim.koin, ingkar = tim.ingkar, muka = 'tenang', children, className = '' }: { tim: TimView; view: View; koin?: number; ingkar?: number; muka?: Expression; children: ReactNode; className?: string }) {
  return (
    <article className={`sd-tim ${className}`} {...roleProps(tim.role)}>
      <div className="sd-muka"><Portrait role={tim.role} expression={muka} /></div>
      <h2>{ROLE_LABEL[tim.role]}</h2>
      <Koin punya={koin} target={view.target} />
      <p className="sd-ingkar">{[tim.komputer && (tim.licin ? 'Komputer, kadang ingkar' : 'Komputer, tepat janji'), ingkar > 0 && `${ingkar}× ingkar${tim.komputer ? '' : ' janji'}`].filter(Boolean).join(' · ') || '\u00a0'}</p>
      <div className="sd-status">{children}</div>
    </article>
  );
}

function Tahun({ view, now, send }: { view: View; now: () => number; send: Send }) {
  const janji = view.step === 'janji';
  const pembantu = view.tim.filter(t => t.janji === 'bantu').length;
  const krisis = view.krisis!;
  const belum = view.tim.filter(t => !t.sudahMemilih).map(t => ROLE_LABEL[t.role]);
  const lanjut = () => {
    if (!janji && belum.length && !confirm(`${belum.join(', ')} belum memilih dan akan dianggap membantu. Buka sekarang?`)) return;
    send({ t: 'next' });
  };
  return (
    <>
      <StepAnnouncer label={`Tahun ${view.tahun} · ${janji ? 'Bicara dan berjanji' : 'Pilih diam-diam'}`} />
      <Bar view={view}><Jam view={view} send={send} /><button type="button" className="btn primary" onClick={lanjut}>{janji ? 'Mulai memilih' : 'Buka pilihan'}</button></Bar>
      <section className="sd-atas">
        <div className="card sd-krisis">
          <CrisisArt id={krisis.id} className="sd-gambar" />
          <div>
            <h1>{krisis.judul}</h1>
            <p>{krisis.cerita}</p>
          </div>
        </div>
        <div className="sd-ajakan">
          <Timer endsAt={view.phaseEndsAt} pausedMs={view.pausedMs} now={now} round />
          <div>
            <p className="sd-butuh">Butuh <strong>{view.butuh}</strong> tim membantu</p>
            <p>{janji ? `Bicara dengan tim lain, lalu berjanji di HP. Baru ${pembantu} yang berjanji membantu.` : `Pilih diam-diam di HP. ${pembantu} tim tadi berjanji membantu.`}</p>
          </div>
        </div>
      </section>
      <section className="sd-tims" aria-label="Tim">
        {view.tim.map(t => (
          <Kotak key={t.role} tim={t} view={view}>
            <p className={`sd-janji ${t.janji ?? 'kosong'}`}>{t.janji === 'bantu' ? 'Janji: bantu' : t.janji === 'untung' ? 'Mau ambil untung' : 'Belum berjanji'}</p>
            {!janji && <p className="sd-siap">{t.sudahMemilih ? 'Sudah memilih' : 'Sedang memilih…'}</p>}
          </Kotak>
        ))}
      </section>
    </>
  );
}

/** A scene over the whole screen; whoever has seen it can pass it. */
function LayarAdegan({ id, onSelesai }: { id: AdeganId; onSelesai: () => void }) {
  return <div className="sd-layar"><Adegan id={id} onSelesai={onSelesai} /><button type="button" className="btn sd-lewati" onClick={onSelesai}>Lewati</button></div>;
}

/** Where the country's coins went, in one line: the why behind the result. */
function kalimatKoin({ total, diambil, gagal, sisa, takSempat }: NonNullable<View['akhir']>['nasib']): string {
  const bagian = [
    `${diambil || 'tidak ada yang'} kalian ambil`, gagal > 0 && `${gagal} hangus karena krisis gagal`,
    sisa > 0 && `${sisa} dibiarkan padahal aman diambil`, takSempat > 0 && `${takSempat} belum sempat dibagikan`,
  ].filter(Boolean);
  return `Negara menyediakan ${total} koin: ${new Intl.ListFormat('id').format(bagian as string[])}.`;
}

function Hasil({ view, send }: { view: View; send: Send }) {
  const h = view.hasil!;
  const urutan = useSequence(view.tim.length, BUKA_MS, view.tahun);
  const [tamat, setTamat] = useState(false);
  const dibuka = tamat ? view.tim.length : urutan;
  const semua = dibuka >= view.tim.length;
  const membantu = view.tim.slice(0, dibuka).filter(t => h.pilihan[t.role] === 'bantu').length;
  useEffect(() => { if (dibuka) cueBus.emit(['kartu.buka']); }, [dibuka]);
  useEffect(() => { if (semua) cueBus.emit([h.teratasi ? 'sebab.baik' : 'pakta.robek']); }, [semua, h.teratasi]);
  const terakhir = view.nyawa === 0 || view.tahun === view.tahunAkhir;
  return (
    <>
      <StepAnnouncer label={tamat ? `Tahun ${view.tahun} · ${h.teratasi ? 'Krisis teratasi' : 'Krisis gagal diatasi'}` : `Tahun ${view.tahun} · Buka pilihan`} />
      <Bar view={view} nyawa={tamat || h.teratasi ? view.nyawa : view.nyawa + 1}>
        {tamat
          ? <button type="button" className="btn primary" onClick={() => send({ t: 'next' })}>{terakhir ? 'Lihat hasil akhir' : `Lanjut ke Tahun ${view.tahun + 1}`}</button>
          : <button type="button" className="btn" onClick={() => setTamat(true)}>Lewati</button>}
      </Bar>
      {semua && !tamat && <LayarAdegan id={h.teratasi ? 'teratasi' : 'gagal'} onSelesai={() => setTamat(true)} />}
      <section className="sd-atas">
        <div className="card sd-krisis">
          <CrisisArt id={h.krisisId} className="sd-gambar" />
          {tamat ? (
            <div>
              <h1>{h.teratasi ? 'Krisis teratasi' : 'Krisis gagal diatasi'}</h1>
              <p>{h.kalimat}</p>
              <p className="sd-cuit"><strong>{h.cuitan.nama}:</strong> {h.cuitan.isi}</p>
            </div>
          ) : <div><h1>{view.krisis!.judul}</h1><p>Siapa yang benar-benar membantu?</p></div>}
        </div>
        <div className="sd-hitung">
          <p className="sd-angka">{membantu} membantu</p>
          <p>{!tamat ? `Butuh ${h.butuh} tim.` : h.teratasi ? `Butuh ${h.butuh}, jadi cukup. ${h.dapatKoin.length ? `${h.dapatKoin.length} tim dapat koin.` : 'Tidak ada yang ambil untung.'}` : `Butuh ${h.butuh}, jadi kurang. Tidak ada koin, satu nyawa negara hilang.`}</p>
        </div>
      </section>
      <section className="sd-tims" aria-label="Pilihan tiap tim">
        {view.tim.map((t, i) => {
          const buka = i < dibuka;
          const pilih = h.pilihan[t.role];
          const dapat = h.dapatKoin.includes(t.role);
          const ingkar = h.ingkar.includes(t.role);
          return (
            <Kotak
              key={t.role} tim={t} view={view} koin={tamat ? t.koin : t.koin - Number(dapat)} ingkar={buka ? t.ingkar : t.ingkar - Number(ingkar)}
              muka={!tamat ? 'tenang' : !h.teratasi ? 'panik' : dapat ? 'senang' : 'tenang'} className={buka ? 'buka' : ''}
            >
              {buka ? (
                <>
                  <p className={`sd-pilihan ${pilih}`}>{NAMA_PILIHAN[pilih]}</p>
                  <p className="sd-aksi">{h.aksi[t.role]}</p>
                  {ingkar && <p className="sd-cap">Ingkar janji</p>}
                </>
              ) : <p className="sd-pilihan tutup" aria-label="Belum dibuka">?</p>}
            </Kotak>
          );
        })}
      </section>
    </>
  );
}

function Akhir({ view, send }: { view: View; send: Send }) {
  const a = view.akhir!;
  const [tamat, setTamat] = useState(false);
  useEffect(() => { cueBus.emit([a.runtuh ? 'akhir.kolaps' : 'akhir.baik']); }, [a.runtuh]);
  const n = a.pemenang.length;
  return (
    <>
      <StepAnnouncer label={a.runtuh ? 'Negara runtuh' : 'Negara selamat'} />
      {!tamat && <LayarAdegan id={a.runtuh ? 'runtuh' : 'selamat'} onSelesai={() => setTamat(true)} />}
      <Bar view={view}><button type="button" className="btn primary" onClick={() => send({ t: 'mainLagi' })}>Main lagi</button></Bar>
      <section className="sd-penutup">
        <h1 className="chapter-question">{a.runtuh ? 'Negara runtuh. Semua tim kalah.' : n === 5 ? 'Negara selamat. Semua tim menang!' : n ? `Negara selamat. ${n} tim menang.` : 'Negara selamat, tetapi tidak ada yang menang.'}</h1>
        <p className="chapter-hint">{kalimatKoin(a.nasib)}</p>
        <p className="sd-tanya">Siapa yang kalian percaya, dan kenapa?</p>
      </section>
      <section className="sd-tims" aria-label="Hasil tiap tim">
        {view.tim.map(t => {
          const menang = a.pemenang.includes(t.role);
          return (
            <Kotak key={t.role} tim={t} view={view} muka={menang ? 'senang' : a.runtuh ? 'panik' : 'marah'}>
              <p className={`sd-pilihan ${menang ? 'untung' : 'bantu'}`}>{menang ? 'Menang' : 'Kalah'}</p>
              <ol className="sd-riwayat" aria-label="Pilihan per tahun">
                {a.tahun.map(y => <li key={y.tahun} className={y.pilihan[t.role]}><span className="sr-only">{`Tahun ${y.tahun}: ${NAMA_PILIHAN[y.pilihan[t.role]]}`}</span><span aria-hidden="true">{y.pilihan[t.role] === 'bantu' ? 'B' : 'U'}</span></li>)}
              </ol>
            </Kotak>
          );
        })}
      </section>
      <p className="lobby-help">Tahun 1 sampai {a.tahun.length}: B berarti membantu, U berarti ambil untung.</p>
    </>
  );
}
