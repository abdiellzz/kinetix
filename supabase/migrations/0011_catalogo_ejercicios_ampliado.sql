-- Amplía el catálogo con plantillas ilustradas para todos los usuarios.
-- Son solo plantillas: no se enlazan con sesiones, rutinas ni entrenos.
create or replace function public.inicializar_catalogo_ejercicios_adicionales()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ejercicios (user_id, id, nombre, series, reps_min, reps_max, carga, paso, nota, activo)
  values
    (new.id, 'press-banca-mancuernas', 'Press de banca con mancuernas', 3, 8, 12, 0, 5, 'Apoya la espalda en el banco; baja las mancuernas a los lados del pecho y empuja con control.', true),
    (new.id, 'press-arnold', 'Press Arnold con mancuernas', 3, 8, 12, 0, 2.5, 'Sentado y con el torso firme, rota las muñecas al presionar sin arquear la zona lumbar.', true),
    (new.id, 'cruce-poleas', 'Cruce de poleas', 3, 10, 15, 0, 5, 'Da un paso al frente, mantén los codos suaves y junta las manos delante del pecho.', true),
    (new.id, 'curl-biceps-barra', 'Curl de bíceps con barra', 3, 8, 12, 0, 2.5, 'Mantén los codos junto al torso y evita balancearte al subir y bajar la barra.', true),
    (new.id, 'curl-martillo-cruzado', 'Curl martillo cruzado', 3, 8, 12, 0, 2.5, 'Con agarre neutro, lleva una mancuerna hacia el hombro contrario sin girar el tronco.', true),
    (new.id, 'elevacion-frontal-barra', 'Elevación frontal con barra', 3, 10, 15, 0, 2.5, 'Eleva la barra hasta la altura de los hombros con el abdomen firme y sin impulso.', true),
    (new.id, 'apertura-posterior-banda', 'Apertura posterior con banda', 3, 12, 15, 0, 2.5, 'Abre los brazos a la altura del pecho, separando la banda y juntando suavemente las escápulas.', true),
    (new.id, 'crunch-abdominal', 'Crunch abdominal', 3, 12, 20, null, 5, 'Acerca las costillas a la pelvis elevando los hombros; no tires de la cabeza.', true),
    (new.id, 'extension-lumbar', 'Extensión lumbar en pelota', 3, 10, 15, null, 5, 'Extiende el tronco de forma suave hasta alinearlo con las piernas; no hiperextiendas la espalda.', true),
    (new.id, 'prensa-piernas', 'Prensa de piernas', 3, 8, 12, 0, 10, 'Mantén la espalda apoyada y las rodillas alineadas con los pies; no bloquees las rodillas al extender.', true),
    (new.id, 'zancadas', 'Zancadas hacia delante', 3, 8, 12, null, 5, 'Da un paso estable, baja ambas rodillas con control y mantén la rodilla delantera alineada con el pie.', true),
    (new.id, 'extension-triceps-polea', 'Extensión de tríceps a una mano en polea', 3, 10, 15, 0, 2.5, 'Fija el codo junto al cuerpo y extiende el brazo sin mover el hombro.', true),
    (new.id, 'extension-triceps-declinado', 'Extensión de tríceps tumbado', 3, 8, 12, 0, 2.5, 'Mantén los codos apuntando al techo y baja la carga a los lados de la cabeza con control.', true),
    (new.id, 'crunch-invertido', 'Crunch invertido', 3, 10, 15, null, 5, 'Acerca las rodillas al pecho elevando suavemente la pelvis; evita impulsarte con las piernas.', true)
  on conflict (user_id, id) do nothing;
  return new;
end;
$$;

revoke all on function public.inicializar_catalogo_ejercicios_adicionales() from public, anon, authenticated;

drop trigger if exists crear_catalogo_ejercicios_adicionales_al_registrar on auth.users;
create trigger crear_catalogo_ejercicios_adicionales_al_registrar
after insert on auth.users
for each row execute function public.inicializar_catalogo_ejercicios_adicionales();

-- Backfill idempotente: no pisa cambios del usuario ni sus prescripciones existentes.
insert into public.ejercicios (user_id, id, nombre, series, reps_min, reps_max, carga, paso, nota, activo)
select u.id, e.id, e.nombre, e.series, e.reps_min, e.reps_max, e.carga, e.paso, e.nota, true
from auth.users u
cross join (values
  ('press-banca-mancuernas', 'Press de banca con mancuernas', 3, 8, 12, 0::numeric, 5::numeric, 'Apoya la espalda en el banco; baja las mancuernas a los lados del pecho y empuja con control.'),
  ('press-arnold', 'Press Arnold con mancuernas', 3, 8, 12, 0::numeric, 2.5::numeric, 'Sentado y con el torso firme, rota las muñecas al presionar sin arquear la zona lumbar.'),
  ('cruce-poleas', 'Cruce de poleas', 3, 10, 15, 0::numeric, 5::numeric, 'Da un paso al frente, mantén los codos suaves y junta las manos delante del pecho.'),
  ('curl-biceps-barra', 'Curl de bíceps con barra', 3, 8, 12, 0::numeric, 2.5::numeric, 'Mantén los codos junto al torso y evita balancearte al subir y bajar la barra.'),
  ('curl-martillo-cruzado', 'Curl martillo cruzado', 3, 8, 12, 0::numeric, 2.5::numeric, 'Con agarre neutro, lleva una mancuerna hacia el hombro contrario sin girar el tronco.'),
  ('elevacion-frontal-barra', 'Elevación frontal con barra', 3, 10, 15, 0::numeric, 2.5::numeric, 'Eleva la barra hasta la altura de los hombros con el abdomen firme y sin impulso.'),
  ('apertura-posterior-banda', 'Apertura posterior con banda', 3, 12, 15, 0::numeric, 2.5::numeric, 'Abre los brazos a la altura del pecho, separando la banda y juntando suavemente las escápulas.'),
  ('crunch-abdominal', 'Crunch abdominal', 3, 12, 20, null::numeric, 5::numeric, 'Acerca las costillas a la pelvis elevando los hombros; no tires de la cabeza.'),
  ('extension-lumbar', 'Extensión lumbar en pelota', 3, 10, 15, null::numeric, 5::numeric, 'Extiende el tronco de forma suave hasta alinearlo con las piernas; no hiperextiendas la espalda.'),
  ('prensa-piernas', 'Prensa de piernas', 3, 8, 12, 0::numeric, 10::numeric, 'Mantén la espalda apoyada y las rodillas alineadas con los pies; no bloquees las rodillas al extender.'),
  ('zancadas', 'Zancadas hacia delante', 3, 8, 12, null::numeric, 5::numeric, 'Da un paso estable, baja ambas rodillas con control y mantén la rodilla delantera alineada con el pie.'),
  ('extension-triceps-polea', 'Extensión de tríceps a una mano en polea', 3, 10, 15, 0::numeric, 2.5::numeric, 'Fija el codo junto al cuerpo y extiende el brazo sin mover el hombro.'),
  ('extension-triceps-declinado', 'Extensión de tríceps tumbado', 3, 8, 12, 0::numeric, 2.5::numeric, 'Mantén los codos apuntando al techo y baja la carga a los lados de la cabeza con control.'),
  ('crunch-invertido', 'Crunch invertido', 3, 10, 15, null::numeric, 5::numeric, 'Acerca las rodillas al pecho elevando suavemente la pelvis; evita impulsarte con las piernas.')
) as e(id, nombre, series, reps_min, reps_max, carga, paso, nota)
on conflict (user_id, id) do nothing;
