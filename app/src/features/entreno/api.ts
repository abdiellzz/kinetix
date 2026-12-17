// El entreno de hoy, al estilo Hevy: se crea al tocar "Empezar", lleva su propia lista de ejercicios
// y cada serie se guarda al instante.
import { useEffect } from 'react';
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
  const ultimo = e[0];
  if (!ultimo) return null;
  const s = ok(await sb.from('series').select('id, ejercicio_id, orden, carga, reps').eq('entreno_id', ultimo.id).order('orden'));
  return { entreno: { ...ultimo, notas: (ultimo.notas ?? {}) as Record<string, string> }, series: s.map(x => ({ ...x, carga: num(x.carga) })) };
}

export const useEntrenoHoy = (fecha: string) => useQuery({ queryKey: clave(fecha), queryFn: () => cargar(fecha) });

// Cola offline: si no hay red al registrar una serie, se guarda en el dispositivo
// y se reenvía al volver la conexión (o al reabrir la app). El id lo genera Supabase,
// por eso el reintento es un insert nuevo: solo se encolan fallos de red, nunca de servidor.
const COLA = 'kinetix-cola-series';
type SerieCola = { local_id: string; entreno_id: string; ejercicio_id: string; orden: number; carga: number | null; reps: number };
const leerCola = (): SerieCola[] => { try { return JSON.parse(localStorage.getItem(COLA) ?? '[]'); } catch { return []; } };
const escribirCola = (c: SerieCola[]) => localStorage.setItem(COLA, JSON.stringify(c));
const esFalloDeRed = (e: unknown) => e instanceof TypeError || (e instanceof Error && /fetch|network/i.test(e.message));

// Reenvía lo pendiente; devuelve si quedó algo sin mandar (para repetir luego).
async function reenviarCola(): Promise<boolean> {
  const pendientes = leerCola();
  if (!pendientes.length) return false;
  const quedan: SerieCola[] = [];
  for (const s of pendientes) {
    const { local_id: _, ...fila } = s;
    try { hecho(await sb.from('series').insert(fila)); }
    catch (e) { if (esFalloDeRed(e)) { quedan.push(s); break; } /* entreno borrado u otro error: se descarta */ }
  }
  escribirCola(quedan);
  return quedan.length > 0;
}

export function useAccionesEntreno(fecha: string) {
  const qc = useQueryClient();
  const actual = () => qc.getQueryData<EntrenoHoy>(clave(fecha)) ?? null;
  const poner = (v: EntrenoHoy) => qc.setQueryData(clave(fecha), v);
  const refrescarHistorial = () => qc.invalidateQueries({ queryKey: ['historial'] });

  // Al entrar o al recuperar conexión, se reenvía lo que quedó guardado sin red.
  useEffect(() => {
    const reenviar = async () => {
      const quedoAlgo = await reenviarCola();
      if (!quedoAlgo && leerCola().length === 0) qc.invalidateQueries({ queryKey: ['entreno-hoy'] });
    };
    if (leerCola().length) void reenviar();
    addEventListener('online', reenviar);
    return () => removeEventListener('online', reenviar);
  }, [qc, fecha]);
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
      // max+1, no length: si se borró una serie del medio, length reutilizaría un orden ya usado.
      const orden = hoy.series.reduce((m, s) => Math.max(m, s.orden), -1) + 1;
      const fila = { entreno_id: hoy.entreno.id, ejercicio_id: ejercicioId, orden, carga: serie.carga, reps: serie.reps };
      let r;
      try {
        r = ok(await sb.from('series').insert(fila).select('id, ejercicio_id, orden, carga, reps').single());
      } catch (e) {
        if (!esFalloDeRed(e)) throw e;
        // Sin red: se encola con id local y la serie aparece igual en la pantalla.
        const local_id = `local-${Date.now()}-${orden}`;
        escribirCola([...leerCola(), { local_id, ...fila }]);
        const local: SerieGuardada = { id: local_id, ...fila, carga: serie.carga };
        poner({ ...hoy, series: [...hoy.series, local] });
        return local;
      }
      const nueva: SerieGuardada = { ...r, carga: num(r.carga) };
      poner({ ...hoy, series: [...hoy.series, nueva] });
      return nueva;
    },
    onSuccess: refrescarHistorial,
  });

  const borrar = useMutation({
    mutationFn: async (id: string) => {
      if (id.startsWith('local-')) {
        // aún no llegó al servidor: se quita de la cola y del estado local
        escribirCola(leerCola().filter(s => s.local_id !== id));
      } else {
        hecho(await sb.from('series').delete().eq('id', id));
      }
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
