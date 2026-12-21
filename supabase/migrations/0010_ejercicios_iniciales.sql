-- Catálogo inicial de movimientos para que el selector no abra vacío.
-- Se guardan como plantillas personales; no se añaden a rutinas ni entrenos automáticamente.
create or replace function public.inicializar_catalogo_ejercicios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ejercicios (user_id, id, nombre, series, reps_min, reps_max, carga, paso, nota, activo)
  values
    (new.id, 'press-banca', 'Press de banca con barra', 3, 8, 12, 0, 5, 'Pies firmes y escápulas apoyadas; baja la barra con control hasta el pecho y empuja sin rebotar.', true),
    (new.id, 'sentadilla-unilateral-barra', 'Sentadilla unilateral con barra', 3, 6, 8, 0, 5, 'Variante avanzada: empieza ligero y con apoyo; mantén el tronco estable y la rodilla alineada con el pie.', true),
    (new.id, 'peso-muerto-convencional', 'Peso muerto convencional', 3, 6, 8, 0, 5, 'Barra cerca de las piernas; mantén la espalda neutra y empuja el suelo al extender cadera y rodillas.', true),
    (new.id, 'remo-sentado-polea', 'Remo sentado en polea', 3, 8, 12, 0, 5, 'Siéntate erguido y lleva el agarre hacia el abdomen sin balancear el torso.', true),
    (new.id, 'jalon-al-pecho', 'Jalón al pecho', 3, 8, 12, 0, 5, 'Lleva la barra al pecho alto con control; no tires detrás de la nuca ni uses impulso.', true),
    (new.id, 'dominada-supina', 'Dominada supina', 3, 6, 10, null, 5, 'Agarre supino; inicia con los hombros abajo, sube con control y desciende sin soltarte de golpe.', true),
    (new.id, 'elevacion-lateral-mancuernas', 'Elevación lateral con mancuernas', 3, 12, 15, 0, 5, 'Codos levemente flexionados; eleva hasta la altura de los hombros sin balancear el cuerpo.', true),
    (new.id, 'elevacion-gemelos', 'Elevación de gemelos', 3, 10, 15, 0, 5, 'Sube los talones con recorrido cómodo, pausa arriba y baja de forma controlada.', true),
    (new.id, 'flexion-triceps-cerrada', 'Flexión cerrada para tríceps', 3, 8, 15, null, 5, 'Mantén el cuerpo alineado y los codos cerca del torso; ajusta la dificultad apoyando las rodillas si hace falta.', true)
  on conflict (user_id, id) do nothing;
  return new;
end;
$$;

revoke all on function public.inicializar_catalogo_ejercicios() from public, anon, authenticated;

drop trigger if exists crear_catalogo_ejercicios_al_registrar on auth.users;
create trigger crear_catalogo_ejercicios_al_registrar
after insert on auth.users
for each row execute function public.inicializar_catalogo_ejercicios();

-- También completa cuentas que ya estaban registradas antes de instalar el trigger.
insert into public.ejercicios (user_id, id, nombre, series, reps_min, reps_max, carga, paso, nota, activo)
select u.id, e.id, e.nombre, e.series, e.reps_min, e.reps_max, e.carga, e.paso, e.nota, true
from auth.users u
cross join (values
  ('press-banca', 'Press de banca con barra', 3, 8, 12, 0::numeric, 5::numeric, 'Pies firmes y escápulas apoyadas; baja la barra con control hasta el pecho y empuja sin rebotar.'),
  ('sentadilla-unilateral-barra', 'Sentadilla unilateral con barra', 3, 6, 8, 0::numeric, 5::numeric, 'Variante avanzada: empieza ligero y con apoyo; mantén el tronco estable y la rodilla alineada con el pie.'),
  ('peso-muerto-convencional', 'Peso muerto convencional', 3, 6, 8, 0::numeric, 5::numeric, 'Barra cerca de las piernas; mantén la espalda neutra y empuja el suelo al extender cadera y rodillas.'),
  ('remo-sentado-polea', 'Remo sentado en polea', 3, 8, 12, 0::numeric, 5::numeric, 'Siéntate erguido y lleva el agarre hacia el abdomen sin balancear el torso.'),
  ('jalon-al-pecho', 'Jalón al pecho', 3, 8, 12, 0::numeric, 5::numeric, 'Lleva la barra al pecho alto con control; no tires detrás de la nuca ni uses impulso.'),
  ('dominada-supina', 'Dominada supina', 3, 6, 10, null::numeric, 5::numeric, 'Agarre supino; inicia con los hombros abajo, sube con control y desciende sin soltarte de golpe.'),
  ('elevacion-lateral-mancuernas', 'Elevación lateral con mancuernas', 3, 12, 15, 0::numeric, 5::numeric, 'Codos levemente flexionados; eleva hasta la altura de los hombros sin balancear el cuerpo.'),
  ('elevacion-gemelos', 'Elevación de gemelos', 3, 10, 15, 0::numeric, 5::numeric, 'Sube los talones con recorrido cómodo, pausa arriba y baja de forma controlada.'),
  ('flexion-triceps-cerrada', 'Flexión cerrada para tríceps', 3, 8, 15, null::numeric, 5::numeric, 'Mantén el cuerpo alineado y los codos cerca del torso; ajusta la dificultad apoyando las rodillas si hace falta.')
) as e(id, nombre, series, reps_min, reps_max, carga, paso, nota)
on conflict (user_id, id) do nothing;
