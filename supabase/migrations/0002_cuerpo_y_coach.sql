-- Kinetix AI · peso, medidas y el chat con el coach

create table peso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fecha date not null,
  lb numeric(5,1) not null check (lb > 50 and lb < 400),
  nota text,
  created_at timestamptz not null default now(),
  unique (user_id, fecha)             -- una lectura por día; el promedio semanal es lo que cuenta
);

-- Perímetros en cm. Muñeca y tobillo no cambian: viven en el perfil, no acá.
create table mediciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fecha date not null,
  brazo_izq numeric(4,1),
  brazo_der numeric(4,1),
  hombros numeric(5,1),
  pecho numeric(5,1),
  cintura numeric(5,1),
  muslo numeric(4,1),
  pantorrilla numeric(4,1),
  nota text,
  created_at timestamptz not null default now(),
  unique (user_id, fecha)
);

-- Chat con el coach. Una conversación agrupa mensajes; el contenido guarda los bloques
-- tal como los devuelve la API (texto, tool_use, tool_result), para poder reanudar el hilo.
create table conversaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text,
  created_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);

create table mensajes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  conversacion_id uuid not null references conversaciones on delete cascade,
  rol text not null check (rol in ('user', 'assistant')),
  contenido jsonb not null,           -- arreglo de bloques
  -- propuestas del coach que el usuario ya confirmó o descartó: { "<tool_use_id>": "aplicada" | "descartada" }
  decisiones jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index mensajes_conversacion on mensajes (conversacion_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['peso', 'mediciones', 'conversaciones', 'mensajes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy propio on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
