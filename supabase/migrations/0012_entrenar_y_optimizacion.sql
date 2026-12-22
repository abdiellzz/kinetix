-- Kinetix · Entrenar (rutinas propias y muy personalizables) + optimización de BD, usuarios y privacidad.
-- Compatible con sesiones_plan / sesion_ejercicios (Coach y Progreso) y con el Feed (solo ve datos públicos).

-- 1) Catálogo de ejercicios: tipo de medida, equipo y músculos explícitos (para que los ejercicios propios
--    también alimenten el mapa muscular y los rangos de Perfil).
alter table public.ejercicios
  add column if not exists tipo_medida text not null default 'peso_reps',
  add column if not exists equipo text,
  add column if not exists musculos_principal text[] not null default '{}'::text[],
  add column if not exists musculos_secundarios text[] not null default '{}'::text[];

alter table public.ejercicios drop constraint if exists ejercicios_tipo_medida_check;
alter table public.ejercicios add constraint ejercicios_tipo_medida_check
  check (tipo_medida in ('peso_reps', 'corporal_reps', 'corporal_lastrado', 'corporal_asistido'));

alter table public.ejercicios drop constraint if exists ejercicios_equipo_check;
alter table public.ejercicios add constraint ejercicios_equipo_check
  check (equipo is null or equipo in ('barra', 'mancuerna', 'polea', 'maquina', 'banda', 'corporal', 'otro'));

alter table public.ejercicios drop constraint if exists ejercicios_peso_minimo_check;
alter table public.ejercicios add constraint ejercicios_peso_minimo_check
  check (carga is null or carga >= 0);

-- Valores iniciales razonables para los 23 ejercicios del catálogo sembrado (no toca ejercicios propios ya creados).
update public.ejercicios set tipo_medida = 'corporal_reps' where carga is null and tipo_medida = 'peso_reps';

with catalogo_equipo(id, equipo) as (
  values
    ('press-banca', 'barra'),
    ('sentadilla-unilateral-barra', 'barra'),
    ('peso-muerto-convencional', 'barra'),
    ('remo-sentado-polea', 'polea'),
    ('jalon-al-pecho', 'polea'),
    ('dominada-supina', 'corporal'),
    ('elevacion-lateral-mancuernas', 'mancuerna'),
    ('elevacion-gemelos', 'maquina'),
    ('flexion-triceps-cerrada', 'corporal'),
    ('press-banca-mancuernas', 'mancuerna'),
    ('press-arnold', 'mancuerna'),
    ('cruce-poleas', 'polea'),
    ('curl-biceps-barra', 'barra'),
    ('curl-martillo-cruzado', 'mancuerna'),
    ('elevacion-frontal-barra', 'barra'),
    ('apertura-posterior-banda', 'banda'),
    ('crunch-abdominal', 'corporal'),
    ('extension-lumbar', 'corporal'),
    ('prensa-piernas', 'maquina'),
    ('zancadas', 'corporal'),
    ('extension-triceps-polea', 'polea'),
    ('extension-triceps-declinado', 'mancuerna'),
    ('crunch-invertido', 'corporal')
)
update public.ejercicios e set equipo = c.equipo
from catalogo_equipo c
where e.id = c.id and e.equipo is null;

-- Espejo de la tabla MUSCULOS_POR_EJERCICIO de la app (solo rellena si aún están vacíos).
with catalogo_musculos(id, principal, secundario) as (
  values
    ('press-banca', array['pecho']::text[], array['hombros', 'triceps']::text[]),
    ('sentadilla-unilateral-barra', array['cuadriceps', 'gluteos']::text[], array['aductores', 'abdominales']::text[]),
    ('peso-muerto-convencional', array['isquiotibiales', 'gluteos']::text[], array['lumbares', 'trapecios', 'antebrazos']::text[]),
    ('remo-sentado-polea', array['dorsales']::text[], array['biceps', 'trapecios']::text[]),
    ('jalon-al-pecho', array['dorsales']::text[], array['biceps', 'trapecios']::text[]),
    ('dominada-supina', array['dorsales']::text[], array['biceps', 'antebrazos']::text[]),
    ('elevacion-lateral-mancuernas', array['hombros']::text[], array['trapecios']::text[]),
    ('elevacion-gemelos', array['gemelos']::text[], '{}'::text[]),
    ('flexion-triceps-cerrada', array['triceps']::text[], array['pecho', 'hombros']::text[]),
    ('press-banca-mancuernas', array['pecho']::text[], array['hombros', 'triceps']::text[]),
    ('press-arnold', array['hombros']::text[], array['triceps']::text[]),
    ('cruce-poleas', array['pecho']::text[], array['hombros']::text[]),
    ('curl-biceps-barra', array['biceps']::text[], array['antebrazos']::text[]),
    ('curl-martillo-cruzado', array['biceps']::text[], array['antebrazos']::text[]),
    ('elevacion-frontal-barra', array['hombros']::text[], '{}'::text[]),
    ('apertura-posterior-banda', array['hombros']::text[], array['trapecios', 'dorsales']::text[]),
    ('crunch-abdominal', array['abdominales']::text[], array['oblicuos']::text[]),
    ('extension-lumbar', array['lumbares']::text[], array['gluteos', 'isquiotibiales']::text[]),
    ('prensa-piernas', array['cuadriceps', 'gluteos']::text[], array['aductores']::text[]),
    ('zancadas', array['cuadriceps', 'gluteos']::text[], array['aductores', 'isquiotibiales']::text[]),
    ('extension-triceps-polea', array['triceps']::text[], '{}'::text[]),
    ('extension-triceps-declinado', array['triceps']::text[], '{}'::text[]),
    ('crunch-invertido', array['abdominales']::text[], array['oblicuos']::text[])
)
update public.ejercicios e
set musculos_principal = c.principal, musculos_secundarios = c.secundario
from catalogo_musculos c
where e.id = c.id and e.musculos_principal = '{}'::text[];

-- 2) Rutinas («Mis rutinas» vive en sesiones_plan para que Progreso, Hoy y Coach sigan hablando el mismo idioma).
alter table public.sesiones_plan
  add column if not exists nota text,
  add column if not exists objetivo text,
  add column if not exists carpeta text,
  add column if not exists equipo text,
  add column if not exists descanso_defecto_seg smallint not null default 90,
  add column if not exists modo_progresion text not null default 'auto',
  add column if not exists favorita boolean not null default false,
  add column if not exists archivada boolean not null default false,
  add column if not exists dias smallint[];

alter table public.sesiones_plan drop constraint if exists sesiones_plan_objetivo_check;
alter table public.sesiones_plan add constraint sesiones_plan_objetivo_check
  check (objetivo is null or objetivo in ('hipertrofia', 'fuerza', 'resistencia'));

alter table public.sesiones_plan drop constraint if exists sesiones_plan_descanso_check;
alter table public.sesiones_plan add constraint sesiones_plan_descanso_check
  check (descanso_defecto_seg between 15 and 1800);

alter table public.sesiones_plan drop constraint if exists sesiones_plan_modo_progresion_check;
alter table public.sesiones_plan add constraint sesiones_plan_modo_progresion_check
  check (modo_progresion in ('auto', 'manual'));

alter table public.sesiones_plan drop constraint if exists sesiones_plan_dias_check;
alter table public.sesiones_plan add constraint sesiones_plan_dias_check
  check (dias is null or (dias <@ array[0,1,2,3,4,5,6]::smallint[] and cardinality(dias) <= 7));

update public.sesiones_plan set dias = array[dia]::smallint[] where dia is not null and dias is null;
comment on column public.sesiones_plan.nota is 'Nota privada de la rutina (nunca se publica en el Feed).';

-- Líneas de ejercicio de una rutina: PK por linea_id para poder repetir el mismo ejercicio (p. ej. fuerza y luego drop set).
alter table public.sesion_ejercicios drop constraint sesion_ejercicios_pkey;
alter table public.sesion_ejercicios add column if not exists linea_id uuid not null default gen_random_uuid();
alter table public.sesion_ejercicios add constraint sesion_ejercicios_pkey primary key (linea_id);

alter table public.sesion_ejercicios
  add column if not exists reps_min smallint,
  add column if not exists reps_max smallint,
  add column if not exists carga numeric(6,2),
  add column if not exists paso numeric(5,2),
  add column if not exists descanso_seg smallint,
  add column if not exists nota text;

alter table public.sesion_ejercicios drop constraint if exists sesion_ejercicios_series_check;
alter table public.sesion_ejercicios add constraint sesion_ejercicios_series_check
  check (series is null or series between 1 and 30);

alter table public.sesion_ejercicios drop constraint if exists sesion_ejercicios_reps_check;
alter table public.sesion_ejercicios add constraint sesion_ejercicios_reps_check
  check ((reps_min is null or reps_min > 0) and (reps_max is null or (reps_max > 0 and (reps_min is null or reps_max >= reps_min))));

alter table public.sesion_ejercicios drop constraint if exists sesion_ejercicios_carga_check;
alter table public.sesion_ejercicios add constraint sesion_ejercicios_carga_check
  check ((carga is null or carga >= 0) and (paso is null or paso > 0) and (descanso_seg is null or descanso_seg between 15 and 1800));

comment on column public.sesion_ejercicios.nota is 'Nota privada de este ejercicio dentro de esta rutina (solo visible para su dueño).';
create index if not exists sesion_ejercicios_sesion_orden_idx on public.sesion_ejercicios (user_id, sesion_id, orden);
-- Índice por sesion_id para que borrar o modificar rutinas no haga escaneo secuencial.
create index if not exists sesion_ejercicios_linea_fk_idx on public.sesion_ejercicios (sesion_id);

-- Series objetivo serie a serie (tipo de serie, rango o reps fijas, carga objetivo o Auto, descanso propio).
create table if not exists public.rutina_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  linea_id uuid not null references public.sesion_ejercicios (linea_id) on delete cascade,
  orden smallint not null check (orden >= 0 and orden < 50),
  tipo text not null default 'normal' check (tipo in ('calentamiento', 'normal', 'fallo', 'descenso')),
  reps_min smallint check (reps_min is null or reps_min > 0),
  reps_max smallint check (reps_max is null or reps_max > 0),
  carga numeric(6,2) check (carga is null or carga >= 0),
  descanso_seg smallint check (descanso_seg is null or descanso_seg between 15 and 1800),
  constraint rutina_series_reps_coherente check (reps_min is null or reps_max is null or reps_max >= reps_min),
  constraint rutina_series_orden_unico unique (linea_id, orden)
);
create index if not exists rutina_series_user_idx on public.rutina_series (user_id);

alter table public.rutina_series enable row level security;
drop policy if exists propio on public.rutina_series;
create policy propio on public.rutina_series for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.sesion_ejercicios se where se.linea_id = rutina_series.linea_id)
  );
revoke all on public.rutina_series from public, anon;
grant select, insert, update, delete on public.rutina_series to authenticated;

-- 3) Series hechas: tipo (calentamiento NO cuenta en progresión/rangos) e item_id (tarjeta de la sesión).
alter table public.series
  add column if not exists tipo text not null default 'normal',
  add column if not exists item_id text;

alter table public.series drop constraint if exists series_tipo_check;
alter table public.series add constraint series_tipo_check
  check (tipo in ('calentamiento', 'normal', 'fallo', 'descenso'));

create index if not exists series_entreno_ejercicio_idx on public.series (entreno_id, ejercicio_id, orden);
create index if not exists series_user_id_idx on public.series (user_id);

-- Endurecer series: además de user_id propio, el entreno destino tiene que ser del propio usuario.
drop policy propio on public.series;
create policy propio on public.series for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.entrenos e where e.id = series.entreno_id and e.user_id = (select auth.uid()))
  );

-- 4) Entrenos: snapshot de prescripción SOLO con datos estructurados (ids, números y tipos; sin textos privados)
--    y corrección de la FK que ponía user_id = NULL al borrar una rutina usada en el historial.
alter table public.entrenos add column if not exists prescripcion jsonb;
alter table public.entrenos drop constraint if exists entrenos_prescripcion_array_check;
alter table public.entrenos add constraint entrenos_prescripcion_array_check
  check (prescripcion is null or jsonb_typeof(prescripcion) = 'array');
comment on column public.entrenos.prescripcion is 'Instantánea estructurada de los objetivos al iniciar (sin notas privadas). Las notas van en entreno_notas.';

alter table public.entrenos drop constraint if exists entrenos_user_id_sesion_id_fkey;
alter table public.entrenos add constraint entrenos_user_id_sesion_id_fkey
  foreign key (user_id, sesion_id) references public.sesiones_plan (user_id, id) on delete set null (sesion_id);

create index if not exists entrenos_abiertos_idx on public.entrenos (user_id, iniciado_at desc) where terminado_at is null;
create index if not exists entrenos_sesion_idx on public.entrenos (user_id, sesion_id) where sesion_id is not null;

-- Limpiar cáscaras abiertas de días anteriores sin ninguna serie registrada (quedaban huérfanas e invisibles en Hoy).
delete from public.entrenos e
where e.terminado_at is null
  and e.fecha < current_date
  and coalesce(e.notas, '{}'::jsonb) = '{}'::jsonb
  and not exists (select 1 from public.series s where s.entreno_id = e.id);

-- 5) Notas privadas de una sesión de entreno en su propia tabla con RLS estricta (fuera del SELECT público del Feed).
--    ejercicio_id = '' guarda el comentario privado general del entreno.
create table if not exists public.entreno_notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  entreno_id uuid not null references public.entrenos on delete cascade,
  ejercicio_id text not null default '',
  texto text not null check (char_length(btrim(texto)) between 1 and 2000),
  actualizado_at timestamptz not null default now(),
  constraint entreno_notas_entreno_ejercicio_unica unique (entreno_id, ejercicio_id)
);
create index if not exists entreno_notas_user_idx on public.entreno_notas (user_id);

alter table public.entreno_notas enable row level security;
drop policy if exists propio on public.entreno_notas;
create policy propio on public.entreno_notas for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.entrenos e where e.id = entreno_id and e.user_id = (select auth.uid()))
  );
revoke all on public.entreno_notas from public, anon;
grant select, insert, update, delete on public.entreno_notas to authenticated;

-- Migrar cualquier nota que hubiera en el JSON antiguo y dejarlo vacío para que el Feed nunca la exponga.
insert into public.entreno_notas (user_id, entreno_id, ejercicio_id, texto)
select e.user_id, e.id, kv.key, left(btrim(kv.value), 2000)
from public.entrenos e
cross join lateral jsonb_each_text(coalesce(e.notas, '{}'::jsonb)) as kv(key, value)
where btrim(kv.value) <> ''
on conflict (entreno_id, ejercicio_id) do nothing;

update public.entrenos set notas = '{}'::jsonb where coalesce(notas, '{}'::jsonb) <> '{}'::jsonb;

-- 6) Social y multiusuario: índices de FKs/políticas que faltaban y validación de qué entrenos puedes dar like o comentar.
create index if not exists seguidores_seguido_idx on public.seguidores (seguido);
create index if not exists megusta_user_idx on public.megusta (user_id);
create index if not exists comentarios_user_idx on public.comentarios (user_id);
create index if not exists mensajes_user_created_idx on public.mensajes (user_id, created_at desc);
create index if not exists mensajes_user_idx on public.mensajes (user_id);

drop policy if exists dar_megusta on public.megusta;
create policy dar_megusta on public.megusta for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.entrenos e where e.id = megusta.entreno_id));

drop policy if exists comentar on public.comentarios;
create policy comentar on public.comentarios for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.entrenos e where e.id = comentarios.entreno_id));

-- Perfil automático al registrarse un usuario nuevo (ya tenía ajustes y catálogo por trigger, pero el perfil
-- solo aparecía al abrir el Feed por primera vez).
create or replace function public.inicializar_perfil_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_usuario text;
  v_intento int := 0;
begin
  v_base := regexp_replace(lower(split_part(coalesce(new.email, ''), '@', 1)), '[^a-z0-9_.]', '', 'g');
  if char_length(v_base) < 3 then
    v_base := 'atleta';
  end if;
  v_usuario := substr(v_base, 1, 12) || '_' || substr(new.id::text, 1, 6);
  while exists (select 1 from public.perfiles p where p.usuario = v_usuario) loop
    v_intento := v_intento + 1;
    v_usuario := substr(v_base, 1, 10) || '_' || substr(md5(v_intento::text || new.id::text), 1, 7);
    exit when v_intento > 20;
  end loop;
  insert into public.perfiles (user_id, usuario, nombre)
  values (new.id, v_usuario, '')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.inicializar_perfil_usuario() from public, anon, authenticated;
drop trigger if exists crear_perfil_al_registrar on auth.users;
create trigger crear_perfil_al_registrar
after insert on auth.users
for each row execute function public.inicializar_perfil_usuario();

-- 7) Guardado atómico de una rutina completa en UNA llamada RPC (antes eran N borrados + N inserts sueltos sin transacción).
--    security invoker: respeta todas las RLS del usuario autenticado.
create or replace function public.guardar_rutina(p_rutina jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id text;
  v_nombre text;
  v_nota text;
  v_objetivo text;
  v_carpeta text;
  v_equipo text;
  v_modo text;
  v_desc smallint;
  v_dia smallint;
  v_dias smallint[];
  v_orden smallint;
  v_items jsonb;
  r record;
  sr record;
  v_ej text;
  v_serie_nota text;
  v_series smallint;
  v_reps_min smallint;
  v_reps_max smallint;
  v_carga numeric;
  v_paso numeric;
  v_desc_linea smallint;
  v_linea uuid;
  v_pos_serie int;
  v_total_normal int;
  v_ids text[] := '{}'::text[];
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión para guardar una rutina.';
  end if;

  v_items := case when jsonb_typeof(p_rutina->'ejercicios') = 'array' then p_rutina->'ejercicios' else '[]'::jsonb end;
  if jsonb_array_length(v_items) > 30 then
    raise exception 'Una rutina admite como máximo 30 ejercicios.';
  end if;

  v_nombre := btrim(coalesce(p_rutina->>'nombre', ''));
  if char_length(v_nombre) = 0 then
    raise exception 'Ponle un nombre a tu rutina.';
  end if;
  if char_length(v_nombre) > 80 then
    raise exception 'El nombre de la rutina no puede pasar de 80 caracteres.';
  end if;

  v_id := substr(btrim(coalesce(p_rutina->>'id', '')), 1, 60);
  if v_id = '' then
    v_id := 'rutina-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  end if;

  select case when count(*) > 0 then array_agg(d order by d) else null end
  into v_dias
  from (
    select distinct (el #>> '{}')::int as d
    from jsonb_array_elements(case when jsonb_typeof(p_rutina->'dias') = 'array' then p_rutina->'dias' else '[]'::jsonb end) el
    where jsonb_typeof(el) = 'number' and (el #>> '{}')::int between 0 and 6
  ) q;

  v_dia := case
    when jsonb_typeof(p_rutina->'dia') = 'number' and (p_rutina->>'dia')::int between 0 and 6 then (p_rutina->>'dia')::smallint
    when v_dias is not null then v_dias[1]
    else null
  end;
  if v_dias is null and v_dia is not null then
    v_dias := array[v_dia]::smallint[];
  end if;

  v_desc := least(1800, greatest(15, coalesce(
    case when jsonb_typeof(p_rutina->'descanso_defecto_seg') = 'number' then (p_rutina->>'descanso_defecto_seg')::int end, 90
  )))::smallint;
  v_modo := case when p_rutina->>'modo_progresion' = 'manual' then 'manual' else 'auto' end;
  v_objetivo := case when p_rutina->>'objetivo' in ('hipertrofia', 'fuerza', 'resistencia') then p_rutina->>'objetivo' else null end;
  v_nota := nullif(left(btrim(coalesce(p_rutina->>'nota', '')), 2000), '');
  v_carpeta := nullif(left(btrim(coalesce(p_rutina->>'carpeta', '')), 40), '');
  v_equipo := nullif(left(btrim(coalesce(p_rutina->>'equipo', '')), 60), '');

  select coalesce(max(sp.orden), 0) + 1 into v_orden
  from public.sesiones_plan sp where sp.user_id = v_uid;
  if jsonb_typeof(p_rutina->'orden') = 'number' then
    v_orden := (p_rutina->>'orden')::smallint;
  end if;

  insert into public.sesiones_plan (
    user_id, id, nombre, dia, orden, nota, objetivo, carpeta, equipo,
    descanso_defecto_seg, modo_progresion, favorita, archivada, dias
  ) values (
    v_uid, v_id, v_nombre, v_dia, v_orden, v_nota, v_objetivo, v_carpeta, v_equipo,
    v_desc, v_modo,
    coalesce((p_rutina->>'favorita')::boolean, false),
    coalesce((p_rutina->>'archivada')::boolean, false),
    v_dias
  )
  on conflict (user_id, id) do update set
    nombre = excluded.nombre,
    dia = excluded.dia,
    dias = excluded.dias,
    nota = excluded.nota,
    objetivo = excluded.objetivo,
    carpeta = excluded.carpeta,
    equipo = excluded.equipo,
    descanso_defecto_seg = excluded.descanso_defecto_seg,
    modo_progresion = excluded.modo_progresion,
    favorita = excluded.favorita,
    archivada = excluded.archivada;

  -- Borrado + inserción dentro de la misma transacción (rutina_series cae en cascada por FK linea_id).
  delete from public.sesion_ejercicios se where se.user_id = v_uid and se.sesion_id = v_id;

  for r in
    select el.value as item, el.ordinality as pos
    from jsonb_array_elements(v_items) with ordinality as el(value, ordinality)
  loop
    v_ej := btrim(coalesce(r.item->>'ejercicio_id', ''));
    if v_ej = '' or not exists (select 1 from public.ejercicios e where e.user_id = v_uid and e.id = v_ej) then
      raise exception 'Uno de los ejercicios (% ) no está en tu catálogo o no te pertenece.', v_ej;
    end if;
    v_ids := array_append(v_ids, v_ej);

    v_reps_min := case when jsonb_typeof(r.item->'reps_min') = 'number' then least(500, greatest(1, (r.item->>'reps_min')::int))::smallint end;
    v_reps_max := case when jsonb_typeof(r.item->'reps_max') = 'number' then least(500, greatest(1, (r.item->>'reps_max')::int))::smallint end;
    if v_reps_min is not null and v_reps_max is not null and v_reps_max < v_reps_min then
      raise exception 'El máximo de repeticiones debe ser mayor o igual al mínimo.';
    end if;
    v_carga := case when jsonb_typeof(r.item->'carga') = 'number' then greatest(0, least(9999, (r.item->>'carga')::numeric)) end;
    v_paso := case when jsonb_typeof(r.item->'paso') = 'number' and (r.item->>'paso')::numeric > 0 then least(100, (r.item->>'paso')::numeric) end;
    v_desc_linea := case when jsonb_typeof(r.item->'descanso_seg') = 'number' then least(1800, greatest(15, (r.item->>'descanso_seg')::int))::smallint end;
    v_serie_nota := nullif(left(btrim(coalesce(r.item->>'nota', '')), 2000), '');

    v_linea := gen_random_uuid();
    insert into public.sesion_ejercicios (
      linea_id, user_id, sesion_id, ejercicio_id, orden, series, reps_min, reps_max, carga, paso, descanso_seg, nota
    ) values (
      v_linea, v_uid, v_id, v_ej, (r.pos - 1)::smallint,
      least(30, greatest(1, coalesce(
        case when jsonb_typeof(r.item->'series') = 'number' then (r.item->>'series')::int end,
        jsonb_array_length(case when jsonb_typeof(r.item->'series_detalle') = 'array' then r.item->'series_detalle' else '[]'::jsonb end),
        3
      )))::smallint,
      v_reps_min, v_reps_max, v_carga, v_paso, v_desc_linea, v_serie_nota
    );

    if jsonb_typeof(r.item->'series_detalle') = 'array' and jsonb_array_length(r.item->'series_detalle') > 0 then
      if jsonb_array_length(r.item->'series_detalle') > 30 then
        raise exception 'Un ejercicio admite como máximo 30 series programadas.';
      end if;
      v_pos_serie := 0;
      for sr in
        select s.value as s, s.ordinality as pos
        from jsonb_array_elements(r.item->'series_detalle') with ordinality as s(value, ordinality)
      loop
        v_pos_serie := v_pos_serie + 1;
        insert into public.rutina_series (
          user_id, linea_id, orden, tipo, reps_min, reps_max, carga, descanso_seg
        ) values (
          v_uid, v_linea, (v_pos_serie - 1),
          case when sr.s->>'tipo' in ('calentamiento', 'normal', 'fallo', 'descenso') then sr.s->>'tipo' else 'normal' end,
          case when jsonb_typeof(sr.s->'reps_min') = 'number' then least(500, greatest(1, (sr.s->>'reps_min')::int))::smallint end,
          case when jsonb_typeof(sr.s->'reps_max') = 'number' then least(500, greatest(1, (sr.s->>'reps_max')::int))::smallint end,
          case when jsonb_typeof(sr.s->'carga') = 'number' then greatest(0, least(9999, (sr.s->>'carga')::numeric)) end,
          case when jsonb_typeof(sr.s->'descanso_seg') = 'number' then least(1800, greatest(15, (sr.s->>'descanso_seg')::int))::smallint end
        );
      end loop;
      -- Nº de series efectivas (sin calentamiento) para compatibilidad con plan.sesiones y Progreso.
      select count(*) filter (where tipo <> 'calentamiento')::int into v_total_normal
      from public.rutina_series rs where rs.linea_id = v_linea;
      if v_total_normal > 0 then
        update public.sesion_ejercicios se set series = least(30, v_total_normal)::smallint where se.linea_id = v_linea;
      end if;
    end if;
  end loop;

  -- Reactivar en el plan solo los ejercicios usados (sigue respetando RLS propio).
  if cardinality(v_ids) > 0 then
    update public.ejercicios e set activo = true where e.user_id = v_uid and e.id = any(v_ids);
  end if;

  return v_id;
end;
$$;

revoke all on function public.guardar_rutina(jsonb) from public, anon;
grant execute on function public.guardar_rutina(jsonb) to authenticated;
