import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useHistorial, usePlan } from '../../datos/plan';
import { hecho, sb } from '../../shared/api/supabase';
import { isoLocal } from '../../dominio/progresion';
import {
  contarSeriesTrabajo,
  DIAS_CORTOS,
  itemsDesdeRutina,
  PLANTILLAS,
  resumenSeriesLinea,
  rutinasSugeridasPara,
  textoDias,
  type ObjetivoRutina,
  type Rutina,
} from '../../dominio/rutinas';
import { fmtFechaCorta, fmtFechaLarga, sinAcentos } from '../../shared/lib/formato';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { ModalConfirmar } from './ModalesSerie';
import { infoEjercicioDe, resumenPesoLinea } from './formatoSeries';
import { visualEjercicio } from './catalogoVisual';
import { useEntrenoAbierto, useIniciarEntreno } from './api';
import { useActualizarCamposRutina, useEliminarRutina, useEntrenosParaRutina } from './rutinasApi';

import './entreno.css';
const OBJETIVO_TXT: Record<ObjetivoRutina, string> = {
  hipertrofia: 'Hipertrofia',
  fuerza: 'Fuerza',
  resistencia: 'Resistencia',
};

function Estrella({ activa }: { activa: boolean }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill={activa ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.2l2.75 5.6 6.15.9-4.45 4.35 1.05 6.15L12 17.32 6.5 20.2l1.05-6.15-4.45-4.35 6.15-.9L12 3.2z" />
    </svg>
  );
}

export default function EntrenarPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const plan = usePlan();
  const hist = useHistorial();
  const abierto = useEntrenoAbierto();
  const iniciar = useIniciarEntreno();
  const eliminar = useEliminarRutina();
  const rapido = useActualizarCamposRutina();

  const [q, setQ] = useState('');
  const [carpetaSel, setCarpetaSel] = useState<string>(''); // '' = todas, '__fav' = favoritas, otro = nombre carpeta
  const [verArchivadas, setVerArchivadas] = useState(false);
  const [expandida, setExpandida] = useState<string | null>(null);
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState<Rutina | null>(null);
  const [verPrevios, setVerPrevios] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Cuando hay un entreno sin terminar y el usuario pide empezar otro, ofrecemos reanudar o cerrar el abierto.
  const [pendienteInicio, setPendienteInicio] = useState<{ titulo: string; ejecutar: () => Promise<void> } | null>(null);

  const previos = useEntrenosParaRutina(verPrevios);

  const cerrarAbiertoYContinuar = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      hecho(await sb.from('entrenos').update({ terminado_at: new Date().toISOString() }).eq('id', id));
    },
  });

  const rutinas = useMemo(() => plan.data?.rutinas ?? [], [plan.data?.rutinas]);
  const hoyIso = useMemo(() => isoLocal(), []);

  const carpetas = useMemo(() => {
    const set = new Set<string>();
    for (const r of rutinas) if (!r.archivada && r.carpeta) set.add(r.carpeta);
    return [...set].sort((a, b) => a.localeCompare(b, 'es'));
  }, [rutinas]);

  const ultimaPorRutina = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of hist.data?.entrenos ?? []) {
      if (!e.sesion_id) continue;
      if (!m[e.sesion_id] || e.fecha > m[e.sesion_id]!) m[e.sesion_id] = e.fecha;
    }
    return m;
  }, [hist.data?.entrenos]);

  const sugeridasHoyIds = useMemo(() => new Set(rutinasSugeridasPara(rutinas, hoyIso).map(r => r.id)), [rutinas, hoyIso]);

  const activasFiltradas = useMemo(() => {
    const texto = sinAcentos(q.trim());
    return rutinas
      .filter(r => (verArchivadas ? r.archivada : !r.archivada))
      .filter(r => {
        if (!verArchivadas && carpetaSel === '__fav' && !r.favorita) return false;
        if (!verArchivadas && carpetaSel && carpetaSel !== '__fav' && r.carpeta !== carpetaSel) return false;
        if (!texto) return true;
        const nombresEj = r.ejercicios.map(l => infoEjercicioDe(plan.data, l.ejercicioId).nombre).join(' ');
        return sinAcentos(`${r.nombre} ${r.carpeta ?? ''} ${nombresEj}`).includes(texto);
      })
      .sort((a, b) => {
        if (carpetaSel === '' && !texto) {
          const ta = sugeridasHoyIds.has(a.id) ? 1 : 0;
          const tb = sugeridasHoyIds.has(b.id) ? 1 : 0;
          if (ta !== tb) return tb - ta;
        }
        return Number(b.favorita) - Number(a.favorita) || a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es');
      });
  }, [rutinas, q, carpetaSel, verArchivadas, plan.data, sugeridasHoyIds]);

  const archivadasCount = rutinas.filter(r => r.archivada).length;

  const lanzarAhora = async (titulo: string, items: ReturnType<typeof itemsDesdeRutina>, sesionId: string | null) => {
    setErrorMsg(null);
    try {
      const id = await iniciar.mutateAsync({ sesionId, titulo, items });
      navigate(`/entrenar/sesion/${id}`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'No se pudo iniciar el entreno.');
    }
  };

  const pedirInicio = (titulo: string, items: ReturnType<typeof itemsDesdeRutina>, sesionId: string | null) => {
    if (abierto.data) {
      setPendienteInicio({ titulo, ejecutar: () => lanzarAhora(titulo, items, sesionId) });
      return;
    }
    void lanzarAhora(titulo, items, sesionId);
  };

  return (
    <Pantalla
      titulo="Entrenar"
      sobre={fmtFechaLarga(hoyIso)}
      accion={<Link to="/entrenar/nueva" className="boton primario hub-btn-nueva">+ Rutina</Link>}
    >
      {abierto.data && (
        <section className="tarjeta relleno reanudar-card" aria-label="Entreno sin terminar">
          <div className="reanudar-info">
            <span className="punto-vivo" aria-hidden="true" />
            <div>
              <b>Entreno sin terminar: {abierto.data.titulo}</b>
              <p className="sub-rutina">
                {abierto.data.fecha === hoyIso ? 'Empezado hoy' : `Empezado el ${fmtFechaCorta(abierto.data.fecha)}`} · {abierto.data.seriesCount} {abierto.data.seriesCount === 1 ? 'serie guardada' : 'series guardadas'}
              </p>
            </div>
          </div>
          <div className="reanudar-acciones">
            <Link to={`/entrenar/sesion/${abierto.data.id}`} className="boton primario boton-ancho-pie">Reanudar entreno</Link>
          </div>
        </section>
      )}

      <section className="tarjeta relleno libre-card">
        <div className="libre-top">
          <span className="libre-ico"><Icono nombre="entrenar" tamano="principal" /></span>
          <div>
            <h2 className="h2-tarjeta">Entreno libre</h2>
            <p className="sub-rutina">Empieza sin rutina fija y ve agregando ejercicios, calentamientos y series sobre la marcha.</p>
          </div>
        </div>
        <button className="boton primario ancho" disabled={iniciar.isPending} onClick={() => pedirInicio('Entreno libre', [], null)}>
          {iniciar.isPending ? 'Abriendo entreno…' : 'Empezar entreno libre'}
        </button>
      </section>

      {errorMsg && <div className="fallo hub-error" role="alert">{errorMsg}</div>}

      <div className="hub-seccion-cab">
        <h2 className="seccion hub-titulo-seccion">Mis rutinas</h2>
        <Link to="/entrenar/nueva" className="enlace">Crear nueva</Link>
      </div>

      <input
        type="search"
        className="hub-buscar"
        placeholder="Buscar rutina o ejercicio dentro de ellas…"
        value={q}
        onChange={e => setQ(e.target.value)}
        aria-label="Buscar en mis rutinas"
      />

      <div className="chips hub-chips-carpetas" role="group" aria-label="Filtrar rutinas">
        {!verArchivadas && (
          <>
            <button type="button" className={`chip ${carpetaSel === '' ? 'sel' : ''}`} onClick={() => setCarpetaSel('')}>Todas</button>
            <button type="button" className={`chip ${carpetaSel === '__fav' ? 'sel' : ''}`} onClick={() => setCarpetaSel('__fav')}>Favoritas</button>
            {carpetas.map(c => (
              <button key={c} type="button" className={`chip ${carpetaSel === c ? 'sel' : ''}`} onClick={() => setCarpetaSel(carpetaSel === c ? '' : c)}>
                {c}
              </button>
            ))}
          </>
        )}
        {verArchivadas && <span className="chip-carpeta-titulo">Mostrando rutinas archivadas</span>}
        {archivadasCount > 0 && (
          <button type="button" className={`chip ${verArchivadas ? 'sel' : ''}`} onClick={() => { setVerArchivadas(v => !v); setCarpetaSel(''); }}>
            {verArchivadas ? 'Volver a mis rutinas' : `Archivadas (${archivadasCount})`}
          </button>
        )}
      </div>

      {plan.isPending && <Cargando texto="Cargando tus rutinas…" />}
      {plan.error && <Fallo error={plan.error} reintentar={() => void plan.refetch()} />}

      {!plan.isPending && !rutinas.length && (
        <section className="tarjeta relleno vacio-rutinas">
          <h3 className="h3-vacio">Aún no tienes rutinas en tu cuenta</h3>
          <p className="sub-rutina">Tu plan del Coach no guardó rutinas en la sección Entrenar (por eso antes se abría vacío). Ahora puedes crear la tuya personalizada o partir de una plantilla.</p>
          <Link to="/entrenar/nueva" className="boton primario ancho">Crear mi primera rutina</Link>
        </section>
      )}

      {!plan.isPending && rutinas.filter(r => (verArchivadas ? r.archivada : !r.archivada)).length > 0 && activasFiltradas.length === 0 && (
        <div className="vacio tarjeta relleno">
          <p>Ninguna rutina coincide con ese filtro.</p>
          <button className="boton" onClick={() => { setQ(''); setCarpetaSel(''); setVerArchivadas(false); }}>Quitar filtros</button>
        </div>
      )}

      {activasFiltradas.map(r => {
        const nCal = r.ejercicios.reduce((a, l) => a + l.seriesDetalle.filter(s => s.tipo === 'calentamiento').length, 0);
        const nTrab = r.ejercicios.reduce((a, l) => a + (contarSeriesTrabajo(l.seriesDetalle) || l.series), 0);
        const abierta = expandida === r.id;
        const tocaHoy = sugeridasHoyIds.has(r.id);
        return (
          <article key={r.id} className={`tarjeta rutina-hub ${abierta ? 'abierta' : ''} ${r.archivada ? 'es-archivada' : ''}`}>
            <div className="rutina-hub-cab">
              <button type="button" className="rutina-hub-abrir" onClick={() => setExpandida(abierta ? null : r.id)} aria-expanded={abierta}>
                <div className="rutina-hub-titulo-linea">
                  <h3>{r.nombre}</h3>
                  {r.archivada && <span className="tag-mini">Archivada</span>}
                </div>
                <div className="rutina-hub-badges">
                  {tocaHoy && !r.archivada && <span className="tag-mini tag-hoy">Toca hoy</span>}
                  {r.carpeta && <span className="tag-mini tag-carpeta">{r.carpeta}</span>}
                  {r.objetivo && <span className="tag-mini">{OBJETIVO_TXT[r.objetivo]}</span>}
                  {r.modoProgresion === 'manual' && <span className="tag-mini tag-manual">Manual</span>}
                </div>
                <p className="sub-rutina">
                  {r.ejercicios.length} {r.ejercicios.length === 1 ? 'ejercicio' : 'ejercicios'} · {nTrab} series{nCal ? ` + ${nCal} cal.` : ''} · {textoDias(r)}
                  {ultimaPorRutina[r.id] ? ` · Última vez ${fmtFechaCorta(ultimaPorRutina[r.id]!)}` : ''}
                </p>
              </button>
              <button
                type="button"
                className={`btn-estrella ${r.favorita ? 'fav' : ''}`}
                disabled={rapido.isPending}
                onClick={() => rapido.mutate({ id: r.id, campos: { favorita: !r.favorita } })}
                aria-label={r.favorita ? `Quitar ${r.nombre} de favoritas` : `Marcar ${r.nombre} como favorita`}
                aria-pressed={r.favorita}
              >
                <Estrella activa={r.favorita} />
              </button>
              <button type="button" className="btn-menu-puntos" onClick={() => setMenuAbierto(menuAbierto === r.id ? null : r.id)} aria-expanded={menuAbierto === r.id} aria-label={`Menú de ${r.nombre}`}>
                ⋯
              </button>
            </div>

            {/* Vistazo compacto de ejercicios siempre visible sin tener que abrir */}
            {!abierta && r.ejercicios.length > 0 && (
              <div className="rutina-miniaturas" onClick={() => setExpandida(r.id)} role="presentation">
                {r.ejercicios.slice(0, 4).map((l, idx) => {
                  const v = visualEjercicio(l.ejercicioId);
                  const nom = infoEjercicioDe(plan.data, l.ejercicioId).nombre;
                  return v
                    ? <img key={l.lineaId + idx} src={v.src} alt={nom} title={nom} loading="lazy" />
                    : <span key={l.lineaId + idx} className="mini-sin-img" title={nom}><Icono nombre="entrenar" tamano="compacto" /></span>;
                })}
                {r.ejercicios.length > 4 && <span className="mas-ej-mas">+{r.ejercicios.length - 4}</span>}
                <span className="ver-detalle-link">{abierta ? '' : 'Ver detalle ›'}</span>
              </div>
            )}

            {menuAbierto === r.id && (
              <div className="ejercicio-menu rutina-menu-acciones">
                <Link to={`/entrenar/editar/${r.id}`} className="menu-enlace-btn">Editar rutina</Link>
                <Link to={`/entrenar/nueva?copia=${r.id}`} className="menu-enlace-btn">Duplicar y personalizar</Link>
                <button
                  type="button"
                  disabled={rapido.isPending}
                  onClick={() => { setMenuAbierto(null); rapido.mutate({ id: r.id, campos: { archivada: !r.archivada } }); }}
                >
                  {r.archivada ? 'Sacar de archivadas' : 'Archivar rutina'}
                </button>
                <button type="button" className="peligro" onClick={() => { setMenuAbierto(null); setConfirmarBorrar(r); }}>Eliminar rutina</button>
              </div>
            )}

            {abierta && (
              <div className="rutina-hub-detalle">
                {r.ejercicios.length === 0 && <p className="sub-rutina rutina-pad">Esta rutina todavía no tiene ejercicios. Toca «Editar rutina» para añadirlos.</p>}
                <ul className="lista rutina-lineas-lista">
                  {r.ejercicios.map((l, idx) => {
                    const info = infoEjercicioDe(plan.data, l.ejercicioId);
                    const tm = plan.data?.metaEjercicios[l.ejercicioId]?.tipoMedida ?? info.tipoMedida;
                    return (
                      <li key={l.lineaId + idx} className="rutina-linea-fila">
                        <div className="rutina-linea-num">{idx + 1}</div>
                        <div className="rutina-linea-info">
                          <b>{info.nombre}</b>
                          <span className="sub-rutina">{resumenSeriesLinea(l.seriesDetalle)} · {resumenPesoLinea(l, tm)}</span>
                          {l.nota && <span className="nota-priv-mini">Nota privada: {l.nota}</span>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {r.nota && <p className="rutina-nota-general">Nota privada de la rutina: {r.nota}</p>}
                {r.dias.length > 0 && (
                  <div className="rutina-dias-pills">
                    {DIAS_CORTOS.map((d, i) => <span key={d} className={`dia-pill ${r.dias.includes(i) ? 'on' : ''}`}>{d.slice(0, 1)}</span>)}
                  </div>
                )}
                <div className="rutina-hub-pie">
                  <Link to={`/entrenar/editar/${r.id}`} className="boton">Editar</Link>
                  {!r.archivada && (
                    <button
                      type="button"
                      className="boton primario boton-empezar-r"
                      disabled={iniciar.isPending}
                      onClick={() => pedirInicio(r.nombre, itemsDesdeRutina(r), r.id)}
                    >
                      Empezar rutina
                    </button>
                  )}
                </div>
              </div>
            )}

            {!abierta && !r.archivada && (
              <div className="rutina-hub-pie rapido">
                <button type="button" className="enlace" onClick={() => setExpandida(r.id)}>Detalles</button>
                <Link to={`/entrenar/editar/${r.id}`} className="boton btn-chico">Editar</Link>
                <button
                  type="button"
                  className="boton primario btn-chico"
                  disabled={iniciar.isPending}
                  onClick={() => pedirInicio(r.nombre, itemsDesdeRutina(r), r.id)}
                >
                  Empezar
                </button>
              </div>
            )}
          </article>
        );
      })}

      <h2 className="seccion">Plantillas para personalizar</h2>
      <p className="sub-rutina hub-intro-plantillas">Parte de una estructura lista y ajústala como quieras antes de guardarla (no se guarda hasta que tú pulses «Guardar rutina»).</p>
      <div className="plantillas-grid">
        {PLANTILLAS.map(p => (
          <div key={p.clave} className="tarjeta relleno plantilla-card">
            <span className="tag-mini tag-carpeta">{p.etiqueta}</span>
            <h3 className="plantilla-nombre">{p.nombre}</h3>
            <p className="sub-rutina">{p.descripcion}</p>
            <Link to={`/entrenar/nueva?plantilla=${p.clave}`} className="boton ancho">Personalizar plantilla</Link>
          </div>
        ))}
      </div>

      <section className="tarjeta relleno previos-bloque">
        <h2 className="h2-tarjeta">Crear rutina desde un entreno tuyo</h2>
        <p className="sub-rutina">¿Hiciste un buen entreno libre o cambiaste el orden hoy? Conviértelo en rutina reutilizable (las series de calentamiento conservan su etiqueta C).</p>
        <button type="button" className="boton ancho" onClick={() => setVerPrevios(v => !v)}>
          {verPrevios ? 'Ocultar entrenos anteriores' : 'Elegir un entreno anterior'}
        </button>
        {verPrevios && (
          <div className="previos-lista">
            {previos.isPending && <Cargando texto="Buscando tus últimos entrenos…" />}
            {previos.error && <Fallo error={previos.error} />}
            {previos.data?.length === 0 && <p className="sub-rutina">Todavía no tienes entrenos terminados con series.</p>}
            {previos.data?.map(e => (
              <button
                key={e.id}
                type="button"
                className="previo-item"
                onClick={() => navigate(`/entrenar/nueva?desdeEntreno=${e.id}`)}
              >
                <div>
                  <b>{e.titulo}</b>
                  <span className="sub-rutina">{fmtFechaCorta(e.fecha)} · {e.series.length} series registradas</span>
                </div>
                <span className="mas-ico" aria-hidden>›</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {confirmarBorrar && (
        <ModalConfirmar
          titulo={`¿Eliminar la rutina «${confirmarBorrar.nombre}»?`}
          mensaje="Se borra la plantilla de rutina, pero tu historial de entrenos y series ya realizados se conserva intacto (simplemente quedarán sin rutina asociada)."
          textoSi="Eliminar rutina"
          peligro
          ocupado={eliminar.isPending}
          alSi={() => eliminar.mutate(confirmarBorrar.id, { onSuccess: () => setConfirmarBorrar(null), onError: e => { setConfirmarBorrar(null); setErrorMsg(e.message); } })}
          alNo={() => setConfirmarBorrar(null)}
        />
      )}

      {pendienteInicio && abierto.data && (
        <div className="hoja-fondo modal-centrado-fondo" onClick={() => setPendienteInicio(null)}>
          <div className="hoja modal-centrado" role="alertdialog" aria-modal="true" aria-label="Ya tienes un entreno abierto" onClick={e => e.stopPropagation()}>
            <h3 className="modal-titulo">Ya tienes un entreno sin terminar</h3>
            <p className="modal-texto">
              Tienes abierto «{abierto.data.titulo}»{abierto.data.fecha !== hoyIso ? ` (del ${fmtFechaCorta(abierto.data.fecha)})` : ''} con {abierto.data.seriesCount} series. Para que no se queden entrenos sueltos en el sistema, puedes reanudarlo o terminarlo antes de empezar «{pendienteInicio.titulo}».
            </p>
            <div className="modal-columna-btns">
              <button type="button" className="boton primario ancho" onClick={() => { setPendienteInicio(null); navigate(`/entrenar/sesion/${abierto.data!.id}`); }}>
                Reanudar «{abierto.data.titulo}»
              </button>
              <button
                type="button"
                className="boton ancho"
                disabled={cerrarAbiertoYContinuar.isPending || iniciar.isPending}
                onClick={() => {
                  const accion = pendienteInicio.ejecutar;
                  setPendienteInicio(null);
                  cerrarAbiertoYContinuar.mutate({ id: abierto.data!.id }, {
                    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['historial'] }); void accion(); },
                    onError: e => setErrorMsg(e.message),
                  });
                }}
              >
                {cerrarAbiertoYContinuar.isPending ? 'Cerrando el anterior…' : `Terminar el abierto y empezar «${pendienteInicio.titulo}»`}
              </button>
              <button type="button" className="enlace modal-cancelar" onClick={() => setPendienteInicio(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </Pantalla>
  );
}
