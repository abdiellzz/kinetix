import { describe, expect, it } from 'vitest';
import { sinEntreno, slug } from './plan';
import type { Registro } from '../dominio/progresion';

const r = (entreno: string): Registro & { entreno?: string } => ({
  entreno, fecha: '2026-12-15', sesion: 'torso-a', sets: [{ carga: 45, reps: 8 }],
});

describe('sinEntreno', () => {
  const h = { jalon: [r('e1'), r('e2')], prensa: [r('e1')] };

  it('sin id devuelve todo', () => {
    expect(sinEntreno(h)).toBe(h);
  });
  it('excluye el entreno dado y quita ejercicios que quedan vacíos', () => {
    const out = sinEntreno(h, 'e1') as Record<string, (Registro & { entreno?: string })[]>;
    expect(out.jalon).toHaveLength(1);
    expect(out.jalon?.[0]?.entreno).toBe('e2');
    expect(out.prensa).toBeUndefined();
  });
  it('con id inexistente devuelve todo', () => {
    expect(sinEntreno(h, 'no-existe')).toEqual(h);
  });
});

describe('slug', () => {
  it('nombre a id URL-friendly', () => {
    expect(slug('Press Inclinado con Mancuernas')).toBe('press-inclinado-con-mancuernas');
    expect(slug('Curl de bíceps')).toBe('curl-de-biceps');
    expect(slug('  Espaciados   múltiples ')).toBe('espaciados-multiples');
  });
  it('sin caracteres peligrosos ni bordes', () => {
    expect(slug('../__proto__')).toBe('proto');
    expect(slug('!!!')).toBe('');
  });
});
