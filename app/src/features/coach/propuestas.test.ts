import { describe, expect, it } from 'vitest';
import { describir, fijarRuta } from './propuestas';

describe('fijarRuta', () => {
  it('reescribe una ruta anidada sin tocar el original', () => {
    const obj = { perfil: { nombre: 'Jalid', peso_lb: [80, 84] } };
    const out = fijarRuta(obj, 'perfil.peso_lb', [78, 82]) as typeof obj;
    expect(out.perfil.peso_lb).toEqual([78, 82]);
    expect(obj.perfil.peso_lb).toEqual([80, 84]);
    expect(out.perfil.nombre).toBe('Jalid');
  });

  it('acepta índices numéricos (arreglos)', () => {
    const obj = { objetivos: [{ peso_lb: [80, 84] }, { peso_lb: [75, 78] }] };
    const out = fijarRuta(obj, 'objetivos.1.peso_lb', [74, 77]) as typeof obj;
    expect(out.objetivos[1]?.peso_lb).toEqual([74, 77]);
    expect(out.objetivos[0]?.peso_lb).toEqual([80, 84]);
  });

  it('bloquea prototype pollution (__proto__, constructor, prototype)', () => {
    const obj = { a: { b: 1 } };
    expect(() => fijarRuta(obj, '__proto__.polluted', 'x')).toThrow();
    expect(() => fijarRuta(obj, 'a.__proto__', 'x')).toThrow();
    expect(() => fijarRuta(obj, 'constructor.prototype.x', 'x')).toThrow();
    expect(() => fijarRuta(obj, 'a.prototype', 'x')).toThrow();
    // y no se filtra en Object.prototype
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('bloquea segmentos vacíos (ruta malformada)', () => {
    expect(() => fijarRuta({ a: { b: 1 } }, 'a..b', 2)).toThrow();
    expect(() => fijarRuta({ a: { b: 1 } }, '', 2)).toThrow();
    expect(() => fijarRuta({ a: { b: 1 } }, 'x.', 2)).toThrow();
  });

  it('rechaza rutas inexistentes', () => {
    expect(() => fijarRuta({ a: {} }, 'z.y', 1)).toThrow(/no existe/);
    expect(() => fijarRuta({ a: 3 }, 'a.b', 1)).toThrow(/no existe/);
  });
});

describe('describir', () => {
  it('propuesta de peso', () => {
    expect(describir('proponer_peso', { lb: 168.4, fecha: '2026-12-17' })).toBe('Registrar 168.4 lb el 2026-12-17');
  });
  it('propuesta de ejercicio con nombre resuelto', () => {
    const txt = describir('proponer_cambio_ejercicio', { ejercicio_id: 'jalon', carga: 110 }, id => (id === 'jalon' ? 'Jalón' : id));
    expect(txt).toContain('Jalón');
    expect(txt).toContain('110 lb');
  });
  it('cambio de documento con nombre conocido', () => {
    expect(describir('proponer_cambio_documento', { clave: 'peso', ruta: 'regla_ajuste.cada', valor: '2 semanas' }))
      .toBe('Regla de peso: regla_ajuste.cada → "2 semanas"');
  });
});
