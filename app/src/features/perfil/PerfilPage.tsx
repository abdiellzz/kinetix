import { useMemo } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { usePerfil } from '../social/api';
import { actividadPorMusculo, colorPorRecencia, MUSCULOS } from './musculos';
import LAMINA from './lamina-muscular.svg?raw';
import './perfil.css';

function crearLamina(datos: ReturnType<typeof actividadPorMusculo>, nombre: string): string {
  const doc = new DOMParser().parseFromString(LAMINA, 'image/svg+xml');
  const svg = doc.documentElement;
  for (const m of MUSCULOS) {
    const actividad = datos[m.id];
    const heat = colorPorRecencia(actividad.ultima);
    svg.querySelectorAll(`[data-zone="${m.id}"]`).forEach(zona => {
      zona.setAttribute('data-heat', heat);
      zona.setAttribute('fill', `url(#${heat === 'reciente' ? 'n3' : heat === 'activo' ? 'n2' : heat === 'antiguo' ? 'n1' : 'n0'})`);
    });
  }
  svg.setAttribute('aria-label', `Mapa muscular de ${nombre}, vistas anterior y posterior; colores según recencia y series por grupo en los últimos 30 días.`);
  return new XMLSerializer().serializeToString(svg);
}

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  const datos = useMemo(() => actividadPorMusculo(
    historial.data?.porEjercicio ?? {},
    Object.fromEntries(Object.entries(plan.data?.plan.ejercicios ?? {}).map(([id, e]) => [id, e.nombre])),
  ), [historial.data, plan.data]);
  const nombre = perfil.data?.nombre || 'Atleta';
  const inicial = nombre.slice(0, 1).toUpperCase();
  const lamina = useMemo(() => crearLamina(datos, nombre), [datos, nombre]);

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
        <div className="pf-lamina-scroll"><div className="pf-lamina" dangerouslySetInnerHTML={{ __html: lamina }} /></div>
      </section>

      <section className="pf-herramientas" aria-label="Más herramientas">
        <NavLink to="/cuerpo">Medidas corporales</NavLink>
        <NavLink to="/plan">Plan y nutrición</NavLink>
        <NavLink to="/coach">Coach</NavLink>
      </section>
    </Pantalla>
  );
}
