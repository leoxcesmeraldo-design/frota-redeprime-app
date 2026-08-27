import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const EMPTY = { nome: '', papel: 'comum', pin: '' };

export default function Users() {
  const { user: current } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');

  function load() { api.get('/users').then(setItems).catch(() => {}); }
  useEffect(load, []);

  function openNew() { setForm({ ...EMPTY }); setEditingId(null); setErr(''); }
  function openEdit(u) { setForm({ nome: u.nome, papel: u.papel, pin: '' }); setEditingId(u.id); setErr(''); }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      if (editingId) {
        const body = { nome: form.nome, papel: form.papel };
        if (form.pin) body.pin = form.pin;
        await api.put(`/users/${editingId}`, body);
      } else {
        await api.post('/users', form);
      }
      setForm(null); load();
    } catch (e) { setErr(e.message); }
  }

  async function remove(u) {
    if (!window.confirm(`Excluir o usuário ${u.nome}? Esta ação não pode ser desfeita.`)) return;
    try { await api.del(`/users/${u.id}`); load(); } catch (e) { alert(e.message); }
  }

  return (
    <div>
      <div className="topbar">
        <div><h1>Usuários</h1><div className="tab-desc">Gerencie quem acessa o sistema e seus perfis</div></div>
        <button className="btn primary" onClick={openNew}>+ Novo usuário</button>
      </div>

      <div className="banner info">
        <span>ⓘ</span>
        <div>
          Perfis com PIN organizam o acesso da equipe (quem pode excluir ou editar cadastros). Diferente da versão
          anterior (dentro de um Claude Artifact), aqui o PIN é conferido pelo próprio servidor a cada ação — ou
          seja, agora é segurança de verdade, não apenas uma trava visual na tela.
        </div>
      </div>

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhum usuário cadastrado.</div> : (
            <table>
              <thead><tr><th>Nome</th><th>Perfil</th><th></th></tr></thead>
              <tbody>
                {items.map(u => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.nome}</strong>{' '}
                      {current?.id === u.id && <span className="chip green"><span className="dot" />Você</span>}
                      {!u.ativo && <span className="chip grey" style={{ marginLeft: 6 }}>Inativo</span>}
                    </td>
                    <td><span className={`chip ${u.papel === 'admin' ? 'red' : 'grey'}`}><span className="dot" />{u.papel === 'admin' ? 'Administrador' : 'Comum'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small ghost" onClick={() => openEdit(u)}>Editar</button>
                        <button className="btn small danger" onClick={() => remove(u)}>Excluir</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {form && (
          <form className="panel" onSubmit={submit}>
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? 'Editar usuário' : 'Novo usuário'}</h3>
            <div className="grid-form">
              <div className="field"><label>Nome *</label><input required value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
              <div className="field"><label>Perfil *</label>
                <select value={form.papel} onChange={e => setForm({ ...form, papel: e.target.value })}>
                  <option value="comum">Comum</option><option value="admin">Administrador</option>
                </select>
              </div>
              <div className="field">
                <label>PIN (4 dígitos){editingId ? ' — deixe em branco para manter o atual' : ' *'}</label>
                <input className="mono" inputMode="numeric" maxLength={4} required={!editingId} value={form.pin} onChange={e => setForm({ ...form, pin: e.target.value.replace(/\D/g, '') })} placeholder="0000" />
              </div>
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">{editingId ? 'Salvar alterações' : 'Adicionar usuário'}</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
