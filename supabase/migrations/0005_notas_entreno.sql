-- Notas por ejercicio dentro de un entreno ("drop set en la última", "agarre cerrado"…).
-- Van en el entreno y no en una serie, para poder escribirlas antes de la primera serie.
alter table entrenos add column notas jsonb not null default '{}'::jsonb;
comment on column entrenos.notas is 'Nota de cada ejercicio en este entreno: { ejercicio_id: texto }.';
