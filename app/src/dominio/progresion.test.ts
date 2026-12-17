import { describe, expect, it } from 'vitest';
import { cargaDeHoy, cargaDeTrabajo, evaluar, sesionDelDia, type Plan, type Registro } from './progresion';

// Casos reales de las sesiones de diciembre en el gimnasio nuevo.
const plan: Plan = {
  inicio: '2026-11-30',
  ciclo: ['torso-a', 'pierna-a', 'torso-b', 'pierna-b'],
  toleranciaBajoPiso: 2,
  sesiones: {
    'torso-a': { nombre: 'Torso A', dia: 'Lunes', ejercicios: ['press-inclinado', 'jalon'] },
    'pierna-a': { nombre: 'Pierna A', dia: 'Martes', ejercicios: ['prensa', 'curl-sentado'] },
    'torso-b': { nombre: 'Torso B', dia: 'Viernes', ejercicios: ['dominadas', { id: 'press-inclinado', series: 3 }] },
    'pierna-b': { nombre: 'Pierna B', dia: 'Sábado', ejercicios: ['prensa', 'curl-sentado'] },
  },
  ejercicios: {
    'press-inclinado': { nombre: 'Press inclinado', series: 4, reps: [6, 8], carga: 45, paso: 5 },
    jalon: { nombre: 'Jalón', series: 3, reps: [6, 10], carga: 100, paso: 10 },
    prensa: { nombre: 'Prensa', series: 3, reps: [10, 12], carga: 170, paso: 10 },
    'curl-sentado': { nombre: 'Curl femoral sentado', series: 3, reps: [12, 15], carga: 30, paso: 10 },
    dominadas: { nombre: 'Dominadas', series: 3, reps: [5, 8], carga: null },
  },
};
const reg = (fecha: string, sesion: string, sets: [number | null, number][]): Registro => ({
  fecha, sesion, sets: sets.map(([carga, reps]) => ({ carga, reps })),
});

describe('evaluar', () => {
  it('sube cuando todas las series tocan el techo', () => {
    const ev = evaluar(plan, 'jalon', [reg('2026-12-07', 'torso-a', [[100, 10], [100, 10], [100, 10]])], 'torso-a');
    expect(ev).toMatchObject({ estado: 'sube', propuesta: 110, aplicada: false });
    expect(cargaDeHoy(plan, 'jalon', ev)).toBe(110);
  });

  it('una serie suelta más pesada no decide la carga de trabajo', () => {
    expect(cargaDeTrabajo([{ carga: 45, reps: 8 }, { carga: 50, reps: 8 }, { carga: 45, reps: 8 }, { carga: 45, reps: 7 }])).toBe(45);
  });

  it('en progreso si no llega al techo en todas', () => {
    const ev = evaluar(plan, 'press-inclinado', [reg('2026-12-07', 'torso-a', [[45, 8], [50, 8], [45, 8], [45, 7]])], 'torso-a');
    expect(ev.estado).toBe('progreso');
    expect(cargaDeHoy(plan, 'press-inclinado', ev)).toBe(45);
  });

  it('usa las series de la sesión donde se registró (3 en Torso B)', () => {
    const ev = evaluar(plan, 'press-inclinado', [reg('2026-12-04', 'torso-b', [[45, 8], [45, 8], [45, 8]])], 'torso-a');
    expect(ev.estado).toBe('sube');
  });

  it('si el plan ya bajó, no propone otro escalón más abajo', () => {
    // 35 dio 10-8-8 con piso 12 y tolerancia 2; el plan ya está en 30
    const ev = evaluar(plan, 'curl-sentado', [reg('2026-12-05', 'pierna-b', [[35, 10], [35, 8], [35, 8]])], 'pierna-b');
    expect(ev).toMatchObject({ estado: 'baja', propuesta: 30, aplicada: true });
    expect(cargaDeHoy(plan, 'curl-sentado', ev)).toBe(30);
  });

  it('peso corporal: busca el techo', () => {
    const ev = evaluar(plan, 'dominadas', [reg('2026-12-04', 'torso-b', [[null, 9], [null, 7], [null, 6]])], 'torso-b');
    expect(ev).toMatchObject({ estado: 'progreso', detalle: 'busca 8 · 8 · 8' });
  });

  it('sin historial es nuevo', () => {
    expect(evaluar(plan, 'prensa', [], 'pierna-a').estado).toBe('nuevo');
  });
});

describe('sesionDelDia', () => {
  it('el viernes toca Torso B', () => {
    expect(sesionDelDia(plan, '2026-12-11', false)).toEqual({ id: 'torso-b', fecha: '2026-12-11' });
  });
  it('si ya entrenó hoy, la siguiente', () => {
    expect(sesionDelDia(plan, '2026-12-11', true)).toEqual({ id: 'pierna-b', fecha: '2026-12-12' });
  });
  it('el domingo salta al lunes', () => {
    expect(sesionDelDia(plan, '2026-12-13', false)).toEqual({ id: 'torso-a', fecha: '2026-12-14' });
  });
});

describe('cargaDeTrabajo', () => {
  it('vacío o todo corporal → null', () => {
    expect(cargaDeTrabajo([])).toBeNull();
    expect(cargaDeTrabajo([{ carga: null, reps: 8 }, { carga: null, reps: 7 }])).toBeNull();
  });
  it('empate → la mayor', () => {
    expect(cargaDeTrabajo([{ carga: 45, reps: 8 }, { carga: 50, reps: 6 }, { carga: 50, reps: 5 }, { carga: 45, reps: 8 }])).toBe(50);
  });
});

describe('guardas', () => {
  it('ejercicioEn lanza si el id no existe', () => {
    expect(() => evaluar(plan, 'no-existe', [], 'torso-a')).toThrow(/desconocido/);
  });
  it('peso corporal sin series registradas no da falso positivo', () => {
    const ev = evaluar(plan, 'dominadas', [reg('2026-12-04', 'torso-b', [])], 'torso-b');
    expect(ev).toMatchObject({ estado: 'nuevo', detalle: 'sin series registradas' });
  });
  it('ejercicio con carga en el plan pero solo series corporales → nuevo', () => {
    const ev = evaluar(plan, 'jalon', [reg('2026-12-07', 'torso-a', [[null, 9]])], 'torso-a');
    expect(ev).toMatchObject({ estado: 'nuevo', detalle: 'sin dato a 100 lb' });
  });
});
