-- Kinetix AI · autorización y presupuesto atómico del coach
--
-- Estas tablas no forman parte de los datos del usuario. Solo la Edge Function, mediante
-- service_role, puede reservar capacidad. La habilitación de cada usuario es explícita.

create table public.coach_habilitaciones (
  user_id uuid primary key references auth.users on delete cascade,
  habilitado boolean not null default true,
  unidades_diarias integer not null default 100000 check (unidades_diarias between 1 and 10000000),
  llamadas_por_minuto smallint not null default 6 check (llamadas_por_minuto between 1 and 60),
  llamadas_concurrentes smallint not null default 1 check (llamadas_concurrentes between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.coach_configuracion_global (
  id boolean primary key default true check (id),
  habilitado boolean not null default true,
  unidades_diarias integer not null default 500000 check (unidades_diarias between 1 and 50000000),
  llamadas_por_minuto smallint not null default 30 check (llamadas_por_minuto between 1 and 300),
  llamadas_por_ip_minuto smallint not null default 10 check (llamadas_por_ip_minuto between 1 and 120),
  llamadas_concurrentes smallint not null default 4 check (llamadas_concurrentes between 1 and 30),
  updated_at timestamptz not null default now()
);

insert into public.coach_configuracion_global (id) values (true);

create table public.coach_consumo_diario (
  alcance text not null check (alcance in ('usuario', 'global')),
  sujeto text not null,
  dia date not null,
  unidades bigint not null check (unidades >= 0),
  primary key (alcance, sujeto, dia)
);

create table public.coach_ventanas_tasa (
  alcance text not null check (alcance in ('usuario', 'ip', 'global')),
  sujeto text not null,
  ventana timestamptz not null,
  llamadas integer not null check (llamadas > 0),
  primary key (alcance, sujeto, ventana)
);

create table public.coach_reservas_activas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  vence_at timestamptz not null
);
create index coach_reservas_usuario on public.coach_reservas_activas (user_id, vence_at);

alter table public.coach_habilitaciones enable row level security;
alter table public.coach_configuracion_global enable row level security;
alter table public.coach_consumo_diario enable row level security;
alter table public.coach_ventanas_tasa enable row level security;
alter table public.coach_reservas_activas enable row level security;

revoke all on table public.coach_habilitaciones from public, anon, authenticated;
revoke all on table public.coach_configuracion_global from public, anon, authenticated;
revoke all on table public.coach_consumo_diario from public, anon, authenticated;
revoke all on table public.coach_ventanas_tasa from public, anon, authenticated;
revoke all on table public.coach_reservas_activas from public, anon, authenticated;

-- La función hace una sola transacción. El bloqueo de la fila global serializa reservas de
-- instancias concurrentes antes de comprobar o incrementar cualquiera de los contadores.
create or replace function public.reservar_uso_coach(
  p_user_id uuid,
  p_unidades integer,
  p_ip_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ahora timestamptz := clock_timestamp();
  v_dia date := (v_ahora at time zone 'utc')::date;
  v_ventana timestamptz := date_trunc('minute', v_ahora);
  v_global_habilitado boolean;
  v_global_unidades integer;
  v_global_tasa smallint;
  v_ip_tasa smallint;
  v_global_concurrencia smallint;
  v_usuario_habilitado boolean;
  v_usuario_unidades integer;
  v_usuario_tasa smallint;
  v_usuario_concurrencia smallint;
  v_contador bigint;
  v_reserva uuid := gen_random_uuid();
begin
  if p_user_id is null or p_unidades is null or p_unidades < 1 or p_unidades > 1000000 then
    raise exception 'coach_reserva_invalida';
  end if;
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'coach_ip_invalida';
  end if;

  select habilitado, unidades_diarias, llamadas_por_minuto,
         llamadas_por_ip_minuto, llamadas_concurrentes
    into v_global_habilitado, v_global_unidades, v_global_tasa,
         v_ip_tasa, v_global_concurrencia
  from public.coach_configuracion_global
  where id = true
  for update;

  if not found or not v_global_habilitado then
    raise exception 'coach_circuito_abierto';
  end if;

  select habilitado, unidades_diarias, llamadas_por_minuto, llamadas_concurrentes
    into v_usuario_habilitado, v_usuario_unidades, v_usuario_tasa, v_usuario_concurrencia
  from public.coach_habilitaciones
  where user_id = p_user_id
  for update;

  if not found or not v_usuario_habilitado then
    raise exception 'coach_no_autorizado';
  end if;
  if p_unidades > v_usuario_unidades or p_unidades > v_global_unidades then
    raise exception 'coach_presupuesto_agotado';
  end if;

  -- Una reserva abandonada deja de ocupar concurrencia después del límite duro de la llamada.
  delete from public.coach_reservas_activas where vence_at <= v_ahora;

  select count(*) into v_contador from public.coach_reservas_activas;
  if v_contador >= v_global_concurrencia then
    raise exception 'coach_concurrencia_global';
  end if;
  select count(*) into v_contador
  from public.coach_reservas_activas
  where user_id = p_user_id;
  if v_contador >= v_usuario_concurrencia then
    raise exception 'coach_concurrencia_usuario';
  end if;

  insert into public.coach_ventanas_tasa (alcance, sujeto, ventana, llamadas)
  values ('global', 'global', v_ventana, 1)
  on conflict (alcance, sujeto, ventana) do update
    set llamadas = public.coach_ventanas_tasa.llamadas + 1
    where public.coach_ventanas_tasa.llamadas < v_global_tasa
  returning llamadas into v_contador;
  if not found then raise exception 'coach_tasa_global'; end if;

  insert into public.coach_ventanas_tasa (alcance, sujeto, ventana, llamadas)
  values ('usuario', p_user_id::text, v_ventana, 1)
  on conflict (alcance, sujeto, ventana) do update
    set llamadas = public.coach_ventanas_tasa.llamadas + 1
    where public.coach_ventanas_tasa.llamadas < v_usuario_tasa
  returning llamadas into v_contador;
  if not found then raise exception 'coach_tasa_usuario'; end if;

  insert into public.coach_ventanas_tasa (alcance, sujeto, ventana, llamadas)
  values ('ip', p_ip_hash, v_ventana, 1)
  on conflict (alcance, sujeto, ventana) do update
    set llamadas = public.coach_ventanas_tasa.llamadas + 1
    where public.coach_ventanas_tasa.llamadas < v_ip_tasa
  returning llamadas into v_contador;
  if not found then raise exception 'coach_tasa_ip'; end if;

  insert into public.coach_consumo_diario (alcance, sujeto, dia, unidades)
  values ('global', 'global', v_dia, p_unidades)
  on conflict (alcance, sujeto, dia) do update
    set unidades = public.coach_consumo_diario.unidades + excluded.unidades
    where public.coach_consumo_diario.unidades + excluded.unidades <= v_global_unidades
  returning unidades into v_contador;
  if not found then raise exception 'coach_presupuesto_global'; end if;

  insert into public.coach_consumo_diario (alcance, sujeto, dia, unidades)
  values ('usuario', p_user_id::text, v_dia, p_unidades)
  on conflict (alcance, sujeto, dia) do update
    set unidades = public.coach_consumo_diario.unidades + excluded.unidades
    where public.coach_consumo_diario.unidades + excluded.unidades <= v_usuario_unidades
  returning unidades into v_contador;
  if not found then raise exception 'coach_presupuesto_usuario'; end if;

  insert into public.coach_reservas_activas (id, user_id, vence_at)
  values (v_reserva, p_user_id, v_ahora + interval '90 seconds');

  -- Las ventanas viejas no influyen y se purgan bajo el mismo bloqueo global.
  delete from public.coach_ventanas_tasa where ventana < v_ventana - interval '2 days';
  delete from public.coach_consumo_diario where dia < v_dia - 31;

  return v_reserva;
end;
$$;

create or replace function public.liberar_uso_coach(p_reserva_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.coach_reservas_activas where id = p_reserva_id;
$$;

revoke all on function public.reservar_uso_coach(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.liberar_uso_coach(uuid) from public, anon, authenticated;
grant execute on function public.reservar_uso_coach(uuid, integer, text) to service_role;
grant execute on function public.liberar_uso_coach(uuid) to service_role;
grant select on table public.coach_habilitaciones to service_role;
