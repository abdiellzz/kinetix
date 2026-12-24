import { RouterProvider } from 'react-router';
import { useSesion } from '../features/auth/useSesion';
import Login from '../features/auth/Login';
import { ConsultasPorIdentidad } from './ConsultasPorIdentidad';
import { router } from './router';

export default function App() {
  const sesion = useSesion();

  if (sesion === undefined) {
    return (
      <main style={{ padding: 24, textAlign: 'center', color: '#8d96a3', fontFamily: 'system-ui' }}>
        Cargando…
      </main>
    );
  }
  return (
    <ConsultasPorIdentidad identidad={sesion?.user.id ?? null}>
      {sesion ? <RouterProvider router={router} /> : <Login />}
    </ConsultasPorIdentidad>
  );
}
