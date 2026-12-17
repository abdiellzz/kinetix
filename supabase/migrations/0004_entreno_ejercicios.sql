-- Hoy al estilo Hevy: el entreno se crea al tocar "Empezar" y guarda su propia lista de ejercicios,
-- que puede diferir de la rutina (agregar, quitar, reemplazar, reordenar) sin tocar el plan.
alter table entrenos add column ejercicios text[];
comment on column entrenos.ejercicios is 'Ejercicios de este entreno en orden; null = los de la rutina (sesion_id).';
