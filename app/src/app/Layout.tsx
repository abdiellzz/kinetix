import { NavLink, Outlet, useNavigate } from 'react-router';
import './layout.css';

const ICONOS = {
  hoy: <path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  feed: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  entrenar: <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />,
  progreso: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7" /></>,
};

const TABS = [
  { to: '/', label: 'Hoy', icon: ICONOS.hoy, end: true },
  { to: '/feed', label: 'Feed', icon: ICONOS.feed },
  { to: '/progreso', label: 'Progreso', icon: ICONOS.progreso },
  { to: '/perfil', label: 'Perfil', icon: ICONOS.perfil },
] as const;

export default function Layout() {
  const navigate = useNavigate();
  return (
    <>
      <Outlet />
      <nav className="dock" aria-label="Navegación principal">
        <NavLink to={TABS[0].to} end className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{TABS[0].icon}</svg><span>{TABS[0].label}</span>
        </NavLink>
        <NavLink to={TABS[1].to} className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{TABS[1].icon}</svg><span>{TABS[1].label}</span><i className="dock-dot" aria-hidden="true" />
        </NavLink>
        <button className="dock-go" aria-label="Entrenar" onClick={() => navigate('/')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS.entrenar}</svg><b className="dock-go-label">Entrenar</b>
        </button>
        <NavLink to={TABS[2].to} className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{TABS[2].icon}</svg><span>{TABS[2].label}</span>
        </NavLink>
        <NavLink to={TABS[3].to} className={({ isActive }) => isActive ? 'dock-tab activa' : 'dock-tab'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{TABS[3].icon}</svg><span>{TABS[3].label}</span>
        </NavLink>
      </nav>
    </>
  );
}
