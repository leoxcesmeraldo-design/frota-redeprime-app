// Converts snake_case DB rows into the camelCase shape the frontend expects.

function mapUser(r) {
  if (!r) return null;
  return { id: r.id, nome: r.nome, papel: r.papel, ativo: r.ativo, createdAt: r.created_at };
}

function mapVehicle(r) {
  if (!r) return null;
  return {
    id: r.id, placa: r.placa, tipo: r.tipo, marca: r.marca, marcaOutra: r.marca_outra,
    modelo: r.modelo, modeloOutro: r.modelo_outro, ano: r.ano, cor: r.cor,
    propriedade: r.propriedade, ativo: r.ativo, kmAtual: r.km_atual,
    intervaloOleoKm: r.intervalo_oleo_km, avarias: r.avarias || [],
    avariaOutro: r.avaria_outro, avariaObs: r.avaria_obs,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function mapDriver(r) {
  if (!r) return null;
  return {
    id: r.id, nome: r.nome, cnh: r.cnh, categoria: r.categoria, cargo: r.cargo,
    cargoOutro: r.cargo_outro, telefone: r.telefone, ativo: r.ativo,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function mapUsage(r) {
  if (!r) return null;
  return {
    id: r.id, driverId: r.driver_id, vehicleId: r.vehicle_id,
    inicio: r.inicio, fim: r.fim, kmInicial: r.km_inicial, kmFinal: r.km_final,
    ocorrencias: r.ocorrencias || [], ocorrenciaOutro: r.ocorrencia_outro,
    ocorrenciaObs: r.ocorrencia_obs, destino: r.destino, novoMotoristaId: r.novo_motorista_id,
    obs: r.obs, createdAt: r.created_at, updatedAt: r.updated_at,
    // joined convenience fields, present only when the query selected them
    driverNome: r.driver_nome, vehiclePlaca: r.vehicle_placa, vehicleModelo: r.vehicle_modelo,
    novoMotoristaNome: r.novo_motorista_nome,
  };
}

function mapMaintenance(r) {
  if (!r) return null;
  return {
    id: r.id, vehicleId: r.vehicle_id, tipo: r.tipo, data: r.data, km: r.km,
    oficina: r.oficina, valor: r.valor !== null && r.valor !== undefined ? Number(r.valor) : null,
    proximaTrocaKm: r.proxima_troca_km, obs: r.obs,
    createdAt: r.created_at, updatedAt: r.updated_at,
    vehiclePlaca: r.vehicle_placa, vehicleModelo: r.vehicle_modelo,
  };
}

function mapFine(r) {
  if (!r) return null;
  return {
    id: r.id, vehicleId: r.vehicle_id, dataHora: r.data_hora, driverId: r.driver_id,
    infracao: r.infracao, orgao: r.orgao, pontos: r.pontos,
    valor: r.valor !== null && r.valor !== undefined ? Number(r.valor) : null,
    status: r.status, obs: r.obs, registeredById: r.registered_by_id,
    createdAt: r.created_at, updatedAt: r.updated_at,
    vehiclePlaca: r.vehicle_placa, vehicleModelo: r.vehicle_modelo,
    driverNome: r.driver_nome, registeredByNome: r.registered_by_nome,
  };
}

module.exports = { mapUser, mapVehicle, mapDriver, mapUsage, mapMaintenance, mapFine };
