import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

const crearClienteConsultas = () => new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: true },
  },
});

function ProveedorConsultas({ children }: { children: ReactNode }) {
  const [cliente] = useState(crearClienteConsultas);
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}

export function ConsultasPorIdentidad({ identidad, children }: { identidad: string | null; children: ReactNode }) {
  const clave = identidad === null ? 'sin-sesion' : `usuario:${identidad}`;
  return <ProveedorConsultas key={clave}>{children}</ProveedorConsultas>;
}
