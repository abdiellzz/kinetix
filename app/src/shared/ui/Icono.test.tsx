// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Layout from '../../app/Layout';
import {
  Icono, IconoAscenso, IconoCardio, IconoCristal, IconoDescanso, IconoEnergia,
  IconoFuerza, IconoInsignia, IconoMisiones, IconoPerfil, IconoPortal, IconoRacha, IconoEntrenar,
} from './Icono';
import { NOMBRES_ICONO, TAMANOS_ICONO } from './iconoConfig';
import { useSubidaReal } from './useSubidaReal';

describe('Set centralizado de iconos Kinetix', () => {
  let contenedor: HTMLDivElement;
  let root: Root;
  let reducedMotion = false;

  const montar = async (jsx: ReactNode) => {
    await act(async () => { root.render(jsx); });
  };

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    sessionStorage.clear();
    reducedMotion = false;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (consulta: string) => ({
        matches: reducedMotion && consulta.includes('prefers-reduced-motion'),
        media: consulta, onchange: null,
        addListener: () => {}, removeListener: () => {},
        addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
      }),
    });
    contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    root = createRoot(contenedor);
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    contenedor.remove();
  });

  it('exporta y renderiza los 12 iconos con viewBox 24, currentColor, trazo 1.8 y fondo transparente', async () => {
    expect([...NOMBRES_ICONO].sort()).toEqual([
      'ascenso', 'cardio', 'cristal', 'descanso', 'energia', 'entrenar',
      'fuerza', 'insignia', 'misiones', 'perfil', 'portal', 'racha',
    ]);
    await montar(<div>{NOMBRES_ICONO.map(n => <Icono key={n} nombre={n} />)}</div>);
    const svgs = Array.from(contenedor.querySelectorAll('svg'));
    expect(svgs).toHaveLength(12);
    for (const s of svgs) {
      expect(s.getAttribute('viewBox')).toBe('0 0 24 24');
      expect(s.getAttribute('stroke')).toBe('currentColor');
      expect(s.getAttribute('stroke-width')).toBe('1.8');
      expect(s.getAttribute('fill')).toBe('none');
      expect(s.getAttribute('aria-hidden')).toBe('true');
      expect(s.querySelector('rect')).toBeNull();
      expect(s.getAttribute('width')).toBe('20');
    }
    const rombo = svgs[8]?.querySelector('path[stroke="none"]');
    expect(rombo?.getAttribute('fill')).toBe('currentColor');
  });

  it('centraliza los tamaños pedidos (secundarios 18–20, navegación 22–24, principal 26–28)', async () => {
    expect(TAMANOS_ICONO.compacto).toBe(18);
    expect(TAMANOS_ICONO.secundario).toBe(20);
    expect(TAMANOS_ICONO.nav).toBeGreaterThanOrEqual(22);
    expect(TAMANOS_ICONO.nav).toBeLessThanOrEqual(24);
    expect(TAMANOS_ICONO.principal).toBeGreaterThanOrEqual(26);
    expect(TAMANOS_ICONO.principal).toBeLessThanOrEqual(28);

    await montar(<div>
      <Icono nombre="misiones" tamano="secundario" tono="inactivo" />
      <Icono nombre="perfil" tamano="nav" tono="activo" />
      <Icono nombre="entrenar" tamano="principal" />
      <Icono nombre="racha" tamano="compacto" />
    </div>);
    const svgs = contenedor.querySelectorAll('svg');
    expect(svgs[0]?.getAttribute('width')).toBe('20');
    expect(svgs[0]?.classList.contains('kx-ico-inactivo')).toBe(true);
    expect(svgs[1]?.getAttribute('width')).toBe('24');
    expect(svgs[1]?.classList.contains('kx-ico-activo')).toBe(true);
    expect(svgs[2]?.getAttribute('width')).toBe('28');
    expect(svgs[3]?.getAttribute('width')).toBe('18');
  });

  it('expone también los 12 componentes con nombre', async () => {
    await montar(<div>
      <IconoEntrenar /><IconoFuerza /><IconoCardio /><IconoDescanso />
      <IconoPortal /><IconoMisiones /><IconoEnergia /><IconoRacha />
      <IconoInsignia /><IconoAscenso /><IconoCristal /><IconoPerfil />
    </div>);
    expect(contenedor.querySelectorAll('svg')).toHaveLength(12);
  });

  it('dock mantiene sus 5 posiciones, rutas e icono social sin punto naranja', async () => {
    await montar(<MemoryRouter initialEntries={['/progreso']}><Layout /></MemoryRouter>);
    const dock = contenedor.querySelector('nav.dock')!;
    expect(dock).not.toBeNull();
    const hijos = Array.from(dock.children);
    expect(hijos).toHaveLength(5);
    expect(hijos[2]?.classList.contains('dock-go')).toBe(true);
    expect(hijos[2]?.getAttribute('aria-label')).toBe('Entrenar');
    expect(hijos[2]?.querySelector('svg')?.getAttribute('width')).toBe('28');

    const links = Array.from(dock.querySelectorAll('a.dock-tab'));
    expect(links.map(a => a.getAttribute('href'))).toEqual(['/', '/feed', '/progreso', '/perfil']);
    expect(links.map(a => a.querySelector('span')?.textContent)).toEqual(['Hoy', 'Feed', 'Progreso', 'Perfil']);
    expect(links[2]?.getAttribute('href')).toBe('/progreso');
    expect(dock.querySelector('.dock-dot')).toBeNull();
    for (const l of links) expect(l.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(links[0]?.querySelector('svg.kx-icono')?.getAttribute('width')).toBe('24');
  });

  function IndicadorPrueba({ valor }: { valor?: number }) {
    const sube = useSubidaReal('prueba', valor);
    return <output data-sube={sube ? '1' : '0'}>{sube ? 'si' : 'no'}</output>;
  }

  it('ascenso solo anima tras subida real posterior a la referencia de sesión, nunca en carga inicial', async () => {
    const leer = () => contenedor.querySelector('output')?.getAttribute('data-sube');

    // Sin referencia de sesión previa: primera carga real, jamás anima.
    await montar(<IndicadorPrueba valor={10} />);
    expect(leer()).toBe('0');
    expect(sessionStorage.getItem('kx-ascenso:prueba')).toBe('10');

    // Datos tardíos tras recarga limpia de sesión: undefined -> valor tampoco anima.
    await montar(<></>);
    sessionStorage.clear();
    await montar(<IndicadorPrueba />);
    await montar(<IndicadorPrueba valor={25} />);
    expect(leer()).toBe('0');
    expect(sessionStorage.getItem('kx-ascenso:prueba')).toBe('25');

    // Sesión limpia: referencia 10 en la primera vista y subida real a 14 tras volver a montar.
    await montar(<></>);
    sessionStorage.clear();
    await montar(<IndicadorPrueba valor={10} />);
    expect(leer()).toBe('0');

    await montar(<></>);
    await montar(<IndicadorPrueba valor={14} />);
    expect(leer()).toBe('1');

    // Vuelve a montar o recarga con el mismo valor ya registrado: no repite la animación.
    await montar(<></>);
    await montar(<IndicadorPrueba valor={14} />);
    expect(leer()).toBe('0');

    // Con prefers-reduced-motion respetado, subir tampoco activa animación.
    await montar(<></>);
    reducedMotion = true;
    await montar(<IndicadorPrueba valor={20} />);
    expect(leer()).toBe('0');
    expect(sessionStorage.getItem('kx-ascenso:prueba')).toBe('20');
  });
});
