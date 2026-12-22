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
const menuEjercicios = (raiz: HTMLElement) => raiz.querySelector<HTMLElement>('section.pf-menu[aria-label="Ejercicios"]');

describe('Perfil V2 con rangos «Despertar» y mapa táctil', () => {
  let contenedor: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (consulta: string) => ({
        matches: false, media: consulta, onchange: null,
        addListener: () => {}, removeListener: () => {},
        addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
      }),
    });
    Element.prototype.scrollIntoView = vi.fn();

    // Cuatro grupos independientes cubren Base, Constante, Fuerte y Énfasis; el mayor volumen es tibiales.
    // Los ejercicios sin historial aparecen como candidatos del músculo pero no alteran su nivel inicial.
    fixtures.catalogo = {
      'elevacion-gemelos': { nombre: 'Elevación de gemelos', activo: true },
      'extension-triceps-polea': { nombre: 'Extensión de tríceps en polea', activo: true },
      'flexion-triceps-cerrada': { nombre: 'Flexión cerrada para tríceps', activo: true },
      'elevacion-frontal-barra': { nombre: 'Elevación frontal con barra', activo: true },
      'elevacion-tibial-prueba': { nombre: 'Elevación de tibial', activo: true },
      'press-banca': { nombre: 'Press de banca', activo: true },
      'remo-sentado-polea': { nombre: 'Remo sentado en polea', activo: true },
    };
    fixtures.porEjercicio = {
      'elevacion-gemelos': [registro(4)], // gemelos: 4 → nivel 1
      'extension-triceps-polea': [registro(10)], // tríceps: 10 → nivel 2
      'elevacion-frontal-barra': [registro(20)], // hombros: 20 → nivel 3
      'elevacion-tibial-prueba': [registro(32)], // tibiales: 32 → nivel 4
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

  it('abre con musculo null, rango general a la vista, sin menú de ejercicios y sin barra de chips', () => {
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(contenedor.querySelectorAll('path[aria-pressed="true"]')).toHaveLength(0);
    expect(menuEjercicios(contenedor)).toBeNull();
    expect(contenedor.querySelector('.pf-menu')).toBeNull();
    const rango = contenedor.querySelector('.pf-rango')!;
    expect(rango.textContent).not.toContain('RANGO GENERAL');
    const logoRango = rango.querySelector('img.pf-logo-rango')!;
    expect(logoRango.getAttribute('src')).toBe('/rangos/logo-rango.png');
    expect(logoRango.getAttribute('alt')).toBe('Rango general');
    expect(rango.getAttribute('aria-expanded')).toBe('false');
    expect(contenedor.querySelector('.pf-pista')?.textContent).toBe('Toca un músculo para ver sus ejercicios.');

    expect(contenedor.querySelector('nav')).toBeNull();
    expect(contenedor.querySelector('[aria-label="Zonas musculares"]')).toBeNull();
    expect(textoBotones(contenedor).filter(txt => MUSCULOS.some(m => m.nombre === txt))).toEqual([]);
  });

  it('muestra desde el inicio las clases de nivel n1–n4 en los músculos, sin clases de preselección', () => {
    const esperados: [MusculoId, number][] = [['gemelos', 1], ['triceps', 2], ['hombros', 3], ['tibiales', 4], ['pecho', 0]];
    for (const [id, nivel] of esperados) {
      const trazos = contenedor.querySelectorAll(`path.pf-m[data-musculo="${id}"]`);
      expect(trazos.length).toBeGreaterThan(0);
      for (const trazo of trazos) {
        expect(trazo.classList.contains(`n${nivel}`)).toBe(true);
        expect(trazo.classList.contains('fuera')).toBe(false);
        expect(trazo.classList.contains('principal')).toBe(false);
        expect(trazo.getAttribute('style')).toBeNull();
      }
    }
    for (let nivel = 1; nivel <= 4; nivel += 1) expect(contenedor.querySelector(`.pf-escala i.n${nivel}`)).toBeTruthy();
  });

  it('tiene áreas táctiles invisibles más anchas en músculos pequeños que también seleccionan al tocarlas', async () => {
    const haloPequeno = contenedor.querySelector('.pf-area-toque[data-musculo="tibiales"]')!;
    const haloGrande = contenedor.querySelector('.pf-area-toque[data-musculo="pecho"]')!;
    expect(haloPequeno.getAttribute('fill')).toBe('transparent');
    expect(haloPequeno.getAttribute('stroke')).toBe('transparent');
    expect(Number(haloPequeno.getAttribute('stroke-width'))).toBeGreaterThan(Number(haloGrande.getAttribute('stroke-width')));
    expect(haloPequeno.compareDocumentPosition(contenedor.querySelector('path.pf-m')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await tocar(haloPequeno);
    const menu = menuEjercicios(contenedor)!;
    expect(menu).toBeTruthy();
    expect(menu.querySelector('h2')?.textContent).toBe('Para tibiales');
    expect(contenedor.querySelectorAll('path.pf-m[data-musculo="tibiales"].sel.n4').length).toBeGreaterThan(0);
  });

  it('muestra directos al tocar un músculo, deja los indirectos plegados y resalta el ejercicio tocado', async () => {
    expect(menuEjercicios(contenedor)).toBeNull();
    await tocar(contenedor.querySelector('path.pf-m[data-musculo="pecho"]')!);
    const menu = menuEjercicios(contenedor)!;
    expect(menu).toBeTruthy();
    expect(menu.querySelector('h2')?.textContent).toBe('Para pecho');
    expect(menu.textContent).toContain('Press de banca');
    expect(menu.textContent).not.toContain('Flexión cerrada para tríceps');
    expect(menu.textContent).not.toContain('Sin registrar');
    expect(textoBotones(menu)).not.toContain('Ver');

    const botonMas = menu.querySelector('.pf-mas')!;
    expect(botonMas.textContent).toContain('También lo trabajan');
    expect(botonMas.getAttribute('aria-expanded')).toBe('false');
    await tocar(botonMas);
    expect(menu.textContent).toContain('Flexión cerrada para tríceps');

    // Tocar un ejercicio ilumina sus músculos en el cuerpo.
    const filaIndirecta = Array.from(menu.querySelectorAll<HTMLButtonElement>('ul button')).find(b => b.textContent?.includes('Flexión cerrada para tríceps'))!;
    await tocar(filaIndirecta);
    expect(contenedor.querySelectorAll('path.pf-m.principal[data-musculo="triceps"]').length).toBeGreaterThan(0);
    expect(contenedor.querySelectorAll('path.pf-m.secundario[data-musculo="pecho"]').length).toBeGreaterThan(0);
  });

  it('devuelve la vista limpia sin selección al volver a tocar el músculo o pulsar Cerrar', async () => {
    const pecho = () => contenedor.querySelector('path.pf-m[data-musculo="pecho"]')!;

    // Incluso si había un ejercicio resaltado, retoque sobre el músculo cierra todo.
    await tocar(pecho());
    await tocar(menuEjercicios(contenedor)!.querySelector('.pf-menu li button')!);
    expect(contenedor.querySelector('.pf-m.principal')).toBeTruthy();
    await tocar(pecho());
    expect(menuEjercicios(contenedor)).toBeNull();
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(contenedor.querySelector('.pf-m.principal')).toBeNull();
    expect(contenedor.querySelectorAll('path.pf-m[data-musculo="pecho"].n0').length).toBeGreaterThan(0);

    // También con el botón X del panel.
    await tocar(contenedor.querySelector('path.pf-m[data-musculo="triceps"]')!);
    expect(menuEjercicios(contenedor)).toBeTruthy();
    await tocar(contenedor.querySelector('button[aria-label="Cerrar ejercicios"]')!);
    expect(menuEjercicios(contenedor)).toBeNull();
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
  });

  it('permite tocar músculos de espalda usando «Ver espalda» sin necesidad de chips', async () => {
    expect(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')).toBeNull();
    const botonGirar = contenedor.querySelector('.pf-pie-mapa button')!;
    expect(botonGirar.textContent).toContain('Ver espalda');
    await tocar(botonGirar);
    expect(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')).toBeTruthy();
    await tocar(contenedor.querySelector('path.pf-m[data-musculo="dorsales"]')!);
    const menu = menuEjercicios(contenedor)!;
    expect(menu.querySelector('h2')?.textContent).toBe('Para dorsales');
    expect(menu.textContent).toContain('Remo sentado en polea');
  });

  it('abre la escalera de rangos desde la tarjeta general sin elegir músculo ni abrir ejercicios', async () => {
    await tocar(contenedor.querySelector('.pf-rango')!);
    const escalera = contenedor.querySelector('section.pf-menu.pf-rangos')!;
    expect(escalera).toBeTruthy();
    expect(Array.from(escalera.querySelectorAll('li b')).map(b => b.textContent))
      .toEqual(['Latente', 'Despertado', 'Cazador', 'Monarca', 'Absoluto']);
    expect(contenedor.querySelector('.pf-m.sel')).toBeNull();
    expect(menuEjercicios(contenedor)).toBeNull();

    await tocar(contenedor.querySelector('button[aria-label="Cerrar rangos"]')!);
    expect(contenedor.querySelector('.pf-menu')).toBeNull();
  });
});
