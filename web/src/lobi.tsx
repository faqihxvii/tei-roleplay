import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ROLE_LABEL } from '../../engine/src/content/roles';
import { ROLES, type Role } from '../../engine/src/types';
import type { ClientMessage } from '../../room/src/protocol';
import type { HostView, PlayerSummary } from '../../room/src/views';
import { Portrait } from './art';
import { roleProps } from './shared';

// The parts of the lobby that every mode shares: the QR code with the room code, and the five teams.

export function JoinPanel({ code }: { code: string }) {
  const url = `${location.origin}/?r=${code}`;
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let live = true;
    void import('qrcode').then(QR => QR.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1a1a1a', light: '#ffffff' } }))
      .then(markup => { if (live) setSvg(markup); });
    return () => { live = false; };
  }, [url]);
  const localOnly = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

  return (
    <section className="join-panel">
      <div className="qr" role="img" aria-label={`Kode QR menuju ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="join-words">
        <h1>Pindai untuk masuk</h1>
        <p>atau buka <strong className="join-url">{location.host}</strong> dan ketik kode</p>
        <p className="room-code" aria-label={`Kode ruangan ${code.split('').join(' ')}`}>{code}</p>
        {localOnly && (
          <p className="text-xs text-danger">Halaman ini dibuka lewat localhost, jadi HP tidak bisa menjangkaunya. Buka lewat alamat jaringan laptop (mis. http://192.168.1.10:5173/host).</p>
        )}
      </div>
    </section>
  );
}

export function Teams({ view, editable = false, send }: { view: Pick<HostView, 'players' | 'spokespeople' | 'offlineRoles'>; editable?: boolean; send?: (m: ClientMessage) => void }) {
  const [dragOver, setDragOver] = useState<Role | 'none' | null>(null);
  const dragged = useRef<string | null>(null);
  const columns: (Role | null)[] = editable ? [null, ...ROLES] : [...ROLES];

  const drop = (role: Role | null) => (event: DragEvent) => {
    event.preventDefault();
    setDragOver(null);
    const id = dragged.current ?? event.dataTransfer.getData('text/plain');
    if (id) send?.({ t: 'move', playerId: id, role });
    dragged.current = null;
  };

  return (
    <section className="teams" aria-label="Tim">
      {columns.map(role => {
        const members = view.players.filter(p => p.role === role);
        // Players without a team stand in one wide row above the five.
        if (role === null && !members.length) return null;
        const key = role ?? 'none';
        const isJubir = (p: PlayerSummary) => !!role && view.spokespeople[role] === p.id;
        return (
          <div
            key={key}
            className={`team${role ? ' role-card' : ' none'}${dragOver === key ? ' drag-over' : ''}`}
            {...(role ? roleProps(role) : {})}
            onDragOver={editable ? e => { e.preventDefault(); setDragOver(key); } : undefined}
            onDragLeave={editable ? () => setDragOver(null) : undefined}
            onDrop={editable ? drop(role) : undefined}
          >
            <div className="team-head">
              {role && <Portrait role={role} className="team-portrait" />}
              <h2>{role ? ROLE_LABEL[role] : 'Belum dapat tim'}</h2>
              <span className="team-count">{members.length}<span className="sr-only"> pemain</span></span>
            </div>
            {role && view.offlineRoles.includes(role) && <p className="text-xs text-muted">Tanpa HP, dimainkan fasilitator</p>}
            {editable && send ? (
              <ul className="chips">
                {members.map(p => <PlayerChip key={p.id} player={p} send={send} onDragStart={() => { dragged.current = p.id; }} />)}
              </ul>
            ) : (
              <ul className="team-names">
                {[...members].sort((a, b) => Number(isJubir(b)) - Number(isJubir(a))).map(p => (
                  <li key={p.id} className={p.connected ? '' : 'offline'}>
                    {p.nickname}{isJubir(p) && <span className="tag">Jubir</span>}{!p.connected && <span className="sr-only"> (terputus)</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

/** A player in the lobby: drag the name, or use the two small controls beside it. */
function PlayerChip({ player, send, onDragStart }: { player: PlayerSummary; send: (m: ClientMessage) => void; onDragStart: () => void }) {
  return (
    <li
      className={`chip${player.connected ? '' : ' offline'}`}
      draggable
      onDragStart={e => { e.dataTransfer.setData('text/plain', player.id); onDragStart(); }}
    >
      <span className="dot" aria-hidden="true" />
      <span className="name" title={player.nickname}>{player.nickname}</span>
            {!player.connected && <span className="sr-only">(terputus)</span>}
      <span className="controls">
        {/* The native menu lies invisibly over its sign, so a name and its controls fit on one line. */}
        <span className="chip-move">
          <span aria-hidden="true">⇄</span>
          <select
            aria-label={`Pindahkan ${player.nickname}`}
            value={player.role ?? ''}
            onChange={e => send({ t: 'move', playerId: player.id, role: (e.target.value || null) as Role | null })}
          >
            <option value="">Tanpa tim</option>
            {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </span>
        <button
          className="chip-kick"
          aria-label={`Keluarkan ${player.nickname}`}
          onClick={() => { if (confirm(`Keluarkan ${player.nickname} dari ruangan?`)) send({ t: 'kick', playerId: player.id }); }}
        >
          ×
        </button>
      </span>
    </li>
  );
}
