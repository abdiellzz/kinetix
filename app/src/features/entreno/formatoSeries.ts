// Formateos humanos y conversión de datos para Entrenar (sin tocar fmtCarga de legacy).
// Jamás muestra «0 lb» para peso corporal ni pesos no fijados (0 en peso_reps).
import { evaluarMeta, type Evaluacion, type MetaObjetivo, type Registro, type TipoMedida, type TipoSerie } from '../../dominio/progresion';
import { construirSeriesDetalle, contarSeriesTrabajo, fmtNum, nuevaLineaId, nuevoId, sugerirSerie, type InfoEjercicio, type ItemSesion, type ModoProgresion, type SerieObjetivo } from '../../dominio/rutinas';
import type { DatosPlan } from '../../datos/plan';

export function infoEjercicioDe(planData: DatosPlan | undefined, ejercicioId: string): InfoEjercicio {
  const ej = planData?.plan.ejercicios[ejercicioId];
  const meta = planData?.metaEjercicios[ejercicioId];
  const nombre = ej?.nombre ?? planData?.catalogo[ejercicioId]?.nombre ?? ejercicioId;
  const tipoMedida = meta?.tipoMedida ?? ej?.tipoMedida ?? (ej?.carga == null ? 'corporal_reps' : 'peso_reps');
  return {
    nombre,
    series: ej?.series ?? 3,
    repsMin: ej?.reps[0] ?? 8,
    repsMax: ej?.reps[1] ?? 12,
    carga: tipoMedida === 'corporal_reps' ? null : (ej?.carga && ej.carga > 0 ? ej.carga : null),
    paso: ej?.paso && ej.paso > 0 ? ej.paso : 5,
    tipoMedida,
    equipo: meta?.equipo ?? null,
    nota: ej?.nota ?? null,
  };
}

// Texto completo legible de una serie registrada.
export function textoSerie(s: { carga: number | null; reps: number }, tipoMedida: TipoMedida): string {
  if (tipoMedida === 'corporal_reps') return `${s.reps} ${s.reps === 1 ? 'repetición' : 'reps'}`;
  const c = s.carga;
  if (tipoMedida === 'corporal_lastrado') {
    return c != null && c > 0 ? `+${fmtNum(c)} lb × ${s.reps}` : `Peso corporal × ${s.reps}`;
  }
  if (tipoMedida === 'corporal_asistido') {
    return c != null && c > 0 ? `Ayuda ${fmtNum(c)} lb × ${s.reps}` : `Sin ayuda × ${s.reps}`;
  }
  return c != null && c > 0 ? `${fmtNum(c)} lb × ${s.reps}` : `${s.reps} ${s.reps === 1 ? 'repetición' : 'reps'}`;
}

// Texto de solo el peso/objetivo de carga para inputs y cabeceras («Auto» si no hay peso fijado).
export function etiquetaCarga(tipoMedida: TipoMedida): string {
  if (tipoMedida === 'corporal_lastrado') return 'Lastre (lb)';
  if (tipoMedida === 'corporal_asistido') return 'Ayuda (lb)';
  if (tipoMedida === 'peso_reps') return 'Peso (lb)';
  return '';
}

export function ayudaCarga(tipoMedida: TipoMedida): string | null {
  if (tipoMedida === 'corporal_asistido') return 'Es la ayuda de la banda: menos lb de ayuda = más progreso.';
  if (tipoMedida === 'corporal_lastrado') return 'Suma solo las lb extra que añades a tu cinturón (0 = tu peso corporal).';
  if (tipoMedida === 'corporal_reps') return 'Solo reps: este ejercicio va a peso corporal, sin lb.';
  return null;
}

// Texto corto de objetivo de una fila, p. ej. «8–12 reps · Auto» o «10 reps × 40 lb».
export function textoObjetivoFila(obj: SerieObjetivo, tipoMedida: TipoMedida): string {
  const rep = obj.repsMin === obj.repsMax ? `${obj.repsMin} reps` : `${obj.repsMin}–${obj.repsMax} reps`;
  if (tipoMedida === 'corporal_reps') return rep;
  if (obj.carga == null) return `${rep} · Auto`;
  if (tipoMedida === 'corporal_lastrado') return obj.carga > 0 ? `${rep} · +${fmtNum(obj.carga)} lb` : `${rep} · sin lastre`;
  if (tipoMedida === 'corporal_asistido') return obj.carga > 0 ? `${rep} · ayuda ${fmtNum(obj.carga)} lb` : `${rep} · sin ayuda`;
  return `${rep} · ${fmtNum(obj.carga)} lb`;
}

export const NOMBRE_ESTADO_META: Record<string, string> = {
  sube: 'Toca progresar',
  baja: 'Ajustar carga',
  progreso: 'Vas bien',
  nuevo: 'Punto de partida',
};

export function repsPorDefectoDeItem(item: Pick<ItemSesion, 'series'>): { min: number; max: number } {
  const trabajos = item.series.filter(s => s.tipo !== 'calentamiento');
  const ref = trabajos[0] ?? item.series[0];
  return { min: ref?.repsMin ?? 8, max: ref?.repsMax ?? ref?.repsMin ?? 12 };
}

// Crea un ItemSesion nuevo para una sesión (key estable e independiente de linea_id y del ejercicio repetido).
export function itemDesdeEjercicio(ejercicioId: string, info: InfoEjercicio, descansoSeg = 90, seriesExtra?: Partial<Pick<InfoEjercicio, 'series' | 'repsMin' | 'repsMax'>>): ItemSesion {
  const n = Math.min(30, Math.max(1, seriesExtra?.series ?? info.series));
  const rmin = Math.max(1, seriesExtra?.repsMin ?? info.repsMin);
  const rmax = Math.max(rmin, seriesExtra?.repsMax ?? info.repsMax);
  return {
    key: nuevoId('s'),
    ejercicioId,
    descansoSeg,
    series: construirSeriesDetalle(n, rmin, rmax, null),
  };
}

// Sincroniza l.series (efectivas) con seriesDetalle y asegura coherencia de rango al serializar/guardar.
export function prepararLineaParaGuardar<T extends { lineaId?: string; series: number; repsMin: number; repsMax: number; seriesDetalle: SerieObjetivo[] }>(l: T): T {
  const sd = l.seriesDetalle.length
    ? l.seriesDetalle.map(s => ({ ...s, repsMin: Math.max(1, s.repsMin), repsMax: Math.max(Math.max(1, s.repsMin), s.repsMax) }))
    : construirSeriesDetalle(l.series, l.repsMin, l.repsMax, null);
  const trabajos = sd.filter(s => s.tipo !== 'calentamiento');
  const refTrab = trabajos[0] ?? sd[0]!;
  return {
    ...l,
    repsMin: refTrab.repsMin,
    repsMax: refTrab.repsMax,
    series: Math.min(30, Math.max(1, contarSeriesTrabajo(sd) || l.series || 3)),
    seriesDetalle: sd,
  };
}

export function uidLineaLocal(): string {
  return nuevaLineaId();
}

// Suma útil de historial previo: filtra siempre calentamiento por si acaso.
export function registrosEfectivos(regs: Registro[]): Registro[] {
  return regs
    .map(r => ({ ...r, sets: r.sets.filter(s => (s.tipo ?? 'normal') !== 'calentamiento') }))
    .filter(r => r.sets.length > 0);
}

export function labelCortoTipo(tipo: TipoSerie): string {
  return tipo === 'calentamiento' ? 'Calentamiento' : tipo === 'fallo' ? 'Al fallo' : tipo === 'descenso' ? 'Descenso' : 'Normal';
}

export function metaDesdeSeriesItem(item: Pick<ItemSesion, 'series'>, tipoMedida: TipoMedida, pasoEj: number): MetaObjetivo {
  const trabajos = item.series.filter(s => s.tipo !== 'calentamiento');
  const base = trabajos.length ? trabajos : item.series;
  const rmin = base.length ? Math.min(...base.map(s => s.repsMin)) : 8;
  const rmax = base.length ? Math.max(...base.map(s => s.repsMax)) : 12;
  const cargaPrimera = trabajos.find(s => s.carga != null)?.carga ?? null;
  return {
    tipoMedida,
    series: Math.max(1, contarSeriesTrabajo(item.series) || item.series.length || 3),
    repsMin: rmin,
    repsMax: Math.max(rmin, rmax),
    carga: tipoMedida === 'corporal_reps' ? null : cargaPrimera,
    paso: pasoEj > 0 ? pasoEj : 5,
  };
}

export function evaluacionDeItem(item: Pick<ItemSesion, 'series'>, tipoMedida: TipoMedida, pasoEj: number, histPrevio: Registro[], tolerancia = 2): Evaluacion {
  return evaluarMeta(metaDesdeSeriesItem(item, tipoMedida, pasoEj), histPrevio, tolerancia);
}

// Valores pre-rellenados para una fila pendiente:
// - En modo 'auto' y sin carga fija en la línea (Auto), propone la carga/objetivo de doble progresión Kinetix (ev.propuesta).
// - En modo 'manual' o con carga objetivo fija, respeta la carga de la rutina.
export function valoresInicialesFila(
  indiceTrabajo: number,
  obj: SerieObjetivo,
  tipoMedida: TipoMedida,
  modo: ModoProgresion,
  histPrevio: Registro[],
  pasoEj: number,
  ev?: Evaluacion,
): { carga: number | null; reps: number } {
  const base = sugerirSerie(indiceTrabajo, obj, tipoMedida, modo, histPrevio, pasoEj);
  if (tipoMedida === 'corporal_reps') return { carga: null, reps: base.reps };
  if (modo === 'auto' && obj.carga == null && obj.tipo !== 'calentamiento' && ev) {
    if (tipoMedida === 'corporal_asistido') {
      const ayuda = ev.propuesta != null ? ev.propuesta : (base.carga ?? 0);
      return { carga: Math.max(0, ayuda), reps: ev.estado === 'sube' ? obj.repsMin : base.reps };
    }
    if (ev.propuesta != null && ev.estado !== 'nuevo') {
      return { carga: ev.propuesta, reps: ev.estado === 'sube' && tipoMedida === 'peso_reps' ? obj.repsMin : base.reps };
    }
  }
  if (tipoMedida === 'corporal_lastrado' || tipoMedida === 'corporal_asistido') {
    return { carga: base.carga ?? 0, reps: base.reps };
  }
  return { carga: base.carga, reps: base.reps };
}

export function resumenPesoLinea(linea: { seriesDetalle: SerieObjetivo[]; carga: number | null }, tipoMedida: TipoMedida): string {
  if (tipoMedida === 'corporal_reps') return 'Peso corporal';
  const trab = linea.seriesDetalle.filter(s => s.tipo !== 'calentamiento');
  const set = new Set(trab.map(s => s.carga));
  if (set.size > 1) return 'Peso por serie (detalle)';
  const c = trab[0]?.carga ?? linea.carga;
  if (tipoMedida === 'corporal_asistido') return c != null && c > 0 ? `Ayuda objetivo: ${fmtNum(c)} lb` : 'Ayuda: Auto';
  if (tipoMedida === 'corporal_lastrado') return c != null && c > 0 ? `Lastre: +${fmtNum(c)} lb` : 'Sin lastre fijado';
  return c != null && c > 0 ? `Objetivo: ${fmtNum(c)} lb` : 'Peso: Auto';
}
