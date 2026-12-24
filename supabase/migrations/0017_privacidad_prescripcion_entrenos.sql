-- La policy del Feed permite leer filas públicas completas, pero prescripcion contiene objetivos
-- de calentamiento que siguen siendo privados. RLS limita filas; este permiso limita la columna.
revoke select on table public.entrenos from authenticated;
grant select (
  id,
  user_id,
  fecha,
  sesion_id,
  titulo,
  nota,
  iniciado_at,
  terminado_at,
  origen,
  ejercicios,
  notas,
  publico
) on table public.entrenos to authenticated;

-- El dueño recupera la prescripción completa para continuar o editar su sesión.
create or replace function public.obtener_prescripcion_entreno(p_entreno_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select e.prescripcion
  from public.entrenos as e
  where e.id = p_entreno_id
    and e.user_id = (select auth.uid());
$$;

revoke all on function public.obtener_prescripcion_entreno(uuid) from public, anon;
grant execute on function public.obtener_prescripcion_entreno(uuid) to authenticated;
