-- Las series conservan notas legadas privadas, así que la tabla base solo puede leerla su dueño.
-- El Feed obtiene únicamente las métricas públicas que necesita mediante esta proyección acotada.
drop policy if exists ver_series_entrenos_visibles on public.series;

create or replace function public.obtener_series_feed(p_entreno_ids uuid[])
returns table (
  entreno_id uuid,
  ejercicio_id text,
  orden smallint,
  carga numeric(6,2),
  reps smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.entreno_id, s.ejercicio_id, s.orden, s.carga, s.reps
  from public.series s
  join public.entrenos e on e.id = s.entreno_id and e.user_id = s.user_id
  where auth.uid() is not null
    and s.entreno_id = any(coalesce(p_entreno_ids, '{}'::uuid[]))
    and s.tipo <> 'calentamiento'
    and (
      s.user_id = auth.uid()
      or (e.publico = true and e.terminado_at is not null)
    )
  order by s.entreno_id, s.orden;
$$;

revoke all on function public.obtener_series_feed(uuid[]) from public, anon;
grant execute on function public.obtener_series_feed(uuid[]) to authenticated;
