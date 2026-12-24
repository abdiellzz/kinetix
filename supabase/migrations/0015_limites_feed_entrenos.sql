-- Límites del contenido que se distribuye a todos los usuarios del Feed.
-- Los controles del navegador no son una frontera de seguridad: un usuario autenticado
-- también puede escribir directamente por PostgREST.

create or replace function public.entreno_ejercicios_acotados(p_ejercicios text[])
returns boolean
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select
    pg_catalog.cardinality(p_ejercicios) <= 30
    and (pg_catalog.cardinality(p_ejercicios) = 0 or pg_catalog.array_ndims(p_ejercicios) = 1)
    and not exists (
      select 1
      from pg_catalog.unnest(p_ejercicios) as ejercicio(valor)
      where valor is null or pg_catalog.char_length(valor) not between 1 and 60
    );
$$;

revoke all on function public.entreno_ejercicios_acotados(text[]) from public, anon;
grant execute on function public.entreno_ejercicios_acotados(text[]) to authenticated;

-- Conserva los entrenos existentes, pero retira del Feed cualquier fila que no cumpla
-- los límites que se exigirán a partir de esta migración.
update public.entrenos
set publico = false
where publico = true
  and (
    pg_catalog.char_length(titulo) > 80 or pg_catalog.btrim(titulo) = ''
    or nota is not null and pg_catalog.char_length(nota) > 280
    or ejercicios is not null and not public.entreno_ejercicios_acotados(ejercicios)
    or fecha > current_date + 1
    or iniciado_at > pg_catalog.statement_timestamp() + interval '5 minutes'
  );

-- Un historial puede seguir creciendo en privado. El Feed conserva como máximo mil
-- publicaciones por cuenta; las más antiguas permanecen accesibles para su dueño.
with publicaciones_ordenadas as (
  select
    id,
    pg_catalog.row_number() over (
      partition by user_id
      order by fecha desc, iniciado_at desc, id desc
    ) as posicion
  from public.entrenos
  where publico = true
)
update public.entrenos as e
set publico = false
from publicaciones_ordenadas as p
where e.id = p.id and p.posicion > 1000;

alter table public.entrenos
  add constraint entrenos_feed_titulo_check
    check (not publico or (pg_catalog.char_length(titulo) <= 80 and pg_catalog.btrim(titulo) <> '')),
  add constraint entrenos_feed_nota_check
    check (not publico or nota is null or pg_catalog.char_length(nota) <= 280),
  add constraint entrenos_feed_ejercicios_check
    check (not publico or ejercicios is null or public.entreno_ejercicios_acotados(ejercicios));

create or replace function public.validar_limites_entreno_feed()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_validar_cuota boolean;
begin
  if not new.publico then return new; end if;
  v_validar_cuota := tg_op = 'INSERT' or not old.publico;

  if (pg_catalog.char_length(new.titulo) > 80 or pg_catalog.btrim(new.titulo) = '') then
    raise exception using
      errcode = '23514',
      constraint = 'entrenos_feed_titulo_check',
      message = 'El nombre del entreno debe tener entre 1 y 80 caracteres.';
  end if;

  if new.nota is not null and pg_catalog.char_length(new.nota) > 280 then
    raise exception using
      errcode = '23514',
      constraint = 'entrenos_feed_nota_check',
      message = 'El texto público no puede pasar de 280 caracteres.';
  end if;

  if new.ejercicios is not null
     and not public.entreno_ejercicios_acotados(new.ejercicios) then
    raise exception using
      errcode = '23514',
      constraint = 'entrenos_feed_ejercicios_check',
      message = 'Un entreno admite hasta 30 ejercicios con identificadores de 60 caracteres.';
  end if;

  if new.fecha > current_date + 1
     or new.iniciado_at > pg_catalog.statement_timestamp() + interval '5 minutes' then
    raise exception using
      errcode = '23514',
      constraint = 'entrenos_feed_fechas_check',
      message = 'Un entreno público no puede usar fechas futuras.';
  end if;

  if v_validar_cuota then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.user_id::text, 12648430)
    );
    if (
      select pg_catalog.count(*)
      from public.entrenos as e
      where e.user_id = new.user_id
        and e.publico = true
        and e.id <> new.id
    ) >= 1000 then
      raise exception using
        errcode = '23514',
        constraint = 'entrenos_feed_cuota_usuario_check',
        message = 'Retira una publicación antigua antes de compartir otro entreno.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validar_limites_entreno_feed() from public, anon, authenticated;

create trigger validar_limites_entreno_feed
before insert or update of titulo, nota, ejercicios, fecha, iniciado_at, publico
on public.entrenos
for each row execute function public.validar_limites_entreno_feed();

create index entrenos_feed_usuario_fecha_idx
  on public.entrenos (user_id, fecha desc, iniciado_at desc)
  where publico = true and terminado_at is not null;

-- El RPC mantiene el límite global anterior y evita que una sola cuenta ocupe toda
-- la ventana de Descubrir. SECURITY INVOKER conserva las políticas RLS de entrenos.
create or replace function public.cargar_feed_entrenos()
returns table (
  id uuid,
  titulo text,
  fecha date,
  iniciado_at timestamptz,
  terminado_at timestamptz,
  user_id uuid,
  ejercicios text[],
  publico boolean,
  nota text
)
language sql
stable
security invoker
set search_path = ''
set row_security = on
rows 40
as $$
  select
    candidato.id,
    candidato.titulo,
    candidato.fecha,
    candidato.iniciado_at,
    candidato.terminado_at,
    candidato.user_id,
    candidato.ejercicios,
    candidato.publico,
    candidato.nota
  from (
    select
      e.id,
      e.titulo,
      e.fecha,
      e.iniciado_at,
      e.terminado_at,
      e.user_id,
      e.ejercicios,
      e.publico,
      e.nota,
      pg_catalog.row_number() over (
        partition by e.user_id
        order by e.fecha desc, e.iniciado_at desc, e.id desc
      ) as posicion_autor
    from public.entrenos as e
    where e.publico = true
      and e.terminado_at is not null
      and e.fecha <= current_date + 1
      and e.iniciado_at <= pg_catalog.statement_timestamp() + interval '5 minutes'
  ) as candidato
  where candidato.posicion_autor <= 5
  order by candidato.fecha desc, candidato.iniciado_at desc, candidato.id desc
  limit 40;
$$;

revoke all on function public.cargar_feed_entrenos() from public, anon;
grant execute on function public.cargar_feed_entrenos() to authenticated;
