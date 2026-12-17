-- El feed puede mostrar las series de entrenos visibles para el usuario.
-- La política de entrenos aplica RLS y limita la lectura a propios, públicos o seguidos.
create policy ver_series_entrenos_visibles on series for select to authenticated
  using (exists (select 1 from entrenos e where e.id = series.entreno_id));
