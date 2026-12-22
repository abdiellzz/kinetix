import { describe, expect, it } from 'vitest';
import { itemsLimpiosParaBD } from './api';
import { prepararLineaParaGuardar, resumenPesoLinea, textoSerie, valoresInicialesFila } from './formatoSeries';
import type { ItemSesion, SerieObjetivo } from '../../dominio/rutinas';
import type { Registro } from '../../dominio/progresion';

const s = (tipo: SerieObjetivo['tipo'], carga: number | null, rmin = 8, rmax = 12): SerieObjetivo => ({
  tipo, repsMin: rmin, repsMax: rmax, carga, descansoSeg: null,
});

describe('prescripcion de entrenos nunca lleva textos privados', () => {
  it('itemsLimpiosParaBD elimina cualquier nota que pudiera colarse en items o series', () => {
    const itemContaminado = {
      key: 'tarjeta-x',
      ejercicioId: 'press',
      descansoSeg: 120,
      nota: 'NOTA-PRIVADA-SOBRE-DOLOR-DE-HOMBRO',
      nombre: 'Texto libre',
      series: [
        { ...s('calentamiento', 50, 12, 12), nota: 'OTRA-NOTA-PRIVADA' },
        s('normal', 70),
      ],
    } as unknown as ItemSesion;

    const limpio = itemsLimpiosParaBD([itemContaminado]);
    const texto = JSON.stringify(limpio);
    expect(texto).not.toContain('PRIVADA');
    expect(texto).not.toContain('nota');
    expect(limpio[0]!.key).toBe('tarjeta-x');
    expect(limpio[0]!.series).toHaveLength(2);
    expect(limpio[0]!.series[0]!.tipo).toBe('calentamiento');
  });
});

describe('resumenPesoLinea y textoSerie adaptados a cada tipo de medida', () => {
  it('corporal_reps nunca muestra libras ni 0 lb', () => {
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', null)], carga: null }, 'corporal_reps')).toBe('Peso corporal');
    expect(textoSerie({ carga: null, reps: 10 }, 'corporal_reps')).toBe('10 reps');
  });

  it('corporal_lastrado habla de lastre (+lb) y no confunde con carga total', () => {
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', 25)], carga: 25 }, 'corporal_lastrado')).toBe('Lastre: +25 lb');
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', 0)], carga: null }, 'corporal_lastrado')).toBe('Sin lastre fijado');
    expect(textoSerie({ carga: 25, reps: 8 }, 'corporal_lastrado')).toBe('+25 lb × 8');
  });

  it('corporal_asistido habla de ayuda en lb y peso_reps con 0 lb muestra Auto', () => {
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', 45)], carga: 45 }, 'corporal_asistido')).toBe('Ayuda objetivo: 45 lb');
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', null)], carga: null }, 'corporal_asistido')).toBe('Ayuda: Auto');
    expect(textoSerie({ carga: 45, reps: 8 }, 'corporal_asistido')).toBe('Ayuda 45 lb × 8');
    expect(resumenPesoLinea({ seriesDetalle: [s('normal', 0)], carga: 0 }, 'peso_reps')).toBe('Peso: Auto');
  });

  it('muestra aviso de peso por serie (detalle) cuando cambia entre series efectivas pero ignora calentamiento', () => {
    expect(resumenPesoLinea({
      seriesDetalle: [s('calentamiento', 100), s('normal', 50), s('normal', 60)],
      carga: 50,
    }, 'peso_reps')).toBe('Peso por serie (detalle)');
    expect(resumenPesoLinea({
      seriesDetalle: [s('calentamiento', 100), s('normal', 50), s('normal', 50)],
      carga: 50,
    }, 'peso_reps')).toBe('Objetivo: 50 lb');
  });
});

describe('guardar líneas y pre-relleno auto vs manual', () => {
  it('prepararLineaParaGuardar deja series como nº de efectivas y reps de las filas efectivas, no de C', () => {
    const linea = {
      lineaId: 'l1',
      ejercicioId: 'press',
      series: 5,
      repsMin: 1,
      repsMax: 1,
      carga: 50,
      paso: 5,
      descansoSeg: null,
      nota: 'privado',
      seriesDetalle: [
        s('calentamiento', 50, 20, 20),
        s('normal', 50, 8, 10),
        s('normal', 50, 8, 10),
        s('fallo', 50, 8, 10),
      ],
    };
    const out = prepararLineaParaGuardar(linea);
    expect(out.series).toBe(3);
    expect(out.seriesDetalle).toHaveLength(4); // conserva C en detalle
    expect(out.seriesDetalle[0]!.tipo).toBe('calentamiento');
    expect(out.repsMin).toBe(8);
    expect(out.repsMax).toBe(10);
    expect(out.nota).toBe('privado');
  });

  it('en modo manual respeta el peso objetivo del usuario aunque la progresión auto sugiriera subir; en auto con peso fijado también', () => {
    const hist: Registro[] = [{ fecha: '2026-12-20', sesion: 's', sets: [{ carga: 100, reps: 15 }, { carga: 100, reps: 15 }, { carga: 100, reps: 15 }] }];
    const obj = s('normal', 80, 8, 12);
    const manual = valoresInicialesFila(0, obj, 'peso_reps', 'manual', hist, 5);
    expect(manual.carga).toBe(80);

    const enCorporal = valoresInicialesFila(0, s('normal', 40, 8, 12), 'corporal_asistido', 'auto', [], 5);
    expect(enCorporal.carga).toBe(40);
    const enCorporalReps = valoresInicialesFila(0, s('normal', 10, 8, 12), 'corporal_reps', 'manual', [], 5);
    expect(enCorporalReps.carga).toBeNull();
  });
});
