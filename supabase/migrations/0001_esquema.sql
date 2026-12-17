-- Kinetix AI · esquema inicial
-- Un solo usuario por ahora, pero todo lleva user_id con RLS: agregar usuarios después no obliga a rehacer nada.
-- Espejo de plan.json (prescripción) e historial.json (lo que se hizo).

-- Ajustes del bloque: lo que en plan.json vive en la raíz.
create table ajustes (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  inicio date not null,                 -- primer día comparable del bloque (cambio de gimnasio = nuevo inicio)
  tolerancia_bajo_piso smallint not null default 2
);

-- Catálogo de ejercicios con su prescripción vigente.
create table ejercicios (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                     -- slug estable: 'press-inclinado'
  nombre text not null,
  series smallint not null check (series between 1 and 10),
  reps_min smallint not null check (reps_min > 0),
  reps_max smallint not null check (reps_max >= reps_min),
  carga numeric(6,2),                   -- lb; null = peso corporal
  paso numeric(5,2) not null default 5,
  nota text,
  activo boolean not null default true,
  primary key (user_id, id)
);

-- Sesiones del plan (Torso A, Pierna B…) y el día de la semana en que tocan.
create table sesiones_plan (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,                     -- 'torso-a'
  nombre text not null,
  dia smallint check (dia between 0 and 6),   -- 0 domingo … 6 sábado; null = sin día fijo
  orden smallint not null,
  primary key (user_id, id)
);

create table sesion_ejercicios (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sesion_id text not null,
  ejercicio_id text not null,
  orden smallint not null,
  series smallint,                      -- override: press inclinado lleva 4 en A y 3 en B
  primary key (user_id, sesion_id, ejercicio_id),
  foreign key (user_id, sesion_id) references sesiones_plan (user_id, id) on delete cascade,
  foreign key (user_id, ejercicio_id) references ejercicios (user_id, id) on delete cascade
);

-- Un entreno hecho.
create table entrenos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  fecha date not null,
  sesion_id text,                       -- null = entreno fuera del plan
  titulo text not null,
  nota text,
  iniciado_at timestamptz not null default now(),
  terminado_at timestamptz,
  origen text not null default 'app' check (origen in ('app', 'hevy')),
  foreign key (user_id, sesion_id) references sesiones_plan (user_id, id) on delete set null
);
create index entrenos_fecha on entrenos (user_id, fecha desc);

-- Cada serie registrada. Es la tabla que se escribe en el gimnasio: dos toques = un insert.
create table series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  entreno_id uuid not null references entrenos on delete cascade,
  ejercicio_id text not null,
  orden smallint not null,
  carga numeric(6,2),
  reps smallint not null check (reps >= 0),
  nota text,
  created_at timestamptz not null default now(),
  foreign key (user_id, ejercicio_id) references ejercicios (user_id, id) on update cascade
);
create index series_ejercicio on series (user_id, ejercicio_id, created_at);
create index series_entreno on series (entreno_id, orden);

-- RLS: cada quien ve y escribe solo lo suyo.
do $$
declare t text;
begin
  foreach t in array array['ajustes', 'ejercicios', 'sesiones_plan', 'sesion_ejercicios', 'entrenos', 'series'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy propio on %I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    -- sin login no se toca nada (lección de Atino, migración 0020)
    execute format('revoke all on %I from anon', t);
    -- el proyecto no expone tablas nuevas por defecto: el permiso va explícito, y RLS filtra las filas
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
