import { useEffect, useState } from 'react';
import api from '../lib/api';

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR');
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/reports/dashboard').then(setData).catch(e => setErr(e.message));
  }, []);

  if (err) return <div className="banner warn"><span>⚠</span><div>Não foi possível carregar o painel: {err}</div></div>;
  if (!data) return null;

  return (
    <div>
      <div className="topbar">
        <div>
          <h1>Painel</h1>
          <div className="tab-desc">Visão geral da frota da Redeprime</div>
        </div>
      </div>

      <div className="cards">
        <div className="card">
          <div className="label">Veículos cadastrados</div>
          <div className="value">{data.vehiclesTotal}</div>
          <div className="sub">{data.vehiclesAtivos} ativos</div>
        </div>
        <div className="card">
          <div className="label">Motoristas cadastrados</div>
          <div className="value">{data.driversTotal}</div>
          <div className="sub">{data.driversAtivos} ativos</div>
        </div>
        <div className="card">
          <div className="label">Veículos em uso</div>
          <div className="value">{data.usoAberto}</div>
          <div className="sub">no momento</div>
        </div>
        <div className="card">
          <div className="label">Registros de uso</div>
          <div className="value">{data.usoTotal}</div>
          <div className="sub">no total</div>
        </div>
        <div className="card">
          <div className="label">Alertas de manutenção</div>
          <div className="value">{data.alerts.length}</div>
          <div className="sub">{data.alerts.length === 0 ? 'tudo em dia' : 'próximos da troca de óleo'}</div>
        </div>
      </div>

      {data.alerts.length > 0 && (
        <div className="section">
          <div className="section-head"><h2 style={{ margin: 0, fontSize: 15 }}>Alertas de manutenção</h2></div>
          <div className="section-body">
            {data.alerts.map(a => (
              <div key={a.vehicleId} className="banner warn" style={{ marginBottom: 8 }}>
                <span>⚠</span>
                <div>{a.placa} · {a.modelo} — faltam {a.remainingKm} km para a próxima troca de óleo.</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="section">
        <div className="section-head" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 15 }}>Atividade recente</h2>
        </div>
        <div className="table-wrap">
          {data.recentes.length === 0 ? (
            <div className="empty">Nenhum registro de uso ainda.</div>
          ) : (
            <table>
              <thead><tr><th>Motorista</th><th>Veículo</th><th>Início</th><th>Status</th></tr></thead>
              <tbody>
                {data.recentes.map(u => (
                  <tr key={u.id}>
                    <td>{u.driverNome}</td>
                    <td>{u.vehiclePlaca} · {u.vehicleModelo}</td>
                    <td>{fmtDateTime(u.inicio)}</td>
                    <td><span className={`chip ${u.fim ? 'grey' : 'green'}`}><span className="dot" />{u.fim ? 'Concluído' : 'Em andamento'}</span></td>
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
