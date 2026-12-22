// Plan de entrenamiento, rutinas completas e historial. Lo usan Hoy, Entrenar, Progreso, Perfil y Coach.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hecho, ok, sb } from '../shared/api/supabase';
import { num, sinAcentos } from '../shared/lib/formato';
import { DIAS, type Plan, type Registro, type TipoMedida } from '../dominio/progresion';
import type { LineaRutina, ModoProgresion, ObjetivoRutina, Rutina, SerieObjetivo } from '../dominio/rutinas';
import { MUSCULOS, type AsociacionMuscular, type MusculoId } from '../features/perfil/musculos';

export type Catalogo = Record<string, { nombre: string; activo: boolean }>;

export type MetaEjercicio = {
  tipoMedida: TipoMedida;
  equipo: string | null;
  musculosPrincipal: MusculoId[];
  musculosSecundarios: MusculoId[];
};

export type DatosPlan = {
  plan: Plan;
  catalogo: Catalogo;
  rutinas: Rutina[];
  metaEjercicios: Record<string, MetaEjercicio>;
  asociaciones: Record<string, AsociacionMuscular>;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const IDS_MUSCULOS = new Set<string>(MUSCULOS.map(m => m.id));
const musculosValidos = (arr: string[] | null | undefined): MusculoId[] =>
  (arr ?? []).filter((m): m is MusculoId => IDS_MUSCULOS.has(m));

const TIPOS_MEDIDA = new Set<string>(['peso_reps', 'corporal_reps', 'corporal_lastrado', 'corporal_asistido']);
export const comoTipoMedida = (v: string | null | undefined, carga: number | null): TipoMedida =>
  v && TIPOS_MEDIDA.has(v) ? (v as TipoMedida) : carga == null ? 'corporal_reps' : 'peso_reps';

async function cargarPlan(): Promise<DatosPlan> {
  const [aj, ejs, ses, sej, rser] = await Promise.all([
    sb.from('ajustes').select('*').maybeSingle(),
    sb.from('ejercicios').select('*').order('nombre'),
    sb.from('sesiones_plan').select('*').order('orden'),
    sb.from('sesion_ejercicios').select('*').order('orden'),
    sb.from('rutina_series').select('*').order('orden'),
  ]);
  const ajustes = aj.error ? null : aj.data; // tolerante si algún usuario aún no tiene fila en ajustes
  const plan: Plan = {
    inicio: ajustes?.inicio ?? '2000-01-01',
    toleranciaBajoPiso: ajustes?.tolerancia_bajo_piso ?? 2,
    ciclo: [],
    sesiones: {},
    ejercicios: {},
  };
  const catalogo: Catalogo = {};
  const metaEjercicios: Record<string, MetaEjercicio> = {};
  const asociaciones: Record<string, AsociacionMuscular> = {};

  for (const e of ok(ejs)) {
    const tipoMedida = comoTipoMedida(e.tipo_medida, num(e.carga));
    plan.ejercicios[e.id] = {
      nombre: e.nombre, series: e.series, reps: [e.reps_min, e.reps_max],
      carga: tipoMedida === 'corporal_reps' ? null : num(e.carga), paso: num(e.paso) ?? 5, nota: e.nota ?? undefined,
      tipoMedida,
    };
    catalogo[e.id] = { nombre: e.nombre, activo: e.activo };
    metaEjercicios[e.id] = {
      tipoMedida,
      equipo: e.equipo,
      musculosPrincipal: musculosValidos(e.musculos_principal),
      musculosSecundarios: musculosValidos(e.musculos_secundarios),
    };
    const principales = musculosValidos(e.musculos_principal);
    if (principales.length) {
      asociaciones[e.id] = { principales, secundarios: musculosValidos(e.musculos_secundarios) };
    }
  }

  const detallePorLinea = new Map<string, SerieObjetivo[]>();
  for (const rs of ok(rser)) {
    const lista = detallePorLinea.get(rs.linea_id) ?? [];
    lista.push({
      tipo: (['calentamiento', 'normal', 'fallo', 'descenso'].includes(rs.tipo) ? rs.tipo : 'normal') as SerieObjetivo['tipo'],
      repsMin: rs.reps_min ?? 8,
      repsMax: rs.reps_max ?? rs.reps_min ?? 8,
      carga: num(rs.carga),
      descansoSeg: rs.descanso_seg,
    });
    detallePorLinea.set(rs.linea_id, lista);
  }

  const filasSej = ok(sej);
  const filasPorSesion = new Map<string, typeof filasSej>();
  for (const r of filasSej) {
    const l = filasPorSesion.get(r.sesion_id) ?? [];
    l.push(r);
    filasPorSesion.set(r.sesion_id, l);
  }

  const rutinas: Rutina[] = [];
  for (const s of ok(ses)) {
    const dias = (s.dias && s.dias.length ? s.dias : s.dia != null ? [s.dia] : []).filter(d => d >= 0 && d <= 6);
    const dia = s.dia ?? dias[0] ?? null;
    const baseDia = dia != null ? DIAS[dia] : '';
    if (!s.archivada) plan.ciclo.push(s.id);
    plan.sesiones[s.id] = { nombre: s.nombre, dia: baseDia ? capital(baseDia) : '', ejercicios: [] };

    const lineas: LineaRutina[] = [];
    for (const r of filasPorSesion.get(s.id) ?? []) {
      const ej = plan.ejercicios[r.ejercicio_id];
      if (!ej) continue; // FK ya lo garantiza, pero protegemos ante desincronización
      const repsMin = r.reps_min ?? ej.reps[0];
      const repsMax = Math.max(repsMin, r.reps_max ?? ej.reps[1]);
      const nSeries = r.series ?? ej.series;
      // En plan.sesiones (vista Plan/Progreso clásica) un ejercicio aparece una vez con sus series efectivas sumadas;
      // las líneas repetidas con su orden y detalle viven completas en plan.data.rutinas.
      const refActual = plan.sesiones[s.id]!.ejercicios.find(e => (typeof e === 'string' ? e : e.id) === r.ejercicio_id);
      const efectivas = detallePorLinea.get(r.linea_id)?.filter(d => d.tipo !== 'calentamiento').length ?? nSeries;
      if (refActual) {
        const sumadas = (typeof refActual === 'string' ? ej.series : refActual.series) + (efectivas || ej.series);
        const idx = plan.sesiones[s.id]!.ejercicios.indexOf(refActual);
        plan.sesiones[s.id]!.ejercicios[idx] = { id: r.ejercicio_id, series: Math.min(30, sumadas) };
      } else {
        plan.sesiones[s.id]!.ejercicios.push({ id: r.ejercicio_id, series: Math.min(30, Math.max(1, efectivas || nSeries)) });
      }
      const det = detallePorLinea.get(r.linea_id) ?? [];
      const seriesDetalle: SerieObjetivo[] = det.length
        ? det.map(d => ({ ...d, carga: metaEjercicios[r.ejercicio_id]?.tipoMedida === 'corporal_reps' ? null : d.carga }))
        : Array.from({ length: nSeries }, () => ({ tipo: 'normal' as const, repsMin, repsMax, carga: num(r.carga), descansoSeg: null }));
      lineas.push({
        lineaId: r.linea_id,
        ejercicioId: r.ejercicio_id,
        series: nSeries,
        repsMin,
        repsMax,
        carga: num(r.carga),
        paso: num(r.paso),
        descansoSeg: r.descanso_seg,
        nota: r.nota ?? '',
        seriesDetalle,
      });
    }

    rutinas.push({
      id: s.id,
      nombre: s.nombre,
      dia: s.dia,
      dias: [...new Set(dias)].sort((a, b) => a - b),
      orden: s.orden,
      nota: s.nota ?? '',
      objetivo: (s.objetivo as ObjetivoRutina | null) ?? null,
      carpeta: s.carpeta,
      equipo: s.equipo,
      descansoDefectoSeg: s.descanso_defecto_seg || 90,
      modoProgresion: (s.modo_progresion === 'manual' ? 'manual' : 'auto') as ModoProgresion,
      favorita: s.favorita,
      archivada: s.archivada,
      ejercicios: lineas,
    });
  }

  return { plan, catalogo, rutinas, metaEjercicios, asociaciones };
}

export const usePlan = () => useQuery({ queryKey: ['plan'], queryFn: cargarPlan });

type LoteFn<T> = (ids: string[]) => Promise<T[]>;

async function enLotes<T>(ids: string[], fn: LoteFn<T>, tam = 100): Promise<T[]> {
  const partes: string[][] = [];
  for (let i = 0; i < ids.length; i += tam) partes.push(ids.slice(i, i + tam));
  const res = await Promise.all(partes.map(p => fn(p)));
  return res.flat();
}

// Historial del bloque actual por ejercicio, en orden cronológico y SIN series de calentamiento
// (así Progreso y el mapa muscular de Perfil se alimentan solo de series efectivas).
async function cargarHistorial(desde: string): Promise<{
  porEjercicio: Record<string, Registro[]>;
  entrenos: { id: string; fecha: string; sesion_id: string | null; notas: Record<string, string> }[];
}> {
  const { data: sesAuth } = await sb.auth.getSession();
  const uid = sesAuth.session?.user.id;
  let qEnt = sb.from('entrenos').select('id, fecha, sesion_id').gte('fecha', desde);
  if (uid) qEnt = qEnt.eq('user_id', uid);
  const entrenos = ok(await qEnt.order('fecha').order('iniciado_at'));
  if (!entrenos.length) return { porEjercicio: {}, entrenos: [] };

  const ids = entrenos.map(e => e.id);
  const [series, notasFilas] = await Promise.all([
    enLotes(ids, async lote => ok(await sb.from('series')
      .select('entreno_id, ejercicio_id, orden, carga, reps, nota, tipo')
      .in('entreno_id', lote)
      .neq('tipo', 'calentamiento')
      .order('orden'))),
    enLotes(ids, async lote => ok(await sb.from('entreno_notas')
      .select('entreno_id, ejercicio_id, texto')
      .in('entreno_id', lote)
      .neq('ejercicio_id', ''))),
  ]);

  // Agrupa una sola vez en O(n) y ordena por created_at/orden coherente dentro del entreno.
  const porEntreno = new Map<string, typeof series>();
  for (const s of series) {
    const lista = porEntreno.get(s.entreno_id);
    if (lista) lista.push(s); else porEntreno.set(s.entreno_id, [s]);
  }
  const notasPrivadasPorEntreno = new Map<string, Record<string, string>>();
  for (const n of notasFilas) {
    const mapa = notasPrivadasPorEntreno.get(n.entreno_id) ?? {};
    mapa[n.ejercicio_id] = n.texto;
    notasPrivadasPorEntreno.set(n.entreno_id, mapa);
  }

  const porEjercicio: Record<string, Registro[]> = {};
  for (const e of entrenos) {
    const porEj = new Map<string, Registro & { entreno: string }>();
    for (const s of porEntreno.get(e.id) ?? []) {
      let r = porEj.get(s.ejercicio_id);
      if (!r) porEj.set(s.ejercicio_id, (r = { entreno: e.id, fecha: e.fecha, sesion: e.sesion_id, sets: [], nota: null }));
      r.sets.push({ carga: num(s.carga), reps: s.reps, tipo: (s.tipo as SerieObjetivo['tipo']) ?? 'normal' });
      if (s.nota) r.nota = s.nota;
    }
    // Notas privadas de sesión (entreno_notas) tienen prioridad sobre la nota legada de serie.
    const notas = notasPrivadasPorEntreno.get(e.id) ?? {};
    for (const [ej, r] of porEj) {
      if (notas[ej]) r.nota = notas[ej];
      (porEjercicio[ej] ??= []).push(r);
    }
  }
  return { porEjercicio, entrenos: entrenos.map(e => ({ ...e, notas: {} as Record<string, string> })) };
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

export type CambioEjercicio = Partial<{
  nombre: string;
  series: number;
  reps_min: number;
  reps_max: number;
  carga: number | null;
  paso: number;
  nota: string | null;
  activo: boolean;
  tipo_medida: TipoMedida;
  equipo: string | null;
  musculos_principal: string[];
  musculos_secundarios: string[];
}>;

export function useEditarEjercicio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, cambio }: { id: string; cambio: CambioEjercicio }) =>
      hecho(await sb.from('ejercicios').update(cambio).eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plan'] }),
  });
}

export const slug = (s: string) => sinAcentos(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export type NuevoEjercicioInput = {
  nombre: string;
  conPeso?: boolean; // compat con selector antiguo
  existentes?: string[];
  tipoMedida?: TipoMedida;
  equipo?: string | null;
  musculosPrincipal?: MusculoId[];
  musculosSecundarios?: MusculoId[];
  series?: number;
  repsMin?: number;
  repsMax?: number;
  paso?: number;
  carga?: number | null;
  nota?: string | null;
};

// Ejercicio propio en el catálogo con músculos explícitos (alimentan mapa y rangos), tipo de medida y nota técnica.
export function useCrearEjercicio() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: NuevoEjercicioInput): Promise<string> => {
      const nombre = input.nombre.trim();
      if (!nombre) throw new Error('Escribe el nombre del ejercicio.');
      const libres = new Set([
        ...(input.existentes ?? []),
        ...ok(await sb.from('ejercicios').select('id')).map(r => r.id),
      ]);
      const base = slug(nombre).slice(0, 44) || 'ejercicio';
      let id = base;
      for (let i = 2; libres.has(id); i++) id = `${base}-${i}`;
      const tipoMedida: TipoMedida = input.tipoMedida ?? (input.conPeso === false ? 'corporal_reps' : 'peso_reps');
      const repsMin = Math.max(1, Math.round(input.repsMin ?? 8));
      const repsMax = Math.max(repsMin, Math.round(input.repsMax ?? 12));
      const series = Math.min(10, Math.max(1, Math.round(input.series ?? 3)));
      const carga = tipoMedida === 'corporal_reps' ? null : (input.carga ?? 0);
      const principales = input.musculosPrincipal ?? [];
      hecho(await sb.from('ejercicios').insert({
        id,
        nombre,
        series,
        reps_min: repsMin,
        reps_max: repsMax,
        carga,
        paso: Math.max(0.25, input.paso ?? (tipoMedida === 'peso_reps' ? 5 : 2.5)),
        nota: input.nota?.trim() || null,
        activo: true,
        tipo_medida: tipoMedida,
        equipo: input.equipo ?? null,
        musculos_principal: principales,
        musculos_secundarios: input.musculosSecundarios ?? [],
      }));
      await qc.invalidateQueries({ queryKey: ['plan'] });
      return id;
    },
  });
}
