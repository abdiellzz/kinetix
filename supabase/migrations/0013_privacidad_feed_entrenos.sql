-- Privacidad real de Entrenar:
-- 1) Un entreno con publico = false es privado de verdad: solo su dueño puede leerlo en entrenos,
--    aunque otra persona lo siga en seguidores (la policy anterior de 0007 lo mostraba a seguidores).
-- 2) Las series de tipo 'calentamiento' (marca C) solo las ve su dueño: no son legibles por otros
--    usuarios ni siquiera consultando series directamente en entrenos públicos.
-- Las notas privadas (entreno_notas, sesiones_plan.nota, sesion_ejercicios.nota) mantienen su policy
-- 'propio' exclusiva: jamás son legibles por otros usuarios, publiques o no tu entreno.

drop policy if exists ver_feed on public.entrenos;
create policy ver_feed on public.entrenos for select to authenticated
  using (
    user_id = (select auth.uid())
    or (publico = true and terminado_at is not null)
  );

drop policy if exists ver_series_entrenos_visibles on public.series;
create policy ver_series_entrenos_visibles on public.series for select to authenticated
  using (
    user_id = (select auth.uid())
    or (
      tipo <> 'calentamiento'
      and exists (
        select 1 from public.entrenos e
        where e.id = series.entreno_id
          and e.publico = true
          and e.terminado_at is not null
      )
    )
  );
