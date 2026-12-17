import { describe, expect, it } from 'vitest';
import { colorPorRecencia, gruposDeEjercicio, rangoMuscular } from './musculos';

describe('mapa muscular', () => {
  it('clasifica nombres del catálogo y movimientos compuestos', () => {
    expect(gruposDeEjercicio('Press de banca')).toContain('pecho');
    expect(gruposDeEjercicio('Remo en polea')).toEqual(['espalda', 'biceps']);
    expect(gruposDeEjercicio('Curl femoral')).toEqual(['isquios', 'gluteos']);
  });
  it('convierte series recientes en rangos comprensibles', () => {
    expect(rangoMuscular(0).nivel).toBe(0);
    expect(rangoMuscular(8).nombre).toBe('Constante');
    expect(rangoMuscular(28).nivel).toBe(4);
  });
  it('colorea según recencia', () => {
    const hoy = new Date('2026-12-17T12:00:00');
    expect(colorPorRecencia(null, hoy)).toBe('sin-datos');
    expect(colorPorRecencia('2026-12-15', hoy)).toBe('reciente');
    expect(colorPorRecencia('2026-11-10', hoy)).toBe('antiguo');
  });
});
