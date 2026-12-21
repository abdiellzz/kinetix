// Plan de entrenamiento e historial: lo usan Hoy, Progreso, Plan y el Coach.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../shared/api/supabase';
import { num, sinAcentos } from '../shared/lib/formato';
import { DIAS, type Plan, type Registro } from '../dominio/progresion';

export type Catalogo = Record<string, { nombre: string; activo: boolean }>;
export type DatosPlan = { plan: Plan; catalogo: Catalogo };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

async function cargarPlan(): Promise<DatosPlan> {
  const [aj, ejs, ses, sej] = await Promise.all([
    sb.from('ajustes').select('*').single(),
    sb.from('ejercicios').select('*').order('nombre'),
    sb.from('sesiones_plan').select('*').order('orden'),
    sb.from('sesion_ejercicios').select('*').order('orden'),
  ]);
  const ajustes = ok(aj);
  const plan: Plan = { inicio: ajustes.inicio, toleranciaBajoPiso: ajustes.tolerancia_bajo_piso, ciclo: [], sesiones: {}, ejercicios: {} };
  const catalogo: Catalogo = {};
  for (const e of ok(ejs)) {
    plan.ejercicios[e.id] = {
      nombre: e.nombre, series: e.series, reps: [e.reps_min, e.reps_max],
      carga: num(e.carga), paso: num(e.paso) ?? 5, nota: e.nota ?? undefined,
    };
    catalogo[e.id] = { nombre: e.nombre, activo: e.activo };
  }
  for (const s of ok(ses)) {
    plan.ciclo.push(s.id);
    const dia = s.dia == null ? '' : DIAS[s.dia];
    plan.sesiones[s.id] = { nombre: s.nombre, dia: dia ? capital(dia) : '', ejercicios: [] };
  }
  for (const r of ok(sej)) plan.sesiones[r.sesion_id]?.ejercicios.push(r.series ? { id: r.ejercicio_id, series: r.series } : r.ejercicio_id);
  return { plan, catalogo };
}

export const usePlan = () => useQuery({ queryKey: ['plan'], queryFn: cargarPlan });

// Historial del bloque actual por ejercicio, en orden cronológico. excepto: el entreno en curso.
async function cargarHistorial(desde: string): Promise<{ porEjercicio: Record<string, Registro[]>; entrenos: { id: string; fecha: string; sesion_id: string | null; notas: unknown }[] }> {
  const entrenos = ok(await sb.from('entrenos').select('id, fecha, sesion_id, notas').gte('fecha', desde).order('fecha').order('iniciado_at'));
  if (!entrenos.length) return { porEjercicio: {}, entrenos };
  const series = ok(await sb.from('series').select('entreno_id, ejercicio_id, orden, carga, reps, nota').in('entreno_id', entrenos.map(e => e.id)).order('orden'));
  // Agrupa las series por entreno una sola vez (antes era O(entrenos × series)).
  const porEntreno = new Map<string, typeof series>();
  for (const s of series) {
    const lista = porEntreno.get(s.entreno_id);
    if (lista) lista.push(s); else porEntreno.set(s.entreno_id, [s]);
  }
  const porEjercicio: Record<string, Registro[]> = {};
  for (const e of entrenos) {
    const porEj = new Map<string, Registro & { entreno: string }>();
    for (const s of porEntreno.get(e.id) ?? []) {
      let r = porEj.get(s.ejercicio_id);
      if (!r) porEj.set(s.ejercicio_id, (r = { entreno: e.id, fecha: e.fecha, sesion: e.sesion_id, sets: [], nota: null }));
      r.sets.push({ carga: num(s.carga), reps: s.reps });
      if (s.nota) r.nota = s.nota;
    }
    // la nota del ejercicio en el entreno manda sobre la de una serie (las importadas de Hevy vienen en la serie)
    const notas = (e.notas ?? {}) as Record<string, string>;
    for (const [ej, r] of porEj) { if (notas[ej]) r.nota = notas[ej]; (porEjercicio[ej] ??= []).push(r); }
  }
  return { porEjercicio, entrenos };
}

export function useHistorial() {
  const { data } = usePlan();
  const desde = data?.plan.inicio;
  return useQuery({ queryKey: ['historial', desde], queryFn: () => cargarHistorial(desde!), enabled: !!desde });
}

// Historial sin un entreno dado (para comparar el de hoy contra lo anterior).
export function sinEntreno(h: Record<string, (Registro & { entreno?: string })[]>, entrenoId?: string) {
  if (!entrenoId) return h;
  const out: Record<string, Registro[]> = {};
  for (const [k, v] of Object.entries(h)) {
    const f = v.filter(r => r.entreno !== entrenoId);
    if (f.length) out[k] = f;
  }
  return out;
}

export type CambioEjercicio = Partial<{ nombre: string; series: number; reps_min: number; reps_max: number; carga: number | null; paso: number; nota: string | null }>;

export function useEditarEjercicio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, cambio }: { id: string; cambio: CambioEjercicio }) => hecho(await sb.from('ejercicios').update(cambio).eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export const slug = (s: string) => sinAcentos(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Ejercicio nuevo en el catálogo (desde el selector de Hoy). Devuelve su id.
export function useCrearEjercicio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ nombre, conPeso, existentes }: { nombre: string; conPeso: boolean; existentes: string[] }) => {
      const base = slug(nombre) || 'ejercicio';
      let id = base;
      for (let i = 2; existentes.includes(id); i++) id = `${base}-${i}`;
      hecho(await sb.from('ejercicios').insert({ id, nombre: nombre.trim(), series: 3, reps_min: 8, reps_max: 12, carga: conPeso ? 0 : null, paso: 5, activo: true }));
      await qc.invalidateQueries({ queryKey: ['plan'] });
      return id;
    },
  });
}

// Reemplaza los ejercicios de una rutina por la lista dada, conservando las series propias de cada uno en esa rutina.
export function useGuardarRutina() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sesionId, ejercicios, plan }: { sesionId: string; ejercicios: string[]; plan: Plan }) => {
      const antes = new Map((plan.sesiones[sesionId]?.ejercicios ?? []).map(r => (typeof r === 'string' ? [r, null] : [r.id, r.series])));
      hecho(await sb.from('sesion_ejercicios').delete().eq('sesion_id', sesionId));
      hecho(await sb.from('sesion_ejercicios').insert(ejercicios.map((id, orden) => ({ sesion_id: sesionId, ejercicio_id: id, orden, series: antes.get(id) ?? null }))));
      // un ejercicio que vuelve a una rutina deja de estar "fuera del plan"
      hecho(await sb.from('ejercicios').update({ activo: true }).in('id', ejercicios));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}
