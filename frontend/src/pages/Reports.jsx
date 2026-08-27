import { useEffect, useState } from 'react';
import api from '../lib/api';

function fmtDateTime(iso) { return iso ? new Date(iso).toLocaleString('pt-BR') : '—'; }

export default function Reports() {
  const [usages, setUsages] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [filters, setFilters] = useState({ driverId: '', vehicleId: '', from: '', to: '' });

  function load() {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
    api.get(`/reports/usages?${params.toString()}`).then(setUsages).catch(() => {});
    api.get('/vehicles').then(setVehicles).catch(() => {});
    api.get('/drivers').then(setDrivers).catch(() => {});
  }
  useEffect(load, [filters]);

  function downloadCsv() {
    const header = ['Motorista', 'Veículo', 'Início', 'Fim', 'Km inicial', 'Km final'];
    const rows = usages.map(u => [u.driverNome, `${u.vehiclePlaca} ${u.vehicleModelo}`, fmtDateTime(u.inicio), fmtDateTime(u.fim), u.kmInicial ?? '', u.kmFinal ?? '']);
    const csv = '﻿' + [header, ...rows].map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'relatorio-uso-frota.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="topbar">
        <div><h1>Relatórios</h1><div className="tab-desc">Filtre e baixe o histórico de uso da frota</div></div>
      </div>

      <div className="section">
        <div className="section-body">
          <div className="filters">
            <div className="field"><label>Motorista</label>
              <select value={filters.driverId} onChange={e => setFilters({ ...filters, driverId: e.target.value })}>
                <option value="">Todos</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.nome}</option>)}
              </select>
            </div>
            <div className="field"><label>Veículo</label>
              <select value={filters.vehicleId} onChange={e => setFilters({ ...filters, vehicleId: e.target.value })}>
                <option value="">Todos</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.placa} · {v.modelo}</option>)}
              </select>
            </div>
            <div className="field"><label>De</label><input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} /></div>
            <div className="field"><label>Até</label><input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></div>
            <div className="field"><label>&nbsp;</label><button className="btn primary" onClick={downloadCsv}>Baixar CSV</button></div>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="table-wrap">
          {usages.length === 0 ? <div className="empty">Nenhum registro para esse filtro.</div> : (
            <table>
              <thead><tr><th>Motorista</th><th>Veículo</th><th>Início</th><th>Fim</th><th>Km</th></tr></thead>
              <tbody>
                {usages.map(u => (
                  <tr key={u.id}>
                    <td>{u.driverNome}</td>
                    <td>{u.vehiclePlaca} · {u.vehicleModelo}</td>
                    <td>{fmtDateTime(u.inicio)}</td>
                    <td>{fmtDateTime(u.fim)}</td>
                    <td>{u.kmInicial ?? '—'} → {u.kmFinal ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
