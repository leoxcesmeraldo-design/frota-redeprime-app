import { useEffect, useState } from 'react';
import api from '../lib/api';
import { useAuth } from '../lib/AuthContext';

const OCORRENCIAS = ['Batida ou colisão', 'Arranhão ou amassado', 'Vidro ou para-brisa trincado', 'Farol ou lanterna quebrado(a)', 'Pneu danificado ou furado', 'Peça ou acessório subtraído/faltando', 'Estofamento ou interior danificado', 'Pane mecânica ou elétrica', 'Outro'];

function fmtDateTime(iso) { return iso ? new Date(iso).toLocaleString('pt-BR') : '—'; }
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function Usages() {
  const { user } = useAuth();
  const isAdmin = user?.papel === 'admin';
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [mode, setMode] = useState(null); // 'new' | 'finish' | 'edit'
  const [target, setTarget] = useState(null); // existing usage being finished/edited
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');

  function load() {
    api.get('/usages').then(setItems).catch(() => {});
    api.get('/vehicles').then(setVehicles).catch(() => {});
    api.get('/drivers').then(setDrivers).catch(() => {});
  }
  useEffect(load, []);

  function openNew() {
    setMode('new'); setTarget(null); setErr('');
    setForm({ driverId: '', vehicleId: '', inicio: '', kmInicial: '' });
  }
  function openFinish(u) {
    setMode('finish'); setTarget(u); setErr('');
    setForm({ fim: '', kmFinal: '', ocorrencias: [], ocorrenciaOutro: '', destino: '', novoMotoristaId: '' });
  }
  function openEdit(u) {
    setMode('edit'); setTarget(u); setErr('');
    setForm({
      driverId: u.driverId, vehicleId: u.vehicleId, inicio: toLocalInput(u.inicio),
      kmInicial: u.kmInicial ?? '', fim: toLocalInput(u.fim), kmFinal: u.kmFinal ?? '',
      ocorrencias: u.ocorrencias || [], ocorrenciaOutro: u.ocorrenciaOutro || '',
      destino: u.destino || '', novoMotoristaId: u.novoMotoristaId || '',
    });
  }

  function toggleOcorrencia(v) {
    setForm(f => ({ ...f, ocorrencias: f.ocorrencias.includes(v) ? f.ocorrencias.filter(x => x !== v) : [...f.ocorrencias, v] }));
  }

  async function submitNew(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post('/usages', { ...form, kmInicial: form.kmInicial === '' ? null : Number(form.kmInicial) });
      setMode(null); load();
    } catch (e) {
      if (e.offlineQueued) { setMode(null); load(); return; }
      setErr(e.message);
    }
  }

  async function submitFinish(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.post(`/usages/${target.id}/finish`, {
        fim: form.fim, kmFinal: Number(form.kmFinal), ocorrencias: form.ocorrencias,
        ocorrenciaOutro: form.ocorrenciaOutro, destino: form.destino,
        novoMotoristaId: form.destino === 'transferencia' ? form.novoMotoristaId : null,
      });
      setMode(null); load();
    } catch (e) {
      if (e.offlineQueued) { setMode(null); load(); return; }
      setErr(e.message);
    }
  }

  async function submitEdit(e) {
    e.preventDefault();
    setErr('');
    try {
      await api.put(`/usages/${target.id}`, {
        ...form,
        kmInicial: form.kmInicial === '' ? null : Number(form.kmInicial),
        kmFinal: form.kmFinal === '' ? null : Number(form.kmFinal),
        fim: form.fim || null,
        novoMotoristaId: form.destino === 'transferencia' ? form.novoMotoristaId : null,
      });
      setMode(null); load();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function remove(u) {
    if (!window.confirm('Excluir este registro de uso? Esta ação não pode ser desfeita.')) return;
    try { await api.del(`/usages/${u.id}`); load(); } catch (e) { alert(e.message); }
  }

  return (
    <div>
      <div className="topbar">
        <div><h1>Uso</h1><div className="tab-desc">Registros de uso dos veículos</div></div>
        <button className="btn primary" onClick={openNew}>+ Registrar uso</button>
      </div>

      <div className="section">
        <div className="table-wrap">
          {items.length === 0 ? <div className="empty">Nenhum registro de uso ainda.</div> : (
            <table>
              <thead><tr><th>Motorista</th><th>Veículo</th><th>Início</th><th>Fim</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map(u => (
                  <tr key={u.id}>
                    <td>{u.driverNome}</td>
                    <td>{u.vehiclePlaca} · {u.vehicleModelo}</td>
                    <td>{fmtDateTime(u.inicio)}</td>
                    <td>{fmtDateTime(u.fim)}</td>
                    <td><span className={`chip ${u.fim ? 'grey' : 'green'}`}><span className="dot" />{u.fim ? 'Concluído' : 'Em andamento'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {!u.fim && <button className="btn small primary" onClick={() => openFinish(u)}>Finalizar</button>}
                        <button className="btn small ghost" disabled={!isAdmin} title={!isAdmin ? 'Apenas administradores podem editar registros já salvos' : ''} onClick={() => openEdit(u)}>Editar</button>
                        <button className="btn small danger" disabled={!isAdmin} onClick={() => remove(u)}>Excluir</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {mode === 'new' && (
          <form className="panel" onSubmit={submitNew}>
            <h3 style={{ margin: '0 0 12px' }}>Registrar uso</h3>
            <div className="grid-form">
              <div className="field"><label>Motorista *</label>
                <select required value={form.driverId} onChange={e => setForm({ ...form, driverId: e.target.value })}>
                  <option value="">Selecione…</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
                </select>
              </div>
              <div className="field"><label>Veículo *</label>
                <select required value={form.vehicleId} onChange={e => setForm({ ...form, vehicleId: e.target.value })}>
                  <option value="">Selecione…</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
                </select>
              </div>
              <div className="field"><label>Início *</label><input required type="datetime-local" value={form.inicio} onChange={e => setForm({ ...form, inicio: e.target.value })} /></div>
              <div className="field"><label>Km inicial</label><input className="mono" inputMode="numeric" value={form.kmInicial} onChange={e => setForm({ ...form, kmInicial: e.target.value.replace(/\D/g, '') })} /></div>
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">Registrar</button>
              <button type="button" className="btn ghost" onClick={() => setMode(null)}>Cancelar</button>
            </div>
          </form>
        )}

        {mode === 'finish' && (
          <form className="panel" onSubmit={submitFinish}>
            <h3 style={{ margin: '0 0 12px' }}>Finalizar uso — {target.vehiclePlaca} · {target.driverNome}</h3>
            <div className="grid-form">
              <div className="field"><label>Fim *</label><input required type="datetime-local" value={form.fim} onChange={e => setForm({ ...form, fim: e.target.value })} /></div>
              <div className="field"><label>Km final *</label><input required className="mono" inputMode="numeric" value={form.kmFinal} onChange={e => setForm({ ...form, kmFinal: e.target.value.replace(/\D/g, '') })} /></div>
            </div>
            <div className="field" style={{ marginTop: 8 }}>
              <label>Condição do veículo ao finalizar *</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                <label style={{ fontWeight: 400 }}><input type="checkbox" checked={form.ocorrencias.includes('Nada consta')} onChange={() => toggleOcorrencia('Nada consta')} /> Nada consta</label>
                {OCORRENCIAS.map(o => (
                  <label key={o} style={{ fontWeight: 400 }}>
                    <input type="checkbox" disabled={form.ocorrencias.includes('Nada consta')} checked={form.ocorrencias.includes(o)} onChange={() => toggleOcorrencia(o)} /> {o}
                  </label>
                ))}
              </div>
              {form.ocorrencias.includes('Outro') && (
                <input style={{ marginTop: 8 }} placeholder="Descreva a ocorrência" value={form.ocorrenciaOutro} onChange={e => setForm({ ...form, ocorrenciaOutro: e.target.value })} />
              )}
            </div>
            <div className="field" style={{ marginTop: 8 }}>
              <label>Ao finalizar, o veículo vai para *</label>
              <div style={{ display: 'flex', gap: 14, marginTop: 6 }}>
                <label style={{ fontWeight: 400 }}><input type="radio" name="destino" checked={form.destino === 'transporte'} onChange={() => setForm({ ...form, destino: 'transporte' })} /> Setor de Transportes</label>
                <label style={{ fontWeight: 400 }}><input type="radio" name="destino" checked={form.destino === 'transferencia'} onChange={() => setForm({ ...form, destino: 'transferencia' })} /> Transferir para outro motorista</label>
              </div>
              {form.destino === 'transferencia' && (
                <select style={{ marginTop: 8 }} value={form.novoMotoristaId} onChange={e => setForm({ ...form, novoMotoristaId: e.target.value })}>
                  <option value="">Novo motorista…</option>
                  {drivers.filter(d => d.id !== target.driverId).map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
                </select>
              )}
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">Concluir uso</button>
              <button type="button" className="btn ghost" onClick={() => setMode(null)}>Cancelar</button>
            </div>
          </form>
        )}

        {mode === 'edit' && (
          <form className="panel" onSubmit={submitEdit}>
            <h3 style={{ margin: '0 0 12px' }}>Editar registro de uso</h3>
            <div className="grid-form">
              <div className="field"><label>Motorista</label>
                <select value={form.driverId} onChange={e => setForm({ ...form, driverId: e.target.value })}>
                  {drivers.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
                </select>
              </div>
              <div className="field"><label>Veículo</label>
                <select value={form.vehicleId} onChange={e => setForm({ ...form, vehicleId: e.target.value })}>
                  {vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
                </select>
              </div>
              <div className="field"><label>Início</label><input type="datetime-local" value={form.inicio} onChange={e => setForm({ ...form, inicio: e.target.value })} /></div>
              <div className="field"><label>Fim</label><input type="datetime-local" value={form.fim} onChange={e => setForm({ ...form, fim: e.target.value })} /></div>
              <div className="field"><label>Km inicial</label><input className="mono" value={form.kmInicial} onChange={e => setForm({ ...form, kmInicial: e.target.value.replace(/\D/g, '') })} /></div>
              <div className="field"><label>Km final</label><input className="mono" value={form.kmFinal} onChange={e => setForm({ ...form, kmFinal: e.target.value.replace(/\D/g, '') })} /></div>
            </div>
            <div className="err">{err}</div>
            <div className="form-actions">
              <button type="submit" className="btn primary">Salvar alterações</button>
              <button type="button" className="btn ghost" onClick={() => setMode(null)}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
