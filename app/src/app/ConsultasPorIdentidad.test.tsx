// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConsultasPorIdentidad } from './ConsultasPorIdentidad';

function CapturarCliente({ alCapturar }: { alCapturar: (cliente: QueryClient) => void }) {
  const cliente = useQueryClient();
  useEffect(() => alCapturar(cliente), [alCapturar, cliente]);
  return null;
}

describe('ConsultasPorIdentidad', () => {
  let contenedor: HTMLDivElement;
  let root: Root;
  let clienteActual: QueryClient | undefined;

  const capturar = (cliente: QueryClient) => {
    clienteActual = cliente;
  };

  const montar = async (identidad: string | null) => {
    await act(async () => {
      root.render(
        <ConsultasPorIdentidad identidad={identidad}>
          <CapturarCliente alCapturar={capturar} />
        </ConsultasPorIdentidad>,
      );
    });
    expect(clienteActual).toBeDefined();
    return clienteActual!;
  };

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    clienteActual = undefined;
    contenedor = document.createElement('div');
    document.body.appendChild(contenedor);
    root = createRoot(contenedor);
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    contenedor.remove();
  });

  it('descarta datos privados entre cierre de sesión y otra cuenta', async () => {
    const clienteA = await montar('usuario-a');
    clienteA.setQueryData(['perfil'], { nombre: 'Privado A' });

    const clienteAnonimo = await montar(null);
    expect(clienteAnonimo).not.toBe(clienteA);
    expect(clienteAnonimo.getQueryData(['perfil'])).toBeUndefined();

    const clienteB = await montar('usuario-b');
    expect(clienteB).not.toBe(clienteAnonimo);
    expect(clienteB.getQueryData(['perfil'])).toBeUndefined();

    clienteB.setQueryData(['perfil'], { nombre: 'Privado B' });
    expect(clienteB.getQueryData(['perfil'])).toEqual({ nombre: 'Privado B' });
  });

  it('conserva la caché de la misma cuenta y aísla un cambio directo', async () => {
    const clienteA = await montar('usuario-a');
    clienteA.setQueryData(['documento', 'perfil'], { contenido: 'Datos A' });

    const mismoClienteA = await montar('usuario-a');
    expect(mismoClienteA).toBe(clienteA);
    expect(mismoClienteA.getQueryData(['documento', 'perfil'])).toEqual({ contenido: 'Datos A' });

    const clienteB = await montar('usuario-b');
    expect(clienteB).not.toBe(clienteA);
    expect(clienteB.getQueryData(['documento', 'perfil'])).toBeUndefined();
  });
});
