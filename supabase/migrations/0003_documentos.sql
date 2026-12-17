-- Kinetix AI · el protocolo completo (perfil, nutrición, alimentos, metas, reglas)
-- Son documentos con estructura propia y cambian de forma con el plan: van como jsonb,
-- uno por clave. Las series de tiempo (peso, medidas, series) siguen en sus tablas.

create table documentos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  clave text not null check (clave in ('perfil', 'nutricion', 'alimentos', 'bloque', 'medidas', 'peso')),
  contenido jsonb not null,
  actualizado_at timestamptz not null default now(),
  primary key (user_id, clave)
);

alter table documentos enable row level security;
create policy propio on documentos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on documentos from anon;
grant select, insert, update, delete on documentos to authenticated;
