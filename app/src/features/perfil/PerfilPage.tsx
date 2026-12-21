import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { visualEjercicio } from '../entreno/catalogoVisual';
import { usePerfil } from '../social/api';
import { ZONAS, type Vista } from './figura';
import MapaMuscular from './MapaMuscular';
import { actividadPorEjercicio, actividadPorMusculo, asociacionDeEjercicio, ejerciciosDeMusculo, haceCuanto, MUSCULOS, rangoMuscular, type MusculoId } from './musculos';
import './perfil.css';

const NOMBRE = Object.fromEntries(MUSCULOS.map(m => [m.id, m.nombre])) as Record<MusculoId, string>;
const lista = (ids: readonly MusculoId[]) => (ids.length ? ids.map(id => NOMBRE[id]).join(' · ') : 'Ninguno');
const otraVista = (vista: Vista): Vista => (vista === 'frente' ? 'espalda' : 'frente');
const cifra = (n: number) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  // undefined = aún no eligió: se abre en el grupo más trabajado y en la vista donde se ve.
  const [elegido, setElegido] = useState<MusculoId | null | undefined>(undefined);
  const [vistaElegida, setVistaElegida] = useState<Vista | undefined>(undefined);
  const [ejercicio, setEjercicio] = useState<string | null>(null);
  const zonas = useRef<HTMLElement>(null);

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
  const masTrabajado = useMemo(() => MUSCULOS.reduce<MusculoId | null>(
    (mejor, m) => (datos[m.id].puntaje30 > (mejor ? datos[mejor].puntaje30 : 0) ? m.id : mejor), null,
  ), [datos]);

  const musculo = elegido === undefined ? masTrabajado : elegido;
  const vista = vistaElegida ?? (musculo && !ZONAS.frente.includes(musculo) ? 'espalda' : 'frente');
  const ejercicios = useMemo(() => {
    if (!musculo) return { directos: [], indirectos: [] };
    const { directos, indirectos } = ejerciciosDeMusculo(musculo, nombres);
    const porSeries = (a: string, b: string) => (porEjercicio[b]?.series30 ?? 0) - (porEjercicio[a]?.series30 ?? 0) || (nombres[a] ?? a).localeCompare(nombres[b] ?? b, 'es');
    return { directos: directos.sort(porSeries), indirectos: indirectos.sort(porSeries) };
  }, [musculo, nombres, porEjercicio]);

  // El chip de la zona elegida siempre queda a la vista en la fila deslizable.
  useEffect(() => {
    const tira = zonas.current;
    const chip = tira?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!tira || !chip) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tira.scrollTo({ left: chip.offsetLeft - tira.offsetLeft - (tira.clientWidth - chip.offsetWidth) / 2, behavior: quieto ? 'auto' : 'smooth' });
  }, [musculo]);

  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;

  const entrenos = historial.data.entrenos.length;
  const nombre = perfil.data?.nombre || 'Atleta';
  const activo = ejercicio ? asociacionDeEjercicio(ejercicio, nombres[ejercicio] ?? ejercicio) : null;
  const info = musculo ? MUSCULOS.find(m => m.id === musculo) : undefined;

  // Tocar un músculo lo elige (o lo suelta si ya estaba) y gira la figura si está del otro lado.
  const verMusculo = (id: MusculoId) => {
    if (id === musculo && !ejercicio) { setElegido(null); return; }
    setElegido(id);
    setEjercicio(null);
    if (!ZONAS[vista].includes(id)) setVistaElegida(otraVista(vista));
  };
  // Tocar un ejercicio muestra en el cuerpo qué trabaja; gira si su músculo principal no se ve.
  const verEjercicio = (id: string) => {
    if (id === ejercicio) { setEjercicio(null); return; }
    setEjercicio(id);
    const grupos = asociacionDeEjercicio(id, nombres[id] ?? id);
    if (!grupos.principales.some(m => ZONAS[vista].includes(m))) setVistaElegida(otraVista(vista));
  };

  const fila = (id: string, compacta: boolean) => {
    const titulo = nombres[id] ?? id;
    const visual = visualEjercicio(id);
    const actividad = porEjercicio[id];
    const grupos = asociacionDeEjercicio(id, titulo);
    const abierto = id === ejercicio;
    const registro = !actividad?.ultima ? 'Sin registrar todavía'
      : actividad.series30 ? `${actividad.series30} series · ${haceCuanto(actividad.ultima)}` : `Última vez: ${haceCuanto(actividad.ultima)}`;
    return (
      <li key={id} className={`pf-ejercicio${compacta ? ' compacta' : ''}${abierto ? ' abierto' : ''}`}>
        <button type="button" onClick={() => verEjercicio(id)} aria-expanded={abierto}>
          <span className="pf-miniatura">{visual ? <img src={visual.src} alt="" loading="lazy" /> : <span aria-hidden="true">{titulo.slice(0, 1)}</span>}</span>
          <span className="pf-ejercicio-texto"><b>{titulo}</b>{!compacta && <small>{registro}</small>}</span>
          <span className="pf-ejercicio-accion">{abierto ? 'Viendo' : compacta && actividad?.series30 ? `${actividad.series30} series` : 'Ver'}</span>
        </button>
        {abierto && <p className="pf-ejercicio-detalle"><b>Principal</b> · {lista(grupos.principales)}<br /><b>Secundario</b> · {lista(grupos.secundarios)}</p>}
      </li>
    );
  };

  let lectura;
  if (activo && ejercicio) {
    const fuera = [...activo.principales, ...activo.secundarios].filter(id => !ZONAS[vista].includes(id));
    lectura = (
      <div className="pf-lectura" aria-live="polite">
        <p className="pf-eyebrow">EJERCICIO</p>
        <h2 className="largo">{nombres[ejercicio] ?? ejercicio}</h2>
        <p className="pf-eyebrow pf-clave"><i className="principal" aria-hidden="true" />PRINCIPAL</p>
        <p><b>{lista(activo.principales)}</b></p>
        {activo.secundarios.length > 0 && <>
          <p className="pf-eyebrow pf-clave"><i className="secundario" aria-hidden="true" />SECUNDARIO</p>
          <p>{lista(activo.secundarios)}</p>
        </>}
        {fuera.length > 0 && <p className="pf-tenue pf-aparte">{vista === 'frente' ? 'De espalda' : 'De frente'}: {lista(fuera)}</p>}
        <button type="button" className="pf-volver" onClick={() => setEjercicio(null)}>Volver al músculo</button>
      </div>
    );
  } else if (musculo && info) {
    const actividad = datos[musculo];
    const rango = rangoMuscular(actividad.puntaje30);
    lectura = (
      <div className="pf-lectura" aria-live="polite">
        <p className="pf-eyebrow">{info.grupo.toUpperCase()}</p>
        <h2 className={info.nombre.length > 10 ? 'largo' : undefined}>{info.nombre}</h2>
        <p className="pf-tenue">{info.anatomia}</p>
        <div className="pf-segmentos" aria-hidden="true">{[1, 2, 3, 4].map(n => <i key={n} className={rango.nivel >= n ? 'lleno' : undefined} />)}</div>
        <p className="pf-rango">{rango.nombre}</p>
        <p>{actividad.puntaje30 ? `${cifra(actividad.puntaje30)} series equivalentes en 30 días` : 'Aún sin series en 30 días'}</p>
        <p className="pf-tenue">{actividad.puntaje30 ? `${actividad.series30} directas · ${actividad.seriesSecundarias30} indirectas` : 'Elige un ejercicio de la lista'}</p>
        {actividad.ultima && <p className="pf-tenue">Última vez: {haceCuanto(actividad.ultima)}</p>}
      </div>
    );
  } else {
    lectura = (
      <div className="pf-lectura">
        <p className="pf-eyebrow">MAPA COMPLETO</p>
        <h2 className="largo">Toca un músculo</h2>
        <p>Verás su nivel de los últimos 30 días y con qué ejercicios se entrena.</p>
      </div>
    );
  }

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
      <div className="pf-cifras">
        <span><b>{Object.values(datos).filter(d => d.series30 > 0).length}</b><small>zonas activas</small></span>
        <span><b>{Object.values(datos).reduce((n, d) => n + d.series30, 0)}</b><small>series · 30 días</small></span>
        <span><b>{entrenos}</b><small>entrenos</small></span>
      </div>

      <section className="pf-mapa" aria-label="Mapa muscular">
        <div className="pf-figura"><MapaMuscular vista={vista} niveles={niveles} seleccionado={musculo} ejercicio={activo} alTocar={verMusculo} /></div>
        <div className="pf-columna">
          <div className="pf-vistas" role="group" aria-label="Vista">
            <button type="button" aria-pressed={vista === 'frente'} onClick={() => setVistaElegida('frente')}>Frente</button>
            <button type="button" aria-pressed={vista === 'espalda'} onClick={() => setVistaElegida('espalda')}>Espalda</button>
          </div>
          {lectura}
        </div>
      </section>

      {activo ? (
        <p className="pf-leyenda"><span><i className="principal" aria-hidden="true" />Principal · serie completa</span><span><i className="secundario" aria-hidden="true" />Secundario · media serie</span></p>
      ) : (
        <p className="pf-leyenda">{['Sin datos', 'Base', 'Constante', 'Fuerte', 'Énfasis'].map((texto, n) => <span key={texto}><i className={`n${n}`} aria-hidden="true" />{texto}</span>)}</p>
      )}

      <nav className="pf-zonas" aria-label="Zonas musculares" ref={zonas}>
        {MUSCULOS.map(m => (
          <button key={m.id} type="button" aria-pressed={m.id === musculo} onClick={() => verMusculo(m.id)}><i className={`n${niveles[m.id]}`} aria-hidden="true" />{m.nombre}</button>
        ))}
      </nav>

      {musculo && info && (
        <section className="pf-ejercicios">
          <h2>Ejercicios para {info.nombre.toLowerCase()}</h2>
          <p className="pf-tenue">Toca uno para ver en el cuerpo qué trabaja.</p>
          {ejercicios.directos.length > 0 && <>
            <p className="pf-eyebrow">TRABAJO DIRECTO</p>
            <ul>{ejercicios.directos.map(id => fila(id, false))}</ul>
          </>}
          {ejercicios.indirectos.length > 0 && <>
            <p className="pf-eyebrow">TRABAJO INDIRECTO · CUENTA MEDIA SERIE</p>
            <ul>{ejercicios.indirectos.map(id => fila(id, true))}</ul>
          </>}
          {!ejercicios.directos.length && !ejercicios.indirectos.length && (
            <p className="pf-sin-ejercicios">Todavía no tienes ejercicios para esta zona. Cuando crees uno, se asigna solo según su nombre.</p>
          )}
        </section>
      )}

      <section className="pf-herramientas" aria-label="Más herramientas">
        <NavLink to="/cuerpo">Medidas corporales</NavLink>
        <NavLink to="/plan">Plan y nutrición</NavLink>
        <NavLink to="/coach">Coach</NavLink>
      </section>
    </Pantalla>
  );
}
