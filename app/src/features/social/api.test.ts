import { describe, expect, it } from 'vitest';
import { duracionMin } from './api';

describe('duracionMin', () => {
  it('devuelve los minutos entre inicio y fin', () => {
    expect(duracionMin('2026-12-17T10:00:00Z', '2026-12-17T10:58:30Z')).toBe(59);
  });

  it('es null si el entreno no terminó', () => {
    expect(duracionMin('2026-12-17T10:00:00Z', null)).toBeNull();
  });

  it('nunca devuelve menos de 1 min', () => {
    expect(duracionMin('2026-12-17T10:00:00Z', '2026-12-17T10:00:10Z')).toBe(1);
  });
});
