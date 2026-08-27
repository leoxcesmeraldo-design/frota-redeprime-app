import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const TIPOS = ['Hatch', 'Sedã', 'SUV', 'Pickup', 'Van/Utilitário', 'Caminhão', 'Ônibus', 'Moto', 'Outro'];
const MARCAS = ['Fiat', 'Volkswagen', 'Chevrolet', 'Toyota', 'Hyundai', 'Renault', 'Honda', 'Outra'];

const EMPTY = { placa: '', tipo: '', marca: '', modelo: '', ano: '', cor: '', propriedade: '', ativo: true, kmAtual: '' };

export default function Vehicles() {
  const { user } = useAuth();
  const isAdmin = user?.papel === 'admin';
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');
  const [loadErr, setLoadErr] = useState('');

  function load() {
    api.get('/vehicles').then(setItems).catch(e => setLoadErr(e.message));
  }
  useEffect(load, []);

  function openNew() { setForm({ ...EMPTY }); setEditingId(null); setErr(''); }
  function openEdit(v) {
    setForm({ placa: v.placa, tipo: v.tipo, marca: v.marca, modelo: v.modelo, ano: v.ano || '', cor: v.cor || '', propriedade: v.propriedade, ativo: v.ativo, kmAtual: v.kmAtual ?? '' });
    setEditingId(v.id); setErr('');
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const body = { ...form, kmAtual: form.kmAtual === '' ? null : Number(form.kmAtual) };
    try {
      if (editingId) await api.put(`/vehicles/${editingId}`, body);
      else await api.post('/vehicles', body);
      setForm(null);
      load();
    } catch (e) {
      if (e.offlineQueued) { setForm(null); load(); return; }
      setErr(e.message);
    }
  }

  async function remove(v) {
    if (!window.confirm(`Excluir o veículo ${v.placa}? Esta ação não pode ser desfeita.`)) return;
    try {
      await api.del(`/vehicles/${v.id}`);
      load();
    } catch (e) {
      alert(e.offlineQueued ? 'Sem conexão — a exclusão foi salva e será aplicada ao reconectar.' : e.message);
      if (e.offlineQueued) load();
    }
  }

  return (
    <div>
      <div className="topbar">
        <div>
          <h1>Veículos</h1>
          <div className="tab-desc">Cadastro dos veículos da frota</div>
        </div>
        <button className="btn primary" disabled={!isAdmin} title={!isAdmin ? 'Apenas administradores podem gerenciar veículos' : ''} onClick={openNew}>+ Novo veículo</button>
      </div>

      {loadErr && <div className="banner warn"><span>⚠</span><div>{loadErr}</div></div>}

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhum veículo cadastrado.</div> : (
            <table>
              <thead><tr><th>Placa</th><th>Tipo</th><th>Marca</th><th>Modelo</th><th>Propriedade</th><th>Km atual</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map(v => (
                  <tr key={v.id}>
                    <td><strong>{v.placa}</strong></td>
                    <td>{v.tipo}</td>
                    <td>{v.marca}</td>
                    <td>{v.modelo}</td>
                    <td>{v.propriedade === 'Proprio' ? 'Próprio' : 'Alugado'}</td>
                    <td>{v.kmAtual != null ? `${v.kmAtual.toLocaleString('pt-BR')} km` : '—'}</td>
                    <td><span className={`chip ${v.ativo ? 'green' : 'grey'}`}><span className="dot" />{v.ativo ? 'Ativo' : 'Inativo'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small ghost" disabled={!isAdmin} onClick={() => openEdit(v)}>Editar</button>
                        <button className="btn small danger" disabled={!isAdmin} onClick={() => remove(v)}>Excluir</button>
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
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? 'Editar veículo' : 'Novo veículo'}</h3>
            <div className="grid-form">
              <div className="field"><label>Placa *</label><input required value={form.placa} onChange={e => setForm({ ...form, placa: e.target.value.toUpperCase() })} /></div>
              <div className="field"><label>Tipo *</label>
                <select required value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                  <option value="">Selecione…</option>{TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="field"><label>Marca *</label>
                <select required value={form.marca} onChange={e => setForm({ ...form, marca: e.target.value })}>
                  <option value="">Selecione…</option>{MARCAS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="field"><label>Modelo *</label><input required value={form.modelo} onChange={e => setForm({ ...form, modelo: e.target.value })} /></div>
              <div className="field"><label>Propriedade *</label>
                <select required value={form.propriedade} onChange={e => setForm({ ...form, propriedade: e.target.value })}>
                  <option value="">Selecione…</option><option value="Proprio">Próprio</option><option value="Alugado">Alugado</option>
                </select>
              </div>
              <div className="field"><label>Km atual</label><input className="mono" inputMode="numeric" value={form.kmAtual} onChange={e => setForm({ ...form, kmAtual: e.target.value.replace(/\D/g, '') })} /></div>
              <div className="field"><label>Ano</label><input value={form.ano} onChange={e => setForm({ ...form, ano: e.target.value })} /></div>
              <div className="field"><label>Cor</label><input value={form.cor} onChange={e => setForm({ ...form, cor: e.target.value })} /></div>
              <div className="field"><label><input type="checkbox" checked={form.ativo} onChange={e => setForm({ ...form, ativo: e.target.checked })} /> Ativo</label></div>
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">{editingId ? 'Salvar alterações' : 'Adicionar veículo'}</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
