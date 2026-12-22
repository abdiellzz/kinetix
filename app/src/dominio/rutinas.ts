// Modelo puro de rutinas y objetivos de entreno. Sin React ni Supabase para poder probarlo directo.
import {
  seriesEfectivas,
  type Registro,
  type TipoMedida,
  type TipoSerie,
} from './progresion';

export type ModoProgresion = 'auto' | 'manual';
export type ObjetivoRutina = 'hipertrofia' | 'fuerza' | 'resistencia';

export type SerieObjetivo = {
  tipo: TipoSerie;
  repsMin: number;
  repsMax: number;
  carga: number | null; // null = Auto (usa el historial) · número = lb objetivo (0 = sin peso añadido en lastre)
  descansoSeg: number | null; // null = hereda descanso del ejercicio / rutina
};

export type LineaRutina = {
  lineaId: string;
  ejercicioId: string;
  series: number; // series efectivas resumidas (para compatibilidad con plan.sesiones)
  repsMin: number;
  repsMax: number;
  carga: number | null; // carga objetivo general de la línea (null = Auto)
  paso: number | null; // null = hereda paso del ejercicio
  descansoSeg: number | null; // null = hereda descanso de la rutina
  nota: string; // nota privada de este ejercicio en esta rutina (solo para mí)
  seriesDetalle: SerieObjetivo[];
};

export type Rutina = {
  id: string;
  nombre: string;
  dia: number | null; // 0 domingo .. 6 sábado (primero de dias, para compatibilidad)
  dias: number[]; // días sugeridos (puede ser [] = sin día fijo)
  orden: number;
  nota: string; // nota general privada de la rutina
  objetivo: ObjetivoRutina | null;
  carpeta: string | null; // etiqueta simple, p. ej. «Gimnasio», «Empuje», «Casa»
  equipo: string | null; // material predominante del lugar
  descansoDefectoSeg: number;
  modoProgresion: ModoProgresion; // auto = doble progresión Kinetix; manual = usar cargas objetivo
  favorita: boolean;
  archivada: boolean;
  ejercicios: LineaRutina[];
};

// Lo que se guarda en entrenos.prescripcion (jsonb). SOLO ids, números y tipos: jamás texto de notas.
export type ItemSesion = {
  key: string;
  ejercicioId: string;
  descansoSeg: number;
  series: SerieObjetivo[];
};

export const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as const;
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

export const EQUIPOS: { id: string; nombre: string }[] = [
  { id: 'barra', nombre: 'Barra' },
  { id: 'mancuerna', nombre: 'Mancuerna' },
  { id: 'polea', nombre: 'Polea' },
  { id: 'maquina', nombre: 'Máquina' },
  { id: 'banda', nombre: 'Banda elástica' },
  { id: 'corporal', nombre: 'Peso corporal' },
  { id: 'otro', nombre: 'Otro equipo' },
];

export const nombreEquipo = (id: string | null | undefined): string =>
  EQUIPOS.find(e => e.id === id)?.nombre ?? (id ? id : 'Libre');

export const TIPOS_SERIE_INFO: { id: TipoSerie; nombre: string; corto: string; ayuda: string }[] = [
  { id: 'normal', nombre: 'Normal (efectiva)', corto: 'Normal', ayuda: 'Cuenta para tu progresión y rangos.' },
  { id: 'calentamiento', nombre: 'Calentamiento', corto: 'C', ayuda: 'Se registra pero NO cuenta en progresión, rangos ni gráficas.' },
  { id: 'fallo', nombre: 'Al fallo', corto: 'F', ayuda: 'Serie llevada al fallo muscular. Cuenta como serie efectiva.' },
  { id: 'descenso', nombre: 'Descenso (drop set)', corto: 'D', ayuda: 'Bajas peso y sigues. Cuenta como serie efectiva.' },
];

export const marcaTipoSerie = (tipo: TipoSerie, numeroNormal: number): string =>
  tipo === 'calentamiento' ? 'C' : tipo === 'fallo' ? 'F' : tipo === 'descenso' ? 'D' : String(numeroNormal);

export function nuevoId(prefijo = 'l'): string {
  const aleatorio = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefijo}-${Date.now().toString(36)}-${aleatorio}`;
}

export function nuevaLineaId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return '00000000-0000-4000-8000-000000000000'.replace(/0/g, () => Math.floor(Math.random() * 16).toString(16));
}

// Datos básicos del catálogo necesarios para construir líneas y sugerencias.
export type InfoEjercicio = {
  nombre: string;
  series: number;
  repsMin: number;
  repsMax: number;
  carga: number | null; // null o 0 en peso_reps = sin peso fijado por defecto
  paso: number;
  tipoMedida: TipoMedida;
  equipo?: string | null;
  nota?: string | null;
};

export function fmtNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
}

export function fmtRangoTexto(min: number, max: number): string {
  return min === max ? `${min} reps` : `${min}–${max} reps`;
}

export function fmtRepsCorto(min: number, max: number): string {
  return min === max ? `${min}` : `${min}–${max}`;
}

export function fmtDescanso(seg: number | null | undefined): string {
  const s = Math.max(0, Math.round(seg ?? 0));
  if (!s) return 'sin pausa';
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${r} s`;
  if (!r) return `${m} min`;
  return `${m} min ${r} s`;
}

export function fmtReloj(seg: number): string {
  const s = Math.max(0, Math.floor(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function contarSeriesTrabajo(sd: SerieObjetivo[]): number {
  return sd.filter(s => s.tipo !== 'calentamiento').length;
}

// Construye seriesDetalle coherente con series/repsMin/repsMax/carga de la línea.
export function construirSeriesDetalle(
  n: number,
  repsMin: number,
  repsMax: number,
  carga: number | null,
  previas: SerieObjetivo[] = [],
): SerieObjetivo[] {
  const objetivo = Math.max(1, Math.min(30, Math.round(n)));
  const out: SerieObjetivo[] = [];
  for (let i = 0; i < objetivo; i++) {
    const p = previas[i];
    out.push(
      p
        ? { ...p, repsMin: p.repsMin ?? repsMin, repsMax: p.repsMax ?? p.repsMin }
        : { tipo: 'normal', repsMin, repsMax, carga, descansoSeg: null },
    );
  }
  return out;
}

export function crearLinea(ejercicioId: string, info: InfoEjercicio, overrides: Partial<LineaRutina> = {}): LineaRutina {
  const series = Math.max(1, Math.min(20, overrides.series ?? info.series ?? 3));
  const repsMin = Math.max(1, overrides.repsMin ?? info.repsMin ?? 8);
  const repsMax = Math.max(repsMin, overrides.repsMax ?? info.repsMax ?? 12);
  const carga = info.tipoMedida === 'corporal_reps' ? null : (overrides.carga !== undefined ? overrides.carga : null);
  const serieBase = construirSeriesDetalle(series, repsMin, repsMax, carga);
  return {
    lineaId: nuevaLineaId(),
    ejercicioId,
    series,
    repsMin,
    repsMax,
    carga,
    paso: overrides.paso ?? null,
    descansoSeg: overrides.descansoSeg ?? null,
    nota: overrides.nota ?? '',
    seriesDetalle: overrides.seriesDetalle ?? serieBase,
  };
}

export function rutinaVacia(nombre = ''): Rutina {
  return {
    id: '',
    nombre,
    dia: null,
    dias: [],
    orden: 0,
    nota: '',
    objetivo: null,
    carpeta: null,
    equipo: null,
    descansoDefectoSeg: 90,
    modoProgresion: 'auto',
    favorita: false,
    archivada: false,
    ejercicios: [],
  };
}

export function clonarRutina(r: Rutina, nombreNuevo?: string): Rutina {
  return {
    ...r,
    id: '',
    nombre: nombreNuevo ?? `${r.nombre} (copia)`,
    ejercicios: r.ejercicios.map(l => ({
      ...l,
      lineaId: nuevaLineaId(),
      seriesDetalle: l.seriesDetalle.map(s => ({ ...s })),
    })),
  };
}

// Resumen compacto y legible por línea, p. ej. "3 × 8–12" o "1 C + 3 × 10".
export function resumenSeriesLinea(sd: SerieObjetivo[]): string {
  const lista = sd.length ? sd : [{ tipo: 'normal' as TipoSerie, repsMin: 8, repsMax: 12, carga: null, descansoSeg: null }];
  const cal = lista.filter(s => s.tipo === 'calentamiento').length;
  const resto = lista.filter(s => s.tipo !== 'calentamiento');
  const grupos: { n: number; min: number; max: number; tipo: TipoSerie }[] = [];
  for (const s of resto) {
    const ult = grupos[grupos.length - 1];
    if (ult && ult.min === s.repsMin && ult.max === s.repsMax && ult.tipo === s.tipo) ult.n++;
    else grupos.push({ n: 1, min: s.repsMin, max: s.repsMax, tipo: s.tipo });
  }
  const partes = grupos.map(g => {
    const rep = fmtRepsCorto(g.min, g.max);
    const marca = g.tipo === 'fallo' ? ' (fallo)' : g.tipo === 'descenso' ? ' (descenso)' : '';
    return `${g.n} × ${rep}${marca}`;
  });
  if (cal) partes.unshift(`${cal === 1 ? '1 calentamiento' : `${cal} calentamientos`}`);
  if (!partes.length) return 'Sin series objetivo';
  return partes.join(' + ');
}

export function resumenCargaLinea(linea: LineaRutina, tipoMedida: TipoMedida): string {
  if (tipoMedida === 'corporal_reps') return 'Peso corporal';
  const cargas = new Set(linea.seriesDetalle.filter(s => s.tipo !== 'calentamiento').map(s => s.carga));
  if (linea.carga == null && (cargas.size === 0 || cargas.has(null))) return tipoMedida === 'corporal_asistido' ? 'Ayuda: Auto' : 'Peso: Auto';
  if (tipoMedida === 'corporal_lastrado') return `Lastre objetivo: ${linea.carga ?? 0} lb`;
  if (tipoMedida === 'corporal_asistido') return `Ayuda objetivo: ${linea.carga ?? 0} lb`;
  return linea.carga != null ? `Objetivo: ${fmtNum(linea.carga)} lb` : 'Peso: Auto';
}

// Snapshot estructurado de la rutina para iniciar el entreno (SIN notas privadas).
export function itemsDesdeRutina(r: Rutina): ItemSesion[] {
  return r.ejercicios.map(l => ({
    key: nuevoId('s'),
    ejercicioId: l.ejercicioId,
    descansoSeg: l.descansoSeg ?? r.descansoDefectoSeg,
    series: l.seriesDetalle.length
      ? l.seriesDetalle.map(s => ({ ...s }))
      : construirSeriesDetalle(l.series, l.repsMin, l.repsMax, l.carga),
  }));
}

// Convierte un entreno (sus series) en líneas editables de rutina, conservando qué series eran calentamiento.
export function lineasDesdeEntreno(
  series: { ejercicio_id: string; item_id?: string | null; orden: number; carga: number | null; reps: number; tipo?: string }[],
  infoPorId: (id: string) => InfoEjercicio | undefined,
  descansoDefecto = 90,
): LineaRutina[] {
  const ordenados = [...series].sort((a, b) => a.orden - b.orden);
  const grupos = new Map<string, typeof series>();
  const ordenClaves: string[] = [];
  for (const s of ordenados) {
    const clave = s.item_id ? `item:${s.item_id}` : `ej:${s.ejercicio_id}`;
    if (!grupos.has(clave)) { grupos.set(clave, []); ordenClaves.push(clave); }
    grupos.get(clave)!.push(s);
  }
  const lineas: LineaRutina[] = [];
  for (const clave of ordenClaves) {
    const filas = grupos.get(clave)!;
    const ejId = filas[0]!.ejercicio_id;
    const info = infoPorId(ejId);
    const tipoMedida: TipoMedida = info?.tipoMedida ?? (filas.every(f => f.carga == null) ? 'corporal_reps' : 'peso_reps');
    const efectivas = filas.filter(f => (f.tipo ?? 'normal') !== 'calentamiento');
    const repsProm = efectivas.length
      ? efectivas.reduce((a, s) => a + s.reps, 0) / efectivas.length
      : filas[0]!.reps;
    const rep = Math.max(1, Math.round(repsProm || filas[0]!.reps || 10));
    const cargaEfectiva = efectivas.find(f => f.carga != null)?.carga ?? filas.find(f => f.carga != null)?.carga ?? null;
    const cargaBase = tipoMedida === 'corporal_reps' ? null : cargaEfectiva;
    lineas.push({
      lineaId: nuevaLineaId(),
      ejercicioId: ejId,
      series: Math.max(1, efectivas.length || filas.length),
      repsMin: rep,
      repsMax: rep,
      carga: cargaBase,
      paso: null,
      descansoSeg: descansoDefecto,
      nota: '',
      seriesDetalle: filas.map(f => ({
        tipo: (['calentamiento', 'normal', 'fallo', 'descenso'].includes(f.tipo ?? '') ? f.tipo : 'normal') as TipoSerie,
        repsMin: Math.max(1, f.reps),
        repsMax: Math.max(1, f.reps),
        carga: tipoMedida === 'corporal_reps' ? null : (f.carga != null && f.carga > 0 ? f.carga : tipoMedida === 'corporal_asistido' || tipoMedida === 'corporal_lastrado' ? f.carga : null),
        descansoSeg: null,
      })),
    });
  }
  return lineas;
}

// Serializa hacia la RPC guardar_rutina (transaccional en Postgres).
export function serializarRutinaParaRpc(r: Rutina) {
  const dias = [...new Set(r.dias)].filter(d => d >= 0 && d <= 6).sort((a, b) => a - b);
  return {
    id: r.id || undefined,
    nombre: r.nombre.trim(),
    nota: r.nota.trim() || null,
    objetivo: r.objetivo,
    carpeta: r.carpeta?.trim() || null,
    equipo: r.equipo?.trim() || null,
    descanso_defecto_seg: r.descansoDefectoSeg,
    modo_progresion: r.modoProgresion,
    favorita: r.favorita,
    archivada: r.archivada,
    dia: dias.length ? dias[0] : null,
    dias,
    orden: r.orden,
    ejercicios: r.ejercicios.map((l, idx) => ({
      linea_id: l.lineaId,
      ejercicio_id: l.ejercicioId,
      orden_local: idx,
      series: Math.max(1, contarSeriesTrabajo(l.seriesDetalle) || l.series || 3),
      reps_min: l.repsMin,
      reps_max: l.repsMax,
      carga: l.carga,
      paso: l.paso,
      descanso_seg: l.descansoSeg,
      nota: l.nota.trim() || null,
      series_detalle: l.seriesDetalle.map(s => ({
        tipo: s.tipo,
        reps_min: s.repsMin,
        reps_max: s.repsMax,
        carga: s.carga,
        descanso_seg: s.descansoSeg,
      })),
    })),
  };
}

export function diaSemanaLocal(iso: string): number {
  return new Date(iso + 'T12:00:00').getDay();
}

export function rutinasSugeridasPara(rutinas: Rutina[], isoHoy: string): Rutina[] {
  const d = diaSemanaLocal(isoHoy);
  return rutinas
    .filter(r => !r.archivada && (r.dias.includes(d) || (!r.dias.length && r.dia === d)))
    .sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.orden - b.orden);
}

export function textoDias(r: Rutina): string {
  const ds = r.dias.length ? r.dias : r.dia != null ? [r.dia] : [];
  if (!ds.length) return 'Sin día fijo';
  const ordenados = [...new Set(ds)].sort((a, b) => a - b);
  return ordenados.map(d => DIAS_CORTOS[d] ?? DIAS_SEMANA[d]).join(' · ');
}

// Sugerencia concreta (lb y reps) para una fila de serie dentro de una tarjeta de sesión.
// hist debe ser del ejercicio en orden cronológico (puede incluir calentamientos; aquí se filtran).
export function sugerirSerie(
  indiceFila: number,
  obj: SerieObjetivo,
  tipoMedida: TipoMedida,
  modo: ModoProgresion,
  hist: Registro[],
  pasoDefecto: number,
): { carga: number | null; reps: number } {
  const histEfectivo = hist
    .map(r => ({ ...r, sets: seriesEfectivas(r.sets) }))
    .filter(r => r.sets.length > 0);
  const ultimo = histEfectivo[histEfectivo.length - 1];
  const conPesoValido = (sets: { carga: number | null; reps: number }[]) =>
    sets.filter(s => s.carga != null && (tipoMedida !== 'peso_reps' || s.carga > 0));

  // Carga de trabajo real más reciente (ignora tanteos de 0 lb en peso_reps).
  let refCarga: number | null = null;
  let refReps: number[] = [];
  for (let i = histEfectivo.length - 1; i >= 0; i--) {
    const trabajos = tipoMedida === 'corporal_reps'
      ? histEfectivo[i]!.sets
      : conPesoValido(histEfectivo[i]!.sets);
    if (trabajos.length) {
      if (tipoMedida === 'corporal_reps') {
        refReps = trabajos.map(s => s.reps);
        break;
      }
      // Busca la carga que más series repitió en esa última sesión útil.
      const conteo = new Map<number, number>();
      for (const s of trabajos) conteo.set(s.carga!, (conteo.get(s.carga!) ?? 0) + 1);
      const elegida = [...conteo.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? trabajos[0]!.carga!;
      refCarga = elegida;
      refReps = trabajos.filter(s => s.carga === elegida).map(s => s.reps);
      break;
    }
  }

  if (obj.tipo === 'calentamiento') {
    if (tipoMedida === 'corporal_reps') {
      return { carga: null, reps: Math.max(5, Math.min(obj.repsMax, obj.repsMin)) };
    }
    if (refCarga != null && refCarga > 0) {
      const paso = Math.max(1, pasoDefecto);
      const aprox = Math.max(paso, Math.round((refCarga * 0.5) / paso) * paso);
      return { carga: aprox, reps: Math.max(5, Math.min(12, obj.repsMin)) };
    }
    return { carga: obj.carga ?? 0, reps: obj.repsMin };
  }

  // Índice dentro de las series de trabajo (0, 1, 2...) para mapear contra la última sesión efectiva.
  const trabajoIndex = Math.max(0, indiceFila);
  if (tipoMedida === 'corporal_reps') {
    const repUlt = refReps[Math.min(trabajoIndex, Math.max(0, refReps.length - 1))] ?? ultimo?.sets?.[0]?.reps ?? obj.repsMin;
    return { carga: null, reps: modo === 'manual' ? obj.repsMin : Math.max(1, repUlt || obj.repsMin) };
  }

  // Carga de trabajo: respeta objetivo explícito de la rutina o 'manual'; en Auto usa la carga real de la última vez.
  let carga: number;
  if (modo === 'manual' || obj.carga != null) {
    carga = obj.carga ?? refCarga ?? 0;
  } else {
    carga = refCarga ?? 0;
  }
  const repsUlt = refReps[Math.min(trabajoIndex, Math.max(0, refReps.length - 1))];
  const reps = modo === 'manual' ? obj.repsMin : (repsUlt != null ? Math.max(1, repsUlt) : obj.repsMin);
  return { carga: Math.round(carga * 100) / 100, reps };
}

// Ordena series de la sesión por card (item_id) para que repetir un ejercicio no mezcle filas.
export function perteneceASesionItem(
  s: { ejercicio_id: string; item_id?: string | null },
  item: ItemSesion,
  todosLosItems: ItemSesion[],
): boolean {
  if (s.ejercicio_id !== item.ejercicioId) return false;
  if (s.item_id) return s.item_id === item.key;
  // Fallback de compatibilidad (series antiguas sin item_id): asignar a la primera tarjeta de ese ejercicio.
  return todosLosItems.find(i => i.ejercicioId === item.ejercicioId)?.key === item.key;
}

export function itemsValidosDesdeJson(raw: unknown): ItemSesion[] | null {
  if (!Array.isArray(raw)) return null;
  const out: ItemSesion[] = [];
  for (const el of raw) {
    if (!el || typeof el !== 'object') continue;
    const e = el as Record<string, unknown>;
    const ejId = typeof e.ejercicioId === 'string' ? e.ejercicioId : typeof e.ejercicio_id === 'string' ? e.ejercicio_id : null;
    if (!ejId) continue;
    const key = typeof e.key === 'string' && e.key ? e.key : nuevoId('s');
    const descanso = typeof e.descansoSeg === 'number' && e.descansoSeg >= 15 ? e.descansoSeg : 90;
    const crudas = Array.isArray(e.series) ? e.series : [];
    const series: SerieObjetivo[] = crudas
      .filter(s => s && typeof s === 'object')
      .slice(0, 30)
      .map(s => {
        const so = s as Record<string, unknown>;
        const tipo: TipoSerie = ['calentamiento', 'normal', 'fallo', 'descenso'].includes(so.tipo as string) ? (so.tipo as TipoSerie) : 'normal';
        const rmin = typeof so.repsMin === 'number' && so.repsMin > 0 ? Math.round(so.repsMin) : 8;
        const rmax = typeof so.repsMax === 'number' && so.repsMax >= rmin ? Math.round(so.repsMax) : rmin;
        const carga = typeof so.carga === 'number' && so.carga >= 0 ? so.carga : null;
        const desc = typeof so.descansoSeg === 'number' && so.descansoSeg >= 15 ? so.descansoSeg : null;
        return { tipo, repsMin: rmin, repsMax: rmax, carga, descansoSeg: desc };
      });
    out.push({ key, ejercicioId: ejId, descansoSeg: descanso, series: series.length ? series : construirSeriesDetalle(3, 8, 12, null) });
  }
  return out;
}

// ── Plantillas listas usando los ejercicios del catálogo sembrado (0010 + 0011) ──
export type PlantillaRutina = {
  clave: string;
  nombre: string;
  descripcion: string;
  etiqueta: string;
  descansoSeg: number;
  objetivo: ObjetivoRutina | null;
  items: { id: string; series: number; min: number; max: number; carga?: number | null }[];
};

export const PLANTILLAS: PlantillaRutina[] = [
  {
    clave: 'torso-completo',
    nombre: 'Torso: empuje y tracción',
    descripcion: 'Pecho, espalda, hombros y brazos en una sola sesión equilibrada.',
    etiqueta: 'Torso',
    descansoSeg: 90,
    objetivo: 'hipertrofia',
    items: [
      { id: 'press-banca', series: 3, min: 8, max: 12 },
      { id: 'remo-sentado-polea', series: 3, min: 8, max: 12 },
      { id: 'press-banca-mancuernas', series: 3, min: 8, max: 12 },
      { id: 'jalon-al-pecho', series: 3, min: 8, max: 12 },
      { id: 'elevacion-lateral-mancuernas', series: 3, min: 12, max: 15 },
      { id: 'extension-triceps-polea', series: 3, min: 10, max: 15 },
    ],
  },
  {
    clave: 'pierna-y-core',
    nombre: 'Pierna y abdomen',
    descripcion: 'Sentadilla, prensa, peso muerto y core con descanso moderado.',
    etiqueta: 'Pierna',
    descansoSeg: 120,
    objetivo: 'hipertrofia',
    items: [
      { id: 'sentadilla-unilateral-barra', series: 3, min: 6, max: 8 },
      { id: 'prensa-piernas', series: 3, min: 8, max: 12 },
      { id: 'peso-muerto-convencional', series: 3, min: 6, max: 8 },
      { id: 'extension-lumbar', series: 3, min: 10, max: 15 },
      { id: 'elevacion-gemelos', series: 3, min: 10, max: 15 },
      { id: 'crunch-abdominal', series: 3, min: 12, max: 20 },
    ],
  },
  {
    clave: 'pecho-hombro-y-banda',
    nombre: 'Pecho, hombro y banda',
    descripcion: 'Prioriza pecho y deltoide, incluyendo apertura posterior con tu banda.',
    etiqueta: 'Con banda',
    descansoSeg: 75,
    objetivo: 'hipertrofia',
    items: [
      { id: 'press-banca-mancuernas', series: 3, min: 8, max: 12 },
      { id: 'cruce-poleas', series: 3, min: 10, max: 15 },
      { id: 'apertura-posterior-banda', series: 4, min: 12, max: 20 },
      { id: 'press-arnold', series: 3, min: 8, max: 12 },
      { id: 'elevacion-frontal-barra', series: 3, min: 10, max: 15 },
      { id: 'flexion-triceps-cerrada', series: 3, min: 8, max: 15 },
    ],
  },
  {
    clave: 'espalda-brazos',
    nombre: 'Espalda y bíceps',
    descripcion: 'Jalones, remo y dominada supina combinados con curls de bíceps.',
    etiqueta: 'Espalda',
    descansoSeg: 90,
    objetivo: 'hipertrofia',
    items: [
      { id: 'jalon-al-pecho', series: 4, min: 8, max: 12 },
      { id: 'remo-sentado-polea', series: 3, min: 8, max: 12 },
      { id: 'dominada-supina', series: 3, min: 6, max: 10 },
      { id: 'curl-biceps-barra', series: 3, min: 8, max: 12 },
      { id: 'curl-martillo-cruzado', series: 3, min: 8, max: 12 },
    ],
  },
  {
    clave: 'full-body-basico',
    nombre: 'Full body completo',
    descripcion: 'Una vuelta por todo el cuerpo en 5 ejercicios. Ideal para pocos días a la semana.',
    etiqueta: 'Full body',
    descansoSeg: 90,
    objetivo: null,
    items: [
      { id: 'prensa-piernas', series: 3, min: 8, max: 12 },
      { id: 'press-banca', series: 3, min: 8, max: 12 },
      { id: 'jalon-al-pecho', series: 3, min: 8, max: 12 },
      { id: 'elevacion-lateral-mancuernas', series: 2, min: 12, max: 15 },
      { id: 'crunch-abdominal', series: 3, min: 12, max: 20 },
    ],
  },
];

export function rutinaDesdePlantilla(p: PlantillaRutina, infoDe: (id: string) => InfoEjercicio | undefined): Rutina {
  const r = rutinaVacia(p.nombre);
  r.carpeta = p.etiqueta;
  r.objetivo = p.objetivo;
  r.descansoDefectoSeg = p.descansoSeg;
  r.ejercicios = p.items.flatMap(it => {
    const info = infoDe(it.id);
    if (!info) return [];
    return [crearLinea(it.id, info, {
      series: it.series,
      repsMin: it.min,
      repsMax: it.max,
      carga: info.tipoMedida === 'corporal_reps' ? null : (it.carga !== undefined ? it.carga : null),
      seriesDetalle: construirSeriesDetalle(it.series, it.min, it.max, it.carga ?? null),
    })];
  });
  return r;
}
