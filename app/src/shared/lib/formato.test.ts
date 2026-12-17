import { describe, expect, it } from 'vitest';
import { fmtCarga, fmtFechaCorta, fmtSets, num, sinAcentos } from './formato';

describe('sinAcentos', () => {
  it('quita tildes y pasa a minúsculas', () => {
    expect(sinAcentos('Press Inclinado')).toBe('press inclinado');
    expect(sinAcentos('Rutina de PIERNA')).toBe('rutina de pierna');
    expect(sinAcentos('Dominadas lastradas')).toBe('dominadas lastradas');
  });
  it('maneja eñe y diéresis', () => {
    expect(sinAcentos('Niño')).toBe('nino');
    expect(sinAcentos('pingüino')).toBe('pinguino');
  });
});

describe('fmtSets', () => {
  it('carga uniforme', () => {
    expect(fmtSets([{ carga: 45, reps: 8 }, { carga: 45, reps: 8 }, { carga: 45, reps: 7 }])).toBe('45 × 8·8·7');
  });
  it('carga que cambia entre series', () => {
    expect(fmtSets([{ carga: 45, reps: 8 }, { carga: 50, reps: 8 }])).toBe('45·50 × 8·8');
  });
  it('peso corporal', () => {
    expect(fmtSets([{ carga: null, reps: 8 }, { carga: null, reps: 6 }])).toBe('× 8·6');
  });
  it('mezcla corporal y con lastre', () => {
    expect(fmtSets([{ carga: null, reps: 8 }, { carga: 10, reps: 6 }])).toBe('·10 × 8·6');
  });
});

describe('num', () => {
  it('convierte números y strings', () => {
    expect(num('45.5')).toBe(45.5);
    expect(num(45)).toBe(45);
  });
  it('null y undefined pasan a null', () => {
    expect(num(null)).toBeNull();
    expect(num(undefined)).toBeNull();
  });
  it('no finitos pasan a null (nunca NaN)', () => {
    expect(num('abc')).toBeNull();
    expect(num(Number.NaN)).toBeNull();
    expect(num(Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('fmtCarga y fmtFecha', () => {
  it('corporal vs lb', () => {
    expect(fmtCarga(null)).toBe('corporal');
    expect(fmtCarga(45)).toBe('45 lb');
  });
  it('la fecha no se desplaza de día (parse local al mediodía)', () => {
    expect(fmtFechaCorta('2026-12-17')).toContain('17');
  });
});
