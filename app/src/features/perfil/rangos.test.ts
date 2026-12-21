import { describe, expect, it } from 'vitest';
import { MUSCULOS, type MusculoId } from './musculos';
import { emblemaDeRango, puntosDeFuerza, PUNTOS_MAXIMOS, rangoDeNivel, rangoDespertar, RANGOS } from './rangos';

const niveles = (valor: number, cambios: Partial<Record<MusculoId, number>> = {}) =>
  ({ ...Object.fromEntries(MUSCULOS.map(m => [m.id, valor])), ...cambios }) as Record<MusculoId, number>;

describe('rangos «Despertar»', () => {
  it('tiene cinco peldaños con umbrales crecientes desde cero', () => {
    expect(RANGOS.map(r => r.nombre)).toEqual(['Latente', 'Despertado', 'Cazador', 'Monarca', 'Absoluto']);
    expect(RANGOS[0].desde).toBe(0);
    for (let i = 1; i < RANGOS.length; i++) expect(RANGOS[i]!.desde).toBeGreaterThan(RANGOS[i - 1]!.desde);
    expect(RANGOS[RANGOS.length - 1]!.desde).toBeLessThanOrEqual(PUNTOS_MAXIMOS);
  });

  it('da a cada músculo su propio rango según su nivel', () => {
    expect(rangoDeNivel(0).rango.nombre).toBe('Latente');
    expect(rangoDeNivel(2).rango.nombre).toBe('Cazador');
    expect(rangoDeNivel(4)).toEqual({ indice: 4, rango: RANGOS[4] });
    expect(rangoDeNivel(9).indice).toBe(4);
    expect(rangoDeNivel(-1).indice).toBe(0);
  });

  it('combina los dieciséis músculos en los puntos del rango general', () => {
    expect(puntosDeFuerza(niveles(0))).toBe(0);
    expect(puntosDeFuerza(niveles(0, { pecho: 3, hombros: 1 }))).toBe(4);
    expect(puntosDeFuerza(niveles(4))).toBe(PUNTOS_MAXIMOS);
  });

  it('ubica el rango general y cuánto falta para el siguiente', () => {
    expect(rangoDespertar(0)).toMatchObject({ indice: 0, avance: 0, faltan: 8 });
    expect(rangoDespertar(7).rango.nombre).toBe('Latente');
    expect(rangoDespertar(8).rango.nombre).toBe('Despertado');
    expect(rangoDespertar(16)).toMatchObject({ indice: 1, avance: 50, faltan: 8 });
    expect(rangoDespertar(16).siguiente?.nombre).toBe('Cazador');
    expect(rangoDespertar(40).rango.nombre).toBe('Monarca');
    expect(rangoDespertar(PUNTOS_MAXIMOS)).toMatchObject({ indice: 4, siguiente: null, avance: 100, faltan: 0 });
  });

  it('apunta al emblema de cada peldaño', () => {
    expect(emblemaDeRango(0)).toBe('/rangos/rango-1.svg');
    expect(emblemaDeRango(4)).toBe('/rangos/rango-5.svg');
  });
});
