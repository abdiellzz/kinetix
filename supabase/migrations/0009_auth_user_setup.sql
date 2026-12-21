-- Inicializa los ajustes mínimos de cada usuario para que la app abra un plan vacío.
-- No crea entrenos, ejercicios ni datos de demostración.
create or replace function public.inicializar_ajustes_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.ajustes (user_id, inicio, tolerancia_bajo_piso)
  values (new.id, current_date, 2)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.inicializar_ajustes_usuario() from public, anon, authenticated;

drop trigger if exists crear_ajustes_al_registrar on auth.users;
create trigger crear_ajustes_al_registrar
after insert on auth.users
for each row execute function public.inicializar_ajustes_usuario();

-- Recupera usuarios que ya se registraron antes de activar el trigger.
insert into public.ajustes (user_id, inicio, tolerancia_bajo_piso)
select id, current_date, 2
from auth.users
on conflict (user_id) do nothing;
