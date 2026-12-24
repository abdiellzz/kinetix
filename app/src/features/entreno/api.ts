// Sesión de entreno en vivo. Se identifica por entreno.id (no solo por la fecha), guarda la prescripción
// estructurada (sin textos privados) y guarda las notas privadas en entreno_notas (tabla con RLS propia).
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Json } from '../../shared/api/database.types';
import { hecho, ok, sb } from '../../shared/api/supabase';
import { num } from '../../shared/lib/formato';
import { isoLocal, type TipoSerie } from '../../dominio/progresion';
import type { ItemSesion } from '../../dominio/rutinas';
import { itemsValidosDesdeJson } from '../../dominio/rutinas';

export type SerieGuardada = {
  id: string;
  ejercicio_id: string;
  item_id: string | null;
  orden: number;
  carga: number | null;
  reps: number;
  tipo: TipoSerie;
};

export type SesionData = {
  entreno: {
    id: string;
    fecha: string;
    sesion_id: string | null;
    titulo: string;
    iniciado_at: string;
    terminado_at: string | null;
    publico: boolean;
    notaPublica: string; // comentario público para el Feed (solo si el usuario lo escribe y comparte)
    items: ItemSesion[];
  };
  series: SerieGuardada[];
  notas: Record<string, string>; // notas privadas por ejercicio_id de ESTE entreno
  notaGeneral: string; // comentario privado general de ESTE entreno (solo para mí)
};

export type EntrenoAbiertoResumen = {
  id: string;
  titulo: string;
  fecha: string;
  sesion_id: string | null;
  iniciado_at: string;
  seriesCount: number;
};

const CLAVE_ABIERTO = ['entreno-abierto'] as const;
const claveSesion = (id: string) => ['sesion', id] as const;

export function itemsLimpiosParaBD(items: ItemSesion[]) {
  return items.map(it => ({
    key: it.key,
    ejercicioId: it.ejercicioId,
    descansoSeg: it.descansoSeg,
    series: it.series.map(s => ({
      tipo: s.tipo,
      repsMin: s.repsMin,
      repsMax: s.repsMax,
      carga: s.carga,
      descansoSeg: s.descansoSeg,
    })),
  }));
}

function idsUnicos(items: { ejercicioId: string }[]): string[] {
  const out: string[] = [];
  for (const it of items) if (!out.includes(it.ejercicioId)) out.push(it.ejercicioId);
  return out;
}

async function cargarSesion(id: string): Promise<SesionData | null> {
  const { data: authData } = await sb.auth.getUser();
  const propietario = authData.user?.id;
  if (!propietario) throw new Error('Sin sesión.');
  const q = sb.from('entrenos')
    .select('id, fecha, sesion_id, titulo, iniciado_at, terminado_at, publico, nota, ejercicios')
    .eq('id', id).eq('user_id', propietario);
  const { data: fila, error } = await q.maybeSingle();
  if (error) throw new Error(error.message);
  if (!fila) return null;

  const [rs, rn, rp] = await Promise.all([
    sb.from('series').select('id, ejercicio_id, item_id, orden, carga, reps, tipo').eq('entreno_id', id).order('orden'),
    sb.from('entreno_notas').select('ejercicio_id, texto').eq('entreno_id', id),
    sb.rpc('obtener_prescripcion_entreno', { p_entreno_id: id }),
  ]);
  let prescripcion = rp.data;
  if (rp.error?.code === 'PGRST202') {
    // Antes de la migración 0017, consultar exclusivamente la sesión propia.
    prescripcion = ok(await sb.from('entrenos').select('prescripcion')
      .eq('id', id).eq('user_id', propietario).single()).prescripcion;
  } else if (rp.error) throw new Error(rp.error.message);
  const series = ok(rs).map(s => ({
    id: s.id, ejercicio_id: s.ejercicio_id, item_id: s.item_id, orden: s.orden, carga: num(s.carga), reps: s.reps,
    tipo: (['calentamiento', 'normal', 'fallo', 'descenso'].includes(s.tipo) ? s.tipo : 'normal') as TipoSerie,
  }));
  const notas: Record<string, string> = {};
  let notaGeneral = '';
  for (const n of ok(rn)) {
    if (n.ejercicio_id === '') notaGeneral = n.texto;
    else notas[n.ejercicio_id] = n.texto;
  }

  let items = itemsValidosDesdeJson(prescripcion);
  if (!items) {
    const base = (fila.ejercicios ?? []).length ? fila.ejercicios ?? [] : [];
    const ordenIds = [...base];
    for (const s of series) if (!ordenIds.includes(s.ejercicio_id)) ordenIds.push(s.ejercicio_id);
    items = ordenIds.map(ej => ({
      key: 'ej-' + ej,
      ejercicioId: ej,
      descansoSeg: 90,
      series: Array.from({ length: 3 }, () => ({ tipo: 'normal' as const, repsMin: 8, repsMax: 12, carga: null, descansoSeg: null })),
    }));
  }
  return {
    entreno: {
      id: fila.id,
      fecha: fila.fecha,
      sesion_id: fila.sesion_id,
      titulo: fila.titulo,
      iniciado_at: fila.iniciado_at,
      terminado_at: fila.terminado_at,
      publico: fila.publico,
      notaPublica: fila.nota ?? '',
      items,
    },
    series,
    notas,
    notaGeneral,
  };
}

// Cualquier entreno abierto del usuario, aunque sea de otro día.
export function useEntrenoAbierto() {
  return useQuery({
    queryKey: CLAVE_ABIERTO,
    queryFn: async (): Promise<EntrenoAbiertoResumen | null> => {
      const { data: authData } = await sb.auth.getUser();
      let q = sb.from('entrenos')
        .select('id, titulo, fecha, sesion_id, iniciado_at')
        .is('terminado_at', null)
        .order('iniciado_at', { ascending: false })
        .limit(1);
      if (authData?.user?.id) q = q.eq('user_id', authData.user.id);
      const { data, error } = await q.maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const ser = ok(await sb.from('series').select('id').eq('entreno_id', data.id));
      return { ...data, seriesCount: ser.length };
    },
  });
}

export function useSesionPorId(id: string | null | undefined) {
  return useQuery({
    queryKey: claveSesion(id ?? ''),
    enabled: !!id,
    queryFn: () => cargarSesion(id!),
  });
}

// ── Cola offline de series (compatible con filas antiguas que no traían tipo ni item_id) ──
const COLA = 'kinetix-cola-series';
type SerieCola = {
  local_id: string;
  entreno_id: string;
  ejercicio_id: string;
  item_id?: string | null;
  orden: number;
  carga: number | null;
  reps: number;
  tipo?: TipoSerie;
};
const leerCola = (): SerieCola[] => {
  try { return JSON.parse(localStorage.getItem(COLA) ?? '[]'); } catch { return []; }
};
const escribirCola = (c: SerieCola[]) => {
  try { localStorage.setItem(COLA, JSON.stringify(c)); } catch { /* sin almacenamiento disponible */ }
};
const esFalloDeRed = (e: unknown) =>
  e instanceof TypeError || (e instanceof Error && /fetch|network|conexi/i.test(e.message));

async function reenviarCola(): Promise<boolean> {
  const pendientes = leerCola();
  if (!pendientes.length) return false;
  const quedan: SerieCola[] = [];
  for (const s of pendientes) {
    const { local_id: _, ...resto } = s;
    const fila = { ...resto, tipo: s.tipo ?? 'normal', item_id: s.item_id ?? null };
    try {
      hecho(await sb.from('series').insert(fila));
    } catch (e) {
      if (esFalloDeRed(e)) { quedan.push(s); break; }
      // Si el entreno ya no existe (fue descartado) no tiene sentido conservar la fila eternamente.
    }
  }
  escribirCola(quedan);
  return quedan.length > 0;
}

export function useIniciarEntreno() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sesionId, titulo, items }: { sesionId: string | null; titulo: string; items: ItemSesion[] }): Promise<string> => {
      const limpios = itemsLimpiosParaBD(items);
      const { data, error } = await sb.from('entrenos')
        .insert({
          fecha: isoLocal(),
          sesion_id: sesionId,
          titulo: titulo.trim() || 'Entreno libre',
          ejercicios: idsUnicos(items),
          prescripcion: limpios as unknown as Json,
        })
        .select('id')
        .single();
      if (error) throw new Error(error.message);
      const id = data.id as string;
      await qc.invalidateQueries({ queryKey: CLAVE_ABIERTO });
      return id;
    },
  });
}

export function useAccionesSesion(entrenoId: string) {
  const qc = useQueryClient();
  const [pendientesLocal, setPendientesLocal] = useState(() =>
    leerCola().filter(s => s.entreno_id === entrenoId).length);

  const refrescarCola = () => setPendientesLocal(leerCola().filter(s => s.entreno_id === entrenoId).length);
  const actual = () => qc.getQueryData<SesionData | null>(claveSesion(entrenoId)) ?? null;
  const poner = (v: SesionData | null) => qc.setQueryData(claveSesion(entrenoId), v);

  useEffect(() => {
    const reenviar = async () => {
      await reenviarCola();
      setPendientesLocal(leerCola().filter(s => s.entreno_id === entrenoId).length);
      void qc.invalidateQueries({ queryKey: claveSesion(entrenoId) });
    };
    if (leerCola().some(s => s.entreno_id === entrenoId)) void reenviar();
    addEventListener('online', reenviar);
    return () => removeEventListener('online', reenviar);
  }, [qc, entrenoId]);

  const exigir = (): SesionData => {
    const h = actual();
    if (!h) throw new Error('No se encontró el entreno abierto. Recarga la pantalla.');
    return h;
  };

  // Cambia ejercicios/objetivos SOLO para este entreno (no toca la rutina guardada).
  const guardarItems = useMutation({
    mutationFn: async ({ items, titulo }: { items: ItemSesion[]; titulo?: string }) => {
      const h = exigir();
      const limpios = itemsLimpiosParaBD(items);
      const filas: { prescripcion: Json; ejercicios: string[]; titulo?: string } = {
        prescripcion: limpios as unknown as Json,
        ejercicios: idsUnicos(items),
      };
      if (titulo !== undefined && titulo.trim()) filas.titulo = titulo.trim();
      const nuevoTitulo = titulo !== undefined && titulo.trim() ? titulo.trim() : h.entreno.titulo;
      poner({ ...h, entreno: { ...h.entreno, items, titulo: nuevoTitulo } });
      const { error } = await sb.from('entrenos').update(filas).eq('id', entrenoId);
      if (error) { poner(h); throw new Error(error.message); }
    },
  });

  // Notas privadas: van a entreno_notas, jamás a columnas legibles por quien ve tu post.
  const anotar = useMutation({
    mutationFn: async ({ ejercicioId, texto }: { ejercicioId?: string; texto: string }) => {
      const h = exigir();
      const claveEj = ejercicioId ?? '';
      const limpio = texto.trim();
      if (!limpio) {
        hecho(await sb.from('entreno_notas').delete().eq('entreno_id', entrenoId).eq('ejercicio_id', claveEj));
      } else {
        const { data: u } = await sb.auth.getUser();
        const fila: { entreno_id: string; ejercicio_id: string; texto: string; actualizado_at: string; user_id?: string } = {
          entreno_id: entrenoId, ejercicio_id: claveEj, texto: limpio.slice(0, 2000), actualizado_at: new Date().toISOString(),
        };
        if (u.user?.id) fila.user_id = u.user.id;
        hecho(await sb.from('entreno_notas').upsert(fila, { onConflict: 'entreno_id,ejercicio_id' }));
      }
      const notas = { ...h.notas };
      if (claveEj) {
        if (limpio) notas[claveEj] = limpio; else delete notas[claveEj];
      }
      poner({ ...h, notas, notaGeneral: claveEj ? h.notaGeneral : limpio });
    },
  });

  const registrar = useMutation({
    mutationFn: async ({ ejercicioId, itemId, serie }: { ejercicioId: string; itemId: string; serie: { carga: number | null; reps: number; tipo: TipoSerie } }) => {
      const h = exigir();
      const orden = h.series.reduce((m, s) => Math.max(m, s.orden), -1) + 1;
      const { data: uData } = await sb.auth.getUser();
      const base: { entreno_id: string; ejercicio_id: string; item_id: string; orden: number; carga: number | null; reps: number; tipo: TipoSerie; user_id?: string } = {
        entreno_id: entrenoId, ejercicio_id: ejercicioId, item_id: itemId, orden, carga: serie.carga, reps: serie.reps, tipo: serie.tipo ?? 'normal',
      };
      if (uData.user?.id) base.user_id = uData.user.id;
      try {
        const r = ok(await sb.from('series').insert(base).select('id, ejercicio_id, item_id, orden, carga, reps, tipo').single());
        const nueva: SerieGuardada = { ...r, carga: num(r.carga), tipo: (r.tipo as TipoSerie) ?? 'normal' };
        poner({ ...h, series: [...h.series, nueva] });
        return nueva;
      } catch (e) {
        if (!esFalloDeRed(e)) throw e;
        const local_id = `local-${Date.now()}-${orden}`;
        escribirCola([...leerCola(), { local_id, ...base }]);
        refrescarCola();
        const local: SerieGuardada = { id: local_id, ejercicio_id: ejercicioId, item_id: itemId, orden, carga: serie.carga, reps: serie.reps, tipo: serie.tipo ?? 'normal' };
        poner({ ...h, series: [...h.series, local] });
        return local;
      }
    },
  });

  const editarSerie = useMutation({
    mutationFn: async ({ id, carga, reps, tipo }: { id: string; carga: number | null; reps: number; tipo: TipoSerie }) => {
      const h = exigir();
      if (id.startsWith('local-')) {
        escribirCola(leerCola().map(s => s.local_id === id ? { ...s, carga, reps, tipo } : s));
        refrescarCola();
      } else {
        hecho(await sb.from('series').update({ carga, reps, tipo }).eq('id', id));
      }
      poner({ ...h, series: h.series.map(s => s.id === id ? { ...s, carga, reps, tipo } : s) });
    },
  });

  const borrar = useMutation({
    mutationFn: async (id: string) => {
      if (id.startsWith('local-')) {
        escribirCola(leerCola().filter(s => s.local_id !== id));
        refrescarCola();
      } else {
        hecho(await sb.from('series').delete().eq('id', id));
      }
      const h = actual();
      if (h) poner({ ...h, series: h.series.filter(s => s.id !== id) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['historial'] }),
  });

  const cerrar = useMutation({
    mutationFn: async (terminado: boolean) => {
      const h = exigir();
      const terminado_at = terminado ? new Date().toISOString() : null;
      hecho(await sb.from('entrenos').update({ terminado_at }).eq('id', entrenoId));
      poner({ ...h, entreno: { ...h.entreno, terminado_at } });
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: CLAVE_ABIERTO }),
        qc.invalidateQueries({ queryKey: ['historial'] }),
      ]);
    },
  });

  const descartar = useMutation({
    mutationFn: async () => {
      exigir();
      hecho(await sb.from('entrenos').delete().eq('id', entrenoId));
    },
    onSuccess: async () => {
      qc.removeQueries({ queryKey: claveSesion(entrenoId) });
      await Promise.all([
        qc.invalidateQueries({ queryKey: CLAVE_ABIERTO }),
        qc.invalidateQueries({ queryKey: ['historial'] }),
      ]);
    },
  });

  // Solo esto se comparte al Feed: publico + nota (pie de foto público). Nunca toca entreno_notas.
  const compartir = useMutation({
    mutationFn: async ({ publico, textoPublico }: { publico: boolean; textoPublico: string }) => {
      const h = exigir();
      const limpio = textoPublico.trim().slice(0, 280);
      const nota = limpio || null;
      hecho(await sb.from('entrenos').update({ publico, nota }).eq('id', entrenoId));
      poner({ ...h, entreno: { ...h.entreno, publico, notaPublica: nota ?? '' } });
      return { publico, nota };
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['social-profile-workouts'] });
    },
  });

  return { guardarItems, anotar, registrar, editarSerie, borrar, cerrar, descartar, compartir, pendientesLocal };
}
