import type { Registro } from '../../dominio/progresion';

export const MUSCULOS = [
  { id: 'pecho', nombre: 'Pecho', grupo: 'Torso' },
  { id: 'espalda', nombre: 'Espalda', grupo: 'Torso' },
  { id: 'hombros', nombre: 'Hombros', grupo: 'Torso' },
  { id: 'brazos', nombre: 'Brazos', grupo: 'Torso' },
  { id: 'abdomen', nombre: 'Abdomen', grupo: 'Torso' },
  { id: 'gluteos', nombre: 'Glúteos', grupo: 'Pierna' },
  { id: 'cuadriceps', nombre: 'Cuádriceps', grupo: 'Pierna' },
  { id: 'isquios', nombre: 'Isquiotibiales', grupo: 'Pierna' },
  { id: 'pantorrillas', nombre: 'Pantorrillas', grupo: 'Pierna' },
] as const;
export type MusculoId = (typeof MUSCULOS)[number]['id'];
export type ActividadMuscular = { series30: number; ultima: string | null };

// Clasificación local de respaldo: el catálogo actual no guarda grupos musculares.
// Los compuestos cuentan para sus grupos principales y secundarios.
export function gruposDeEjercicio(nombre: string): MusculoId[] {
  const n = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/sentadilla|prensa|extension.*cuadriceps|zancada|step.?up/.test(n)) return ['cuadriceps', 'gluteos'];
  if (/curl femoral|peso muerto rumano|rumano|good morning|nordic/.test(n)) return ['isquios', 'gluteos'];
  if (/pantorrilla|talon|gemelo|calf/.test(n)) return ['pantorrillas'];
  if (/glute|hip thrust|patada/.test(n)) return ['gluteos'];
  if (/press.*(banca|inclinado|declinado)|apertura|cruce|fly|fondos/.test(n)) return ['pecho', 'brazos'];
  if (/remo|jalon|dominada|pull.?up|face pull/.test(n)) return ['espalda', 'brazos'];
  if (/press.*(hombro|militar|overhead)|elevacion lateral|pajaros|deltoide/.test(n)) return ['hombros'];
  if (/curl|extension.*triceps|triceps|biceps|martillo/.test(n)) return ['brazos'];
  if (/abdominal|crunch|plancha|core/.test(n)) return ['abdomen'];
  if (/peso muerto/.test(n)) return ['espalda', 'isquios', 'gluteos'];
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
