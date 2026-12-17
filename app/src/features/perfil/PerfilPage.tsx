import { useMemo, useState } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { usePerfil } from '../social/api';
import { actividadPorMusculo, colorPorRecencia, MUSCULOS, rangoMuscular, type MusculoId } from './musculos';
import LAMINA from './lamina-muscular.svg?raw';
import './perfil.css';

function crearLamina(datos: ReturnType<typeof actividadPorMusculo>, nombre: string, seleccionado: MusculoId): string {
  const doc = new DOMParser().parseFromString(LAMINA, 'image/svg+xml');
  const svg = doc.documentElement;
  for (const m of MUSCULOS) {
    const actividad = datos[m.id];
    const heat = colorPorRecencia(actividad.ultima);
    svg.querySelectorAll(`[data-zone="${m.id}"]`).forEach(zona => {
      zona.setAttribute('data-heat', heat);
      zona.setAttribute('fill', `url(#${heat === 'reciente' ? 'n3' : heat === 'activo' ? 'n2' : heat === 'antiguo' ? 'n1' : 'n0'})`);
      zona.setAttribute('fill', `url(#${heat === 'reciente' ? 'n3' : heat === 'activo' ? 'n2' : heat === 'antiguo' ? 'n1' : 'n0'})`);
      zona.setAttribute('data-selected', String(seleccionado === m.id));
      zona.setAttribute('role', 'button');
      zona.setAttribute('tabindex', '0');
      zona.setAttribute('aria-label', `${m.nombre}, ${actividad.series30} series, rango ${rangoMuscular(actividad.series30).nombre}`);
    });
  }
  svg.setAttribute('aria-label', `Mapa muscular de ${nombre}, vistas anterior y posterior; colores según recencia y series por grupo en los últimos 30 días.`);
  return new XMLSerializer().serializeToString(svg);
}

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  const [seleccionado, setSeleccionado] = useState<MusculoId>('pecho');
  const datos = useMemo(() => actividadPorMusculo(
    historial.data?.porEjercicio ?? {},
    Object.fromEntries(Object.entries(plan.data?.plan.ejercicios ?? {}).map(([id, e]) => [id, e.nombre])),
  ), [historial.data, plan.data]);
  const niveles = useMemo(() => Object.fromEntries(MUSCULOS.map(m => [m.id, rangoMuscular(datos[m.id].series30)])) as Record<MusculoId, ReturnType<typeof rangoMuscular>>, [datos]);
  const estados = useMemo(() => Object.fromEntries(MUSCULOS.map(m => [m.id, colorPorRecencia(datos[m.id].ultima)])) as Record<MusculoId, string>, [datos]);
  const nombre = perfil.data?.nombre || 'Atleta';
  const inicial = nombre.slice(0, 1).toUpperCase();
  const lamina = useMemo(() => crearLamina(datos, nombre, seleccionado), [datos, nombre, seleccionado]);

  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;

  const activo = MUSCULOS.find(m => m.id === seleccionado)!;
  const ultimo = datos[seleccionado].ultima;
  const fechaUltima = ultimo ? new Date(`${ultimo}T12:00:00`).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' }) : 'Sin entrenar';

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
        <div className="pf-lamina-scroll"><div className="pf-lamina" dangerouslySetInnerHTML={{ __html: lamina }} onClick={e => { const zona = (e.target as Element).closest<SVGPathElement>('[data-zone]'); const id = zona?.getAttribute('data-zone'); if (id) setSeleccionado(id as MusculoId); }} onKeyDown={e => { if (e.key !== 'Enter' && e.key !== ' ') return; const zona = (e.target as Element).closest<SVGPathElement>('[data-zone]'); const id = zona?.getAttribute('data-zone'); if (id) { e.preventDefault(); setSeleccionado(id as MusculoId); } }} /></div>
      </section>

      <section className="pf-rango" aria-live="polite">
        <div className="pf-rango-icono">{activo.nombre.slice(0, 1)}</div>
        <div className="pf-rango-info"><span className="pf-eyebrow">RANGO MUSCULAR · {activo.grupo.toUpperCase()}</span><h2>{activo.nombre} <b>{niveles[seleccionado].nombre}</b></h2><p>{datos[seleccionado].series30} series este mes · última sesión: {fechaUltima}</p><div className="pf-segmentos" aria-label={`Nivel ${niveles[seleccionado].nivel} de 4`}>{[1, 2, 3, 4].map(n => <i key={n} className={n <= niveles[seleccionado].nivel ? 'lleno' : ''} />)}</div><small>{niveles[seleccionado].detalle}</small></div>
      </section>

      <section className="pf-lista"><div className="pf-panel-cab"><div><span className="pf-eyebrow">TODAS LAS ZONAS</span><h2>Rangos por músculo</h2></div><span className="pf-dot">ÚLTIMOS 30 DÍAS</span></div>
        <div className="pf-musculos">{MUSCULOS.map(m => <button key={m.id} className={seleccionado === m.id ? 'pf-musculo seleccionado' : 'pf-musculo'} onClick={() => setSeleccionado(m.id)}><span className={`pf-mini ${estados[m.id]}`} /><span><b>{m.nombre}</b><small>{datos[m.id].series30} series · {niveles[m.id].nombre}</small></span><span className="pf-barra"><i style={{ width: `${niveles[m.id].nivel * 25}%` }} /></span><strong>{niveles[m.id].nivel}/4</strong></button>)}</div>
      </section>
      <section className="pf-herramientas" aria-label="Más herramientas">
        <NavLink to="/cuerpo">Medidas corporales</NavLink>
        <NavLink to="/plan">Plan y nutrición</NavLink>
        <NavLink to="/coach">Coach</NavLink>
      </section>
      <p className="pf-nota">Los rangos reflejan volumen de entrenamiento de los últimos 30 días, no una evaluación médica ni una medida directa de fuerza.</p>
    </Pantalla>
  );
}
