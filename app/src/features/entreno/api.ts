// El entreno de hoy, al estilo Hevy: se crea al tocar "Empezar", lleva su propia lista de ejercicios
// y cada serie se guarda al instante.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../../shared/api/supabase';
import { num } from '../../shared/lib/formato';
import type { Serie } from '../../dominio/progresion';

export type SerieGuardada = Serie & { id: string; ejercicio_id: string; orden: number };
export type Entreno = { id: string; fecha: string; sesion_id: string | null; titulo: string; iniciado_at: string; terminado_at: string | null; ejercicios: string[] | null; notas: Record<string, string> };
export type EntrenoHoy = { entreno: Entreno; series: SerieGuardada[] } | null;

const CAMPOS = 'id, fecha, sesion_id, titulo, iniciado_at, terminado_at, ejercicios, notas';
const clave = (fecha: string) => ['entreno-hoy', fecha];

async function cargar(fecha: string): Promise<EntrenoHoy> {
  const e = ok(await sb.from('entrenos').select(CAMPOS).eq('fecha', fecha).eq('origen', 'app').order('iniciado_at', { ascending: false }).limit(1));
  if (!e.length) return null;
  const s = ok(await sb.from('series').select('id, ejercicio_id, orden, carga, reps').eq('entreno_id', e[0].id).order('orden'));
  return { entreno: { ...e[0], notas: (e[0].notas ?? {}) as Record<string, string> }, series: s.map(x => ({ ...x, carga: num(x.carga) })) };
}

export const useEntrenoHoy = (fecha: string) => useQuery({ queryKey: clave(fecha), queryFn: () => cargar(fecha) });

export function useAccionesEntreno(fecha: string) {
  const qc = useQueryClient();
  const actual = () => qc.getQueryData<EntrenoHoy>(clave(fecha)) ?? null;
  const poner = (v: EntrenoHoy) => qc.setQueryData(clave(fecha), v);
  const refrescarHistorial = () => qc.invalidateQueries({ queryKey: ['historial'] });
  const exigir = () => {
    const hoy = actual();
    if (!hoy) throw new Error('No hay un entreno empezado.');
    return hoy;
  };

  const empezar = useMutation({
    mutationFn: async ({ sesionId, titulo, ejercicios }: { sesionId: string | null; titulo: string; ejercicios: string[] }) => {
      const entreno = ok(await sb.from('entrenos').insert({ fecha, sesion_id: sesionId, titulo, ejercicios }).select(CAMPOS).single());
      poner({ entreno: { ...entreno, notas: {} }, series: [] });
    },
  });

  // Cambia la lista de ejercicios de este entreno (agregar, quitar, reemplazar, mover). No toca la rutina.
  const fijarEjercicios = useMutation({
    mutationFn: async (ejercicios: string[]) => {
      const hoy = exigir();
      poner({ ...hoy, entreno: { ...hoy.entreno, ejercicios } }); // la pantalla responde de una vez
      const { error } = await sb.from('entrenos').update({ ejercicios }).eq('id', hoy.entreno.id);
      if (error) { poner(hoy); throw new Error(error.message); }
    },
  });

  // Nota de un ejercicio en este entreno; texto vacío la borra.
  const anotar = useMutation({
    mutationFn: async ({ ejercicioId, texto }: { ejercicioId: string; texto: string }) => {
      const hoy = exigir();
      const notas = { ...hoy.entreno.notas };
      if (texto.trim()) notas[ejercicioId] = texto.trim(); else delete notas[ejercicioId];
      poner({ ...hoy, entreno: { ...hoy.entreno, notas } });
      const { error } = await sb.from('entrenos').update({ notas }).eq('id', hoy.entreno.id);
      if (error) { poner(hoy); throw new Error(error.message); }
    },
    onSuccess: refrescarHistorial,
  });

  const registrar = useMutation({
    mutationFn: async ({ ejercicioId, serie }: { ejercicioId: string; serie: Serie }) => {
      const hoy = exigir();
      const r = ok(await sb.from('series').insert({ entreno_id: hoy.entreno.id, ejercicio_id: ejercicioId, orden: hoy.series.length, carga: serie.carga, reps: serie.reps }).select('id, ejercicio_id, orden, carga, reps').single());
      const nueva: SerieGuardada = { ...r, carga: num(r.carga) };
      poner({ ...hoy, series: [...hoy.series, nueva] });
      return nueva;
    },
    onSuccess: refrescarHistorial,
  });

  const borrar = useMutation({
    mutationFn: async (id: string) => {
      hecho(await sb.from('series').delete().eq('id', id));
      const hoy = actual();
      if (hoy) poner({ ...hoy, series: hoy.series.filter(s => s.id !== id) });
    },
    onSuccess: refrescarHistorial,
  });

  const cerrar = useMutation({
    mutationFn: async (terminado: boolean) => {
      const hoy = exigir();
      const terminado_at = terminado ? new Date().toISOString() : null;
      hecho(await sb.from('entrenos').update({ terminado_at }).eq('id', hoy.entreno.id));
      poner({ ...hoy, entreno: { ...hoy.entreno, terminado_at } });
    },
  });

  // Borra el entreno y sus series (cascada).
  const descartar = useMutation({
    mutationFn: async () => {
      const hoy = exigir();
      hecho(await sb.from('entrenos').delete().eq('id', hoy.entreno.id));
      await qc.invalidateQueries({ queryKey: clave(fecha) });
    },
    onSuccess: refrescarHistorial,
  });

  return { empezar, fijarEjercicios, anotar, registrar, borrar, cerrar, descartar };
}
