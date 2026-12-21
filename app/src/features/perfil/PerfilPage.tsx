import { useMemo, useState } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { usePerfil } from '../social/api';
import type { Vista } from './figura';
import MapaMuscular from './MapaMuscular';
import { actividadPorEjercicio, actividadPorMusculo, ejerciciosDeMusculo, MUSCULOS, rangoMuscular, type MusculoId } from './musculos';
import './perfil.css';

const cifra = (n: number) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  const [musculo, setMusculo] = useState<MusculoId | null>(null);
  const [vista, setVista] = useState<Vista>('frente');

  // Ejercicios del catálogo activo más los que tienen historial aunque ya no estén en el plan.
  const nombres = useMemo(() => {
    const registros = historial.data?.porEjercicio ?? {};
    return Object.fromEntries(Object.entries(plan.data?.catalogo ?? {}).filter(([id, e]) => e.activo || registros[id]).map(([id, e]) => [id, e.nombre]));
  }, [plan.data, historial.data]);
  const datos = useMemo(() => actividadPorMusculo(historial.data?.porEjercicio ?? {}, nombres), [historial.data, nombres]);
  const porEjercicio = useMemo(() => actividadPorEjercicio(historial.data?.porEjercicio ?? {}), [historial.data]);
  const niveles = useMemo(() => Object.fromEntries(
    MUSCULOS.map(m => [m.id, rangoMuscular(datos[m.id].puntaje30).nivel]),
  ) as Record<MusculoId, number>, [datos]);

  const ejercicios = useMemo(() => {
    if (!musculo) return { directos: [], indirectos: [] };
    const { directos, indirectos } = ejerciciosDeMusculo(musculo, nombres);
    const porSeries = (a: string, b: string) => (porEjercicio[b]?.series30 ?? 0) - (porEjercicio[a]?.series30 ?? 0) || (nombres[a] ?? a).localeCompare(nombres[b] ?? b, 'es');
    return { directos: directos.sort(porSeries), indirectos: indirectos.sort(porSeries) };
  }, [musculo, nombres, porEjercicio]);

  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;

  const entrenos = historial.data.entrenos.length;
  const nombre = perfil.data?.nombre || 'Atleta';
  const info = musculo ? MUSCULOS.find(m => m.id === musculo) : undefined;
  const actividad = musculo ? datos[musculo] : null;
  const rango = actividad ? rangoMuscular(actividad.puntaje30) : null;

  // Selección exclusiva en la figura: tocar el grupo elegido de nuevo lo suelta.
  const tocarMusculo = (id: MusculoId) => setMusculo(actual => (actual === id ? null : id));
  const cerrarSeleccion = () => setMusculo(null);
  const cambiarVista = (nueva: Vista) => {
    if (nueva === vista) return;
    setVista(nueva);
    setMusculo(null);
  };

  const fila = (id: string, directo: boolean) => {
    const titulo = nombres[id] ?? id;
    const series = directo ? porEjercicio[id]?.series30 ?? 0 : 0;
    return (
      <li key={id} className="pf-ejercicio-item">
        <span>{titulo}</span>
        {series > 0 && <small>{series} {series === 1 ? 'serie' : 'series'}</small>}
      </li>
    );
  };

  return (
    <Pantalla
      titulo="Mi perfil"
      sobre="TU CUERPO · TU PROGRESO"
      accion={(
        <div className="pf-identidad">
          <div><b>{nombre}</b><small>@{perfil.data?.usuario ?? 'atleta'}</small></div>
          <span className="pf-inicial" aria-hidden="true">{nombre.slice(0, 1).toUpperCase()}</span>
        </div>
      )}
    >
      <div className="pf-perfil">
        <div className="pf-cifras">
          <span><b>{Object.values(datos).filter(d => d.series30 > 0).length}</b><small>zonas activas</small></span>
          <span><b>{Object.values(datos).reduce((n, d) => n + d.series30, 0)}</b><small>series · 30 días</small></span>
          <span><b>{entrenos}</b><small>entrenos</small></span>
        </div>

        <section className="pf-mapa" aria-label="Mapa muscular">
          <div className="pf-vistas" role="group" aria-label="Vista">
            <button type="button" aria-pressed={vista === 'frente'} onClick={() => cambiarVista('frente')}>Frente</button>
            <button type="button" aria-pressed={vista === 'espalda'} onClick={() => cambiarVista('espalda')}>Espalda</button>
          </div>
          <div className="pf-figura">
            <MapaMuscular vista={vista} niveles={niveles} seleccionado={musculo} alTocar={tocarMusculo} />
          </div>
        </section>

        {musculo && info && actividad && rango ? (
          <div className={`pf-resumen-mapa pf-resumen-sel n${rango.nivel}`} aria-live="polite">
            <div className="pf-resumen-nombre">
              <p className="pf-eyebrow">{info.grupo}</p>
              <h2 className={info.nombre.length > 10 ? 'largo' : undefined}>{info.nombre}</h2>
            </div>
            <div className="pf-resumen-datos">
              <p className="pf-rango"><i aria-hidden="true" />{rango.nombre}</p>
              <p className="pf-resumen-series">{cifra(actividad.puntaje30)} series eq. · 30 días</p>
            </div>
          </div>
        ) : (
          <div className="pf-resumen-mapa pf-resumen-libre" aria-live="polite">
            <h2 className="pf-mensaje-inicial">MAPA COMPLETO · Toca un músculo</h2>
          </div>
        )}

        <p className="pf-leyenda">
          {['Sin datos', 'Base', 'Constante', 'Fuerte', 'Énfasis'].map((texto, n) => (
            <span key={texto} className={rango?.nivel === n && musculo ? 'actual' : undefined}><i className={`n${n}`} aria-hidden="true" />{texto}</span>
          ))}
        </p>

        {musculo && info && (
          <section className={`pf-bandeja n${rango?.nivel ?? 0}`} aria-labelledby="pf-bandeja-titulo">
            <div className="pf-bandeja-cab">
              <div>
                <h2 id="pf-bandeja-titulo">Ejercicios para {info.nombre.toLowerCase()}</h2>
                <p className="pf-bandeja-sub">Series de los últimos 30 días</p>
              </div>
              <button type="button" className="pf-cerrar" onClick={cerrarSeleccion} aria-label="Cerrar panel de ejercicios">
                <span>Cerrar</span>
                <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
            {ejercicios.directos.length > 0 && (
              <div className="pf-grupo-ejercicios">
                <p className="pf-eyebrow">TRABAJO DIRECTO</p>
                <ul>{ejercicios.directos.map(id => fila(id, true))}</ul>
              </div>
            )}
            {ejercicios.indirectos.length > 0 && (
              <div className="pf-grupo-ejercicios">
                <p className="pf-eyebrow">TRABAJO INDIRECTO · CUENTA MEDIA SERIE</p>
                <ul className="pf-indirectos">{ejercicios.indirectos.map(id => fila(id, false))}</ul>
              </div>
            )}
            {!ejercicios.directos.length && !ejercicios.indirectos.length && (
              <p className="pf-sin-ejercicios">Todavía no tienes ejercicios para esta zona. Cuando crees uno, se asigna según su nombre.</p>
            )}
          </section>
        )}

        <section className="pf-herramientas" aria-label="Más herramientas">
          <NavLink to="/cuerpo">Medidas corporales</NavLink>
          <NavLink to="/plan">Plan y nutrición</NavLink>
          <NavLink to="/coach">Coach</NavLink>
        </section>
      </div>
    </Pantalla>
  );
}
