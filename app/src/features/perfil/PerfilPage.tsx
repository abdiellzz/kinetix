import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { useHistorial, usePlan } from '../../datos/plan';
import { Icono } from '../../shared/ui/Icono';
import { useSubidaReal } from '../../shared/ui/useSubidaReal';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { visualEjercicio } from '../entreno/catalogoVisual';
import { usePerfil } from '../social/api';
import { ANCLAS, ZONAS, type Vista } from './figura';
import MapaMuscular from './MapaMuscular';
import { actividadPorEjercicio, actividadPorMusculo, asociacionDeEjercicio, ejerciciosDeMusculo, MUSCULOS, rangoMuscular, type MusculoId } from './musculos';
import { emblemaDeRango, puntosDeFuerza, PUNTOS_MAXIMOS, rangoDeNivel, rangoDespertar, RANGOS } from './rangos';
import './perfil.css';

const NOMBRE = Object.fromEntries(MUSCULOS.map(m => [m.id, m.nombre])) as Record<MusculoId, string>;
// Cada título de músculo es una sola palabra: su escala se adapta al ancho de la etiqueta sin partirla.
const ESCALA_TITULO: Record<MusculoId, number> = {
  pecho: 0, biceps: 0, triceps: 0,
  hombros: 1, gemelos: 1, oblicuos: 1, tibiales: 1, gluteos: 1, dorsales: 1,
  trapecios: 2, lumbares: 2, aductores: 2,
  antebrazos: 3, cuadriceps: 3,
  abdominales: 4, isquiotibiales: 4,
};
const lista = (ids: readonly MusculoId[]) => ids.map(id => NOMBRE[id]).join(' · ');
const otraVista = (vista: Vista): Vista => (vista === 'frente' ? 'espalda' : 'frente');
const cifra = (n: number) => (n % 1 ? n.toFixed(1).replace('.', ',') : String(n));

const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const IconoGirar = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" {...trazo}><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v5h-5" /></svg>;
const IconoCerrar = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" {...trazo}><path d="M6 6l12 12M18 6L6 18" /></svg>;
const IconoFlecha = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" {...trazo}><path d="M6 9l6 6 6-6" /></svg>;

export default function PerfilPage() {
  const plan = usePlan();
  const historial = useHistorial();
  const perfil = usePerfil();
  // Solo se elige tocando el cuerpo; sin músculo elegido la pantalla termina en la figura y el rango.
  const [musculo, setMusculo] = useState<MusculoId | null>(null);
  const [vista, setVista] = useState<Vista>('frente');
  const [ejercicio, setEjercicio] = useState<string | null>(null);
  const [masAbierto, setMasAbierto] = useState(false);
  const [rangosAbiertos, setRangosAbiertos] = useState(false);
  const [ajusteEtiqueta, setAjusteEtiqueta] = useState(0);
  const mapa = useRef<HTMLElement>(null);
  const etiquetaRef = useRef<HTMLDivElement>(null);
  const miniRangoRef = useRef<HTMLDivElement>(null);
  const pieRef = useRef<HTMLDivElement>(null);
  const panelPrevio = useRef(false);

  // Ejercicios del catálogo activo más los que tienen historial aunque ya no estén en el plan.
  const nombres = useMemo(() => {
    const registros = historial.data?.porEjercicio ?? {};
    return Object.fromEntries(Object.entries(plan.data?.catalogo ?? {}).filter(([id, e]) => e.activo || registros[id]).map(([id, e]) => [id, e.nombre]));
  }, [plan.data, historial.data]);
  const datos = useMemo(() => actividadPorMusculo(historial.data?.porEjercicio ?? {}, nombres, undefined, plan.data?.asociaciones), [historial.data, nombres, plan.data?.asociaciones]);
  const porEjercicio = useMemo(() => actividadPorEjercicio(historial.data?.porEjercicio ?? {}), [historial.data]);
  const niveles = useMemo(() => Object.fromEntries(
    MUSCULOS.map(m => [m.id, rangoMuscular(datos[m.id].puntaje30).nivel]),
  ) as Record<MusculoId, number>, [datos]);
  const puntosEnSesion = historial.data ? puntosDeFuerza(niveles) : undefined;
  const subePuntosRango = useSubidaReal('puntos-rango', puntosEnSesion);
  const ejercicios = useMemo(() => {
    if (!musculo) return { directos: [], indirectos: [] };
    const { directos, indirectos } = ejerciciosDeMusculo(musculo, nombres, plan.data?.asociaciones);
    const porSeries = (a: string, b: string) => (porEjercicio[b]?.series30 ?? 0) - (porEjercicio[a]?.series30 ?? 0) || (nombres[a] ?? a).localeCompare(nombres[b] ?? b, 'es');
    return { directos: directos.sort(porSeries), indirectos: indirectos.sort(porSeries) };
  }, [musculo, nombres, porEjercicio, plan.data?.asociaciones]);

  // Al abrir un panel la pantalla sube lo justo: la figura queda arriba y el panel asoma debajo.
  const hayPanel = !!musculo || rangosAbiertos;
  useEffect(() => {
    const previo = panelPrevio.current;
    panelPrevio.current = hayPanel;
    if (previo || !hayPanel) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    mapa.current?.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
  }, [hayPanel]);

  // Si una etiqueta de ejercicio crece mucho (nombre largo y varios músculos), la mantiene dentro del mapa
  // sin solapar el rango mini superior ni la fila de la escala inferior, moviendo también su línea guía.
  useLayoutEffect(() => {
    const et = etiquetaRef.current;
    const mini = miniRangoRef.current;
    if (!et || !mini) {
      setAjusteEtiqueta(0);
      return;
    }
    const previoMargen = et.style.marginTop;
    et.style.marginTop = '0px';
    const re = et.getBoundingClientRect();
    et.style.marginTop = previoMargen;
    if (!re.height) {
      setAjusteEtiqueta(0);
      return;
    }
    const minD = mini.getBoundingClientRect().bottom + 10 - re.top;
    const maxD = (pieRef.current ? pieRef.current.getBoundingClientRect().top - 6 : Number.POSITIVE_INFINITY) - re.bottom;
    const d = maxD >= minD ? Math.min(Math.max(0, minD), maxD) : minD;
    setAjusteEtiqueta(Math.round(d));
  }, [musculo, ejercicio, vista]);

  if (plan.error || historial.error) return <Pantalla titulo="Mi perfil"><Fallo error={plan.error ?? historial.error} /></Pantalla>;
  if (!plan.data || !historial.data) return <Pantalla titulo="Mi perfil"><Cargando /></Pantalla>;

  const entrenos = historial.data.entrenos.length;
  const nombre = perfil.data?.nombre || 'Atleta';
  const puntos = puntosDeFuerza(niveles);
  const estado = rangoDespertar(puntos);
  const activo = ejercicio ? asociacionDeEjercicio(ejercicio, nombres[ejercicio] ?? ejercicio, plan.data?.asociaciones) : null;
  const enVista = (id: MusculoId) => ZONAS[vista].includes(id);
  // La guía va del músculo a su etiqueta, como en una lámina de anatomía.
  const ancla = activo ? activo.principales.find(enVista) : musculo && enVista(musculo) ? musculo : undefined;
  const punto = ancla ? ANCLAS[vista][ancla] : undefined;
  const claseEtiqueta = `pf-etiqueta${punto ? (punto[1] > 52 ? ' encima' : '') : ' suelta'}`;
  const margenExtra = ajusteEtiqueta ? `${ajusteEtiqueta}px` : undefined;
  const dondeEtiqueta = { top: punto ? `${punto[1]}%` : '40%', marginTop: margenExtra };

  const cerrar = () => { setMusculo(null); setEjercicio(null); setMasAbierto(false); };
  // Tocar un músculo lo elige y abre sus ejercicios; tocarlo otra vez vuelve a la vista sin selección.
  const verMusculo = (id: MusculoId) => {
    if (id === musculo) { cerrar(); return; }
    setMusculo(id);
    setEjercicio(null);
    setMasAbierto(false);
    setRangosAbiertos(false);
  };
  // Tocar un ejercicio muestra en el cuerpo qué trabaja; gira si su músculo principal no se ve.
  const verEjercicio = (id: string) => {
    if (id === ejercicio) { setEjercicio(null); return; }
    setEjercicio(id);
    const grupos = asociacionDeEjercicio(id, nombres[id] ?? id, plan.data?.asociaciones);
    if (!grupos.principales.some(enVista)) setVista(otraVista(vista));
  };

  const fila = (id: string, compacta: boolean) => {
    const visual = visualEjercicio(id);
    const series = porEjercicio[id]?.series30 ?? 0;
    return (
      <li key={id}>
        <button type="button" className={compacta ? 'compacta' : undefined} onClick={() => verEjercicio(id)} aria-pressed={id === ejercicio}>
          {!compacta && (visual ? <img src={visual.src} alt="" loading="lazy" /> : <span className="pf-sin-imagen" aria-hidden="true" />)}
          <b>{nombres[id] ?? id}</b>
          {series > 0 && <small>{series} series</small>}
          <i aria-hidden="true" />
        </button>
      </li>
    );
  };
  const masVisible = masAbierto || ejercicios.indirectos.some(id => id === ejercicio);

  let etiqueta;
  if (activo && ejercicio) {
    const fuera = [...activo.principales, ...activo.secundarios].filter(id => !enVista(id));
    etiqueta = (
      <div ref={etiquetaRef} className={claseEtiqueta} style={dondeEtiqueta} aria-live="polite">
        <h2 className="largo">{nombres[ejercicio] ?? ejercicio}</h2>
        <p className="pf-clave"><i className="principal" aria-hidden="true" /><b>{lista(activo.principales)}</b></p>
        {activo.secundarios.length > 0 && <p className="pf-clave"><i className="secundario" aria-hidden="true" />{lista(activo.secundarios)}</p>}
        {fuera.length > 0 && <p className="pf-tenue">{vista === 'frente' ? 'De espalda' : 'De frente'}: {lista(fuera)}</p>}
      </div>
    );
  } else if (musculo) {
    const actividad = datos[musculo];
    // Cada músculo tiene su propio rango, con los mismos peldaños que el general.
    const propio = rangoDeNivel(niveles[musculo]);
    etiqueta = (
      <div ref={etiquetaRef} className={claseEtiqueta} style={dondeEtiqueta} aria-live="polite">
        <h2 className={`pf-tit-m pf-tam-${ESCALA_TITULO[musculo]}`}>{NOMBRE[musculo]}</h2>
        <p className="pf-rango-musculo"><img src={emblemaDeRango(propio.indice)} alt="" /><b>{propio.rango.nombre}</b></p>
        <p>{!enVista(musculo) ? 'Está del otro lado: gira la figura.' : actividad.puntaje30 ? `${cifra(actividad.puntaje30)} series en 30 días` : 'Aún sin series este mes'}</p>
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

      <section className="pf-mapa" aria-label="Mapa muscular" ref={mapa}>
        <div className="pf-figura">
          <MapaMuscular vista={vista} niveles={niveles} seleccionado={musculo} ejercicio={activo} alTocar={verMusculo} />
          {punto && <span className="pf-guia" aria-hidden="true" style={{ left: `${punto[0]}%`, top: `${punto[1]}%`, marginTop: margenExtra }} />}
        </div>
        <div className="pf-columna">
          {etiqueta ? (
            <>
              <div ref={miniRangoRef} className="pf-rango-mini">
                <img src={emblemaDeRango(estado.indice)} alt="" />
                <span><b>{estado.rango.nombre}</b><small>General</small></span>
              </div>
              {etiqueta}
            </>
          ) : (
            <button type="button" className="pf-rango" onClick={() => setRangosAbiertos(!rangosAbiertos)} aria-expanded={rangosAbiertos}>
              <img className="pf-logo-rango" src="/rangos/logo-rango.png" alt="Rango general" />
              <img className="pf-emblema" src={emblemaDeRango(estado.indice)} alt={`Emblema del rango ${estado.rango.nombre}`} />
              <b>{estado.rango.nombre}</b>
              <span className="pf-lema">{estado.rango.lema}</span>
              <span className="pf-escalera" aria-hidden="true">{RANGOS.map((r, i) => <i key={r.nombre} style={i <= estado.indice ? { background: r.color } : undefined} />)}</span>
              <span className="pf-rango-datos"><span>0{estado.indice + 1} / 05</span><span className="pf-avance-val">{estado.siguiente && <Icono nombre="ascenso" tamano="compacto" tono="inactivo" className={subePuntosRango ? 'kx-ascenso-anim' : ''} />}{estado.siguiente ? `${estado.avance} %` : 'máx.'}</span></span>
              <span className="pf-siguiente">{estado.siguiente ? <span className="pf-siguiente-val"><Icono nombre="cristal" tamano="compacto" tono="inactivo" /><span>Faltan {estado.faltan} pts para {estado.siguiente.nombre}</span></span> : 'Rango más alto'}</span>
            </button>
          )}
        </div>
      </section>

      <div ref={pieRef} className="pf-pie-mapa">
        <span className="pf-escala">menos<span aria-hidden="true">{[0, 1, 2, 3, 4].map(n => <i key={n} className={`n${n}`} />)}</span>más trabajo</span>
        <button type="button" onClick={() => setVista(otraVista(vista))}><IconoGirar />{vista === 'frente' ? 'Ver espalda' : 'Ver frente'}</button>
      </div>
      {!hayPanel && <p className="pf-pista">Toca un músculo para ver sus ejercicios.</p>}

      {musculo && (
        <section className="pf-menu" aria-label="Ejercicios">
          <div className="pf-menu-cab">
            <h2>Para {NOMBRE[musculo].toLowerCase()}</h2>
            <button type="button" onClick={cerrar} aria-label="Cerrar ejercicios"><IconoCerrar /></button>
          </div>
          <p className="pf-tenue">Toca uno y mira en el cuerpo qué trabaja.</p>
          {ejercicios.directos.length > 0 && <ul>{ejercicios.directos.map(id => fila(id, false))}</ul>}
          {ejercicios.indirectos.length > 0 && <>
            <button type="button" className="pf-mas" onClick={() => setMasAbierto(!masVisible)} aria-expanded={masVisible}>
              También lo trabajan · {ejercicios.indirectos.length}<IconoFlecha />
            </button>
            {masVisible && <>
              <ul>{ejercicios.indirectos.map(id => fila(id, true))}</ul>
              <p className="pf-tenue pf-nota">Cada uno le cuenta media serie.</p>
            </>}
          </>}
          {!ejercicios.directos.length && !ejercicios.indirectos.length && (
            <p className="pf-sin-ejercicios">Todavía no tienes ejercicios para esta zona. Cuando crees uno, se asigna solo según su nombre.</p>
          )}
        </section>
      )}

      {rangosAbiertos && !musculo && (
        <section className="pf-menu pf-rangos" aria-label="Rangos">
          <div className="pf-menu-cab">
            <h2 className="pf-rangos-tit"><Icono nombre="insignia" tamano="secundario" tono="inactivo" />Rangos</h2>
            <button type="button" onClick={() => setRangosAbiertos(false)} aria-label="Cerrar rangos"><IconoCerrar /></button>
          </div>
          <p className="pf-tenue">Cada músculo tiene su rango según su trabajo del mes. El general suma los 16: llevas {puntos} de {PUNTOS_MAXIMOS} puntos.</p>
          <ol>
            {RANGOS.map((r, i) => (
              <li key={r.nombre} className={i === estado.indice ? 'actual' : i > estado.indice ? 'pendiente' : undefined}>
                <img src={emblemaDeRango(i)} alt="" loading="lazy" />
                <span><b>{r.nombre}</b><small>{r.lema}</small></span>
                <small>{i === estado.indice ? 'Tu rango' : `${r.desde} pts`}</small>
              </li>
            ))}
          </ol>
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
