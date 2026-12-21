-- Estado completo de Kinetix en una sola respuesta JSON: lo que Claude lee al empezar una sesión.
-- Uso (desde la raíz del repo):
--   npx supabase db query --remote=<ref> --file supabase/consultas/estado.sql --read-only
with aj as (select inicio from ajustes limit 1),
ents as (
  select e.* from entrenos e, aj where e.fecha >= aj.inicio order by e.fecha desc, e.iniciado_at desc limit 12
)
select json_build_object(
  'bloque_desde', (select inicio from aj),
  'entrenos', (
    select json_agg(json_build_object(
      'fecha', e.fecha, 'sesion', coalesce(e.sesion_id, e.titulo), 'origen', e.origen,
      'terminado', e.terminado_at is not null, 'notas', nullif(e.notas, '{}'::jsonb),
      'ejercicios', (
        select json_object_agg(x.ejercicio_id, x.sets) from (
          select s.ejercicio_id, string_agg(coalesce(trim_scale(s.carga)::text || '×', '') || s.reps, ' · ' order by s.orden) as sets
          from series s where s.entreno_id = e.id group by s.ejercicio_id
        ) x
      )
    ) order by e.fecha desc) from ents e
  ),
  'plan', (
    select json_agg(json_build_object('sesion', sp.id, 'dia', sp.dia, 'ejercicios', (
      select json_agg(json_build_object('id', j.id, 'carga', j.carga, 'series', coalesce(se.series, j.series), 'reps', j.reps_min || '–' || j.reps_max, 'nota', j.nota) order by se.orden)
      from sesion_ejercicios se join ejercicios j on j.id = se.ejercicio_id and j.user_id = se.user_id
      where se.sesion_id = sp.id
    )) order by sp.orden) from sesiones_plan sp
  ),
  'peso', (select json_agg(json_build_object('fecha', fecha, 'lb', lb, 'nota', nota) order by fecha) from (select * from peso order by fecha desc limit 21) p),
  'peso_semanal', (
    select json_agg(json_build_object('semana', semana, 'promedio', round(avg, 1), 'lecturas', n) order by semana)
    from (select date_trunc('week', fecha)::date as semana, avg(lb) as avg, count(*) as n from peso group by 1 order by 1 desc limit 8) w
  ),
  'mediciones', (select json_agg(m order by fecha) from (select fecha, brazo_izq, brazo_der, hombros, pecho, cintura, muslo, pantorrilla, nota from mediciones order by fecha desc limit 4) m),
  'memoria_coach', (select json_agg(json_build_object('texto', texto, 'hasta', hasta, 'origen', origen, 'desde', created_at::date) order by created_at) from memoria where hasta is null or hasta >= current_date),
  'documentos_actualizados', (select json_object_agg(clave, actualizado_at) from documentos),
  'coach_reciente', (
    select json_agg(json_build_object('fecha', m.created_at::date, 'decisiones', m.decisiones) order by m.created_at desc)
    from (select * from mensajes where decisiones <> '{}'::jsonb order by created_at desc limit 10) m
  )
) as estado;
