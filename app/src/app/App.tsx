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

export default function App() {
  const sesion = useSesion();
  if (sesion === undefined) return null; // un instante, mientras Supabase lee la sesión guardada
  return (
    <QueryClientProvider client={queryClient}>
      {sesion ? <RouterProvider router={router} /> : <Login />}
    </QueryClientProvider>
  );
}
