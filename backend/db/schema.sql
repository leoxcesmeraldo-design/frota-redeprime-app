-- Central da Frota — schema do banco de dados (PostgreSQL)
-- Aplicado por db/migrate.js (idempotente: pode rodar mais de uma vez com segurança).

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- gen_random_uuid()

DO $$ BEGIN
  CREATE TYPE papel_enum AS ENUM ('admin', 'comum');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE propriedade_enum AS ENUM ('Proprio', 'Alugado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE status_multa_enum AS ENUM ('Pendente', 'Paga', 'Recorrida');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE destino_enum AS ENUM ('transporte', 'transferencia');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome       TEXT NOT NULL,
  papel      papel_enum NOT NULL,
  pin_hash   TEXT NOT NULL,
  ativo      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vehicles (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placa              TEXT NOT NULL UNIQUE,
  tipo               TEXT NOT NULL,
  marca              TEXT NOT NULL,
  marca_outra        TEXT,
  modelo             TEXT NOT NULL,
  modelo_outro       TEXT,
  ano                TEXT,
  cor                TEXT,
  propriedade        propriedade_enum NOT NULL,
  ativo              BOOLEAN NOT NULL DEFAULT TRUE,
  km_atual           INTEGER,
  intervalo_oleo_km  INTEGER NOT NULL DEFAULT 10000,
  avarias            TEXT[] NOT NULL DEFAULT '{}',
  avaria_outro       TEXT,
  avaria_obs         TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drivers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome        TEXT NOT NULL,
  cnh         TEXT NOT NULL,
  categoria   TEXT,
  cargo       TEXT,
  cargo_outro TEXT,
  telefone    TEXT,
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id         UUID NOT NULL REFERENCES drivers(id),
  vehicle_id        UUID NOT NULL REFERENCES vehicles(id),
  inicio            TIMESTAMPTZ NOT NULL,
  fim               TIMESTAMPTZ,
  km_inicial        INTEGER,
  km_final          INTEGER,
  ocorrencias       TEXT[] NOT NULL DEFAULT '{}',
  ocorrencia_outro  TEXT,
  ocorrencia_obs    TEXT,
  destino           destino_enum,
  novo_motorista_id UUID REFERENCES drivers(id),
  obs               TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS maintenance (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id        UUID NOT NULL REFERENCES vehicles(id),
  tipo              TEXT NOT NULL,
  data              TIMESTAMPTZ NOT NULL,
  km                INTEGER,
  oficina           TEXT,
  valor             NUMERIC(12,2),
  proxima_troca_km  INTEGER,
  obs               TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id       UUID NOT NULL REFERENCES vehicles(id),
  data_hora        TIMESTAMPTZ NOT NULL,
  driver_id        UUID REFERENCES drivers(id) ON DELETE SET NULL,
  infracao         TEXT NOT NULL,
  orgao            TEXT,
  pontos           INTEGER,
  valor            NUMERIC(12,2),
  status           status_multa_enum NOT NULL DEFAULT 'Pendente',
  obs              TEXT,
  registered_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_usages_vehicle ON usages(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_usages_driver ON usages(driver_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle ON maintenance(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fines_vehicle ON fines(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fines_data_hora ON fines(data_hora);
