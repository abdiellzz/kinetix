// Rutas de la app. Cada función nueva agrega su ruta acá y, si va en la barra, su pestaña en Layout.
// Cada pantalla va en su propio chunk: la primera carga no trae el coach ni el plan.
/* oxlint-disable react/only-export-components */
import { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import Layout from './Layout';
import { Cargando } from '../shared/ui/ui';

const HoyPage = lazy(() => import('../features/entreno/HoyPage'));
const EntrenarPage = lazy(() => import('../features/entreno/EntrenarPage'));
const EditorRutinaPage = lazy(() => import('../features/entreno/EditorRutinaPage'));
const SesionPage = lazy(() => import('../features/entreno/SesionPage'));
const ProgresoPage = lazy(() => import('../features/progreso/ProgresoPage'));
const EjercicioPage = lazy(() => import('../features/progreso/EjercicioPage'));
const CoachPage = lazy(() => import('../features/coach/CoachPage'));
const CuerpoPage = lazy(() => import('../features/cuerpo/CuerpoPage'));
const PlanPage = lazy(() => import('../features/plan/PlanPage'));
const FeedPage = lazy(() => import('../features/social/FeedPage'));
const PerfilPage = lazy(() => import('../features/perfil/PerfilPage'));
const PrototipoPage = lazy(() => import('../features/prototipo/PrototipoPage'));

const conCarga = (C: React.ComponentType) => (
  <Suspense fallback={<Cargando />}>
    <C />
  </Suspense>
);

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: conCarga(HoyPage) },
      { path: 'entrenar', element: conCarga(EntrenarPage) },
      { path: 'entrenar/nueva', element: conCarga(EditorRutinaPage) },
      { path: 'entrenar/editar/:rutinaId', element: conCarga(EditorRutinaPage) },
      { path: 'entrenar/sesion/:entrenoId', element: conCarga(SesionPage) },
      { path: 'feed', element: conCarga(FeedPage) },
      { path: 'progreso', element: conCarga(ProgresoPage) },
      { path: 'progreso/:ejercicioId', element: conCarga(EjercicioPage) },
      { path: 'coach', element: conCarga(CoachPage) },
      { path: 'cuerpo', element: conCarga(CuerpoPage) },
      { path: 'plan', element: conCarga(PlanPage) },
      { path: 'perfil', element: conCarga(PerfilPage) },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  // Prototipo UX (datos simulados, sin backend): ecosistema entreno+nutrición, nav tipo Hevy, animaciones.
  { path: 'prototipo', element: conCarga(PrototipoPage) },
]);
