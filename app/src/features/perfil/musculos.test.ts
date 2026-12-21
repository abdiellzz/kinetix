import { describe, expect, it } from 'vitest';
import type { Registro } from '../../dominio/progresion';
import CATALOGO_BASE from '../../../../supabase/migrations/0010_ejercicios_iniciales.sql?raw';
import CATALOGO_AMPLIADO from '../../../../supabase/migrations/0011_catalogo_ejercicios_ampliado.sql?raw';
import { ANCLAS, FIGURA, ZONAS } from './figura';
import { actividadPorEjercicio, actividadPorMusculo, asociacionDeEjercicio, ejerciciosDeMusculo, gruposDeEjercicio, haceCuanto, MUSCULOS, MUSCULOS_POR_EJERCICIO, rangoMuscular } from './musculos';

describe('mapa muscular con rangos de progresión', () => {
  it('usa los dieciséis grupos del avatar, todos con nivel propio', () => {
    expect(MUSCULOS).toHaveLength(16);
    expect(new Set(MUSCULOS.map(m => m.id)).size).toBe(MUSCULOS.length);
    expect(MUSCULOS.map(m => m.id)).toContain('tibiales');
    expect(MUSCULOS.map(m => m.id)).toContain('lumbares');
  });

  it('dibuja en la figura los dieciséis grupos y sabe en qué vista se ve cada uno', () => {
    const deLaFigura = [...FIGURA.frente, ...FIGURA.espalda].flatMap(t => (t.k === 'm' ? [t.m] : []));
    expect([...new Set(deLaFigura)].sort()).toEqual(MUSCULOS.map(m => m.id).sort());
    expect(ZONAS.frente).toContain('pecho');
    expect(ZONAS.frente).not.toContain('dorsales');
    expect(ZONAS.espalda).toContain('dorsales');
    expect(ZONAS.espalda).not.toContain('pecho');
    // los que se ven por ambos lados no obligan a girar la figura
    expect(ZONAS.frente).toContain('hombros');
    expect(ZONAS.espalda).toContain('hombros');
  });

  it('tiene un punto de anclaje para la guía de cada grupo visible', () => {
    for (const vista of ['frente', 'espalda'] as const) {
      expect(Object.keys(ANCLAS[vista]).sort()).toEqual([...ZONAS[vista]].sort());
      for (const [x, y] of Object.values(ANCLAS[vista])) {
        expect(x).toBeGreaterThan(50);
        expect(x).toBeLessThan(100);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(100);
      }
    }
  });

  it('tiene asociaciones explícitas para todos los ejercicios del catálogo SQL', () => {
    const idsCatalogo = [CATALOGO_BASE, CATALOGO_AMPLIADO]
      .flatMap(sql => [...sql.matchAll(/\(new\.id, '([^']+)'/g)].map(match => match[1]))
      .sort();
    expect(Object.keys(MUSCULOS_POR_EJERCICIO).sort()).toEqual(idsCatalogo);
    for (const grupo of Object.values(MUSCULOS_POR_EJERCICIO)) {
      expect(grupo.principales.length).toBeGreaterThan(0);
      expect([...grupo.principales, ...grupo.secundarios].every(id => MUSCULOS.some(m => m.id === id))).toBe(true);
    }
  });

  it('separa músculos principales y secundarios por ejercicio del catálogo', () => {
    expect(asociacionDeEjercicio('press-banca', 'Press de banca')).toEqual({
      principales: ['pecho'], secundarios: ['hombros', 'triceps'],
    });
    expect(asociacionDeEjercicio('peso-muerto-convencional', 'Peso muerto convencional').principales)
      .toEqual(['isquiotibiales', 'gluteos']);
    expect(asociacionDeEjercicio('desconocido', 'Elevación de talones').principales).toEqual(['gemelos']);
    expect(gruposDeEjercicio('Remo en polea')).toContain('dorsales');
  });

  it('calcula un rango individual por músculo y pondera el trabajo secundario', () => {
    const registro: Registro = {
      fecha: '2026-12-17', sesion: null,
      sets: Array.from({ length: 10 }, () => ({ carga: 100, reps: 10 })),
    };
    const actividad = actividadPorMusculo({ 'press-banca': [registro] }, { 'press-banca': 'Press de banca' }, new Date('2026-12-17T12:00:00'));

    expect(actividad.pecho.series30).toBe(10);
    expect(actividad.pecho.puntaje30).toBe(10);
    expect(rangoMuscular(actividad.pecho.puntaje30).nombre).toBe('Constante');
    expect(actividad.hombros.seriesSecundarias30).toBe(10);
    expect(actividad.hombros.puntaje30).toBe(5);
    expect(rangoMuscular(actividad.hombros.puntaje30).nombre).toBe('Base');
    expect(actividad.cuadriceps.puntaje30).toBe(0);
    expect(rangoMuscular(actividad.cuadriceps.puntaje30).nivel).toBe(0);
  });

  it('mantiene las zonas inactivas en nivel cero y aplica la ventana de treinta días', () => {
    const registro: Registro = {
      fecha: '2026-11-01', sesion: null, sets: [{ carga: null, reps: 12 }],
    };
    const actividad = actividadPorMusculo({ 'crunch-abdominal': [registro] }, {}, new Date('2026-12-17T12:00:00'));
    expect(actividad.abdominales.series30).toBe(0);
    expect(actividad.abdominales.ultima).toBe('2026-11-01');
    expect(actividad.pecho.puntaje30).toBe(0);
  });

  it('mantiene los umbrales existentes de progresión', () => {
    expect(rangoMuscular(0).nivel).toBe(0);
    expect(rangoMuscular(1).nombre).toBe('Base');
    expect(rangoMuscular(8).nombre).toBe('Constante');
    expect(rangoMuscular(16).nombre).toBe('Fuerte');
    expect(rangoMuscular(28).nivel).toBe(4);
  });

  it('lista los ejercicios de un músculo separando trabajo directo e indirecto', () => {
    const nombres = { 'press-banca': 'Press de banca con barra', 'flexion-triceps-cerrada': 'Flexión cerrada para tríceps', 'curl-biceps-barra': 'Curl de bíceps con barra', propio: 'Elevación de tibial' };
    expect(ejerciciosDeMusculo('pecho', nombres)).toEqual({ directos: ['press-banca'], indirectos: ['flexion-triceps-cerrada'] });
    expect(ejerciciosDeMusculo('tibiales', nombres)).toEqual({ directos: ['propio'], indirectos: [] });
    expect(ejerciciosDeMusculo('gluteos', nombres)).toEqual({ directos: [], indirectos: [] });
  });

  it('cuenta las series de cada ejercicio en la ventana de treinta días', () => {
    const serie = { carga: 100, reps: 10 };
    const actividad = actividadPorEjercicio({
      'press-banca': [
        { fecha: '2026-11-01', sesion: null, sets: [serie, serie] },
        { fecha: '2026-12-10', sesion: null, sets: [serie, serie, serie] },
        { fecha: '2026-12-15', sesion: null, sets: [] },
      ],
    }, new Date('2026-12-17T12:00:00'));
    expect(actividad['press-banca']).toEqual({ series30: 3, ultima: '2026-12-10' });
    expect(actividad['curl-biceps-barra']).toBeUndefined();
  });

  it('dice hace cuánto fue la última vez', () => {
    const hoy = new Date('2026-12-17T12:00:00');
    expect(haceCuanto('2026-12-17', hoy)).toBe('hoy');
    expect(haceCuanto('2026-12-16', hoy)).toBe('ayer');
    expect(haceCuanto('2026-12-10', hoy)).toBe('hace 7 días');
  });
});
