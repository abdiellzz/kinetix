// Sistema de rangos «Despertar»: los mismos cinco peldaños para cada músculo y para el rango general.
// Criterio provisional, aislado aquí para poder cambiarlo:
// - Cada músculo tiene su rango según su nivel (0–4) de los últimos 30 días (rangoMuscular en musculos.ts).
// - El rango general combina los 16: cada músculo suma su nivel y el total se compara con `desde`.
import type { MusculoId } from './musculos';

export const RANGOS = [
  { nombre: 'Latente', metal: 'Hierro', color: '#70757D', lema: 'El poder está, aún dormido', desde: 0 },
  { nombre: 'Despertado', metal: 'Acero', color: '#4C6E96', lema: 'La primera chispa', desde: 8 },
  { nombre: 'Cazador', metal: 'Granate', color: '#8E3038', lema: 'Sale a buscar sus marcas', desde: 24 },
  { nombre: 'Monarca', metal: 'Amatista', color: '#604894', lema: 'Domina su reino', desde: 40 },
  { nombre: 'Absoluto', metal: 'Oro viejo', color: '#B48E3C', lema: 'Sin límite conocido', desde: 56 },
] as const;
export type Rango = (typeof RANGOS)[number];

// 16 grupos × nivel 4.
export const PUNTOS_MAXIMOS = 64;

export const puntosDeFuerza = (niveles: Record<MusculoId, number>): number =>
  Object.values(niveles).reduce((suma, nivel) => suma + nivel, 0);

export type EstadoDeRango = {
  indice: number;
  rango: Rango;
  siguiente: Rango | null;
  avance: number; // 0–100 hacia el siguiente rango
  faltan: number; // puntos que faltan para subir
};

export function rangoDespertar(puntos: number): EstadoDeRango {
  const rango = [...RANGOS].reverse().find(r => puntos >= r.desde) ?? RANGOS[0];
  const indice = RANGOS.indexOf(rango);
  const siguiente = RANGOS[indice + 1] ?? null;
  if (!siguiente) return { indice, rango, siguiente, avance: 100, faltan: 0 };
  const avance = Math.round(((puntos - rango.desde) / (siguiente.desde - rango.desde)) * 100);
  return { indice, rango, siguiente, avance, faltan: siguiente.desde - puntos };
}

// Rango de un músculo: su nivel 0–4 es directamente el peldaño.
export function rangoDeNivel(nivel: number): { indice: number; rango: Rango } {
  const indice = Math.max(0, Math.min(RANGOS.length - 1, Math.round(nivel)));
  return { indice, rango: RANGOS[indice] ?? RANGOS[0] };
}

// Emblemas en public/rangos: cada rango suma una pieza a la silueta.
export const emblemaDeRango = (indice: number) => `/rangos/rango-${indice + 1}.svg`;
