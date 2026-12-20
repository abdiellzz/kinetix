import { useMemo } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { usePerfil } from '../social/api';
import AvatarGym from './AvatarGym';
import { actividadPorMusculo, MUSCULOS, rangoMuscular } from './musculos';
import './perfil.css';

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  const datos = useMemo(() => actividadPorMusculo(
    historial.data?.porEjercicio ?? {},
    Object.fromEntries(Object.entries(plan.data?.plan.ejercicios ?? {}).map(([id, e]) => [id, e.nombre])),
  ), [historial.data, plan.data]);
  const niveles = useMemo(() => Object.fromEntries(
    MUSCULOS.map(m => [m.id, rangoMuscular(datos[m.id]?.puntaje30 ?? 0).nivel]),
  ), [datos]);
  const nombre = perfil.data?.nombre || 'Atleta';
  const inicial = nombre.slice(0, 1).toUpperCase();

  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;


  return (
    <Pantalla titulo="Mi perfil" sobre="TU CUERPO · TU PROGRESO">
      <div className="pf-portada">
        <div className="pf-portada-orbe" aria-hidden="true" />
        <div className="pf-identidad">
          <div className="pf-avatar">{inicial}</div>
          <div><span className="pf-eyebrow">PERFIL DE ENTRENAMIENTO</span><h2>{nombre}</h2><p>@{perfil.data?.usuario ?? 'atleta'} · {historial.data.entrenos.length} entrenos</p></div>
          <span className="pf-nivel-global">NIVEL<br /><b>{historial.data.entrenos.length ? 'EN MARCHA' : 'INICIO'}</b></span>
        </div>
        <div className="pf-resumen"><span><b>{Object.values(datos).filter(d => d.series30 > 0).length}</b><small>zonas activas</small></span><span><b>{Object.values(datos).reduce((n, d) => n + d.series30, 0)}</b><small>series · 30 días</small></span><span><b>{historial.data.entrenos.length}</b><small>entrenos</small></span></div>
      </div>

      <section className="pf-panel pf-lamina-panel">
        <div className="pf-lamina-scroll"><AvatarGym niveles={niveles} /></div>
      </section>

      <section className="pf-herramientas" aria-label="Más herramientas">
        <NavLink to="/cuerpo">Medidas corporales</NavLink>
        <NavLink to="/plan">Plan y nutrición</NavLink>
        <NavLink to="/coach">Coach</NavLink>
      </section>
    </Pantalla>
  );
}
