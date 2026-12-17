import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb, type Tabla } from '../../shared/api/supabase';
import { num } from '../../shared/lib/formato';

export type Peso = { id: string; fecha: string; lb: number; nota: string | null };
export const MEDIDAS = ['brazo_izq', 'brazo_der', 'hombros', 'pecho', 'cintura', 'muslo', 'pantorrilla'] as const;
export type Medida = (typeof MEDIDAS)[number];
export const NOMBRE_MEDIDA: Record<Medida, string> = {
  brazo_izq: 'Brazo izq.', brazo_der: 'Brazo der.', hombros: 'Hombros', pecho: 'Pecho', cintura: 'Cintura', muslo: 'Muslo', pantorrilla: 'Pantorrilla',
};
export type Medicion = { id: string; fecha: string; nota: string | null } & Record<Medida, number | null>;

export const usePesos = () => useQuery({
  queryKey: ['peso'],
  queryFn: async (): Promise<Peso[]> => ok(await sb.from('peso').select('id, fecha, lb, nota').order('fecha')).map(r => ({ ...r, lb: Number(r.lb) })),
});

export const useMediciones = () => useQuery({
  queryKey: ['mediciones'],
  queryFn: async (): Promise<Medicion[]> =>
    ok(await sb.from('mediciones').select('*').order('fecha')).map((r: Tabla<'mediciones'>) => ({
      id: r.id, fecha: r.fecha, nota: r.nota,
      ...Object.fromEntries(MEDIDAS.map(m => [m, num(r[m])])) as Record<Medida, number | null>,
    })),
});

export function useGuardarPeso() {
  const qc = useQueryClient();
  return useMutation({
    // una lectura por día: si ya hay, se reemplaza
    mutationFn: async (p: { fecha: string; lb: number; nota?: string }) =>
      hecho(await sb.from('peso').upsert({ fecha: p.fecha, lb: p.lb, nota: p.nota ?? null }, { onConflict: 'user_id,fecha' })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['peso'] }),
  });
}

export function useBorrarPeso() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => hecho(await sb.from('peso').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['peso'] }),
  });
}

export function useGuardarMedicion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: { fecha: string; nota?: string } & Partial<Record<Medida, number | null>>) =>
      hecho(await sb.from('mediciones').upsert({ ...m, nota: m.nota ?? null }, { onConflict: 'user_id,fecha' })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mediciones'] }),
  });
}

// Promedios por semana (lunes a domingo): la regla de ajuste compara estos, no lecturas sueltas.
export function promediosSemanales(pesos: Peso[]) {
  const grupos = new Map<string, number[]>();
  for (const p of pesos) {
    const d = new Date(p.fecha + 'T12:00:00');
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    // Fecha local del lunes (toISOString es UTC y puede caer en el día anterior).
    const lunes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    grupos.set(lunes, [...(grupos.get(lunes) ?? []), p.lb]);
  }
  return [...grupos.entries()].map(([semana, v]) => ({ semana, promedio: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10, n: v.length }));
}
