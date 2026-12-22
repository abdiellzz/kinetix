// Doble progresión: portado de bitacora.js. Funciones puras, sin dependencias.
// El plan es la prescripción; esto solo propone. Nunca escribe en el plan.

export type TipoSerie = 'calentamiento' | 'normal' | 'fallo' | 'descenso';
export type TipoMedida = 'peso_reps' | 'corporal_reps' | 'corporal_lastrado' | 'corporal_asistido';

export type Serie = { carga: number | null; reps: number; tipo?: TipoSerie };

export type Ejercicio = {
  nombre: string;
  series: number;
  reps: [number, number];
  carga: number | null; // null = peso corporal; 0 en peso_reps = sin carga fijada (Auto)
  paso?: number;
  nota?: string;
  tipoMedida?: TipoMedida; // metadato informativo; evaluar clásico no cambia su lógica
};

export type RefEjercicio = string | { id: string; series: number };

export type SesionPlan = {
  nombre: string;
  dia: string; // "Lunes", "Sábado"…
  ejercicios: RefEjercicio[];
};

export type Plan = {
  inicio: string; // ISO, primer día del bloque comparable
  ciclo: string[];
  toleranciaBajoPiso: number;
  sesiones: Record<string, SesionPlan>;
  ejercicios: Record<string, Ejercicio>;
};

// Lo que se hizo de un ejercicio en un entreno.
export type Registro = {
  fecha: string;
  sesion: string | null;
  sets: Serie[];
  nota?: string | null;
};

export type Estado = 'nuevo' | 'sube' | 'baja' | 'progreso';

export type Evaluacion = {
  estado: Estado;
  detalle: string;
  propuesta?: number;
  aplicada?: boolean; // el plan ya se movió en la dirección propuesta
};

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
export const objetivo = (n: number, r: number) => Array(n).fill(r).join(' · ');

const ref = (e: RefEjercicio) => (typeof e === 'string' ? { id: e, series: undefined } : e);

// Un ejercicio puede llevar otro número de series según la sesión (press inclinado: 4 en A, 3 en B).
export function ejercicioEn(plan: Plan, sesionId: string | null, ejId: string): Ejercicio {
  const base = plan.ejercicios[ejId];
  if (!base) throw new Error(`Ejercicio desconocido: ${ejId}`);
  const r = sesionId ? plan.sesiones[sesionId]?.ejercicios.map(ref).find(x => x.id === ejId) : undefined;
  return r?.series ? { ...base, series: r.series } : base;
}

// La carga de trabajo es la que más series acumula, no la más alta: una serie suelta
// de tanteo (arriba o abajo) no decide por toda la sesión. Empate → la mayor.
export function cargaDeTrabajo(sets: Serie[]): number | null {
  const conteo = new Map<number, number>();
  for (const s of sets) if (s.carga != null) conteo.set(s.carga, (conteo.get(s.carga) ?? 0) + 1);
  if (!conteo.size) return null;
  const top = [...conteo.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  return top ? top[0] : null;
}

// Quita las series de calentamiento: nunca cuentan para progresión, rangos ni gráficas.
export function seriesEfectivas(sets: Serie[]): Serie[] {
  return sets.filter(s => (s.tipo ?? 'normal') !== 'calentamiento');
}

export const ETIQUETA_TIPO_MEDIDA: Record<TipoMedida, string> = {
  peso_reps: 'Peso y repeticiones (lb)',
  corporal_reps: 'Peso corporal (solo reps)',
  corporal_lastrado: 'Peso corporal + lastre (lb extra)',
  corporal_asistido: 'Con ayuda de banda (lb de ayuda)',
};

export const ETIQUETA_TIPO_SERIE: Record<TipoSerie, string> = {
  calentamiento: 'Calentamiento',
  normal: 'Normal',
  fallo: 'Al fallo',
  descenso: 'Descenso',
};

export type MetaObjetivo = {
  tipoMedida: TipoMedida;
  series: number;
  repsMin: number;
  repsMax: number;
  carga: number | null; // punto de partida en lb; null o 0 en peso_reps = sin peso fijado (Auto)
  paso: number;
};

// Evaluación por tipo de ejercicio (solo series efectivas). En corporal_asistido subir es QUITAR ayuda.
export function evaluarMeta(meta: MetaObjetivo, hist: Registro[], tolerancia = 2): Evaluacion {
  const limpio = hist
    .map(r => ({ ...r, sets: seriesEfectivas(r.sets) }))
    .filter(r => r.sets.length > 0);
  const u = limpio[limpio.length - 1];
  const { series, repsMin: rmin, repsMax: rmax, paso, tipoMedida } = meta;
  const pluralSeries = `${series} ${series === 1 ? 'serie' : 'series'}`;
  if (!u) return { estado: 'nuevo', detalle: `Meta inicial: ${rmin}–${rmax} reps en ${pluralSeries}.` };

  if (tipoMedida === 'corporal_reps') {
    const reps = u.sets.map(s => s.reps);
    if (reps.length >= series && reps.every(r => r >= rmax)) {
      return { estado: 'sube', detalle: `Hiciste ${rmax} reps en todas. Intenta ${rmax + 1}–${rmax + 2} reps con buena forma o añade lastre.` };
    }
    return { estado: 'progreso', detalle: `Última vez: ${reps.join(', ')} reps. Busca acercarte a ${rmax} en las ${pluralSeries}.` };
  }

  const conCarga = u.sets.filter(s => s.carga != null);
  const usada = cargaDeTrabajo(conCarga);
  const tol = Math.max(tolerancia, Math.ceil((rmax - rmin) / 2));

  if (tipoMedida === 'corporal_asistido') {
    if (usada == null) return { estado: 'nuevo', detalle: 'Anota la ayuda de la banda en lb para medir cuánto baja con el tiempo.' };
    const reps = u.sets.filter(s => (s.carga ?? 0) === usada).map(s => s.reps);
    if (reps.length >= series && reps.every(r => r >= rmax)) {
      const propuesta = Math.max(0, usada - paso);
      if (propuesta < usada) {
        return { estado: 'sube', propuesta, detalle: `Dominaste ${rmax} reps en todas: reduce la ayuda de ${usada} a ${propuesta} lb.` };
      }
      return { estado: 'sube', detalle: 'Ya haces las repeticiones sin ayuda. Prueba un rango más exigente.' };
    }
    if (reps.length && Math.min(...reps) < rmin - tol) {
      const propuesta = usada + paso;
      return { estado: 'baja', propuesta, detalle: `Te faltó fuerza para ${rmin} reps. Usa algo más de ayuda (${propuesta} lb).` };
    }
    return { estado: 'progreso', propuesta: usada, detalle: `Mantén ${usada} lb de ayuda y busca ${rmax} reps en cada serie.` };
  }

  // peso_reps y corporal_lastrado (en peso_reps un 0 registrado equivale a sin peso anotado)
  const usadaValida = tipoMedida === 'peso_reps' && usada === 0 ? null : usada;
  if (usadaValida == null) {
    const inicial = meta.carga != null && meta.carga > 0 ? meta.carga : null;
    return {
      estado: 'nuevo',
      detalle: inicial != null
        ? `Empieza con ${inicial} lb en el rango de ${rmin}–${rmax} reps.`
        : tipoMedida === 'corporal_lastrado'
          ? `Empieza con tu peso corporal en ${rmin}–${rmax} reps y suma lastre al dominarlas.`
          : `Prueba una carga cómoda y anótala para llevar tu progresión (${rmin}–${rmax} reps).`,
    };
  }
  const reps = u.sets.filter(s => (s.carga ?? 0) === usadaValida).map(s => s.reps);
  if (reps.length && reps.length >= series && reps.every(r => r >= rmax)) {
    const propuesta = usadaValida + paso;
    const textoCarga = tipoMedida === 'corporal_lastrado' ? `Sube el lastre a ${propuesta} lb` : `Sube a ${propuesta} lb`;
    return { estado: 'sube', propuesta, detalle: `Hiciste ${rmax} reps en todas con ${usadaValida} lb. ${textoCarga} la próxima vez.` };
  }
  if (reps.length && Math.min(...reps) < rmin - tol) {
    const propuesta = Math.max(tipoMedida === 'corporal_lastrado' ? 0 : paso, Math.round((usadaValida - paso) * 100) / 100);
    return { estado: 'baja', propuesta, detalle: `Bajaste demasiado de ${rmin} reps (${reps.join(', ')}). Baja a ${propuesta} lb y recupera el rango.` };
  }
  return { estado: 'progreso', propuesta: usadaValida, detalle: `Sigue con ${usadaValida} lb y busca ${rmax} reps en todas (última vez: ${reps.join(', ')}).` };
}

// hist: registros de ese ejercicio en orden cronológico.
export function evaluar(plan: Plan, ejId: string, hist: Registro[], sesionActual: string | null): Evaluacion {
  const ejBase = ejercicioEn(plan, sesionActual, ejId);
  if (!hist.length) return { estado: 'nuevo', detalle: ejBase.carga == null ? 'serie de tanteo' : `sin dato a ${ejBase.carga} lb` };

  const u = hist[hist.length - 1];
  if (!u) return { estado: 'nuevo', detalle: ejBase.carga == null ? 'serie de tanteo' : `sin dato a ${ejBase.carga} lb` };
  // las series esperadas son las de la sesión donde se hizo el último registro
  const ej = ejercicioEn(plan, u.sesion, ejId);
  const [rmin, rmax] = ej.reps;
  // tolerancia bajo el piso: la del plan, o media anchura del rango si es mayor (15–20 → 3; 8–10 → 2)
  const tol = Math.max(plan.toleranciaBajoPiso, Math.ceil((rmax - rmin) / 2));

  if (ej.carga == null) {
    const conCarga = u.sets.filter(s => s.carga != null);
    if (conCarga.length) return { estado: 'nuevo', detalle: `hizo ${Math.max(...conCarga.map(s => s.carga!))} lb — fija la carga en el plan` };
    const reps = u.sets.map(s => s.reps);
    if (!reps.length) return { estado: 'nuevo', detalle: 'sin series registradas' };
    if (reps.every(r => r >= rmax) && reps.length >= ej.series) return { estado: 'sube', detalle: `todas en ${rmax} — añade lastre o sube el rango` };
    return { estado: 'progreso', detalle: `busca ${objetivo(ej.series, rmax)}` };
  }

  const usada = cargaDeTrabajo(u.sets);
  if (usada == null) return { estado: 'nuevo', detalle: `sin dato a ${ej.carga} lb` };
  const reps = u.sets.filter(s => s.carga === usada).map(s => s.reps);
  if (!reps.length) return { estado: 'nuevo', detalle: `sin dato a ${ej.carga} lb` };
  const faltan = ej.series - reps.length;
  const paso = ej.paso ?? 5;
  const pref = usada !== ej.carga ? `hizo ${usada} (plan ${ej.carga}) · ` : '';

  if (Math.min(...reps) < rmin - tol) {
    const aplicada = ej.carga < usada;
    // si el plan ya bajó, lo que manda es el plan, no otro escalón más abajo
    const propuesta = aplicada ? ej.carga : usada - paso;
    return { estado: 'baja', propuesta, aplicada, detalle: `${pref}serie bajo ${rmin} → ${propuesta} lb` };
  }
  if (reps.every(r => r >= rmax) && faltan <= 0) {
    const aplicada = ej.carga > usada;
    const propuesta = aplicada ? ej.carga : usada + paso;
    return { estado: 'sube', propuesta, aplicada, detalle: `${pref}todas en ${rmax} → ${propuesta} lb` };
  }
  if (reps.every(r => r >= rmax)) return { estado: 'progreso', detalle: `${pref}en el techo pero faltó ${faltan} serie${faltan > 1 ? 's' : ''}` };
  if (Math.min(...reps) < rmin) return { estado: 'progreso', detalle: `${pref}bajo el piso, dentro de tolerancia · llena ${objetivo(ej.series, rmin)}` };
  return { estado: 'progreso', detalle: `${pref}busca ${objetivo(ej.series, rmax)}` };
}

// La carga con la que se entra hoy: la propuesta de la regla si aún no está en el plan, si no la del plan.
export function cargaDeHoy(plan: Plan, ejId: string, ev: Evaluacion): number | null {
  return ev.propuesta != null && !ev.aplicada ? ev.propuesta : plan.ejercicios[ejId]?.carga ?? null;
}

// Se entrena por día de la semana, no por ciclo: si se pierde el lunes, el martes sigue siendo Pierna A.
// hoy: fecha local en ISO. Si hoy ya se registró un entreno, busca desde mañana.
export function sesionDelDia(plan: Plan, hoy: string, hechaHoy: boolean): { id: string; fecha: string } | null {
  const porDia: Record<string, string> = {};
  for (const [id, s] of Object.entries(plan.sesiones)) porDia[norm(s.dia)] = id;
  const base = new Date(hoy + 'T12:00:00');
  for (let k = hechaHoy ? 1 : 0; k < 8; k++) {
    const d = new Date(base);
    d.setDate(base.getDate() + k);
    const dia = DIAS[d.getDay()];
    const id = dia ? porDia[dia] : undefined;
    if (id) return { id, fecha: isoLocal(d) };
  }
  return null;
}

export function isoLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
