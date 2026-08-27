import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const STATUSES = ['Pendente', 'Paga', 'Recorrida'];

function fmtDateTime(iso) { return iso ? new Date(iso).toLocaleString('pt-BR') : '—'; }

export default function Fines() {
  const { user } = useAuth();
  const isAdmin = user?.papel === 'admin';
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [err, setErr] = useState('');

  // "Consultar condutor responsável" — the search feature that was specifically asked for:
  // pick a vehicle + a date/time and find who was driving it then.
  const [lookupVehicle, setLookupVehicle] = useState('');
  const [lookupWhen, setLookupWhen] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  const [filters, setFilters] = useState({ vehicleId: '', driverId: '', status: '', from: '', to: '' });

  function load() {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
    api.get(`/fines?${params.toString()}`).then(setItems).catch(() => {});
    api.get('/vehicles').then(setVehicles).catch(() => {});
    api.get('/drivers').then(setDrivers).catch(() => {});
  }
  useEffect(load, [filters]);

  async function runLookup(vehicleId, when) {
    if (!vehicleId || !when) { setLookupResult(null); return; }
    try {
      const res = await api.get(`/fines/lookup?vehicleId=${vehicleId}&when=${encodeURIComponent(when)}`);
      setLookupResult(res);
    } catch (e) {
      setLookupResult({ error: e.message });
    }
  }

  function openNew(prefillVehicle, prefillWhen) {
    setForm({ vehicleId: prefillVehicle || '', dataHora: prefillWhen || '', infracao: '', orgao: '', pontos: '', valor: '', status: 'Pendente', obs: '' });
    setEditingId(null); setErr('');
  }
  function openEdit(f) {
    setForm({ vehicleId: f.vehicleId, dataHora: f.dataHora ? f.dataHora.slice(0, 16) : '', infracao: f.infracao, orgao: f.orgao || '', pontos: f.pontos ?? '', valor: f.valor ?? '', status: f.status, obs: f.obs || '' });
    setEditingId(f.id); setErr('');
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const body = { ...form, pontos: form.pontos === '' ? null : Number(form.pontos), valor: form.valor === '' ? null : Number(form.valor) };
    try {
      if (editingId) await api.put(`/fines/${editingId}`, body);
      else await api.post('/fines', body);
      setForm(null); load();
    } catch (e) {
      if (e.offlineQueued) { setForm(null); load(); return; }
      setErr(e.message);
    }
  }

  async function remove(f) {
    if (!window.confirm('Excluir esta multa? Esta ação não pode ser desfeita.')) return;
    try { await api.del(`/fines/${f.id}`); load(); } catch (e) { alert(e.message); }
  }

  const pendentes = items.filter(f => f.status === 'Pendente');
  const totalPendente = pendentes.reduce((s, f) => s + (f.valor || 0), 0);

  return (
    <div>
      <div className="topbar">
        <div><h1>Multas</h1><div className="tab-desc">Registro e busca de multas por veículo, com identificação automática do condutor</div></div>
        <button className="btn primary" onClick={() => openNew()}>+ Nova multa</button>
      </div>

      <div className="section">
        <div className="section-head"><h2 style={{ margin: 0, fontSize: 15 }}>Consultar condutor responsável</h2></div>
        <div className="section-body">
          <div className="filters">
            <div className="field"><label>Veículo</label>
              <select value={lookupVehicle} onChange={e => { setLookupVehicle(e.target.value); runLookup(e.target.value, lookupWhen); }}>
                <option value="">Selecione…</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
              </select>
            </div>
            <div className="field"><label>Data e hora</label>
              <input type="datetime-local" value={lookupWhen} onChange={e => { setLookupWhen(e.target.value); runLookup(lookupVehicle, e.target.value); }} />
            </div>
          </div>
          {lookupResult && (
            <div style={{ marginTop: 12 }}>
              {lookupResult.error ? (
                <div className="banner warn"><span>⚠</span><div>{lookupResult.error}</div></div>
              ) : lookupResult.found ? (
                <div className="banner good">
                  <span>●</span>
                  <div>
                    Condutor responsável: <strong>{lookupResult.driverNome}</strong> (uso de {fmtDateTime(lookupResult.inicio)}{lookupResult.fim ? ` até ${fmtDateTime(lookupResult.fim)}` : ' — em andamento'})
                    <div style={{ marginTop: 8 }}>
                      <button type="button" className="btn small primary" onClick={() => openNew(lookupVehicle, lookupWhen)}>+ Registrar multa com esses dados</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="banner warn"><span>⚠</span><div>Nenhum uso registrado para este veículo nesse horário — não foi possível identificar o condutor.</div></div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="section">
        <div className="section-body">
          <div className="filters">
            <div className="field"><label>Veículo</label>
              <select value={filters.vehicleId} onChange={e => setFilters({ ...filters, vehicleId: e.target.value })}>
                <option value="">Todos</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
              </select>
            </div>
            <div className="field"><label>Condutor</label>
              <select value={filters.driverId} onChange={e => setFilters({ ...filters, driverId: e.target.value })}>
                <option value="">Todos</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </select>
            </div>
            <div className="field"><label>Status</label>
              <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
                <option value="">Todos</option>{STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field"><label>De</label><input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} /></div>
            <div className="field"><label>Até</label><input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></div>
            <div className="field"><label>&nbsp;</label><button type="button" className="btn" onClick={() => setFilters({ vehicleId: '', driverId: '', status: '', from: '', to: '' })}>Limpar filtros</button></div>
          </div>
        </div>
      </div>

      <div className="cards">
        <div className="card"><div className="label">Multas encontradas</div><div className="value">{items.length}</div><div className="sub">{pendentes.length} pendente(s)</div></div>
        <div className="card"><div className="label">Valor pendente</div><div className="value">R$ {totalPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div><div className="sub">no resultado filtrado</div></div>
      </div>

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhuma multa encontrada.</div> : (
            <table>
              <thead><tr><th>Data/Hora</th><th>Veículo</th><th>Condutor</th><th>Infração</th><th>Valor</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map(f => (
                  <tr key={f.id}>
                    <td>{fmtDateTime(f.dataHora)}</td>
                    <td>{f.vehiclePlaca} · {f.vehicleModelo}</td>
                    <td>{f.driverNome ? <span className="chip green"><span className="dot" />{f.driverNome}</span> : '—'}</td>
                    <td>{f.infracao}</td>
                    <td>{f.valor != null ? `R$ ${f.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}</td>
                    <td><span className={`chip ${f.status === 'Pendente' ? 'amber' : f.status === 'Paga' ? 'green' : 'grey'}`}><span className="dot" />{f.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small ghost" disabled={!isAdmin} onClick={() => openEdit(f)}>Editar</button>
                        <button className="btn small danger" disabled={!isAdmin} onClick={() => remove(f)}>Excluir</button>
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
            <h3 style={{ margin: '0 0 12px' }}>{editingId ? 'Editar multa' : 'Nova multa'}</h3>
            <div className="grid-form">
              <div className="field"><label>Veículo *</label>
                <select required value={form.vehicleId} onChange={e => setForm({ ...form, vehicleId: e.target.value })}>
                  <option value="">Selecione…</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
                </select>
              </div>
              <div className="field"><label>Data e hora *</label><input required type="datetime-local" value={form.dataHora} onChange={e => setForm({ ...form, dataHora: e.target.value })} /></div>
              <div className="field"><label>Infração *</label><input required value={form.infracao} onChange={e => setForm({ ...form, infracao: e.target.value })} /></div>
              <div className="field"><label>Órgão</label><input value={form.orgao} onChange={e => setForm({ ...form, orgao: e.target.value })} /></div>
              <div className="field"><label>Pontos</label><input className="mono" value={form.pontos} onChange={e => setForm({ ...form, pontos: e.target.value.replace(/\D/g, '') })} /></div>
              <div className="field"><label>Valor (R$)</label><input className="mono" inputMode="decimal" value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} /></div>
              <div className="field"><label>Status</label>
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
              </div>
            </div>
            <div className="field" style={{ marginTop: 8 }}><label>Observação</label><textarea value={form.obs} onChange={e => setForm({ ...form, obs: e.target.value })} /></div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">{editingId ? 'Salvar alterações' : 'Adicionar multa'}</button>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
