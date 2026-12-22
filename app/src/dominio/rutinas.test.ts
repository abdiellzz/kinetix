import { describe, expect, it } from 'vitest';
import {
  crearLinea,
  itemsDesdeRutina,
  lineasDesdeEntreno,
  perteneceASesionItem,
  rutinaVacia,
  serializarRutinaParaRpc,
  contarSeriesTrabajo,
  type InfoEjercicio,
  type ItemSesion,
} from './rutinas';

const infoPeso = (over: Partial<InfoEjercicio> = {}): InfoEjercicio => ({
  nombre: 'Curl martillo', series: 3, repsMin: 8, repsMax: 12, carga: 25, paso: 5, tipoMedida: 'peso_reps', equipo: 'mancuerna', nota: null, ...over,
});

const infoCorporal = (over: Partial<InfoEjercicio> = {}): InfoEjercicio => ({
  nombre: 'Dominada supina', series: 3, repsMin: 6, repsMax: 10, carga: null, paso: 2.5, tipoMedida: 'corporal_reps', equipo: 'corporal', nota: null, ...over,
});

describe('Identidad de tarjetas en vivo (ItemSesion.key, no linea_id ni ejercicioId)', () => {
  it('dos tarjetas del MISMO ejercicio tienen key distinta y series con su misma key en prescripción', () => {
    const r = rutinaVacia('Brazos');
    const l1 = crearLinea('curl', infoPeso());
    const l2 = crearLinea('curl', infoPeso(), { repsMin: 15, repsMax: 15 });
    r.ejercicios = [l1, l2];
    const items = itemsDesdeRutina(r);
    expect(items).toHaveLength(2);
    expect(items[0]!.key).toBeTruthy();
    expect(items[0]!.key).not.toBe(items[1]!.key);
    expect(items[0]!.ejercicioId).toBe('curl');
    expect(items[1]!.ejercicioId).toBe('curl');
    expect(items[1]!.series[0]!.repsMin).toBe(15);
  });

  it('las keys de items sobreviven aunque la RPC regenera linea_id distinto en cada guardado', () => {
    const r = rutinaVacia('Torso');
    r.ejercicios = [crearLinea('press', infoPeso()), crearLinea('press', infoPeso())];
    const s1 = serializarRutinaParaRpc(r).ejercicios.map(e => e.linea_id);
    r.ejercicios = r.ejercicios.map(l => ({ ...l, lineaId: crypto.randomUUID() }));
    const s2 = serializarRutinaParaRpc(r).ejercicios.map(e => e.linea_id);
    expect(s1[0]).not.toBe(s2[0]);
    const a = itemsDesdeRutina(r).map(i => i.key);
    const b = itemsDesdeRutina(r).map(i => i.key);
    expect(new Set([...a, ...b]).size).toBe(4);
  });

  it('perteneceASesionItem nunca le roba series a otra tarjeta del mismo ejercicioId ni las mezcla', () => {
    const mkItem = (key: string, ej: string): ItemSesion => ({
      key, ejercicioId: ej, descansoSeg: 90,
      series: [{ tipo: 'normal', repsMin: 8, repsMax: 12, carga: 20, descansoSeg: null }],
    });
    const iA = mkItem('tarjeta-1', 'curl');
    const iB = mkItem('tarjeta-2', 'curl');
    const iOtro = mkItem('tarjeta-3', 'press');
    const todos = [iA, iB, iOtro];

    const sDeB = { ejercicio_id: 'curl', item_id: 'tarjeta-2' };
    expect(perteneceASesionItem(sDeB, iB, todos)).toBe(true);
    expect(perteneceASesionItem(sDeB, iA, todos)).toBe(false);
    expect(perteneceASesionItem(sDeB, iOtro, todos)).toBe(false);

    // Quitar la tarjeta B deja sus series fuera de todas las tarjetas (huérfanas, NO borradas de BD).
    const trasQuitarB = [iA, iOtro];
    expect(trasQuitarB.some(it => perteneceASesionItem(sDeB, it, trasQuitarB))).toBe(false);
  });

  it('compatibilidad con series antiguas sin item_id: solo las asigna a la primera tarjeta de ese ejercicio', () => {
    const mkItem = (key: string): ItemSesion => ({ key, ejercicioId: 'curl', descansoSeg: 60, series: [] });
    const iA = mkItem('primera');
    const iB = mkItem('segunda');
    const legacy = { ejercicio_id: 'curl', item_id: null };
    expect(perteneceASesionItem(legacy, iA, [iA, iB])).toBe(true);
    expect(perteneceASesionItem(legacy, iB, [iA, iB])).toBe(false);
  });
});

describe('Ítems de sesión limpios (privacidad de prescripción)', () => {
  it('itemsDesdeRutina NO arrastra la nota privada de la rutina ni de la línea a la estructura de prescripción', () => {
    const r = rutinaVacia('Secreto');
    r.nota = 'SECRETO-NOTA-RUTINA-PRIVADA';
    const l = crearLinea('curl', infoPeso(), { nota: 'SECRETO-NOTA-LINEA-PRIVADA' });
    r.ejercicios = [l];
    const items = itemsDesdeRutina(r);
    const serial = JSON.stringify(items);
    expect(serial).not.toContain('SECRETO');
    for (const it of items) {
      expect(Object.keys(it).sort()).toEqual(['descansoSeg', 'ejercicioId', 'key', 'series']);
      for (const s of it.series) {
        expect(Object.keys(s).sort()).toEqual(['carga', 'descansoSeg', 'repsMax', 'repsMin', 'tipo']);
      }
    }
  });
});

describe('Guardar un entreno como rutina (conserva calentamiento C pero no suma)', () => {
  const series = [
    { ejercicio_id: 'dom', item_id: 'card-1', orden: 0, carga: 65, reps: 12, tipo: 'calentamiento' },
    { ejercicio_id: 'dom', item_id: 'card-1', orden: 1, carga: 40, reps: 8, tipo: 'normal' },
    { ejercicio_id: 'dom', item_id: 'card-1', orden: 2, carga: 40, reps: 7, tipo: 'normal' },
    { ejercicio_id: 'dom', item_id: 'card-2', orden: 3, carga: 50, reps: 10, tipo: 'normal' },
    { ejercicio_id: 'dom', item_id: 'card-2', orden: 4, carga: 35, reps: 9, tipo: 'fallo' },
  ];
  const infoDom = infoCorporal({ tipoMedida: 'corporal_asistido', carga: 40, nombre: 'Dominada asistida' });
  const infoPorId = (id: string) => (id === 'dom' ? infoDom : undefined);

  it('separa tarjetas repetidas por item_id, conserva el tipo calentamiento y cuenta solo efectivas en series', () => {
    const ls = lineasDesdeEntreno(series, infoPorId, 120);
    expect(ls).toHaveLength(2);
    expect(ls[0]!.lineaId).not.toBe(ls[1]!.lineaId);
    expect(ls[0]!.seriesDetalle.map(s => s.tipo)).toEqual(['calentamiento', 'normal', 'normal']);
    expect(contarSeriesTrabajo(ls[0]!.seriesDetalle)).toBe(2);
    expect(ls[0]!.series).toBe(2);
    // Las 2 series efectivas de la primera tarjeta fueron 8 y 7 reps (promedio 7.5 -> 8), NO las 12 de calentamiento.
    expect(ls[0]!.repsMin).toBeGreaterThanOrEqual(7);
    expect(ls[0]!.repsMin).toBeLessThanOrEqual(8);
    // La segunda tarjeta lleva normal + fallo = 2 efectivas, sin calentamiento extra.
    expect(contarSeriesTrabajo(ls[1]!.seriesDetalle)).toBe(2);

    // Al serializar para la RPC viaja el detalle con su calentamiento marcado para guardarlo en rutina_series.
    const r = rutinaVacia('Desde entreno');
    r.ejercicios = ls;
    const rpc = serializarRutinaParaRpc(r);
    expect(rpc.ejercicios[0]!.series_detalle[0]!.tipo).toBe('calentamiento');
  });

  it('en ejercicios de peso corporal puro (corporal_reps) nunca guarda carga en lb', () => {
    const ls = lineasDesdeEntreno([
      { ejercicio_id: 'pull', item_id: 't1', orden: 0, carga: null, reps: 8, tipo: 'normal' },
      { ejercicio_id: 'pull', item_id: 't1', orden: 1, carga: null, reps: 7, tipo: 'normal' },
    ], id => (id === 'pull' ? infoCorporal() : undefined));
    expect(ls[0]!.carga).toBeNull();
    expect(ls[0]!.seriesDetalle.every(s => s.carga === null)).toBe(true);
  });
});
