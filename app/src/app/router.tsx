// Rutas de la app. Cada función nueva agrega su ruta acá y, si va en la barra, su pestaña en Layout.
import { createBrowserRouter, Navigate } from 'react-router';
import Layout from './Layout';
import HoyPage from '../features/entreno/HoyPage';
import ProgresoPage from '../features/progreso/ProgresoPage';
import EjercicioPage from '../features/progreso/EjercicioPage';
import CoachPage from '../features/coach/CoachPage';
import CuerpoPage from '../features/cuerpo/CuerpoPage';
import PlanPage from '../features/plan/PlanPage';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HoyPage /> },
      { path: 'progreso', element: <ProgresoPage /> },
      { path: 'progreso/:ejercicioId', element: <EjercicioPage /> },
      { path: 'coach', element: <CoachPage /> },
      { path: 'cuerpo', element: <CuerpoPage /> },
      { path: 'plan', element: <PlanPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
