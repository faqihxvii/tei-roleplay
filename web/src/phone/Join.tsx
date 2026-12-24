import { useState, type FormEvent } from 'react';
import { TeiLogo } from '../shared';
import { Cast } from './Cast';

/** Room code and nickname: the only thing a player ever types to get in. */
export function JoinForm({ busy, error, onJoin }: { busy: boolean; error: string | null; onJoin: (code: string, nickname: string) => void }) {
  const fromQr = new URLSearchParams(location.search).get('r')?.toUpperCase() ?? '';
  const [code, setCode] = useState(fromQr);
  const [nickname, setNickname] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim().length === 4 && nickname.trim()) onJoin(code.trim().toUpperCase(), nickname);
  };

  return (
    <main className="phone" data-phase="muda">
      <header className="masthead"><TeiLogo /></header>
      <form className="phone-screen" onSubmit={submit}>
        <div className="phone-main">
          <h1 className="screen-title">Masuk ruangan</h1>
          <Cast />
          <label className="field">
            <span>Kode ruangan</span>
            <input
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABCD"
              className="code-input"
              aria-describedby="code-hint"
              required
            />
            <small id="code-hint">4 huruf di layar depan.</small>
          </label>
          <label className="field">
            <span>Nama panggilan</span>
            <input value={nickname} onChange={e => setNickname(e.target.value)} maxLength={16} autoComplete="nickname" placeholder="mis. Ani" aria-describedby="name-hint" required />
            <small id="name-hint">Jangan pakai nama lengkap.</small>
          </label>
        </div>
        <div className="phone-dock">
          {error && <p className="card font-bold text-danger" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy || code.length !== 4 || !nickname.trim()}>{busy ? 'Masuk…' : 'Masuk'}</button>
        </div>
      </form>
    </main>
  );
}
