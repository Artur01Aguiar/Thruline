-- Schema do cofre. Roda isto no SQL editor do Supabase (driver supabase).
-- Memoria por projeto: cada entrada pertence a um project_id.

create table if not exists contexts (
  id           uuid primary key default gen_random_uuid(),
  project_id   text not null,
  kind         text not null default 'note',   -- decision | finding | task | fact | preference | note
  capture      text not null default 'manual', -- manual | auto | import
  key          text,                            -- rotulo curto opcional pra buscar
  title        text,                            -- titulo legivel pra UI
  value        text not null,                   -- o conteudo em si
  source       text,                            -- code | cowork | chat
  session      text,                            -- sessao de origem (retomar de onde parou)
  refs         jsonb,                           -- ids de entradas referenciadas (continuidade)
  embedding       jsonb,                        -- vetor pra conexão/busca semântica (Fase 3)
  embedding_model text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists contexts_project_idx on contexts (project_id);
create index if not exists contexts_kind_idx on contexts (project_id, kind);

-- Sessões de trabalho retomáveis (o coração do produto).
create table if not exists sessions (
  id            text primary key,               -- slug humano: YYYY-MM-DD-titulo
  project_id    text not null,
  title         text not null,
  summary       text not null,
  next_steps    jsonb not null default '[]',
  decisions     jsonb not null default '[]',
  files_changed jsonb not null default '[]',
  gotchas       jsonb not null default '[]',
  status        text not null default 'open',   -- open | paused | done
  tags          jsonb not null default '[]',
  source        text default 'code',            -- code | cowork | chat
  context_ids   jsonb not null default '[]',    -- ids de contexts vinculados
  embedding     jsonb,                          -- Fase 3 (busca semântica)
  embedding_model text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists sessions_project_idx on sessions (project_id);
create index if not exists sessions_status_idx on sessions (project_id, status);

-- TODO (fase remota): RLS antes de expor o endpoint HTTPS publicamente.
