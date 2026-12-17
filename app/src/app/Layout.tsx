import { NavLink, Outlet } from 'react-router';
import './layout.css';

// Íconos de trazo propio: livianos y sin dependencias.
const ICONOS = {
  hoy: <path d="M4 10h2v4H4zM7 8h2v8H7zM9 11h6v2H9zM15 8h2v8h-2zM18 10h2v4h-2z" />,
  feed: <path d="M12 20.5S4.5 16 4.5 10.6A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.6C19.5 16 12 20.5 12 20.5Z" fill="none" strokeWidth="2" strokeLinejoin="round" />,
  progreso: <path d="M4 18 9 12l4 3 7-8M15 7h5v5" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  coach: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" fill="none" strokeWidth="2" strokeLinejoin="round" />,
  cuerpo: <path d="M6 20h12M8 20l1-11h6l1 11M12 4v5M9.5 6.5h5" fill="none" strokeWidth="2" strokeLinecap="round" />,
  plan: <path d="M6 4h12v16H6zM9 9h6M9 13h6M9 17h3" fill="none" strokeWidth="2" strokeLinecap="round" />,
  perfil: <path d="M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 21a7 7 0 0 1 14 0" fill="none" strokeWidth="2" strokeLinecap="round" />,
};

const PESTANAS = [
  { a: '/', txt: 'Hoy', icono: ICONOS.hoy, fin: true },
  { a: '/feed', txt: 'Feed', icono: ICONOS.feed },
  { a: '/progreso', txt: 'Progreso', icono: ICONOS.progreso },
  { a: '/coach', txt: 'Coach', icono: ICONOS.coach },
  { a: '/cuerpo', txt: 'Cuerpo', icono: ICONOS.cuerpo },
  { a: '/plan', txt: 'Plan', icono: ICONOS.plan },
  { a: '/perfil', txt: 'Perfil', icono: ICONOS.perfil },
];

export default function Layout() {
  return (
    <>
      <Outlet />
      <nav className="barra" aria-label="Secciones">
        {PESTANAS.map(p => (
          <NavLink key={p.a} to={p.a} end={p.fin} className={({ isActive }) => (isActive ? 'pestana activa' : 'pestana')}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="currentColor">{p.icono}</svg>
            <span>{p.txt}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
