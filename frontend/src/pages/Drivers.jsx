import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const EMPTY = { nome: '', cnh: '', categoria: '', cargo: '', telefone: '', ativo: true };

export default function Drivers() {
  const { user } = useAuth();
  const isAdmin = user?.papel === 'admin';
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');

  function load() { api.get('/drivers').then(setItems).catch(() => {}); }
  useEffect(load, []);

  function openNew() { setForm({ ...EMPTY }); setEditingId(null); setErr(''); }
  function openEdit(d) {
    setForm({ nome: d.nome, cnh: d.cnh, categoria: d.categoria || '', cargo: d.cargo || '', telefone: d.telefone || '', ativo: d.ativo });
    setEditingId(d.id); setErr('');
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      if (editingId) await api.put(`/drivers/${editingId}`, form);
      else await api.post('/drivers', form);
      setForm(null); load();
    } catch (e) {
      if (e.offlineQueued) { setForm(null); load(); return; }
      setErr(e.message);
    }
  }

  async function remove(d) {
    if (!window.confirm(`Excluir o motorista ${d.nome}? Esta ação não pode ser desfeita.`)) return;
    try { await api.del(`/drivers/${d.id}`); load(); }
    catch (e) { alert(e.offlineQueued ? 'Sem conexão — a exclusão foi salva e será aplicada ao reconectar.' : e.message); if (e.offlineQueued) load(); }
  }

  return (
    <div>
      <div className="topbar">
        <div><h1>Motoristas</h1><div className="tab-desc">Cadastro dos motoristas</div></div>
        <button className="btn primary" disabled={!isAdmin} title={!isAdmin ? 'Apenas administradores podem gerenciar motoristas' : ''} onClick={openNew}>+ Novo motorista</button>
      </div>

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhum motorista cadastrado.</div> : (
            <table>
              <thead><tr><th>Nome</th><th>CNH</th><th>Categoria</th><th>Telefone</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map(d => (
                  <tr key={d.id}>
                    <td><strong>{d.nome}</strong></td>
                    <td>{d.cnh}</td>
                    <td>{d.categoria || '—'}</td>
                    <td>{d.telefone || '—'}</td>
                    <td><span className={`chip ${d.ativo ? 'green' : 'grey'}`}><span className="dot" />{d.ativo ? 'Ativo' : 'Inativo'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small ghost" disabled={!isAdmin} onClick={() => openEdit(d)}>Editar</button>
                        <button className="btn small danger" disabled={!isAdmin} onClick={() => remove(d)}>Excluir</button>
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
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? 'Editar motorista' : 'Novo motorista'}</h3>
            <div className="grid-form">
              <div className="field"><label>Nome *</label><input required value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
              <div className="field"><label>CNH *</label><input required value={form.cnh} onChange={e => setForm({ ...form, cnh: e.target.value })} /></div>
              <div className="field"><label>Categoria</label><input value={form.categoria} onChange={e => setForm({ ...form, categoria: e.target.value })} /></div>
              <div className="field"><label>Cargo</label><input value={form.cargo} onChange={e => setForm({ ...form, cargo: e.target.value })} /></div>
              <div className="field"><label>Telefone</label><input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} placeholder="(85) 90000-0000" /></div>
              <div className="field"><label><input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Ativo</label></div>
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">{editingId ? 'Salvar alterações' : 'Adicionar motorista'}</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
