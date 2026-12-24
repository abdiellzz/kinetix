-- Los mensajes son una transcripción confiada por el proveedor: el navegador solo puede leerlos.
-- La Edge Function escribe con service_role y las decisiones del usuario pasan por un RPC estrecho.
-- Las filas anteriores quedan visibles, pero no se reutilizan como contexto porque no se puede probar su origen.
revoke insert, update, delete on table public.mensajes from authenticated;
revoke all on table public.mensajes from anon;

alter table public.mensajes
  add column creado_por_servidor boolean not null default false;

grant select on table public.mensajes to authenticated;
grant select, insert on table public.mensajes to service_role;

create or replace function public.decidir_mensaje(
  p_mensaje_id uuid,
  p_tool_use_id text,
  p_decision text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_decisiones jsonb;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'sesion_requerida';
  end if;
  if p_tool_use_id is null or p_tool_use_id !~ '^[A-Za-z0-9_-]{1,200}$' then
    raise exception using errcode = '22023', message = 'tool_use_id_invalido';
  end if;
  if p_decision is null or p_decision not in ('aplicada', 'descartada') then
    raise exception using errcode = '22023', message = 'decision_invalida';
  end if;

  update public.mensajes as m
  set decisiones = m.decisiones || jsonb_build_object(p_tool_use_id, p_decision)
  where m.id = p_mensaje_id
    and m.user_id = auth.uid()
    and m.rol = 'assistant'
    and jsonb_typeof(m.decisiones) = 'object'
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(m.contenido) = 'array' then m.contenido else '[]'::jsonb end
      ) as bloque
      where bloque->>'type' = 'tool_use'
        and bloque->>'id' = p_tool_use_id
        and bloque->>'name' in (
          'proponer_cambio_ejercicio',
          'proponer_peso',
          'proponer_cambio_documento',
          'proponer_memoria',
          'proponer_olvidar'
        )
    )
  returning m.decisiones into v_decisiones;

  if not found then
    raise exception using errcode = 'P0002', message = 'mensaje_o_propuesta_no_encontrada';
  end if;
  return v_decisiones;
end;
$$;

revoke all on function public.decidir_mensaje(uuid, text, text) from public, anon;
grant execute on function public.decidir_mensaje(uuid, text, text) to authenticated;
