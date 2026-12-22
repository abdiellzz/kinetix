import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icono } from '../shared/ui/Icono';
import './layout.css';

// Dock de 5 posiciones y funciones fijas. «Hoy» usa fuerza, el botón central «Entrenar»
// usa entrenar, «Progreso» usa ascenso y «Perfil» usa perfil. «Feed» conserva su icono
// social de corazón (es comunidad, no cardio) y ya no lleva el punto naranja fijo.
const ICONO_FEED = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </svg>
);

const TABS_IZQ: { to: string; label: string; end?: boolean; icono: ReactNode }[] = [
  { to: '/', label: 'Hoy', end: true, icono: <Icono nombre="fuerza" tamano="nav" /> },
  { to: '/feed', label: 'Feed', icono: ICONO_FEED },
];

const TABS_DER: { to: string; label: string; end?: boolean; icono: ReactNode }[] = [
  { to: '/progreso', label: 'Progreso', icono: <Icono nombre="ascenso" tamano="nav" /> },
  { to: '/perfil', label: 'Perfil', icono: <Icono nombre="perfil" tamano="nav" /> },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const enEntrenar = location.pathname.startsWith('/entrenar');
  return (
    <>
      <Outlet />
      <nav className="dock" aria-label="Navegación principal">
        {TABS_IZQ.map(t => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
            {t.icono}<span>{t.label}</span>
          </NavLink>
        ))}
        <button type="button" className={`dock-go${enEntrenar ? ' activo' : ''}`} aria-label="Entrenar" aria-current={enEntrenar ? 'page' : undefined} onClick={() => navigate('/entrenar')}>
          <Icono nombre="entrenar" tamano="principal" /><b className="dock-go-label">Entrenar</b>
        </button>
        {TABS_DER.map(t => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
            {t.icono}<span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
