import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { useSesion } from '../features/auth/useSesion';
import Login from '../features/auth/Login';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: true },
  },
});

// Modo local: sin Supabase real (valores de relleno en .env.local) no hay login
// posible, así que la app va directa al prototipo. Al poner las variables reales
// (ver .env.example) vuelve el flujo normal: sesión → Login → app.
const esLocal = (import.meta.env.VITE_SUPABASE_URL ?? '').includes('127.0.0.1') || (import.meta.env.VITE_SUPABASE_URL ?? '').includes('localhost');

export default function App() {
  const sesion = useSesion();

  useEffect(() => {
    if (esLocal && !window.location.pathname.startsWith('/prototipo')) {
      window.location.replace('/prototipo');
    }
  }, []);

  if (esLocal) {
    // en /prototipo no hace falta sesión; cualquier otra ruta el efecto redirige
    if (!window.location.pathname.startsWith('/prototipo')) return null;
    return (
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
  }

  if (sesion === undefined) {
    return (
      <main style={{ padding: 24, textAlign: 'center', color: '#8d96a3', fontFamily: 'system-ui' }}>
        Cargando…
      </main>
    );
  }
  return (
    <QueryClientProvider client={queryClient}>
      {sesion ? <RouterProvider router={router} /> : <Login />}
    </QueryClientProvider>
  );
}
