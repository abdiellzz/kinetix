// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Registro } from '../../dominio/progresion';
import { MUSCULOS, type MusculoId } from './musculos';
import PerfilPage from './PerfilPage';

const fixtures = vi.hoisted(() => ({
  catalogo: {} as Record<string, { nombre: string; activo: boolean }>,
  porEjercicio: {} as Record<string, import('../../dominio/progresion').Registro[]>,
}));

vi.mock('../../datos/plan', () => ({
  usePlan: () => ({ data: { catalogo: fixtures.catalogo }, error: null }),
  useHistorial: () => ({
    data: {
      porEjercicio: fixtures.porEjercicio,
      entrenos: [{ id: 'entreno-1', fecha: '2026-12-01', sesion_id: null, notas: null }],
    },
    error: null,
  }),
}));

vi.mock('../social/api', () => ({
  usePerfil: () => ({ data: { nombre: 'Atleta de prueba', usuario: 'atleta' } }),
}));

const isoHace = (dias: number) => {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const registro = (series: number, dias = 2): Registro => ({
  fecha: isoHace(dias),
  sesion: null,
  sets: Array.from({ length: series }, () => ({ carga: 50, reps: 10 })),
});

const tocar = async (elemento: Element) => {
  await act(async () => {
    elemento.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
};

const textoBotones = (raiz: HTMLElement) => Array.from(raiz.querySelectorAll('button')).map(b => b.textContent?.trim());

describe('Perfil · mapa muscular limpio e interacción táctil', () => {
  let contenedor: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    // Cuatro grupos independientes cubren Base, Constante, Fuerte y Énfasis; el mayor volumen es tibiales.
    fixtures.catalogo = {
      'elevacion-gemelos': { nombre: 'Elevación de gemelos', activo: true },
      'extension-triceps-polea': { nombre: 'Extensión de tríceps en polea', activo: true },
      'flexion-triceps-cerrada': { nombre: 'Flexión cerrada para tríceps', activo: true },
      'elevacion-frontal-barra': { nombre: 'Elevación frontal con barra', activo: true },
      'elevacion-tibial-prueba': { nombre: 'Elevación de tibial', activo: true },
      'press-banca': { nombre: 'Press de banca', activo: true },
    };
    fixtures.porEjercicio = {
      'elevacion-gemelos': [registro(4)], // gemelos: 4 → Base (n1)
      'extension-triceps-polea': [registro(10)], // tríceps: 10 → Constante (n2)
      'elevacion-frontal-barra': [registro(20)], // hombros: 20 → Fuerte (n3)
      'elevacion-tibial-prueba': [registro(32)], // tibiales: 32 → Énfasis (n4)
    };

    contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    root = createRoot(contenedor);
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/perfil']}><PerfilPage /></MemoryRouter>);
    });
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    contenedor.remove();
  });

  it('abre con musculo null, el mensaje exacto y sin lista de ejercicios abierta aunque haya un músculo muy trabajado', () => {
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(contenedor.querySelectorAll('path[aria-pressed="true"]')).toHaveLength(0);
    expect(contenedor.querySelector('.pf-mensaje-inicial')?.textContent).toBe('MAPA COMPLETO · Toca un músculo');
    expect(contenedor.querySelector('.pf-bandeja')).toBeNull();
    expect(contenedor.textContent).not.toContain('Ejercicios para');
    expect(contenedor.textContent).not.toContain('32 series');
  });

  it('elimina por completo la barra horizontal de chips y deja solo Frente/Espalda como control del mapa', () => {
    expect(contenedor.querySelector('nav')).toBeNull();
    expect(contenedor.querySelector('[aria-label="Zonas musculares"]')).toBeNull();
    const etiquetasMapa = Array.from(contenedor.querySelectorAll('.pf-mapa button')).map(b => b.textContent?.trim());
    expect(etiquetasMapa).toEqual(['Frente', 'Espalda']);
    expect(textoBotones(contenedor).filter(txt => MUSCULOS.some(m => m.nombre === txt))).toEqual([]);
  });

  it('pinta todos los músculos desde el inicio según su nivel y usa colores oscuros claramente cromáticos', () => {
    const esperados: [MusculoId, number][] = [['gemelos', 1], ['triceps', 2], ['hombros', 3], ['tibiales', 4], ['pecho', 0]];
    for (const [id, nivel] of esperados) {
      const trazos = contenedor.querySelectorAll(`path.pf-m[data-musculo="${id}"]`);
      expect(trazos.length).toBeGreaterThan(0);
      for (const trazo of trazos) {
        expect(trazo.classList.contains(`n${nivel}`)).toBe(true);
        expect(trazo.classList.contains('fuera')).toBe(false);
        expect(trazo.getAttribute('style')).toBeNull(); // el color sale de su clase de nivel, no de un override plano
      }
    }
    for (let nivel = 0; nivel <= 4; nivel += 1) {
      expect(contenedor.querySelector(`.pf-leyenda i.n${nivel}`)).toBeTruthy();
    }
    expect(Array.from(contenedor.querySelectorAll('.pf-leyenda span')).map(s => s.textContent))
      .toEqual(['Sin datos', 'Base', 'Constante', 'Fuerte', 'Énfasis']);
  });

  it('agrega áreas táctiles invisibles más anchas en músculos pequeños sin quedar por encima del trazo visible', async () => {
    const haloPequeno = contenedor.querySelector('.pf-area-toque[data-musculo="tibiales"]')!;
    const haloGrande = contenedor.querySelector('.pf-area-toque[data-musculo="pecho"]')!;
    expect(haloPequeno).toBeTruthy();
    expect(haloGrande).toBeTruthy();
    expect(haloPequeno.getAttribute('fill')).toBe('transparent');
    expect(haloPequeno.getAttribute('stroke')).toBe('transparent');
    expect(Number(haloPequeno.getAttribute('stroke-width'))).toBeGreaterThan(Number(haloGrande.getAttribute('stroke-width')));

    // Los halos están antes que la capa visible en el DOM; los trazos base tienen pointer-events:none.
    expect(haloPequeno.compareDocumentPosition(contenedor.querySelector('path.pf-m')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(contenedor.querySelectorAll('path.pf-t').length).toBeGreaterThan(0);

    // Un toque en el halo invisible selecciona el músculo pequeño y conserva su color de nivel.
    await tocar(haloPequeno);
    expect(contenedor.querySelector('#pf-bandeja-titulo')?.textContent).toBe('Ejercicios para tibiales');
    expect(contenedor.querySelectorAll('path.pf-m[data-musculo="tibiales"].sel.n4').length).toBeGreaterThan(0);
  });

  it('muestra los ejercicios en una bandeja ligera solo tras tocar el músculo, sin Ver ni estados repetidos', async () => {
    await tocar(contenedor.querySelector('path.pf-m[data-musculo="triceps"]')!);
    const bandeja = contenedor.querySelector('.pf-bandeja')!;
    expect(bandeja).toBeTruthy();
    expect(bandeja.querySelector('h2')?.textContent).toBe('Ejercicios para tríceps');
    expect(bandeja.textContent).toContain('Extensión de tríceps en polea');
    expect(bandeja.textContent).toContain('10 series');
    expect(bandeja.textContent).toContain('Flexión cerrada para tríceps');
    expect(bandeja.textContent).not.toContain('Sin registrar');
    const grupos = bandeja.querySelectorAll('.pf-grupo-ejercicios');
    expect(grupos).toHaveLength(2); // directos y el indirecto (press-banca, que también activa tríceps)
    expect(grupos[0]?.querySelectorAll('.pf-ejercicio-item')).toHaveLength(2);
    expect(grupos[0]?.querySelectorAll('.pf-ejercicio-item small')).toHaveLength(1);
    expect(grupos[1]?.textContent).toContain('Press de banca');
    expect(grupos[1]?.querySelectorAll('small')).toHaveLength(0);
    expect(bandeja.querySelector('button:not(.pf-cerrar)')).toBeNull();
    expect(textoBotones(bandeja as HTMLElement)).not.toContain('Ver');

    // Filas limpias: elementos de lista sencillos, sin tarjetas, miniaturas ni botones por ejercicio.
    for (const item of bandeja.querySelectorAll('.pf-ejercicio-item')) {
      expect(item.tagName).toBe('LI');
      expect(item.querySelectorAll('button, a, div, img, article')).toHaveLength(0);
    }
  });

  it('vuelve a la vista limpia al volver a tocar el músculo o al cerrar el panel', async () => {
    const pecho = () => contenedor.querySelector('path.pf-m[data-musculo="pecho"]')!;

    await tocar(pecho());
    expect(contenedor.querySelector('.pf-bandeja')).toBeTruthy();
    expect(contenedor.querySelectorAll('path.pf-m.sel')).not.toHaveLength(0);

    // Segundo toque en el mismo músculo: deselecciona por completo.
    await tocar(pecho());
    expect(contenedor.querySelector('.pf-bandeja')).toBeNull();
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(contenedor.querySelector('.pf-mensaje-inicial')?.textContent).toBe('MAPA COMPLETO · Toca un músculo');

    // Selecciona de nuevo y cierra desde la bandeja: mismo resultado limpio.
    await tocar(pecho());
    expect(contenedor.querySelector('.pf-bandeja')).toBeTruthy();
    await tocar(contenedor.querySelector('button[aria-label="Cerrar panel de ejercicios"]')!);
    expect(contenedor.querySelector('.pf-bandeja')).toBeNull();
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(contenedor.querySelector('.pf-mensaje-inicial')?.textContent).toBe('MAPA COMPLETO · Toca un músculo');
  });

  it('permite elegir músculos de espalda tocando la figura en la vista Espalda sin chips', async () => {
    expect(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')).toBeNull();
    const botonEspalda = Array.from(contenedor.querySelectorAll('.pf-vistas button')).find(b => b.textContent === 'Espalda')!;
    await tocar(botonEspalda);
    expect(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')).toBeTruthy();
    await tocar(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')!);
    expect(contenedor.querySelector('#pf-bandeja-titulo')?.textContent).toBe('Ejercicios para dorsales');

    // Cambiar de lado del cuerpo tampoco arrastra una selección oculta.
    const botonFrente = Array.from(contenedor.querySelectorAll('.pf-vistas button')).find(b => b.textContent === 'Frente')!;
    await tocar(botonFrente);
    expect(contenedor.querySelector('.pf-bandeja')).toBeNull();
    expect(contenedor.querySelector('.pf-mensaje-inicial')?.textContent).toBe('MAPA COMPLETO · Toca un músculo');
  });
});
