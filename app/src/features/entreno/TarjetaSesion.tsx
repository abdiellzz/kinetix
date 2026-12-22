import { useRef, useState } from 'react';
import { ETIQUETA_TIPO_SERIE, type Registro, type TipoMedida, type TipoSerie } from '../../dominio/progresion';
import { fmtNum, fmtRepsCorto, TIPOS_SERIE_INFO, type ItemSesion, type ModoProgresion, type SerieObjetivo } from '../../dominio/rutinas';
import { Icono } from '../../shared/ui/Icono';
import { ModalConfirmar } from './ModalesSerie';
import { visualEjercicio } from './catalogoVisual';
import {
  ayudaCarga,
  etiquetaCarga,
  evaluacionDeItem,
  NOMBRE_ESTADO_META,
  textoObjetivoFila,
  valoresInicialesFila,
} from './formatoSeries';
import type { SerieGuardada } from './api';

import './entreno.css';
export type PropsTarjetaSesion = {
  item: ItemSesion;
  nombreEjercicio: string;
  tipoMedida: TipoMedida;
  pasoEj: number;
  series: SerieGuardada[];
  histPrevio: Registro[];
  modoProgresion: ModoProgresion;
  tolerancia?: number;
  notaPrivada: string;
  notaRutina?: string;
  ocupado?: boolean;
  onRegistrar: (v: { itemKey: string; ejercicioId: string; carga: number | null; reps: number; tipo: TipoSerie; descansoSeg: number }) => void;
  onEditarSerie: (s: SerieGuardada) => void;
  onCambiarSeries: (itemKey: string, series: SerieObjetivo[]) => void;
  onGuardarNota: (ejercicioId: string, texto: string) => void;
  onReemplazar: (item: ItemSesion) => void;
  onQuitarTarjeta: (itemKey: string) => void;
};

export default function TarjetaSesion({
  item,
  nombreEjercicio,
  tipoMedida,
  pasoEj,
  series,
  histPrevio,
  modoProgresion,
  tolerancia = 2,
  notaPrivada,
  notaRutina,
  ocupado = false,
  onRegistrar,
  onEditarSerie,
  onCambiarSeries,
  onGuardarNota,
  onReemplazar,
  onQuitarTarjeta,
}: PropsTarjetaSesion) {
  const visual = visualEjercicio(item.ejercicioId);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [demoAbierto, setDemoAbierto] = useState(false);
  const [tipoPanelIdx, setTipoPanelIdx] = useState<number | null>(null);
  const [notaAbierta, setNotaAbierta] = useState(false);
  const [borradorNota, setBorradorNota] = useState<string | null>(null);
  const [borradores, setBorradores] = useState<Record<number, { carga?: string; reps?: string }>>({});
  const ultimoTapRef = useRef(0);

  const sinCarga = tipoMedida === 'corporal_reps';
  const seriesOrdenadas = [...series].sort((a, b) => a.orden - b.orden);
  const hechasEfectivas = seriesOrdenadas.filter(s => s.tipo !== 'calentamiento');
  const totalObjTrab = Math.max(1, item.series.filter(s => s.tipo !== 'calentamiento').length || item.series.length);

  const ev = evaluacionDeItem(item, tipoMedida, pasoEj, histPrevio, tolerancia);
  const ayCarga = ayudaCarga(tipoMedida);

  const ultimaTrabHoy = [...hechasEfectivas].pop();

  // Para cada posición i, calculamos la marca numérica efectiva (solo cuenta si es normal/fallo/descenso).
  const numeroEfectivaEn = (idx: number) =>
    item.series.slice(0, idx + 1).filter(s => s.tipo !== 'calentamiento').length || 1;

  const sugerenciaFila = (idx: number, obj: SerieObjetivo) => {
    const indiceTrab = item.series.slice(0, idx).filter(s => s.tipo !== 'calentamiento').length;
    const sug = valoresInicialesFila(indiceTrab, obj, tipoMedida, modoProgresion, histPrevio, pasoEj, ev);
    let carga = sug.carga;
    let reps = sug.reps;
    // Si ya hizo series de trabajo en este entreno, la siguiente serie parte del peso que acaba de mover hoy.
    if (obj.tipo !== 'calentamiento' && ultimaTrabHoy) {
      if (sinCarga) {
        reps = Math.min(500, Math.max(obj.repsMin, ultimaTrabHoy.reps || reps));
      } else if (obj.carga == null) {
        if (tipoMedida === 'peso_reps') carga = ultimaTrabHoy.carga;
        else carga = ultimaTrabHoy.carga ?? 0;
        reps = Math.min(500, Math.max(obj.repsMin, ultimaTrabHoy.reps || reps));
      }
    }
    if (sinCarga) carga = null;
    return { carga, reps };
  };

  const valoresDeBorrador = (idx: number, obj: SerieObjetivo) => {
    const sug = sugerenciaFila(idx, obj);
    const b = borradores[idx];
    const cargaTxt = b?.carga !== undefined
      ? b.carga
      : sinCarga ? '' : (sug.carga != null ? String(sug.carga) : '');
    const repsTxt = b?.reps !== undefined ? b.reps : String(sug.reps);
    return { cargaTxt, repsTxt };
  };

  const registrarPendiente = (idx: number, obj: SerieObjetivo) => {
    const ahora = Date.now();
    if (ahora - ultimoTapRef.current < 800) return;
    const { cargaTxt, repsTxt } = valoresDeBorrador(idx, obj);
    const reps = Math.round(Number(repsTxt.trim().replace(',', '.')));
    if (!Number.isFinite(reps) || reps < 0 || repsTxt.trim() === '') {
      setBorradores(b => ({ ...b, [idx]: { ...b[idx], reps: '' } }));
      return;
    }
    let carga: number | null = null;
    if (!sinCarga) {
      if (cargaTxt.trim() === '') carga = tipoMedida === 'peso_reps' ? null : 0;
      else {
        const n = Number(cargaTxt.trim().replace(',', '.'));
        if (!Number.isFinite(n) || n < 0) return;
        carga = n;
      }
    }
    ultimoTapRef.current = ahora;
    const descansoFila = obj.descansoSeg ?? item.descansoSeg;
    onRegistrar({ itemKey: item.key, ejercicioId: item.ejercicioId, carga, reps, tipo: obj.tipo, descansoSeg: descansoFila });
    setBorradores(b => {
      const copia = { ...b };
      delete copia[idx];
      return copia;
    });
  };

  const cambiarTipoObjetivo = (idx: number, nuevoTipo: TipoSerie) => {
    const next = item.series.map((s, i) => (i === idx ? { ...s, tipo: nuevoTipo } : s));
    onCambiarSeries(item.key, next);
    setTipoPanelIdx(null);
  };

  const anadirSerie = () => {
    const trabajos = item.series.filter(s => s.tipo !== 'calentamiento');
    const ref = trabajos[trabajos.length - 1] ?? item.series[item.series.length - 1];
    const nueva: SerieObjetivo = {
      tipo: 'normal',
      repsMin: ref?.repsMin ?? 8,
      repsMax: ref?.repsMax ?? 12,
      carga: ref?.carga ?? item.series[0]?.carga ?? null,
      descansoSeg: ref?.descansoSeg ?? null,
    };
    onCambiarSeries(item.key, [...item.series, nueva]);
  };

  const quitarUltimaPendiente = () => {
    if (item.series.length <= 1 || seriesOrdenadas.length >= item.series.length) return;
    onCambiarSeries(item.key, item.series.slice(0, -1));
  };

  const textoPesoHecho = (s: SerieGuardada) => {
    if (tipoMedida === 'corporal_lastrado') return s.carga != null && s.carga > 0 ? `+${fmtNum(s.carga)}` : '—';
    if (tipoMedida === 'corporal_asistido') return s.carga != null ? fmtNum(s.carga) : '0';
    return s.carga != null && s.carga > 0 ? fmtNum(s.carga) : '—';
  };

  const totalFilas = Math.max(item.series.length, seriesOrdenadas.length, 1);
  const numeroEfectivaDeHecha = (i: number) =>
    seriesOrdenadas.slice(0, i + 1).filter(s => s.tipo !== 'calentamiento').length;

  const etiquetaUnidadCol = tipoMedida === 'corporal_asistido' ? 'Ayuda lb' : tipoMedida === 'corporal_lastrado' ? 'Lastre lb' : 'Peso lb';

  return (
    <section className={`ejercicio tarjeta-sesion ${series.length > 0 && seriesOrdenadas.length >= item.series.length ? 'con-series' : ''}`}>
      <div className="ts-cab">
        {visual ? (
          <button type="button" className="ts-mini-btn" onClick={() => setDemoAbierto(true)} aria-label={`Ver cómo se hace ${nombreEjercicio}`}>
            <img src={visual.src} alt="" className="ts-miniatura" loading="lazy" />
          </button>
        ) : (
          <div className="ts-miniatura ts-mini-sin" aria-hidden="true"><Icono nombre="entrenar" tamano="secundario" /></div>
        )}
        <div className="ts-cab-textos">
          <h3 className="ts-nombre">{nombreEjercicio}</h3>
          <div className="ts-badges">
            {tipoMedida === 'corporal_reps' && <span className="badge-medida">Peso corporal</span>}
            {tipoMedida === 'corporal_lastrado' && <span className="badge-medida">Con lastre</span>}
            {tipoMedida === 'corporal_asistido' && <span className="badge-medida">Con ayuda de banda</span>}
            <span className="sub-ts">
              {hechasEfectivas.length} de {totalObjTrab} efectivas{seriesOrdenadas.length > hechasEfectivas.length ? ` · ${seriesOrdenadas.length - hechasEfectivas.length} cal.` : ''}
            </span>
          </div>
        </div>
        <button type="button" className="ts-mas" onClick={() => setMenuAbierto(v => !v)} aria-expanded={menuAbierto} aria-label={`Opciones de ${nombreEjercicio}`}>⋯</button>
      </div>

      {menuAbierto && (
        <div className="ejercicio-menu ts-menu">
          <button type="button" onClick={() => { setMenuAbierto(false); onReemplazar(item); }}>Reemplazar en este entreno</button>
          {visual && <button type="button" onClick={() => { setMenuAbierto(false); setDemoAbierto(true); }}>Ver cómo se hace</button>}
          <button type="button" disabled={item.series.length <= 1 || seriesOrdenadas.length >= item.series.length} onClick={quitarUltimaPendiente}>Quitar última serie</button>
          <button type="button" className="peligro" onClick={() => { setMenuAbierto(false); setConfirmarQuitar(true); }}>Quitar de hoy</button>
          <small>Solo cambia este entreno: tu rutina guardada no se modifica.</small>
        </div>
      )}

      <div className={`ts-meta estado-borde-${ev.estado}`}>
        <div className="ts-meta-top">
          <span className={`pastilla ${ev.estado}`}>{modoProgresion === 'manual' ? 'Modo manual' : NOMBRE_ESTADO_META[ev.estado]}</span>
          {modoProgresion === 'auto' && ev.estado !== 'nuevo' && <small className="ts-meta-fuente">Doble progresión</small>}
        </div>
        <p>
          {modoProgresion === 'manual'
            ? `En manual usas los objetivos de tu rutina (${item.series[0] ? textoObjetivoFila(item.series[0], tipoMedida) : 'según ajustes'}).`
            : ev.detalle}
        </p>
      </div>

      <div className={`sf-tabla ${sinCarga ? 'sin-carga' : 'con-carga'}`} role="table" aria-label={`Series de ${nombreEjercicio}`}>
        <div className="sf-cab" role="row">
          <span role="columnheader">Serie</span>
          <span role="columnheader">Objetivo</span>
          {!sinCarga && <span role="columnheader">{etiquetaUnidadCol}</span>}
          <span role="columnheader">Reps</span>
          <span role="columnheader" aria-label="Acción" />
        </div>

        {Array.from({ length: totalFilas }, (_, i) => {
          const hecha = seriesOrdenadas[i];
          const obj = item.series[i];
          if (hecha) {
            const nEfec = numeroEfectivaDeHecha(i);
            const marca = hecha.tipo === 'calentamiento' ? 'C' : hecha.tipo === 'fallo' ? 'F' : hecha.tipo === 'descenso' ? 'D' : String(nEfec);
            const subObj = obj
              ? (sinCarga ? `${fmtRepsCorto(obj.repsMin, obj.repsMax)}` : `${fmtRepsCorto(obj.repsMin, obj.repsMax)}${obj.carga != null && obj.carga > 0 ? ` · ${fmtNum(obj.carga)}` : ''}`)
              : 'Serie extra';
            return (
              <button
                key={`h-${hecha.id}`}
                type="button"
                className={`sf-fila sf-hecha t-${hecha.tipo}`}
                onClick={() => onEditarSerie(hecha)}
                aria-label={`Editar serie: ${hecha.tipo === 'calentamiento' ? 'Calentamiento' : 'Serie ' + nEfec}`}
              >
                <span className={`marca-serie marca-${hecha.tipo}`}>{marca}</span>
                <span className="sf-obj-hecha">{hecha.tipo === 'calentamiento' ? 'Calentamiento' : subObj}</span>
                {!sinCarga && <span className="sf-valor-hecho">{textoPesoHecho(hecha)}</span>}
                <span className="sf-valor-hecho">{hecha.reps}</span>
                <span className="sf-check-editar" aria-hidden="true">✓</span>
              </button>
            );
          }
          const o = obj ?? { tipo: 'normal' as TipoSerie, repsMin: 8, repsMax: 12, carga: null, descansoSeg: null };
          const { cargaTxt, repsTxt } = valoresDeBorrador(i, o);
          const nEfec = numeroEfectivaEn(i);
          const marca = o.tipo === 'calentamiento' ? 'C' : o.tipo === 'fallo' ? 'F' : o.tipo === 'descenso' ? 'D' : String(nEfec);
          const descansoSerie = o.descansoSeg != null ? `${Math.floor(o.descansoSeg / 60) ? `${Math.floor(o.descansoSeg / 60)}m` : ''}${o.descansoSeg % 60 ? `${o.descansoSeg % 60}s` : ''}` : null;
          return (
            <div key={`p-${i}`} className={`sf-bloque-pendiente ${tipoPanelIdx === i ? 'abierto' : ''}`}>
              <div className={`sf-fila sf-pendiente ${o.tipo === 'calentamiento' ? 'es-calentamiento' : ''}`}>
                <button
                  type="button"
                  className={`marca-serie marca-${o.tipo} btn-marca`}
                  onClick={() => setTipoPanelIdx(tipoPanelIdx === i ? null : i)}
                  aria-expanded={tipoPanelIdx === i}
                  aria-label={o.tipo === 'calentamiento' ? `Serie de calentamiento C, cambiar tipo` : `Cambiar tipo de la serie ${nEfec}`}
                >
                  {marca}
                </button>
                <div className="sf-obj-pend" role="cell">
                  <b>{fmtRepsCorto(o.repsMin, o.repsMax)}</b>
                  {o.tipo === 'calentamiento' && <small className="texto-cal">Calentamiento</small>}
                  {o.tipo !== 'calentamiento' && o.tipo !== 'normal' && <small>{ETIQUETA_TIPO_SERIE[o.tipo]}</small>}
                  {descansoSerie && <small>pausa {descansoSerie}</small>}
                </div>
                {!sinCarga && (
                  <input
                    className="input-serie"
                    inputMode="decimal"
                    aria-label={`${etiquetaUnidadCol} serie ${i + 1} de ${nombreEjercicio}`}
                    placeholder={o.tipo === 'calentamiento' ? 'lb' : etiquetaCarga(tipoMedida).replace(' (lb)', '')}
                    value={cargaTxt}
                    onChange={e => setBorradores(b => ({ ...b, [i]: { ...b[i], carga: e.target.value } }))}
                    onKeyDown={e => { if (e.key === 'Enter') registrarPendiente(i, o); }}
                  />
                )}
                <input
                  className="input-serie"
                  inputMode="numeric"
                  aria-label={`Repeticiones serie ${i + 1} de ${nombreEjercicio}`}
                  value={repsTxt}
                  onChange={e => setBorradores(b => ({ ...b, [i]: { ...b[i], reps: e.target.value } }))}
                  onKeyDown={e => { if (e.key === 'Enter') registrarPendiente(i, o); }}
                />
                <button
                  type="button"
                  className="btn-registrar"
                  disabled={ocupado}
                  onClick={() => registrarPendiente(i, o)}
                  aria-label={`Registrar ${o.tipo === 'calentamiento' ? 'calentamiento' : 'serie'} de ${nombreEjercicio}`}
                  title={o.tipo === 'calentamiento' ? 'Registrar calentamiento (no suma a progresión)' : 'Registrar serie'}
                >
                  ✓
                </button>
              </div>
              {tipoPanelIdx === i && (
                <div className="sf-panel-tipo">
                  <ChipsTipoSerieLocal valor={o.tipo} alElegir={t => cambiarTipoObjetivo(i, t)} />
                  <p className="ayuda-mini">{TIPOS_SERIE_INFO.find(x => x.id === o.tipo)?.ayuda}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {ayCarga && <p className="ts-ayuda-medida">{ayCarga}</p>}

      <div className="ts-pie">
        <button type="button" className="btn-ts-pie primario-suave" onClick={anadirSerie}>+ Serie</button>
        {notaPrivada || notaRutina ? (
          <button type="button" className={`btn-ts-pie ${notaPrivada ? 'con-nota' : ''}`} onClick={() => setNotaAbierta(v => !v)}>
            Nota privada{notaPrivada ? ' •' : ''}
          </button>
        ) : (
          <button type="button" className="btn-ts-pie" onClick={() => setNotaAbierta(v => !v)}>+ Nota privada</button>
        )}
        <span className="ts-leyenda-c"><b className="marca-c-inline">C</b> = calentamiento (no suma)</span>
      </div>

      {notaRutina && (
        <p className="ts-nota-rutina"><b>Nota de tu rutina (privada):</b> {notaRutina}</p>
      )}

      {notaAbierta && (
        <div className="nota-edicion ts-nota-ed">
          <textarea
            rows={2}
            value={borradorNota ?? notaPrivada}
            maxLength={2000}
            placeholder="Ej.: banda verde anudada 3 veces, agarre más ancho… (privado)"
            onChange={e => setBorradorNota(e.target.value)}
            onBlur={() => {
              if (borradorNota !== null && borradorNota.trim() !== notaPrivada) onGuardarNota(item.ejercicioId, borradorNota);
              setBorradorNota(null);
            }}
          />
          <div>
            <small>Solo la ves tú · nunca sale en el Feed</small>
            <button
              type="button"
              className="boton primario btn-guardar-nota"
              disabled={ocupado}
              onClick={() => {
                onGuardarNota(item.ejercicioId, borradorNota ?? notaPrivada);
                setBorradorNota(null);
                setNotaAbierta(false);
              }}
            >
              Guardar nota
            </button>
          </div>
        </div>
      )}

      {confirmarQuitar && (
        <ModalConfirmar
          titulo={`¿Quitar ${nombreEjercicio} de este entreno?`}
          mensaje="Solo se quita de hoy (tu rutina guardada no cambia). Si ya habías registrado series de este ejercicio, se conservan en el resumen."
          textoSi="Quitar de hoy"
          alSi={() => { setConfirmarQuitar(false); onQuitarTarjeta(item.key); }}
          alNo={() => setConfirmarQuitar(false)}
        />
      )}

      {demoAbierto && visual && (
        <div className="hoja-fondo modal-centrado-fondo" onClick={() => setDemoAbierto(false)}>
          <div className="hoja modal-centrado demo-modal" role="dialog" aria-modal="true" aria-label={`Cómo hacer ${nombreEjercicio}`} onClick={e => e.stopPropagation()}>
            <header className="hoja-cab">
              <b>{nombreEjercicio}</b>
              <button type="button" className="enlace" onClick={() => setDemoAbierto(false)}>Cerrar</button>
            </header>
            <figure className="ejercicio-demo demo-centrada">
              <img src={visual.src} alt={visual.alt} />
              <figcaption>
                {visual.titulo} · {visual.grupo}
                {visual.autor && ` · Ilustración: ${visual.autor}`}
                {visual.licencia && ` (${visual.licencia})`}
              </figcaption>
            </figure>
          </div>
        </div>
      )}
    </section>
  );
}

// Chips compactos de tipo (separados del nombre en minúsculas para no confundir imports).
function ChipsTipoSerieLocal({ valor, alElegir }: { valor: TipoSerie; alElegir: (t: TipoSerie) => void }) {
  return (
    <div className="tipo-chips compacto" role="group" aria-label="Tipo de serie">
      {TIPOS_SERIE_INFO.map(t => (
        <button
          key={t.id}
          type="button"
          className={`tipo-chip tipo-${t.id} ${valor === t.id ? 'sel' : ''}`}
          aria-pressed={valor === t.id}
          onClick={() => alElegir(t.id)}
        >
          <b className="tipo-chip-marca">{t.corto}</b>
          <span>{t.id === 'normal' ? 'Normal' : t.id === 'calentamiento' ? 'Calentamiento' : t.id === 'fallo' ? 'Al fallo' : 'Descenso'}</span>
        </button>
      ))}
    </div>
  );
}
