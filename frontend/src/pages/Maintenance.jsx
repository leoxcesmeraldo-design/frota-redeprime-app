import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const TIPOS = ['Troca de óleo', 'Revisão geral', 'Pneus', 'Freios', 'Suspensão', 'Elétrica', 'Ar-condicionado', 'Outro'];

function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString('pt-BR') : '—'; }

export default function Maintenance() {
  const { user } = useAuth();
  const isAdmin = user?.papel === 'admin';
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');

  function load() {
    api.get('/maintenance').then(setItems).catch(() => {});
    api.get('/vehicles').then(setVehicles).catch(() => {});
  }
  useEffect(load, []);

  function openNew() { setForm({ vehicleId: '', tipo: '', data: '', km: '', oficina: '', valor: '', proximaTrocaKm: '' }); setEditingId(null); setErr(''); }
  function openEdit(m) {
    setForm({ vehicleId: m.vehicleId, tipo: m.tipo, data: m.data ? m.data.slice(0, 10) : '', km: m.km ?? '', oficina: m.oficina || '', valor: m.valor ?? '', proximaTrocaKm: m.proximaTrocaKm ?? '' });
    setEditingId(m.id); setErr('');
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const body = {
      ...form,
      km: form.km === '' ? null : Number(form.km),
      valor: form.valor === '' ? null : Number(form.valor),
      proximaTrocaKm: form.proximaTrocaKm === '' ? null : Number(form.proximaTrocaKm),
    };
    try {
      if (editingId) await api.put(`/maintenance/${editingId}`, body);
      else await api.post('/maintenance', body);
      setForm(null); load();
    } catch (e) {
      if (e.offlineQueued) { setForm(null); load(); return; }
      setErr(e.message);
    }
  }

  async function remove(m) {
    if (!window.confirm('Excluir esta manutenção? Esta ação não pode ser desfeita.')) return;
    try { await api.del(`/maintenance/${m.id}`); load(); } catch (e) { alert(e.message); }
  }

  return (
    <div>
      <div className="topbar">
        <div><h1>Manutenção</h1><div className="tab-desc">Histórico de manutenções e trocas de óleo</div></div>
        <button className="btn primary" onClick={openNew}>+ Nova manutenção</button>
      </div>

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhuma manutenção registrada ainda.</div> : (
            <table>
              <thead><tr><th>Data</th><th>Veículo</th><th>Tipo</th><th>Km</th><th>Oficina</th><th>Valor</th><th></th></tr></thead>
              <tbody>
                {items.map(m => (
                  <tr key={m.id}>
                    <td>{fmtDate(m.data)}</td>
                    <td>{m.vehiclePlaca} · {m.vehicleModelo}</td>
                    <td>{m.tipo}</td>
                    <td>{m.km != null ? m.km.toLocaleString('pt-BR') : '—'}</td>
                    <td>{m.oficina || '—'}</td>
                    <td>{m.valor != null ? `R$ ${m.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small ghost" disabled={!isAdmin} onClick={() => openEdit(m)}>Editar</button>
                        <button className="btn small danger" disabled={!isAdmin} onClick={() => remove(m)}>Excluir</button>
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
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? 'Editar manutenção' : 'Nova manutenção'}</h3>
            <div className="grid-form">
              <div className="field"><label>Veículo *</label>
                <select required value={form.vehicleId} onChange={e => setForm({ ...form, vehicleId: e.target.value })}>
                  <option value="">Selecione…</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
                </select>
              </div>
              <div className="field"><label>Tipo *</label>
                <select required value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                  <option value="">Selecione…</option>{TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="field"><label>Data *</label><input required type="date" value={form.data} onChange={e => setForm({ ...form, data: e.target.value })} /></div>
              <div className="field"><label>Km</label><input className="mono" value={form.km} onChange={e => setForm({ ...form, km: e.target.value.replace(/\D/g, '') })} /></div>
              <div className="field"><label>Oficina</label><input value={form.oficina} onChange={e => setForm({ ...form, oficina: e.target.value })} /></div>
              <div className="field"><label>Valor (R$)</label><input className="mono" inputMode="decimal" value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} /></div>
              {form.tipo === 'Troca de óleo' && (
                <div className="field"><label>Próxima troca (km)</label><input className="mono" value={form.proximaTrocaKm} onChange={e => setForm({ ...form, proximaTrocaKm: e.target.value.replace(/\D/g, '') })} /></div>
              )}
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">{editingId ? 'Salvar alterações' : 'Adicionar manutenção'}</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
