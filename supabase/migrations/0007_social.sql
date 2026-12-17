-- Social estilo Hevy: perfiles públicos, seguir, feed de entrenos, me gusta y comentarios.
-- Todo multipusuario: las políticas dejan ver los entrenos terminados que son públicos
-- o de la gente que sigues; cada quien escribe solo lo suyo.

create table perfiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  usuario text not null unique check (usuario ~ '^[a-z0-9_.]{3,20}$'),
  nombre text not null default '',
  bio text,
  publico boolean not null default true
);

create table seguidores (
  seguidor uuid not null default auth.uid() references auth.users on delete cascade,
  seguido uuid not null references auth.users on delete cascade,
  creado_at timestamptz not null default now(),
  primary key (seguidor, seguido),
  check (seguidor <> seguido)
);

create table megusta (
  entreno_id uuid not null references entrenos on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  creado_at timestamptz not null default now(),
  primary key (entreno_id, user_id)
);

create table comentarios (
  id uuid primary key default gen_random_uuid(),
  entreno_id uuid not null references entrenos on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texto text not null check (char_length(trim(texto)) between 1 and 500),
  creado_at timestamptz not null default now()
);
create index comentarios_entreno on comentarios (entreno_id, creado_at);

-- Compartir al feed: solo el dueño decide si su entreno terminado es público.
alter table entrenos add column publico boolean not null default false;
comment on column entrenos.publico is 'true = visible en el feed (Descubrir) para cualquier usuario con sesión.';

-- ── RLS ──
alter table perfiles enable row level security;
create policy ver_publicos on perfiles for select to authenticated
  using (publico or user_id = (select auth.uid()));
create policy propio on perfiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table seguidores enable row level security;
create policy ver_seguidores on seguidores for select to authenticated
  using (seguidor = (select auth.uid()) or seguido = (select auth.uid()));
create policy seguir on seguidores for insert to authenticated
  with check (seguidor = (select auth.uid()));
create policy dejar_seguir on seguidores for delete to authenticated
  using (seguidor = (select auth.uid()));

alter table megusta enable row level security;
create policy ver_megusta on megusta for select to authenticated
  using (exists (select 1 from entrenos e where e.id = entreno_id));
create policy dar_megusta on megusta for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy quitar_megusta on megusta for delete to authenticated
  using (user_id = (select auth.uid()));

alter table comentarios enable row level security;
create policy ver_comentarios on comentarios for select to authenticated
  using (exists (select 1 from entrenos e where e.id = entreno_id));
create policy comentar on comentarios for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy borrar_comentario on comentarios for delete to authenticated
  using (user_id = (select auth.uid()));

-- El feed: además de lo propio, los entrenos terminados que son públicos o de quien sigo.
create policy ver_feed on entrenos for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      terminado_at is not null
      and (
        publico
        or exists (
          select 1 from seguidores s
          where s.seguidor = (select auth.uid()) and s.seguido = entrenos.user_id
        )
      )
    )
  );

-- El proyecto no expone tablas nuevas por defecto: el permiso va explícito (lección de 0001).
revoke all on perfiles, seguidores, megusta, comentarios from anon;
grant select, insert, update, delete on perfiles, seguidores, megusta, comentarios to authenticated;
