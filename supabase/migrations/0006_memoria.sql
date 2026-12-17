-- Memoria del coach: lo que Jalid decide o cuenta en el chat y debe valer en conversaciones futuras
-- ("me duele el hombro, nada de press militar por dos semanas"). Solo entra con su confirmación
-- (propuesta del coach) o escrita por él en Plan → Memoria. "hasta" vence lo temporal solo.
create table memoria (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  texto text not null check (length(trim(texto)) > 0),
  hasta date,                                   -- null = no vence
  origen text not null default 'coach' check (origen in ('coach', 'manual')),
  created_at timestamptz not null default now()
);
create index memoria_usuario on memoria (user_id, created_at);

alter table memoria enable row level security;
create policy propio on memoria for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on memoria from anon;
grant select, insert, update, delete on memoria to authenticated;
