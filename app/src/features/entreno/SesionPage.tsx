import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useHistorial, usePlan, sinEntreno } from '../../datos/plan';
import type { TipoMedida } from '../../dominio/progresion';
import { contarSeriesTrabajo, fmtReloj, nuevoId, perteneceASesionItem, type ItemSesion } from '../../dominio/rutinas';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo } from '../../shared/ui/ui';
import Descanso, { type ActivacionDescanso } from './Descanso';
import ModalEditarSerie, { ModalConfirmar } from './ModalesSerie';
import { infoEjercicioDe, itemDesdeEjercicio, textoSerie } from './formatoSeries';
import Selector from './Selector';
import TarjetaSesion from './TarjetaSesion';
import { useAccionesSesion, useSesionPorId, type SerieGuardada } from './api';
import Resumen from './Resumen';

import './entreno.css';
function relojLargo(seg: number): string {
  const s = Math.max(0, Math.floor(seg));
  const h = Math.floor(s / 3600);
  if (h > 0) return `${h}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return fmtReloj(s);
}

export default function SesionPage() {
  const { entrenoId } = useParams();
  const navigate = useNavigate();
  const id = entrenoId ?? '';
  const plan = usePlan();
  const hist = useHistorial();
  const sesionQ = useSesionPorId(entrenoId);
  const acciones = useAccionesSesion(id);

  const [editandoSerie, setEditandoSerie] = useState<SerieGuardada | null>(null);
  const [selector, setSelector] = useState<{ modo: 'anadir' } | { modo: 'reemplazar'; itemKey: string } | null>(null);
  const [menuSesion, setMenuSesion] = useState(false);
  const [renombrando, setRenombrando] = useState(false);
  const [tituloDraft, setTituloDraft] = useState('');
  const [confirmar, setConfirmar] = useState<'terminarVacio' | 'descartar' | null>(null);
  const [notaGeneralAbierta, setNotaGeneralAbierta] = useState(false);
  const [draftGeneral, setDraftGeneral] = useState<string | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [descanso, setDescanso] = useState<ActivacionDescanso>(null);
  const [segTranscurrido, setSegTranscurrido] = useState(0);
  const autoAbrioSelector = useRef(false);

  const sData = sesionQ.data;
  const terminado = !!sData?.entreno.terminado_at;

  useEffect(() => {
    if (!sData || terminado) return;
    const inicio = Date.parse(sData.entreno.iniciado_at);
    const calc = () => setSegTranscurrido(Math.max(0, Math.floor((Date.now() - inicio) / 1000)));
    calc();
    const t = setInterval(calc, 1000);
    return () => clearInterval(t);
  }, [sData, terminado]);

  useEffect(() => {
    if (!sData || terminado) return;
    if (!sData.entreno.items.length && !autoAbrioSelector.current) {
      autoAbrioSelector.current = true;
      setSelector({ modo: 'anadir' });
    }
  }, [sData, terminado]);

  const sinEste = useMemo(
    () => sinEntreno(hist.data?.porEjercicio ?? {}, id),
    [hist.data?.porEjercicio, id],
  );

  if (sesionQ.isPending) {
    return <main className="pantalla"><Cargando texto="Abriendo tu entreno…" /></main>;
  }
  if (sesionQ.error || !sData) {
    return (
      <main className="pantalla">
        <Fallo error={sesionQ.error ?? new Error('No encontramos este entreno.')} reintentar={() => void sesionQ.refetch()} />
        <Link to="/entrenar" className="boton primario ancho">Ir al hub Entrenar</Link>
      </main>
    );
  }

  if (terminado) {
    return (
      <>
        <Resumen entrenoId={id} />
        <div className="volver-hub-barra">
          <Link to="/entrenar" className="boton ancho">Volver al hub Entrenar</Link>
        </div>
      </>
    );
  }

  const items = sData.entreno.items;
  const rutinaOrigen = plan.data?.rutinas.find(r => r.id === sData.entreno.sesion_id);
  const modoProgresion = rutinaOrigen?.modoProgresion ?? 'auto';
  const tolerancia = plan.data?.plan.toleranciaBajoPiso ?? 2;

  const setItemsGuardando = (next: ItemSesion[], titulo?: string) => {
    acciones.guardarItems.mutate({ items: next, titulo }, { onError: e => setErrorLocal(e.message) });
  };

  const asignadasIds = new Set<string>();
  const porTarjeta = new Map<string, SerieGuardada[]>();
  for (const it of items) {
    const suyas = sData.series.filter(s => perteneceASesionItem(s, it, items)).sort((a, b) => a.orden - b.orden);
    porTarjeta.set(it.key, suyas);
    suyas.forEach(s => asignadasIds.add(s.id));
  }
  const sueltas = sData.series.filter(s => !asignadasIds.has(s.id)).sort((a, b) => a.orden - b.orden);
  const sueltasPorEj: { ejercicioId: string; series: SerieGuardada[] }[] = [];
  for (const s of sueltas) {
    const g = sueltasPorEj.find(x => x.ejercicioId === s.ejercicio_id);
    if (g) g.series.push(s); else sueltasPorEj.push({ ejercicioId: s.ejercicio_id, series: [s] });
  }

  const totalObjetivoTrab = items.reduce((a, it) => a + (contarSeriesTrabajo(it.series) || it.series.length), 0);
  const hechasTrab = sData.series.filter(s => s.tipo !== 'calentamiento').length;

  // Próximo nombre de ejercicio para el timer (el que sigue con series pendientes).
  const proximoItem = items.find(it => (porTarjeta.get(it.key)?.length ?? 0) < it.series.length);
  const siguienteNombre = proximoItem ? infoEjercicioDe(plan.data, proximoItem.ejercicioId).nombre : undefined;

  const anadirEjercicios = (ids: string[]) => {
    const descansoBase = rutinaOrigen?.descansoDefectoSeg ?? 90;
    const nuevos = ids.map(ejId => itemDesdeEjercicio(ejId, infoEjercicioDe(plan.data, ejId), descansoBase));
    setItemsGuardando([...items, ...nuevos]);
  };

  const reemplazarItem = (itemKey: string, nuevoEjId: string) => {
    const tm = (plan.data?.metaEjercicios[nuevoEjId]?.tipoMedida ?? 'peso_reps') as TipoMedida;
    const next = items.map(it => it.key === itemKey
      ? {
        ...it,
        ejercicioId: nuevoEjId,
        series: it.series.map(s => ({ ...s, carga: tm === 'corporal_reps' ? null : s.carga })),
      }
      : it);
    setItemsGuardando(next);
  };

  const terminarSesion = async () => {
    setErrorLocal(null);
    try {
      await acciones.cerrar.mutateAsync(true);
    } catch (e) {
      setErrorLocal(e instanceof Error ? e.message : 'No se pudo terminar el entreno.');
    }
  };

  const descartarSesion = async () => {
    try {
      await acciones.descartar.mutateAsync();
      navigate('/entrenar');
    } catch (e) {
      setErrorLocal(e instanceof Error ? e.message : 'No se pudo descartar.');
    }
  };

  return (
    <main className="pantalla sesion-en-vivo">
      <header className="sesion-cab">
        <div className="sesion-cab-fila">
          <Link to="/entrenar" className="enlace sesion-volver-link" aria-label="Salir de la vista del entreno sin cerrarlo (sigue abierto en Entrenar)">‹ Entrenar</Link>
          <div className="sesion-cab-centro">
            <small>EN VIVO · {relojLargo(segTranscurrido)}</small>
          </div>
          <button type="button" className="btn-menu-sesion" onClick={() => setMenuSesion(v => !v)} aria-expanded={menuSesion} aria-label="Opciones del entreno">⋯</button>
        </div>

        {renombrando ? (
          <form className="renombrar-form" onSubmit={e => {
            e.preventDefault();
            const limpio = tituloDraft.trim() || sData.entreno.titulo;
            setRenombrando(false);
            setItemsGuardando(items, limpio);
          }}>
            <input value={tituloDraft} onChange={e => setTituloDraft(e.target.value)} maxLength={80} aria-label="Nombre del entreno" />
            <button type="submit" className="boton primario btn-chico">OK</button>
          </form>
        ) : (
          <h1 className="sesion-titulo">{sData.entreno.titulo}</h1>
        )}

        {menuSesion && (
          <div className="sesion-menu tarjeta relleno">
            <button type="button" onClick={() => { setTituloDraft(sData.entreno.titulo); setRenombrando(true); setMenuSesion(false); }}>Cambiar nombre del entreno</button>
            <button type="button" onClick={() => { setMenuSesion(false); setNotaGeneralAbierta(true); }}>Nota privada general del entreno</button>
            <button type="button" className="peligro-texto" onClick={() => { setMenuSesion(false); setConfirmar('descartar'); }}>Descartar este entreno</button>
          </div>
        )}

        <div className="sesion-progreso-caja">
          <div className="sesion-progreso-texto">
            <span><b>{hechasTrab}</b> de {totalObjetivoTrab} series efectivas</span>
            <span className="sub-rutina">{sData.series.length - hechasTrab > 0 ? `${sData.series.length - hechasTrab} calentamiento (C)` : 'Solo suman las efectivas'}</span>
          </div>
          <div className="barra-prog-sesion" aria-hidden="true">
            <div style={{ width: `${totalObjetivoTrab ? Math.min(100, Math.round((hechasTrab / totalObjetivoTrab) * 100)) : 0}%` }} />
          </div>
        </div>

        {acciones.pendientesLocal > 0 && (
          <div className="aviso offline-aviso" role="status">Sin conexión: tienes {acciones.pendientesLocal} {acciones.pendientesLocal === 1 ? 'serie guardada' : 'series guardadas'} en este móvil. Se enviarán automáticamente al volver internet.</div>
        )}
        {errorLocal && <div className="fallo sesion-error" role="alert">{errorLocal}</div>}
      </header>

      <button type="button" className="boton ok terminar-top-btn" disabled={acciones.cerrar.isPending} onClick={() => {
        if (sData.series.length === 0) setConfirmar('terminarVacio');
        else void terminarSesion();
      }}>
        {acciones.cerrar.isPending ? 'Terminando…' : 'Terminar entreno'}
      </button>

      <div className="leyenda-sesion-top">
        <span><b className="marca-c-inline">C</b> Calentamiento (no suma a progresión)</span>
        <span>Toca una serie hecha para editarla</span>
      </div>

      {items.length === 0 && (
        <div className="vacio tarjeta relleno sesion-vacia">
          <p>Tu sesión está lista para agregar ejercicios.</p>
          <p className="sub-rutina">Puedes agregar varios a la vez y repetir el mismo ejercicio más abajo si quieres.</p>
          <button type="button" className="boton primario ancho" onClick={() => setSelector({ modo: 'anadir' })}>+ Elegir ejercicios</button>
        </div>
      )}

      <div className="sesion-tarjetas-lista">
        {items.map(it => {
          const info = infoEjercicioDe(plan.data, it.ejercicioId);
          const tm: TipoMedida = plan.data?.metaEjercicios[it.ejercicioId]?.tipoMedida ?? info.tipoMedida;
          const notaRutinaLimpia = rutinaOrigen?.ejercicios.find(l => l.ejercicioId === it.ejercicioId && l.nota)?.nota;
          return (
            <TarjetaSesion
              key={it.key}
              item={it}
              nombreEjercicio={info.nombre}
              tipoMedida={tm}
              pasoEj={info.paso}
              series={porTarjeta.get(it.key) ?? []}
              histPrevio={sinEste[it.ejercicioId] ?? []}
              modoProgresion={modoProgresion}
              tolerancia={tolerancia}
              notaPrivada={sData.notas[it.ejercicioId] ?? ''}
              notaRutina={notaRutinaLimpia}
              ocupado={acciones.registrar.isPending || acciones.guardarItems.isPending}
              onRegistrar={v => {
                setErrorLocal(null);
                acciones.registrar.mutate({
                  ejercicioId: v.ejercicioId,
                  itemId: v.itemKey,
                  serie: { carga: v.carga, reps: v.reps, tipo: v.tipo },
                }, {
                  onSuccess: () => {
                    setDescanso({ clave: nuevoId('d'), segundos: v.descansoSeg });
                  },
                  onError: e => setErrorLocal(e.message),
                });
              }}
              onEditarSerie={s => setEditandoSerie(s)}
              onCambiarSeries={(itemKey, nuevas) => {
                setItemsGuardando(items.map(x => x.key === itemKey ? { ...x, series: nuevas } : x));
              }}
              onGuardarNota={(ejercicioId, texto) => {
                acciones.anotar.mutate({ ejercicioId, texto }, { onError: e => setErrorLocal(e.message) });
              }}
              onReemplazar={x => setSelector({ modo: 'reemplazar', itemKey: x.key })}
              onQuitarTarjeta={itemKey => setItemsGuardando(items.filter(x => x.key !== itemKey))}
            />
          );
        })}
      </div>

      {sueltasPorEj.length > 0 && (
        <section className="tarjeta relleno sueltas-box">
          <h3 className="h3-mini-sueltas">Series hechas de ejercicios fuera de tus tarjetas actuales</h3>
          <p className="ayuda-mini">Las conservamos para que no pierdas nada de lo que hiciste. Puedes editarlas o eliminarlas aquí.</p>
          {sueltasPorEj.map(g => {
            const tm: TipoMedida = plan.data?.metaEjercicios[g.ejercicioId]?.tipoMedida ?? infoEjercicioDe(plan.data, g.ejercicioId).tipoMedida;
            return (
              <div key={g.ejercicioId} className="sueltas-ej">
                <b>{infoEjercicioDe(plan.data, g.ejercicioId).nombre}</b>
                <div className="chips-wrap">
                  {g.series.map(s => (
                    <button key={s.id} type="button" className={`chip-serie-suelta ${s.tipo === 'calentamiento' ? 'es-cal' : ''}`} onClick={() => setEditandoSerie(s)}>
                      {s.tipo === 'calentamiento' && <b>C · </b>}{textoSerie(s, tm)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <div className="sesion-agregar-caja">
        <button type="button" className="boton primario ancho sesion-btn-agregar" onClick={() => setSelector({ modo: 'anadir' })}>
          + Añadir ejercicios a este entreno
        </button>
        <div className="sesion-herramientas-fila">
          <button
            type="button"
            className="boton"
            onClick={() => {
              const seg = proximoItem?.descansoSeg ?? rutinaOrigen?.descansoDefectoSeg ?? 90;
              setDescanso({ clave: nuevoId('d'), segundos: seg });
            }}
          >
            <Icono nombre="descanso" tamano="compacto" /> Iniciar descanso
          </button>
          <Link to={`/entrenar/nueva?desdeEntreno=${encodeURIComponent(id)}`} className="boton">Guardar como rutina</Link>
        </div>
      </div>

      <section className="tarjeta relleno nota-general-en-vivo">
        <button type="button" className="nota-general-toggle" onClick={() => setNotaGeneralAbierta(v => !v)} aria-expanded={notaGeneralAbierta}>
          <b>Comentario privado del entreno</b>
          <span>{sData.notaGeneral ? 'Guardado •' : 'Opcional'}</span>
        </button>
        {notaGeneralAbierta && (
          <div className="nota-general-cuerpo">
            <textarea
              rows={3}
              maxLength={2000}
              value={draftGeneral ?? sData.notaGeneral}
              placeholder="Cómo te sentiste, dolor en un hombro, comida previa… Solo tú lees esto."
              onChange={e => setDraftGeneral(e.target.value)}
            />
            <p className="ayuda-mini">Privado (tabla de notas personales): jamás aparece en el Feed.</p>
            <button
              type="button"
              className="boton primario ancho"
              disabled={acciones.anotar.isPending}
              onClick={() => acciones.anotar.mutate({ texto: draftGeneral ?? sData.notaGeneral }, { onSuccess: () => { setDraftGeneral(null); setNotaGeneralAbierta(false); } })}
            >
              Guardar comentario privado
            </button>
          </div>
        )}
      </section>

      <div className="descartar">
        <button type="button" className="enlace peligro-texto" onClick={() => setConfirmar('descartar')}>Descartar este entreno (borrarlo)</button>
      </div>

      <Descanso activacion={descanso} descansoObjetivoSeg={rutinaOrigen?.descansoDefectoSeg ?? proximoItem?.descansoSeg ?? 90} siguienteEjercicio={siguienteNombre} />

      {editandoSerie && (() => {
        const info = infoEjercicioDe(plan.data, editandoSerie.ejercicio_id);
        const tm: TipoMedida = plan.data?.metaEjercicios[editandoSerie.ejercicio_id]?.tipoMedida ?? info.tipoMedida;
        return (
          <ModalEditarSerie
            serie={editandoSerie}
            tipoMedida={tm}
            ocupado={acciones.editarSerie.isPending || acciones.borrar.isPending}
            cerrar={() => setEditandoSerie(null)}
            alGuardar={v => {
              acciones.editarSerie.mutate({ id: editandoSerie.id, carga: v.carga, reps: v.reps, tipo: v.tipo }, {
                onSuccess: () => setEditandoSerie(null),
                onError: e => setErrorLocal(e.message),
              });
            }}
            alEliminar={() => {
              acciones.borrar.mutate(editandoSerie.id, {
                onSuccess: () => setEditandoSerie(null),
                onError: e => setErrorLocal(e.message),
              });
            }}
          />
        );
      })()}

      {selector?.modo === 'anadir' && (
        <Selector
          titulo="Añadir ejercicios (solo en este entreno)"
          modo="varios"
          excluir={[]}
          alElegir={ids => { anadirEjercicios(ids); setSelector(null); }}
          cerrar={() => setSelector(null)}
        />
      )}

      {selector?.modo === 'reemplazar' && (
        <Selector
          titulo="Reemplazar ejercicio (solo hoy)"
          modo="uno"
          excluir={[]}
          alElegir={() => {}}
          alElegirUno={nuevoIdEj => { reemplazarItem(selector.itemKey, nuevoIdEj); setSelector(null); }}
          cerrar={() => setSelector(null)}
        />
      )}

      {confirmar === 'terminarVacio' && (
        <ModalConfirmar
          titulo="Terminar sin registrar series"
          mensaje="Aún no has anotado ninguna serie. Puedes terminarlo igual o descartarlo para que no se guarde vacío en tu historial."
          textoSi="Terminar igual"
          textoNo="Seguir en el entreno"
          ocupado={acciones.cerrar.isPending}
          alSi={() => { setConfirmar(null); void terminarSesion(); }}
          alNo={() => setConfirmar(null)}
        />
      )}

      {confirmar === 'descartar' && (
        <ModalConfirmar
          titulo="¿Descartar este entreno por completo?"
          mensaje="Se borrará este entreno y las series que registraste en él. No se publica nada ni se toca tu rutina guardada."
          textoSi="Sí, descartar"
          textoNo="Conservarlo"
          peligro
          ocupado={acciones.descartar.isPending}
          alSi={() => { setConfirmar(null); void descartarSesion(); }}
          alNo={() => setConfirmar(null)}
        />
      )}
    </main>
  );
}
