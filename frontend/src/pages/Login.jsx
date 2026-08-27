import { useState } from 'react';
import { useAuth } from '../lib/AuthContext';

export default function Login() {
  const { profiles, login, reloadProfiles } = useAuth();
  const [picked, setPicked] = useState(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submitPin(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await login(picked.id, pin);
    } catch (e) {
      setErr('PIN incorreto.');
      setPin('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-box">
        <h2 style={{ margin: '0 0 4px' }}>Central da Frota</h2>
        <div style={{ color: 'var(--muted)', fontSize: 13 }}>Redeprime</div>

        {!picked ? (
          <>
            <h3 style={{ margin: '18px 0 0' }}>Quem está usando o sistema?</h3>
            <div className="profile-list">
              {profiles.length === 0 && (
                <div className="empty">
                  Nenhum perfil disponível (sem conexão e sem perfis salvos neste dispositivo ainda).
                  <div style={{ marginTop: 8 }}>
                    <button className="btn small" onClick={reloadProfiles}>Tentar novamente</button>
                  </div>
                </div>
              )}
              {profiles.map(p => (
                <button key={p.id} className="profile-item" onClick={() => setPicked(p)}>
                  <span>{p.nome}</span>
                  <span className={`chip ${p.papel === 'admin' ? 'red' : 'grey'}`}>
                    <span className="dot" />{p.papel === 'admin' ? 'Administrador' : 'Comum'}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <form onSubmit={submitPin}>
            <h3 style={{ margin: '18px 0 6px' }}>PIN de {picked.nome}</h3>
            <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: '0 0 12px' }}>
              Digite o PIN de 4 dígitos para entrar.
            </p>
            <input
              className="pin-input" inputMode="numeric" maxLength={4} autoFocus
              value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
            />
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary" disabled={busy || pin.length !== 4}>Confirmar</button>
              <button type="button" className="btn ghost" onClick={() => { setPicked(null); setPin(''); setErr(''); }}>Voltar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
