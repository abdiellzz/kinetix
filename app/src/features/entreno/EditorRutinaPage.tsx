import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { usePlan } from '../../datos/plan';
import type { TipoMedida } from '../../dominio/progresion';
import {
  contarSeriesTrabajo,
  construirSeriesDetalle,
  crearLinea,
  DIAS_CORTOS,
  EQUIPOS,
  fmtDescanso,
  nombreEquipo,
  PLANTILLAS,
  nuevaLineaId,
  rutinaDesdePlantilla,
  rutinaVacia,
  textoDias,
  TIPOS_SERIE_INFO,
  type LineaRutina,
  type ObjetivoRutina,
  type Rutina,
  type SerieObjetivo,
} from '../../dominio/rutinas';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo } from '../../shared/ui/ui';
import Selector from './Selector';
import { visualEjercicio } from './catalogoVisual';
import { ayudaCarga, etiquetaCarga, infoEjercicioDe, prepararLineaParaGuardar } from './formatoSeries';
import { useSesionPorId } from './api';
import { useGuardarRutinaCompleta } from './rutinasApi';

import './entreno.css';
const OBJETIVOS: { id: ObjetivoRutina | null; nombre: string; detalle: string; min: number; max: number; desc: number }[] = [
  { id: 'hipertrofia', nombre: 'Hipertrofia', detalle: 'Ganar masa muscular', min: 8, max: 12, desc: 90 },
  { id: 'fuerza', nombre: 'Fuerza', detalle: 'Cargas altas y descanso largo', min: 4, max: 6, desc: 150 },
  { id: 'resistencia', nombre: 'Resistencia', detalle: 'Repeticiones altas y pausas cortas', min: 15, max: 20, desc: 45 },
];

const copiarProfundo = (r: Rutina): Rutina => JSON.parse(JSON.stringify(r)) as Rutina;

// Ajusta solo las series de trabajo (no calentamiento) manteniendo las filas de calentamiento que ya existan.
function ajustarSeriesTrabajo(l: LineaRutina, nTrab: number): LineaRutina {
  const n = Math.max(1, Math.min(30, Math.round(nTrab)));
  const cals = l.seriesDetalle.filter(s => s.tipo === 'calentamiento');
  const trabPrevias = l.seriesDetalle.filter(s => s.tipo !== 'calentamiento');
  const nuevosTrab = construirSeriesDetalle(n, l.repsMin, l.repsMax, l.carga, trabPrevias).map(s => ({ ...s, tipo: s.tipo === 'calentamiento' ? 'normal' as const : s.tipo }));
  const sd = [...cals, ...nuevosTrab];
  return { ...l, series: n, seriesDetalle: sd };
}

// Aplica cambios de reps generales de la línea solo a las series de trabajo (los calentamientos conservan las suyas).
function aplicarRangoLinea(l: LineaRutina, rmin: number, rmax: number): LineaRutina {
  const min = Math.max(1, Math.min(500, Math.round(rmin)));
  const max = Math.max(min, Math.min(500, Math.round(rmax)));
  return {
    ...l,
    repsMin: min,
    repsMax: max,
    seriesDetalle: l.seriesDetalle.map(s => (s.tipo === 'calentamiento' ? s : { ...s, repsMin: min, repsMax: max })),
  };
}

function aplicarCargaLinea(l: LineaRutina, carga: number | null, tm: TipoMedida): LineaRutina {
  const c = tm === 'corporal_reps' ? null : carga;
  return {
    ...l,
    carga: c,
    seriesDetalle: l.seriesDetalle.map(s => (s.tipo === 'calentamiento' ? s : { ...s, carga: c })),
  };
}

export default function EditorRutinaPage() {
  const { rutinaId } = useParams();
  const [params] = useSearchParams();
  const plantillaClave = params.get('plantilla');
  const copiaId = params.get('copia');
  const desdeEntrenoId = params.get('desdeEntreno');

  const plan = usePlan();
  const sesOrigen = useSesionPorId(desdeEntrenoId);
  const guardar = useGuardarRutinaCompleta();
  const navigate = useNavigate();

  const [r, setR] = useState<Rutina>(() => rutinaVacia(''));
  const [listo, setListo] = useState(false);
  const [noExiste, setNoExiste] = useState(false);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [reemplazarLineaId, setReemplazarLineaId] = useState<string | null>(null);
  const [detalleAbierto, setDetalleAbierto] = useState<Record<string, boolean>>({});
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [sucio, setSucio] = useState(false);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const claveInicializada = useRef<string | null>(null);

  const fuenteClave = rutinaId
    ? `edit:${rutinaId}`
    : plantillaClave
      ? `plantilla:${plantillaClave}`
      : copiaId
        ? `copia:${copiaId}`
        : desdeEntrenoId
          ? `desde:${desdeEntrenoId}`
          : 'nueva';

  useEffect(() => {
    if (listo || !plan.data) return;
    if (claveInicializada.current === fuenteClave) return;
    const rutinasPrevias = plan.data.rutinas;
    const maxOrden = rutinasPrevias.reduce((m, x) => Math.max(m, x.orden), 0) + 1;

    if (rutinaId) {
      const orig = rutinasPrevias.find(x => x.id === rutinaId);
      if (!orig) {
        // Dar margen a que la consulta termine cargando si estaba refrescándose
        if (!plan.isFetching) { setNoExiste(true); setListo(true); claveInicializada.current = fuenteClave; }
        return;
      }
      const copia = copiarProfundo(orig);
      copia.ejercicios = copia.ejercicios.map(l => ({ ...l, seriesDetalle: l.seriesDetalle.map(s => ({ ...s })) }));
      setR(copia);
      setListo(true);
      claveInicializada.current = fuenteClave;
      return;
    }

    if (plantillaClave) {
      const p = PLANTILLAS.find(x => x.clave === plantillaClave);
      const base = p
        ? rutinaDesdePlantilla(p, id => (plan.data?.catalogo[id] ? infoEjercicioDe(plan.data, id) : undefined))
        : rutinaVacia('');
      base.orden = maxOrden;
      setR(base);
      setListo(true);
      claveInicializada.current = fuenteClave;
      return;
    }

    if (copiaId) {
      const orig = rutinasPrevias.find(x => x.id === copiaId);
      if (orig) {
        const c = copiarProfundo(orig);
        setR({ ...c, id: '', nombre: `${orig.nombre} (copia)`.slice(0, 80), orden: maxOrden, archivada: false, ejercicios: c.ejercicios.map(l => ({ ...l, lineaId: nuevaLineaId() })) });
        setListo(true);
        claveInicializada.current = fuenteClave;
      } else if (!plan.isFetching) {
        setNoExiste(true); setListo(true); claveInicializada.current = fuenteClave;
      }
      return;
    }

    if (desdeEntrenoId) {
      if (!sesOrigen.data) {
        if (!sesOrigen.isFetching) { setNoExiste(true); setListo(true); claveInicializada.current = fuenteClave; }
        return;
      }
      const base = rutinaVacia(sesOrigen.data.entreno.titulo === 'Entreno libre' ? 'Mi rutina' : sesOrigen.data.entreno.titulo);
      const descPorDefecto = base.descansoDefectoSeg;
      const seriesParaLineas = sesOrigen.data.series.map(s => ({ ...s }));
      // Construimos líneas conservando cada tarjeta y sus calentamientos
      const grupos = new Map<string, typeof seriesParaLineas>();
      const ordenClaves: string[] = [];
      for (const s of seriesParaLineas) {
        const k = s.item_id ? `it:${s.item_id}` : `ej:${s.ejercicio_id}`;
        if (!grupos.has(k)) { grupos.set(k, []); ordenClaves.push(k); }
        grupos.get(k)!.push(s);
      }
      base.ejercicios = ordenClaves.map(k => {
        const filas = grupos.get(k)!;
        const ejId = filas[0]!.ejercicio_id;
        const info = infoEjercicioDe(plan.data, ejId);
        const trab = filas.filter(f => f.tipo !== 'calentamiento');
        const refs = trab.length ? trab : filas;
        const rmin = Math.max(1, Math.round(refs.reduce((a, f) => a + f.reps, 0) / refs.length) || info.repsMin);
        const sd: SerieObjetivo[] = filas.slice(0, 30).map(f => ({
          tipo: f.tipo,
          repsMin: Math.max(1, f.reps),
          repsMax: Math.max(1, f.reps),
          carga: info.tipoMedida === 'corporal_reps' ? null : (f.carga != null && f.carga >= 0 ? f.carga : null),
          descansoSeg: null,
        }));
        return {
          lineaId: nuevaLineaId(),
          ejercicioId: ejId,
          series: Math.max(1, contarSeriesTrabajo(sd) || 1),
          repsMin: info.tipoMedida === 'corporal_reps' ? Math.max(1, sd.find(x => x.tipo !== 'calentamiento')?.repsMin ?? rmin) : rmin,
          repsMax: info.tipoMedida === 'corporal_reps' ? Math.max(1, sd.find(x => x.tipo !== 'calentamiento')?.repsMax ?? rmin) : rmin,
          carga: info.tipoMedida === 'corporal_reps' ? null : null,
          paso: null,
          descansoSeg: descPorDefecto,
          nota: '',
          seriesDetalle: sd.length ? sd : construirSeriesDetalle(3, info.repsMin, info.repsMax, null),
        };
      });
      base.orden = maxOrden;
      setR(base);
      setListo(true);
      claveInicializada.current = fuenteClave;
      return;
    }

    const nueva = rutinaVacia('');
    nueva.orden = maxOrden;
    setR(nueva);
    setListo(true);
    claveInicializada.current = fuenteClave;
  }, [listo, plan.data, plan.isFetching, fuenteClave, rutinaId, plantillaClave, copiaId, desdeEntrenoId, sesOrigen.data, sesOrigen.isFetching]);

  const carpetasPrevias = useMemo(() => {
    const s = new Set<string>();
    for (const x of plan.data?.rutinas ?? []) if (x.carpeta) s.add(x.carpeta);
    return [...s].sort((a, b) => a.localeCompare(b, 'es'));
  }, [plan.data?.rutinas]);

  const actualizarR = (fn: (prev: Rutina) => Rutina) => {
    setR(prev => fn(prev));
    setSucio(true);
  };

  const modificarLinea = (lineaIdLocal: string, fn: (l: LineaRutina) => LineaRutina) => {
    actualizarR(prev => ({ ...prev, ejercicios: prev.ejercicios.map(l => (l.lineaId === lineaIdLocal ? fn(l) : l)) }));
  };

  const agregarEjercicios = (ids: string[]) => {
    actualizarR(prev => {
      const libres = Math.max(0, 30 - prev.ejercicios.length);
      const nuevas = ids.slice(0, libres).map(id => crearLinea(id, infoEjercicioDe(plan.data, id), {
        descansoSeg: null,
        carga: null,
      }));
      return { ...prev, ejercicios: [...prev.ejercicios, ...nuevas] };
    });
  };

  const duplicarLineaEn = (lineaIdLocal: string) => {
    actualizarR(prev => {
      if (prev.ejercicios.length >= 30) return prev;
      const idx = prev.ejercicios.findIndex(l => l.lineaId === lineaIdLocal);
      if (idx < 0) return prev;
      const copiaL: LineaRutina = JSON.parse(JSON.stringify(prev.ejercicios[idx])) as LineaRutina;
      copiaL.lineaId = nuevaLineaId();
      const lista = [...prev.ejercicios];
      lista.splice(idx + 1, 0, copiaL);
      return { ...prev, ejercicios: lista };
    });
  };

  const moverLinea = (idx: number, dir: -1 | 1) => {
    actualizarR(prev => {
      const j = idx + dir;
      if (j < 0 || j >= prev.ejercicios.length) return prev;
      const lista = [...prev.ejercicios];
      [lista[idx], lista[j]] = [lista[j]!, lista[idx]!];
      return { ...prev, ejercicios: lista };
    });
  };

  const alternarDia = (d: number) => {
    actualizarR(prev => {
      const next = prev.dias.includes(d) ? prev.dias.filter(x => x !== d) : [...prev.dias, d];
      const ordenados = [...new Set(next)].sort((a, b) => a - b);
      return { ...prev, dias: ordenados, dia: ordenados[0] ?? null };
    });
  };

  const aplicarObjetivoATodas = (min: number, max: number, desc: number) => {
    actualizarR(prev => ({
      ...prev,
      descansoDefectoSeg: desc,
      ejercicios: prev.ejercicios.map(l => {
        const b = aplicarRangoLinea(l, min, max);
        return {
          ...b,
          descansoSeg: desc,
          seriesDetalle: b.seriesDetalle.map(s => (s.tipo === 'calentamiento' ? s : { ...s, descansoSeg: desc })),
        };
      }),
    }));
  };

  const volverSeguro = () => {
    if (sucio && !guardar.isSuccess) setConfirmarSalir(true);
    else navigate('/entrenar');
  };

  const hacerGuardar = async () => {
    setErrorLocal(null);
    const nombre = r.nombre.trim();
    if (!nombre) { setErrorLocal('Ponle un nombre a tu rutina.'); return; }
    if (!r.ejercicios.length) { setErrorLocal('Añade al menos un ejercicio para poder entrenar esta rutina.'); return; }
    if (r.ejercicios.length > 30) { setErrorLocal('Una rutina admite como máximo 30 líneas de ejercicio.'); return; }
    for (const l of r.ejercicios) {
      if (!l.seriesDetalle.length) { setErrorLocal('Cada ejercicio debe tener al menos una serie.'); return; }
    }
    const rListo: Rutina = {
      ...r,
      nombre,
      descansoDefectoSeg: Math.max(15, Math.min(1800, Math.round(r.descansoDefectoSeg || 90))),
      ejercicios: r.ejercicios.map(l => prepararLineaParaGuardar(l)),
    };
    try {
      await guardar.mutateAsync(rListo);
      setSucio(false);
      navigate('/entrenar');
    } catch (e) {
      setErrorLocal(e instanceof Error ? e.message : 'No se pudo guardar la rutina. Revisa tu conexión.');
    }
  };

  if (desdeEntrenoId && sesOrigen.error) {
    return <main className="pantalla"><Fallo error={sesOrigen.error} reintentar={() => void sesOrigen.refetch()} /></main>;
  }
  if (plan.isPending || !plan.data || !listo) {
    if (plan.error) return <main className="pantalla"><Fallo error={plan.error} reintentar={() => void plan.refetch()} /></main>;
    return <main className="pantalla"><Cargando texto="Preparando editor de rutinas…" /></main>;
  }

  if (noExiste) {
    return (
      <main className="pantalla">
        <p className="vacio">{desdeEntrenoId ? 'No encontramos ese entreno o no te pertenece.' : 'No encontramos esa rutina (pudo haberse borrado).'}</p>
        <Link to="/entrenar" className="boton primario ancho">Volver a Entrenar</Link>
      </main>
    );
  }

  const objetivoActual = OBJETIVOS.find(o => o.id === r.objetivo) ?? null;

  return (
    <main className="pantalla editor-rutina-pagina">
      <header className="pantalla-cab editor-cab">
        <div>
          <button type="button" className="enlace btn-volver-arriba" onClick={volverSeguro}>← Entrenar</button>
          <h1>{rutinaId ? 'Editar rutina' : 'Nueva rutina'}</h1>
        </div>
        <button type="button" className="boton primario" disabled={guardar.isPending} onClick={() => void hacerGuardar()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </header>

      {(errorLocal || guardar.error) && (
        <div className="fallo editor-error" role="alert">{errorLocal ?? (guardar.error as Error).message}</div>
      )}

      {/* ── Datos de la rutina ── */}
      <section className="tarjeta relleno editor-bloque">
        <h2 className="editor-h2">Datos generales</h2>

        <label className="campo">
          <span>Nombre de la rutina</span>
          <input
            type="text"
            maxLength={80}
            value={r.nombre}
            onChange={e => actualizarR(p => ({ ...p, nombre: e.target.value }))}
            placeholder="Ej.: Torso con banda, Pierna pesada, Full body casa…"
          />
        </label>

        <div className="campo">
          <span>Objetivo principal</span>
          <div className="objetivo-cards">
            <button
              type="button"
              className={`objetivo-card ${r.objetivo === null ? 'sel' : ''}`}
              onClick={() => actualizarR(p => ({ ...p, objetivo: null }))}
            >
              <b>Libre</b>
              <small>Sin rango impuesto</small>
            </button>
            {OBJETIVOS.map(o => (
              <button
                key={o.id}
                type="button"
                className={`objetivo-card ${r.objetivo === o.id ? 'sel' : ''}`}
                onClick={() => actualizarR(p => ({ ...p, objetivo: o.id }))}
              >
                <b>{o.nombre}</b>
                <small>{o.min}–{o.max} reps</small>
              </button>
            ))}
          </div>
          {objetivoActual && (
            <p className="ayuda-mini">
              {objetivoActual.detalle}.{' '}
              <button type="button" className="enlace btn-enlace-inline" onClick={() => aplicarObjetivoATodas(objetivoActual.min, objetivoActual.max, objetivoActual.desc)}>
                Aplicar {objetivoActual.min}–{objetivoActual.max} reps y descanso {fmtDescanso(objetivoActual.desc)} a todos los ejercicios
              </button>
            </p>
          )}
        </div>

        <div className="campo">
          <span>Modo de progresión</span>
          <div className="modo-cards">
            <button type="button" className={`modo-card ${r.modoProgresion === 'auto' ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, modoProgresion: 'auto' }))} aria-pressed={r.modoProgresion === 'auto'}>
              <b>Auto · Kinetix</b>
              <small>Doble progresión automática según tu historial y tipo de medida</small>
            </button>
            <button type="button" className={`modo-card ${r.modoProgresion === 'manual' ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, modoProgresion: 'manual' }))} aria-pressed={r.modoProgresion === 'manual'}>
              <b>Manual · tú mandas</b>
              <small>Se usan las cargas objetivo que escribas aquí</small>
            </button>
          </div>
        </div>

        <div className="campo">
          <span>Días de la semana que toca</span>
          <div className="dias-selector" role="group" aria-label="Días de la semana">
            {DIAS_CORTOS.map((d, i) => (
              <button key={d} type="button" className={`dia-btn ${r.dias.includes(i) ? 'sel' : ''}`} onClick={() => alternarDia(i)} aria-pressed={r.dias.includes(i)}>
                {d}
              </button>
            ))}
          </div>
          <small className="ayuda-mini">Seleccionados: {textoDias(r)}. En el hub aparecerá marcada «Toca hoy» cuando coincida.</small>
        </div>

        <div className="campo">
          <span>Descanso por defecto de la rutina</span>
          <div className="descanso-editor-fila">
            <button type="button" className="desc-step-btn" onClick={() => actualizarR(p => ({ ...p, descansoDefectoSeg: Math.max(15, p.descansoDefectoSeg - 15) }))} aria-label="Restar 15 segundos al descanso">−15s</button>
            <b className="desc-valor-grande">{fmtDescanso(r.descansoDefectoSeg)}</b>
            <button type="button" className="desc-step-btn" onClick={() => actualizarR(p => ({ ...p, descansoDefectoSeg: Math.min(1800, p.descansoDefectoSeg + 15) }))} aria-label="Sumar 15 segundos al descanso">+15s</button>
          </div>
          <div className="chips-wrap">
            {[45, 60, 90, 120, 180, 300].map(s => (
              <button key={s} type="button" className={`chip-mini ${r.descansoDefectoSeg === s ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, descansoDefectoSeg: s }))}>
                {fmtDescanso(s)}
              </button>
            ))}
          </div>
        </div>

        <label className="campo">
          <span>Carpeta o etiqueta <small>(para ordenar tus rutinas)</small></span>
          <input type="text" maxLength={40} value={r.carpeta ?? ''} onChange={e => actualizarR(p => ({ ...p, carpeta: e.target.value || null }))} placeholder="Ej.: Gimnasio, Casa, Push, Upper, Banda…" />
          {carpetasPrevias.length > 0 && (
            <div className="chips-wrap">
              {carpetasPrevias.map(c => (
                <button key={c} type="button" className={`chip-mini ${r.carpeta === c ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, carpeta: p.carpeta === c ? null : c }))}>
                  {c}
                </button>
              ))}
            </div>
          )}
        </label>

        <div className="campo">
          <span>Equipo principal de la rutina <small>(opcional)</small></span>
          <div className="chips-wrap">
            <button type="button" className={`chip-mini ${r.equipo == null ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, equipo: null }))}>Mixto / varios</button>
            {EQUIPOS.map(eq => (
              <button key={eq.id} type="button" className={`chip-mini ${r.equipo === eq.id ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, equipo: p.equipo === eq.id ? null : eq.id }))}>
                {eq.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="toggles-fila">
          <button type="button" className={`toggle-pill ${r.favorita ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, favorita: !p.favorita }))} aria-pressed={r.favorita}>
            {r.favorita ? '★ En favoritas' : '☆ Marcar favorita'}
          </button>
          <button type="button" className={`toggle-pill ${r.archivada ? 'sel' : ''}`} onClick={() => actualizarR(p => ({ ...p, archivada: !p.archivada }))} aria-pressed={r.archivada}>
            {r.archivada ? 'Archivada (oculta del listado)' : 'Archivar rutina'}
          </button>
        </div>

        <label className="campo">
          <span>Nota privada de la rutina <small>(solo la ves tú; nunca sale en el Feed)</small></span>
          <textarea rows={2} maxLength={2000} value={r.nota} onChange={e => actualizarR(p => ({ ...p, nota: e.target.value }))} placeholder="Ej.: usar cinturón a partir de la 2ª serie, priorizar rango completo…" />
        </label>
      </section>

      {/* ── Ejercicios de la rutina ── */}
      <div className="hub-seccion-cab editor-lineas-cab">
        <h2 className="seccion hub-titulo-seccion">Ejercicios ({r.ejercicios.length})</h2>
        <button type="button" className="boton primario btn-chico" disabled={r.ejercicios.length >= 30} onClick={() => setSelectorAbierto(true)}>+ Añadir ejercicios</button>
      </div>
      <p className="sub-rutina editor-sub-repetir">Puedes agregar el mismo ejercicio varias veces (por ejemplo, banco pesado arriba y drop set abajo). Solo se cambia esta rutina.</p>

      {r.ejercicios.length === 0 && (
        <div className="vacio tarjeta relleno">
          <p>Esta rutina aún no tiene ejercicios.</p>
          <button type="button" className="boton primario" onClick={() => setSelectorAbierto(true)}>Elegir ejercicios del catálogo</button>
        </div>
      )}

      {r.ejercicios.map((l, idx) => {
        const nombre = infoEjercicioDe(plan.data, l.ejercicioId).nombre;
        const info = infoEjercicioDe(plan.data, l.ejercicioId);
        const tm = (plan.data?.metaEjercicios[l.ejercicioId]?.tipoMedida ?? info.tipoMedida) as TipoMedida;
        const ayCarga = ayudaCarga(tm);
        const visual = visualEjercicio(l.ejercicioId);
        const abiertoDet = !!detalleAbierto[l.lineaId];
        const repsFijas = l.repsMin === l.repsMax;

        return (
          <section key={l.lineaId} className="tarjeta relleno editor-linea-card">
            <div className="editor-linea-top">
              {visual ? <img src={visual.src} alt="" className="editor-linea-img" /> : <span className="editor-linea-img ph"><Icono nombre="entrenar" tamano="secundario" /></span>}
              <div className="editor-linea-top-info">
                <h3>{nombre}</h3>
                <small>{nombreEquipo(info.equipo)}{l.seriesDetalle.some(s => s.tipo === 'calentamiento') ? ' · incluye calentamiento (C)' : ''}</small>
              </div>
            </div>

            <div className="linea-acciones-reorden">
              <button type="button" disabled={idx === 0} onClick={() => moverLinea(idx, -1)}>↑ Subir</button>
              <button type="button" disabled={idx === r.ejercicios.length - 1} onClick={() => moverLinea(idx, 1)}>↓ Bajar</button>
              <button type="button" onClick={() => setReemplazarLineaId(l.lineaId)}>Reemplazar</button>
              <button type="button" disabled={r.ejercicios.length >= 30} onClick={() => duplicarLineaEn(l.lineaId)}>Duplicar</button>
              <button type="button" className="peligro-texto" onClick={() => actualizarR(p => ({ ...p, ejercicios: p.ejercicios.filter(x => x.lineaId !== l.lineaId) }))}>Quitar</button>
            </div>

            <div className="linea-param-caja">
              <div className="param-fila-superior">
                <div className="campo compacto-linea">
                  <span>Series efectivas</span>
                  <div className="mini-stepper">
                    <button type="button" onClick={() => modificarLinea(l.lineaId, prev => ajustarSeriesTrabajo(prev, Math.max(1, (contarSeriesTrabajo(prev.seriesDetalle) || prev.series) - 1)))} aria-label="Quitar una serie efectiva">−</button>
                    <b>{contarSeriesTrabajo(l.seriesDetalle) || l.series}</b>
                    <button type="button" onClick={() => modificarLinea(l.lineaId, prev => ajustarSeriesTrabajo(prev, Math.min(30, (contarSeriesTrabajo(prev.seriesDetalle) || prev.series) + 1)))} aria-label="Añadir una serie efectiva">+</button>
                  </div>
                </div>

                <div className="campo compacto-linea">
                  <span>Repeticiones {repsFijas ? '(fijas)' : '(mín–máx)'}</span>
                  <div className="reps-inputs-fila">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={500}
                      value={l.repsMin}
                      aria-label={`Repeticiones mínimas de ${nombre}`}
                      onChange={e => {
                        const v = Math.max(1, Number(e.target.value) || 1);
                        const maxNuevo = repsFijas ? v : Math.max(v, l.repsMax);
                        modificarLinea(l.lineaId, prev => aplicarRangoLinea(prev, v, maxNuevo));
                      }}
                    />
                    {!repsFijas && (
                      <>
                        <span className="sep-guion">–</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={l.repsMin}
                          max={500}
                          value={l.repsMax}
                          aria-label={`Repeticiones máximas de ${nombre}`}
                          onChange={e => {
                            const v = Math.max(l.repsMin, Number(e.target.value) || l.repsMin);
                            modificarLinea(l.lineaId, prev => aplicarRangoLinea(prev, prev.repsMin, v));
                          }}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="linea-tipo-botones">
                <button type="button" className={`chip-mini ${repsFijas ? 'sel' : ''}`} onClick={() => modificarLinea(l.lineaId, prev => aplicarRangoLinea(prev, prev.repsMin, repsFijas ? Math.max(prev.repsMin, prev.repsMin + 2) : prev.repsMin))}>
                  {repsFijas ? `Fijas en ${l.repsMin} · toca para rango` : 'Usar reps fijas (min = máx)'}
                </button>
              </div>

              {tm !== 'corporal_reps' ? (
                <label className="campo">
                  <span>{etiquetaCarga(tm)} objetivo <small>(vacío = Auto desde historial)</small></span>
                  <div className="carga-linea-fila">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={l.carga ?? ''}
                      onChange={e => {
                        const txt = e.target.value;
                        const val = txt.trim() === '' ? null : Math.max(0, Number(txt) || 0);
                        modificarLinea(l.lineaId, prev => aplicarCargaLinea(prev, val, tm));
                      }}
                      placeholder={tm === 'corporal_asistido' ? 'Auto (ayuda)' : 'Auto'}
                    />
                    {l.carga != null && <button type="button" className="chip-mini" onClick={() => modificarLinea(l.lineaId, prev => aplicarCargaLinea(prev, null, tm))}>Auto</button>}
                  </div>
                  {ayCarga && <small className="ayuda-mini">{ayCarga}</small>}
                </label>
              ) : (
                <p className="peso-corporal-aviso">Peso corporal: esta línea no usa libras. Solo se registran las repeticiones.</p>
              )}

              <div className="fila-dos-campos editor-finos">
                {tm !== 'corporal_reps' && (
                  <label className="campo">
                    <span>Paso en lb <small>(vacío = {info.paso} lb del catálogo)</small></span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0.25}
                      step="any"
                      value={l.paso ?? ''}
                      placeholder={String(info.paso)}
                      onChange={e => {
                        const txt = e.target.value;
                        modificarLinea(l.lineaId, prev => ({ ...prev, paso: txt.trim() === '' ? null : Math.max(0.25, Number(txt) || info.paso) }));
                      }}
                    />
                  </label>
                )}
                <label className="campo">
                  <span>Descanso (seg) <small>(vacío = hereda {fmtDescanso(r.descansoDefectoSeg)})</small></span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={15}
                    max={1800}
                    step={15}
                    value={l.descansoSeg ?? ''}
                    placeholder={String(r.descansoDefectoSeg)}
                    onChange={e => {
                      const txt = e.target.value;
                      modificarLinea(l.lineaId, prev => ({ ...prev, descansoSeg: txt.trim() === '' ? null : Math.max(15, Math.min(1800, Number(txt) || r.descansoDefectoSeg)) }));
                    }}
                  />
                </label>
              </div>

              <label className="campo">
                <span>Nota privada del ejercicio aquí <small>(solo tuya)</small></span>
                <input
                  type="text"
                  maxLength={500}
                  value={l.nota}
                  onChange={e => modificarLinea(l.lineaId, prev => ({ ...prev, nota: e.target.value }))}
                  placeholder="Ej.: dejar 1 repetición en recámara, tempo controlado…"
                />
              </label>

              <button
                type="button"
                className={`btn-detalle-toggle ${abiertoDet ? 'abierto' : ''}`}
                onClick={() => setDetalleAbierto(d => ({ ...d, [l.lineaId]: !d[l.lineaId] }))}
                aria-expanded={abiertoDet}
              >
                {abiertoDet ? 'Ocultar detalle serie a serie ▴' : `Personalizar serie a serie (${l.seriesDetalle.length} filas) ▾`}
              </button>

              {abiertoDet && (
                <div className="detalle-series-caja">
                  <p className="ayuda-mini">Marca como <b>C (calentamiento)</b> las series de entrada: se guardan con su insignia C y no cuentan para progresión, rangos ni mapa muscular.</p>
                  {l.seriesDetalle.map((s, si) => {
                    const trabAntes = l.seriesDetalle.slice(0, si + 1).filter(x => x.tipo !== 'calentamiento').length;
                    const marca = s.tipo === 'calentamiento' ? 'C' : s.tipo === 'fallo' ? 'F' : s.tipo === 'descenso' ? 'D' : String(trabAntes || si + 1);
                    return (
                      <div key={si} className={`detalle-serie-fila tipo-bg-${s.tipo}`}>
                        <div className="detalle-serie-top">
                          <span className={`marca-serie marca-${s.tipo}`}>{marca}</span>
                          <select
                            value={s.tipo}
                            aria-label={`Tipo de la fila ${si + 1} de ${nombre}`}
                            onChange={e => {
                              const t = e.target.value as SerieObjetivo['tipo'];
                              modificarLinea(l.lineaId, prev => {
                                const sd = prev.seriesDetalle.map((x, i) => (i === si ? { ...x, tipo: t } : x));
                                return { ...prev, seriesDetalle: sd, series: Math.min(30, Math.max(1, contarSeriesTrabajo(sd))) };
                              });
                            }}
                          >
                            {TIPOS_SERIE_INFO.map(t => <option key={t.id} value={t.id}>{t.id === 'normal' ? 'Normal' : t.id === 'calentamiento' ? 'Calentamiento (C)' : t.nombre}</option>)}
                          </select>
                          <button
                            type="button"
                            className="btn-quitar-fila-det"
                            disabled={l.seriesDetalle.length <= 1}
                            onClick={() => modificarLinea(l.lineaId, prev => {
                              const sd = prev.seriesDetalle.filter((_, i) => i !== si);
                              return { ...prev, seriesDetalle: sd, series: Math.min(30, Math.max(1, contarSeriesTrabajo(sd))) };
                            })}
                          >
                            Quitar
                          </button>
                        </div>
                        <div className="detalle-inputs-fila">
                          <label>
                            <small>Reps mín</small>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              value={s.repsMin}
                              onChange={e => {
                                const v = Math.max(1, Math.round(Number(e.target.value) || 1));
                                modificarLinea(l.lineaId, prev => ({
                                  ...prev,
                                  seriesDetalle: prev.seriesDetalle.map((x, i) => (i === si ? { ...x, repsMin: v, repsMax: Math.max(v, x.repsMax) } : x)),
                                }));
                              }}
                            />
                          </label>
                          <label>
                            <small>Reps máx</small>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={s.repsMin}
                              value={s.repsMax}
                              onChange={e => {
                                const v = Math.max(s.repsMin, Math.round(Number(e.target.value) || s.repsMin));
                                modificarLinea(l.lineaId, prev => ({
                                  ...prev,
                                  seriesDetalle: prev.seriesDetalle.map((x, i) => (i === si ? { ...x, repsMax: v } : x)),
                                }));
                              }}
                            />
                          </label>
                          {tm !== 'corporal_reps' && (
                            <label>
                              <small>{tm === 'corporal_asistido' ? 'Ayuda lb' : 'Peso lb'}</small>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                placeholder="Auto"
                                value={s.carga ?? ''}
                                onChange={e => {
                                  const txt = e.target.value;
                                  const v = txt.trim() === '' ? null : Math.max(0, Number(txt) || 0);
                                  modificarLinea(l.lineaId, prev => ({
                                    ...prev,
                                    seriesDetalle: prev.seriesDetalle.map((x, i) => (i === si ? { ...x, carga: v } : x)),
                                  }));
                                }}
                              />
                            </label>
                          )}
                          <label>
                            <small>Pausa s</small>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={15}
                              placeholder="Auto"
                              value={s.descansoSeg ?? ''}
                              onChange={e => {
                                const txt = e.target.value;
                                const v = txt.trim() === '' ? null : Math.max(15, Math.min(1800, Number(txt) || 90));
                                modificarLinea(l.lineaId, prev => ({
                                  ...prev,
                                  seriesDetalle: prev.seriesDetalle.map((x, i) => (i === si ? { ...x, descansoSeg: v } : x)),
                                }));
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                  <div className="detalle-anadir-btns">
                    <button
                      type="button"
                      className="chip-mini"
                      disabled={l.seriesDetalle.length >= 30}
                      onClick={() => modificarLinea(l.lineaId, prev => {
                        const cal: SerieObjetivo = { tipo: 'calentamiento', repsMin: Math.min(10, Math.max(5, Math.round(prev.repsMin / 2))), repsMax: Math.min(12, Math.max(5, prev.repsMin)), carga: tm === 'corporal_reps' ? null : null, descansoSeg: 45 };
                        const sd = [cal, ...prev.seriesDetalle];
                        return { ...prev, seriesDetalle: sd, series: Math.min(30, Math.max(1, contarSeriesTrabajo(sd))) };
                      })}
                    >
                      + Serie calentamiento (C)
                    </button>
                    <button
                      type="button"
                      className="chip-mini"
                      disabled={l.seriesDetalle.length >= 30}
                      onClick={() => modificarLinea(l.lineaId, prev => {
                        const extra: SerieObjetivo = { tipo: 'normal', repsMin: prev.repsMin, repsMax: prev.repsMax, carga: prev.carga, descansoSeg: null };
                        const sd = [...prev.seriesDetalle, extra];
                        return { ...prev, seriesDetalle: sd, series: Math.min(30, Math.max(1, contarSeriesTrabajo(sd))) };
                      })}
                    >
                      + Serie normal al final
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })}

      <button type="button" className="boton ancho agregar-agregar" disabled={r.ejercicios.length >= 30} onClick={() => setSelectorAbierto(true)}>
        + Agregar más ejercicios
      </button>

      <div className="editor-pie-btns">
        <button type="button" className="boton ancho" onClick={volverSeguro}>Cancelar</button>
        <button type="button" className="boton primario ancho" disabled={guardar.isPending} onClick={() => void hacerGuardar()}>
          {guardar.isPending ? 'Guardando…' : 'Guardar rutina'}
        </button>
      </div>

      {selectorAbierto && (
        <Selector
          titulo="Añadir ejercicios a la rutina"
          modo="varios"
          excluir={[]}
          alElegir={ids => { agregarEjercicios(ids); setSelectorAbierto(false); }}
          cerrar={() => setSelectorAbierto(false)}
        />
      )}

      {reemplazarLineaId && (
        <Selector
          titulo="Reemplazar ejercicio en esta línea"
          modo="uno"
          excluir={[]}
          alElegir={() => {}}
          alElegirUno={nuevoEjId => {
            const idLinea = reemplazarLineaId;
            setReemplazarLineaId(null);
            modificarLinea(idLinea, prev => {
              const info = infoEjercicioDe(plan.data, nuevoEjId);
              const sd = prev.seriesDetalle.map(ser => ({
                ...ser,
                carga: info.tipoMedida === 'corporal_reps' ? null : (ser.tipo === 'calentamiento' && ser.carga != null ? ser.carga : prev.carga ?? ser.carga),
              }));
              return {
                ...prev,
                ejercicioId: nuevoEjId,
                repsMin: prev.repsMin || info.repsMin,
                repsMax: prev.repsMax || info.repsMax,
                carga: info.tipoMedida === 'corporal_reps' ? null : prev.carga,
                seriesDetalle: sd,
              };
            });
          }}
          cerrar={() => setReemplazarLineaId(null)}
        />
      )}

      {confirmarSalir && (
        <div className="hoja-fondo modal-centrado-fondo" onClick={() => setConfirmarSalir(false)}>
          <div className="hoja modal-centrado" role="alertdialog" aria-modal="true" aria-label="Cambios sin guardar" onClick={e => e.stopPropagation()}>
            <h3 className="modal-titulo">Tienes cambios sin guardar</h3>
            <p className="modal-texto">Si sales ahora se perderán los cambios hechos en esta rutina.</p>
            <div className="modal-columna-btns">
              <button type="button" className="boton primario ancho" onClick={() => { setConfirmarSalir(false); void hacerGuardar(); }}>Guardar antes de salir</button>
              <button type="button" className="boton peligro ancho" onClick={() => { setConfirmarSalir(false); navigate('/entrenar'); }}>Salir sin guardar</button>
              <button type="button" className="enlace modal-cancelar" onClick={() => setConfirmarSalir(false)}>Seguir editando</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
