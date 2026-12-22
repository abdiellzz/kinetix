import type { Registro } from '../../dominio/progresion';

// IDs iguales a los de los trazos del avatar en figura.ts.
export const MUSCULOS = [
  { id: 'pecho', nombre: 'Pecho', anatomia: 'Pectorales', grupo: 'Torso' },
  { id: 'hombros', nombre: 'Hombros', anatomia: 'Deltoides', grupo: 'Torso' },
  { id: 'biceps', nombre: 'Bíceps', anatomia: 'Bíceps braquial', grupo: 'Brazos' },
  { id: 'triceps', nombre: 'Tríceps', anatomia: 'Tríceps braquial', grupo: 'Brazos' },
  { id: 'antebrazos', nombre: 'Antebrazos', anatomia: 'Flexores y extensores', grupo: 'Brazos' },
  { id: 'abdominales', nombre: 'Abdominales', anatomia: 'Recto abdominal', grupo: 'Torso' },
  { id: 'oblicuos', nombre: 'Oblicuos', anatomia: 'Oblicuos', grupo: 'Torso' },
  { id: 'cuadriceps', nombre: 'Cuádriceps', anatomia: 'Cuádriceps femoral', grupo: 'Piernas' },
  { id: 'aductores', nombre: 'Aductores', anatomia: 'Aductores de cadera', grupo: 'Piernas' },
  { id: 'gemelos', nombre: 'Gemelos', anatomia: 'Gastrocnemio y sóleo', grupo: 'Piernas' },
  { id: 'trapecios', nombre: 'Trapecios', anatomia: 'Trapecio', grupo: 'Espalda' },
  { id: 'dorsales', nombre: 'Dorsales', anatomia: 'Dorsal ancho', grupo: 'Espalda' },
  { id: 'lumbares', nombre: 'Lumbares', anatomia: 'Erectores espinales', grupo: 'Espalda' },
  { id: 'gluteos', nombre: 'Glúteos', anatomia: 'Glúteo mayor', grupo: 'Piernas' },
  { id: 'isquiotibiales', nombre: 'Isquiotibiales', anatomia: 'Isquiotibiales', grupo: 'Piernas' },
  { id: 'tibiales', nombre: 'Tibiales', anatomia: 'Tibial anterior', grupo: 'Piernas' },
] as const;
export type MusculoId = (typeof MUSCULOS)[number]['id'];

export type AsociacionMuscular = {
  principales: readonly MusculoId[];
  secundarios: readonly MusculoId[];
};
const asociacion = (principales: MusculoId[], secundarios: MusculoId[] = []): AsociacionMuscular => ({ principales, secundarios });

// Clasificación explícita de los ejercicios del catálogo; los grupos secundarios cuentan
// como media serie para que el rango refleje el trabajo indirecto sin equipararlo al principal.
export const MUSCULOS_POR_EJERCICIO: Record<string, AsociacionMuscular> = {
  'press-banca': asociacion(['pecho'], ['hombros', 'triceps']),
  'sentadilla-unilateral-barra': asociacion(['cuadriceps', 'gluteos'], ['aductores', 'abdominales']),
  'peso-muerto-convencional': asociacion(['isquiotibiales', 'gluteos'], ['lumbares', 'trapecios', 'antebrazos']),
  'remo-sentado-polea': asociacion(['dorsales'], ['biceps', 'trapecios']),
  'jalon-al-pecho': asociacion(['dorsales'], ['biceps', 'trapecios']),
  'dominada-supina': asociacion(['dorsales'], ['biceps', 'antebrazos']),
  'elevacion-lateral-mancuernas': asociacion(['hombros'], ['trapecios']),
  'elevacion-gemelos': asociacion(['gemelos']),
  'flexion-triceps-cerrada': asociacion(['triceps'], ['pecho', 'hombros']),
  'press-banca-mancuernas': asociacion(['pecho'], ['hombros', 'triceps']),
  'press-arnold': asociacion(['hombros'], ['triceps']),
  'cruce-poleas': asociacion(['pecho'], ['hombros']),
  'curl-biceps-barra': asociacion(['biceps'], ['antebrazos']),
  'curl-martillo-cruzado': asociacion(['biceps'], ['antebrazos']),
  'elevacion-frontal-barra': asociacion(['hombros']),
  'apertura-posterior-banda': asociacion(['hombros'], ['trapecios', 'dorsales']),
  'crunch-abdominal': asociacion(['abdominales'], ['oblicuos']),
  'extension-lumbar': asociacion(['lumbares'], ['gluteos', 'isquiotibiales']),
  'prensa-piernas': asociacion(['cuadriceps', 'gluteos'], ['aductores']),
  zancadas: asociacion(['cuadriceps', 'gluteos'], ['aductores', 'isquiotibiales']),
  'extension-triceps-polea': asociacion(['triceps']),
  'extension-triceps-declinado': asociacion(['triceps']),
  'crunch-invertido': asociacion(['abdominales'], ['oblicuos']),
};

const normalizar = (texto: string) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

// Los ejercicios creados por el usuario se clasifican por su nombre; si no hay una
// coincidencia fiable, no se inventa carga muscular y sus zonas permanecen sin entrenar.
export function asociacionPorNombre(nombre: string): AsociacionMuscular {
  const n = normalizar(nombre);
  if (/peso muerto rumano|curl femoral|extension de isquios|nordic|good morning/.test(n)) return asociacion(['isquiotibiales'], ['gluteos', 'lumbares']);
  if (/peso muerto|deadlift/.test(n)) return asociacion(['isquiotibiales', 'gluteos'], ['lumbares', 'trapecios', 'antebrazos']);
  if (/sentadilla|prensa|zancada|lunge|step.?up/.test(n)) return asociacion(['cuadriceps', 'gluteos'], ['aductores', 'isquiotibiales', 'abdominales']);
  if (/tibial|tibialis/.test(n)) return asociacion(['tibiales']);
  if (/gemelo|pantorrilla|calf|elevacion de talones/.test(n)) return asociacion(['gemelos']);
  if (/aductor/.test(n)) return asociacion(['aductores']);
  if (/abductor|hip thrust|puente de gluteo|patada de gluteo/.test(n)) return asociacion(['gluteos'], ['isquiotibiales']);
  if (/crunch|abdominal|plancha|core/.test(n)) return asociacion(['abdominales'], ['oblicuos']);
  if (/oblicuo|wood.?chop|pallof/.test(n)) return asociacion(['oblicuos'], ['abdominales']);
  if (/curl|biceps|martillo|predicador/.test(n)) return asociacion(['biceps'], ['antebrazos']);
  if (/extension de triceps|triceps|push.?down|rompe.?craneos|skull.?crusher/.test(n)) return asociacion(['triceps']);
  if (/press arnold|press militar|press de hombro|shoulder press/.test(n)) return asociacion(['hombros'], ['triceps', 'trapecios']);
  if (/elevacion lateral|elevacion frontal|apertura posterior|pajaro|rear delt|face.?pull|deltoide/.test(n)) return asociacion(['hombros'], ['trapecios']);
  if (/press de banca|press banca|press inclinado|press declinado|apertura|cruce de poleas|fly|fondos/.test(n)) return asociacion(['pecho'], ['hombros', 'triceps']);
  if (/remo|jalon|dominada|pull.?up|face.?pull/.test(n)) return asociacion(['dorsales'], ['biceps', 'trapecios', 'antebrazos']);
  if (/encogimiento|shrug|trapecio/.test(n)) return asociacion(['trapecios'], ['dorsales']);
  if (/extension lumbar|hiperextension|back extension/.test(n)) return asociacion(['lumbares'], ['gluteos', 'isquiotibiales']);
  if (/antebrazo|wrist|farmer.?walk/.test(n)) return asociacion(['antebrazos']);
  return asociacion([]);
}

export function asociacionDeEjercicio(id: string, nombre: string, extra?: Record<string, AsociacionMuscular>): AsociacionMuscular {
  return extra?.[id] ?? MUSCULOS_POR_EJERCICIO[id] ?? asociacionPorNombre(nombre);
}

// Compatibilidad para llamadas que solo necesitan la lista de zonas implicadas.
export function gruposDeEjercicio(nombre: string): MusculoId[] {
  const grupos = asociacionPorNombre(nombre);
  return [...grupos.principales, ...grupos.secundarios];
}

export type ActividadMuscular = {
  series30: number;
  seriesSecundarias30: number;
  puntaje30: number;
  ultima: string | null;
};

export function actividadPorMusculo(
  historial: Record<string, Registro[]>,
  nombres: Record<string, string>,
  hoy = new Date(),
  extra?: Record<string, AsociacionMuscular>,
): Record<MusculoId, ActividadMuscular> {
  const salida = Object.fromEntries(MUSCULOS.map(m => [m.id, { series30: 0, seriesSecundarias30: 0, puntaje30: 0, ultima: null }])) as Record<MusculoId, ActividadMuscular>;
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const limite = new Date(hoy);
  limite.setDate(limite.getDate() - 30);
  const desdeIso = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, '0')}-${String(limite.getDate()).padStart(2, '0')}`;

  for (const [id, registros] of Object.entries(historial)) {
    const grupos = asociacionDeEjercicio(id, nombres[id] ?? id, extra);
    for (const registro of registros) {
      if (!registro.sets.length) continue;
      for (const grupo of [...grupos.principales, ...grupos.secundarios]) {
        const item = salida[grupo];
        if (!item.ultima || registro.fecha > item.ultima) item.ultima = registro.fecha;
        if (registro.fecha < desdeIso || registro.fecha > hoyIso) continue;
        const series = registro.sets.length;
        if (grupos.principales.includes(grupo)) {
          item.series30 += series;
          item.puntaje30 += series;
        } else {
          item.seriesSecundarias30 += series;
          item.puntaje30 += series * 0.5;
        }
      }
    }
  }
  return salida;
}

// Los umbrales son los rangos de volumen ya usados por el perfil.
export function rangoMuscular(series30: number): { nivel: number; nombre: string; detalle: string } {
  if (series30 === 0) return { nivel: 0, nombre: 'Sin datos', detalle: 'Aún sin series registradas' };
  if (series30 < 8) return { nivel: 1, nombre: 'Base', detalle: '1–7 series equivalentes · últimos 30 días' };
  if (series30 < 16) return { nivel: 2, nombre: 'Constante', detalle: '8–15 series equivalentes · últimos 30 días' };
  if (series30 < 28) return { nivel: 3, nombre: 'Fuerte', detalle: '16–27 series equivalentes · últimos 30 días' };
  return { nivel: 4, nombre: 'Énfasis', detalle: '28+ series equivalentes · últimos 30 días' };
}

const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type ActividadEjercicio = { series30: number; ultima: string | null };

// Series de cada ejercicio en la misma ventana de 30 días que usa el mapa.
export function actividadPorEjercicio(historial: Record<string, Registro[]>, hoy = new Date()): Record<string, ActividadEjercicio> {
  const hoyIso = aIso(hoy);
  const limite = new Date(hoy);
  limite.setDate(limite.getDate() - 30);
  const desdeIso = aIso(limite);
  const salida: Record<string, ActividadEjercicio> = {};
  for (const [id, registros] of Object.entries(historial)) {
    const item: ActividadEjercicio = { series30: 0, ultima: null };
    for (const registro of registros) {
      if (!registro.sets.length) continue;
      if (!item.ultima || registro.fecha > item.ultima) item.ultima = registro.fecha;
      if (registro.fecha >= desdeIso && registro.fecha <= hoyIso) item.series30 += registro.sets.length;
    }
    salida[id] = item;
  }
  return salida;
}

// Ejercicios que trabajan un grupo: directos (principal) e indirectos (secundario, cuentan media serie).
export function ejerciciosDeMusculo(musculo: MusculoId, nombres: Record<string, string>, extra?: Record<string, AsociacionMuscular>): { directos: string[]; indirectos: string[] } {
  const directos: string[] = [];
  const indirectos: string[] = [];
  for (const [id, nombre] of Object.entries(nombres)) {
    const grupos = asociacionDeEjercicio(id, nombre, extra);
    if (grupos.principales.includes(musculo)) directos.push(id);
    else if (grupos.secundarios.includes(musculo)) indirectos.push(id);
  }
  return { directos, indirectos };
}

// "hoy", "ayer" o "hace N días" entre una fecha ISO y hoy.
export function haceCuanto(fecha: string, hoy = new Date()): string {
  const dias = Math.round((new Date(`${aIso(hoy)}T12:00:00`).getTime() - new Date(`${fecha}T12:00:00`).getTime()) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}
