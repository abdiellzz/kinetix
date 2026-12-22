import { describe, expect, it } from 'vitest';
import { evaluarMeta, seriesEfectivas, type MetaObjetivo, type Registro, type TipoMedida } from './progresion';
import type { TipoSerie } from './progresion';

type SetIn = { carga: number | null; reps: number; tipo?: TipoSerie };
const reg = (fecha: string, sets: SetIn[]): Registro => ({
  fecha,
  sesion: 's1',
  sets: sets.map(s => ({ carga: s.carga, reps: s.reps, tipo: s.tipo ?? 'normal' })),
});
const meta = (tipoMedida: TipoMedida, over: Partial<MetaObjetivo> = {}): MetaObjetivo => ({
  tipoMedida, series: 3, repsMin: 8, repsMax: 12, carga: null, paso: 5, ...over,
});

describe('seriesEfectivas excluye calentamiento', () => {
  it('cuenta normal, fallo y descenso; ignora calentamiento (tipo C)', () => {
    const out = seriesEfectivas([
      { carga: 60, reps: 10, tipo: 'calentamiento' },
      { carga: 100, reps: 10, tipo: 'normal' },
      { carga: 105, reps: 8, tipo: 'fallo' },
      { carga: 80, reps: 12, tipo: 'descenso' },
    ]);
    expect(out).toHaveLength(3);
    expect(out.some(s => s.carga === 60)).toBe(false);
  });
});

describe('evaluarMeta para los 4 tipoMedida (calentamiento nunca progresa)', () => {
  it('peso_reps: progresa por las series efectivas y NO por calentamientos pesados de muchas reps', () => {
    // Hizo 2 calentamientos a 80 lb de 15 reps, pero sus 3 series efectivas fueron a 60 lb de 12 reps → debe subir a 65 desde 60, ignorando los 80 lb.
    const h = [reg('2026-12-20', [
      { carga: 80, reps: 15, tipo: 'calentamiento' },
      { carga: 60, reps: 12 },
      { carga: 60, reps: 12 },
      { carga: 60, reps: 12 },
    ])];
    const ev = evaluarMeta(meta('peso_reps', { series: 3, repsMin: 8, repsMax: 12, carga: 60, paso: 5 }), h);
    expect(ev.estado).toBe('sube');
    expect(ev.propuesta).toBe(65);

    // Caso contrario: solo cumplió en calentamiento; sus efectivas se quedaron en 6 reps → NO puede recomendar subir por el calentamiento.
    const h2 = [reg('2026-12-20', [
      { carga: 60, reps: 15, tipo: 'calentamiento' },
      { carga: 60, reps: 8 },
      { carga: 60, reps: 7 },
      { carga: 60, reps: 6 },
    ])];
    const ev2 = evaluarMeta(meta('peso_reps', { series: 3, repsMin: 8, repsMax: 12, carga: 60, paso: 5 }), h2);
    expect(ev2.estado).not.toBe('sube');
    expect(ev2.detalle).not.toContain('15');
  });

  it('peso_reps con carga 0 en catálogo («Auto») nunca sugiere 0 lb como si fuera peso anotado', () => {
    const ev = evaluarMeta(meta('peso_reps', { carga: null, series: 3, repsMin: 8, repsMax: 12 }), [reg('2026-12-20', [{ carga: 0, reps: 12 }, { carga: 0, reps: 12 }, { carga: 0, reps: 12 }])]);
    expect(ev.propuesta).toBeUndefined();
    expect(ev.detalle).not.toContain('0 lb');
    expect(ev.estado).toBe('nuevo');
  });

  it('corporal_reps: mide solo repeticiones (sin libras ni lastre)', () => {
    const ev = evaluarMeta(meta('corporal_reps', { carga: null, series: 2, repsMin: 8, repsMax: 10 }), [
      reg('2026-12-20', [{ carga: null, reps: 5 }, { carga: null, reps: 5 }]),
    ]);
    expect(ev.estado).toBe('progreso');
    expect(ev.propuesta).toBeUndefined();
    expect(ev.detalle.toLowerCase()).not.toContain('lb');

    const arriba = evaluarMeta(meta('corporal_reps', { carga: null, series: 2, repsMin: 8, repsMax: 10 }), [
      reg('2026-12-20', [{ carga: null, reps: 10 }, { carga: null, reps: 10 }]),
    ]);
    expect(arriba.estado).toBe('sube');
  });

  it('corporal_lastrado: progresa sumando lastre +lb sobre el peso corporal', () => {
    const ev = evaluarMeta(meta('corporal_lastrado', { carga: 20, series: 3, repsMin: 8, repsMax: 12, paso: 5 }), [
      reg('2026-12-20', [{ carga: 20, reps: 12 }, { carga: 20, reps: 12 }, { carga: 20, reps: 12 }]),
    ]);
    expect(ev.estado).toBe('sube');
    expect(ev.propuesta).toBe(25);
    expect(ev.detalle).toContain('lastre');
  });

  it('corporal_asistido: progresar significa BAJAR la ayuda (menos lb de ayuda), nunca subirla', () => {
    // Usó banda de 40 lb de ayuda y hizo 3x12 → la propuesta baja a 35 lb de ayuda.
    const ev = evaluarMeta(meta('corporal_asistido', { carga: 40, series: 3, repsMin: 8, repsMax: 12, paso: 5 }), [
      reg('2026-12-20', [{ carga: 40, reps: 12 }, { carga: 40, reps: 12 }, { carga: 40, reps: 12 }]),
    ]);
    expect(ev.estado).toBe('sube');
    expect(ev.propuesta).toBe(35);
    expect(ev.propuesta!).toBeLessThan(40);
    expect(ev.detalle).toMatch(/reduce la ayuda/i);

    // Calentamiento con más ayuda (70 lb) no confunde el cálculo.
    const conCal = evaluarMeta(meta('corporal_asistido', { carga: 40, series: 3, repsMin: 8, repsMax: 12, paso: 5 }), [
      reg('2026-12-20', [{ carga: 70, reps: 12, tipo: 'calentamiento' }, { carga: 40, reps: 12 }, { carga: 40, reps: 12 }, { carga: 40, reps: 12 }]),
    ]);
    expect(conCal.estado).toBe('sube');
    expect(conCal.propuesta).toBe(35);

    // No llegó ni al mínimo con ayuda de 30 lb → sugiere MÁS ayuda (subir banda a 35 lb) para recuperar el rango.
    const flojo = evaluarMeta(meta('corporal_asistido', { carga: 30, series: 3, repsMin: 10, repsMax: 12, paso: 5 }), [
      reg('2026-12-20', [{ carga: 30, reps: 3 }, { carga: 30, reps: 3 }, { carga: 30, reps: 3 }]),
    ]);
    expect(flojo.estado).toBe('baja');
    expect(flojo.propuesta).toBe(35);
    expect(flojo.propuesta!).toBeGreaterThan(30);
  });
});
