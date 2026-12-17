import type { Registro } from '../../dominio/progresion';

export const MUSCULOS = [
  { id: 'hombros', nombre: 'Hombros', anatomia: 'Deltoides', grupo: 'Torso' },
  { id: 'pecho', nombre: 'Pecho', anatomia: 'Pectoral mayor', grupo: 'Torso' },
  { id: 'biceps', nombre: 'Bíceps', anatomia: 'Bíceps braquial', grupo: 'Brazos' },
  { id: 'abdomen', nombre: 'Abdomen', anatomia: 'Recto abdominal y oblicuos', grupo: 'Torso' },
  { id: 'antebrazos', nombre: 'Antebrazo', anatomia: 'Flexores y extensores', grupo: 'Brazos' },
  { id: 'cuadriceps', nombre: 'Cuádriceps', anatomia: 'Cuádriceps femoral', grupo: 'Pierna' },
  { id: 'trapecio', nombre: 'Trapecio', anatomia: 'Trapecio', grupo: 'Espalda' },
  { id: 'espalda', nombre: 'Dorsal', anatomia: 'Dorsal ancho y redondo mayor', grupo: 'Espalda' },
  { id: 'triceps', nombre: 'Tríceps', anatomia: 'Tríceps braquial', grupo: 'Brazos' },
  { id: 'gluteos', nombre: 'Glúteo', anatomia: 'Glúteo mayor', grupo: 'Pierna' },
  { id: 'isquios', nombre: 'Femoral', anatomia: 'Isquiotibiales', grupo: 'Pierna' },
  { id: 'pantorrillas', nombre: 'Gemelos', anatomia: 'Gastrocnemio', grupo: 'Pierna' },
] as const;
export type MusculoId = (typeof MUSCULOS)[number]['id'];
export type ActividadMuscular = { series30: number; ultima: string | null };

// El catálogo actual no guarda músculos: clasificación local por nombre; sirve también
// como fallback hasta que cada ejercicio permita elegir sus grupos musculares.
export function gruposDeEjercicio(nombre: string): MusculoId[] {
  const n = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/sentadilla|prensa|extension.*cuadriceps|zancada|step.?up/.test(n)) return ['cuadriceps', 'gluteos'];
  if (/curl femoral|peso muerto rumano|rumano|good morning|nordic/.test(n)) return ['isquios', 'gluteos'];
  if (/pantorrilla|talon|gemelo|calf/.test(n)) return ['pantorrillas'];
  if (/glute|hip thrust|patada/.test(n)) return ['gluteos'];
  if (/press.*(banca|inclinado|declinado)|apertura|cruce|fly|fondos/.test(n)) return ['pecho', 'triceps'];
  if (/press.*(hombro|militar|overhead)|elevacion lateral|pajaros|deltoide/.test(n)) return ['hombros', 'triceps'];
  if (/remo|jalon|dominada|pull.?up/.test(n)) return ['espalda', 'biceps'];
  if (/face.?pull|encogimiento|shrug|trapecio/.test(n)) return ['trapecio', 'espalda'];
  if (/curl.*(muneca|wrist)|antebrazo|farmer.?walk/.test(n)) return ['antebrazos'];
  if (/curl|biceps|martillo|predicador/.test(n)) return ['biceps'];
  if (/extension.*triceps|triceps|push.?down|rompe.?craneos/.test(n)) return ['triceps'];
  if (/abdominal|crunch|plancha|core/.test(n)) return ['abdomen'];
  if (/peso muerto/.test(n)) return ['espalda', 'trapecio', 'isquios', 'gluteos'];
  return [];
}

export function actividadPorMusculo(historial: Record<string, Registro[]>, nombres: Record<string, string>, hoy = new Date()): Record<MusculoId, ActividadMuscular> {
  const salida = Object.fromEntries(MUSCULOS.map(m => [m.id, { series30: 0, ultima: null }])) as Record<MusculoId, ActividadMuscular>;
  const limite = new Date(hoy);
  limite.setDate(limite.getDate() - 30);
  for (const [id, registros] of Object.entries(historial)) {
    const grupos = gruposDeEjercicio(nombres[id] ?? id);
    for (const r of registros) {
      for (const grupo of grupos) {
        const item = salida[grupo];
        if (!item.ultima || r.fecha > item.ultima) item.ultima = r.fecha;
        if (new Date(`${r.fecha}T12:00:00`) >= limite) item.series30 += r.sets.length;
      }
    }
  }
  return salida;
}

export function rangoMuscular(series30: number): { nivel: number; nombre: string; detalle: string } {
  if (series30 === 0) return { nivel: 0, nombre: 'Sin datos', detalle: 'Aún sin series registradas' };
  if (series30 < 8) return { nivel: 1, nombre: 'Base', detalle: '1–7 series · últimos 30 días' };
  if (series30 < 16) return { nivel: 2, nombre: 'Constante', detalle: '8–15 series · últimos 30 días' };
  if (series30 < 28) return { nivel: 3, nombre: 'Fuerte', detalle: '16–27 series · últimos 30 días' };
  return { nivel: 4, nombre: 'Énfasis', detalle: '28+ series · últimos 30 días' };
}

export function colorPorRecencia(ultima: string | null, hoy = new Date()): string {
  if (!ultima) return 'sin-datos';
  const dias = Math.floor((hoy.getTime() - new Date(`${ultima}T12:00:00`).getTime()) / 86_400_000);
  if (dias <= 7) return 'reciente';
  if (dias <= 30) return 'activo';
  return 'antiguo';
}
