import { describe, expect, it } from 'vitest';
import { promediosSemanales, type Peso } from './api';

const p = (fecha: string, lb: number): Peso => ({ id: fecha, fecha, lb, nota: null });

describe('promediosSemanales', () => {
  it('agrupa de lunes a domingo y promedia', () => {
    // 2026-12-14 es lunes; 15 martes; 20 domingo → misma semana
    const pesos = [p('2026-12-14', 170), p('2026-12-15', 172), p('2026-12-20', 168)];
    const out = promediosSemanales(pesos);
    expect(out).toHaveLength(1);
    expect(out[0]?.semana).toBe('2026-12-14');
    expect(out[0]?.promedio).toBe(170);
    expect(out[0]?.n).toBe(3);
  });

  it('separa semanas distintas', () => {
    const pesos = [p('2026-12-13', 170), p('2026-12-14', 171)];
    const out = promediosSemanales(pesos);
    expect(out).toHaveLength(2);
    // 13 es domingo (semana del 7), 14 es lunes (semana del 14)
    expect(out.map(o => o.semana).sort()).toEqual(['2026-12-07', '2026-12-14']);
  });

  it('el lunes se calcula en horario local (sin desplazamiento UTC)', () => {
    // Un domingo al mediodía local: toISOString en UTC no debe moverlo a otra semana.
    const pesos = [p('2026-12-20', 168)];
    expect(promediosSemanales(pesos)[0]?.semana).toBe('2026-12-14');
  });
});
