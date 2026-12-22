import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { sinEntreno, useEditarEjercicio, useHistorial, usePlan } from '../../datos/plan';
import type { Registro, TipoMedida } from '../../dominio/progresion';
import type { ItemSesion } from '../../dominio/rutinas';
import { fmtFechaCorta } from '../../shared/lib/formato';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo } from '../../shared/ui/ui';
import { useAccionesSesion, useSesionPorId, type SerieGuardada } from './api';
import { evaluacionDeItem, infoEjercicioDe, NOMBRE_ESTADO_META, textoSerie } from './formatoSeries';

import './entreno.css';
type PropsResumen = {
  entrenoId: string;
};

function duracionTexto(inicio: string, fin: string | null): string {
  if (!fin) return '—';
  const seg = Math.max(0, Math.round((Date.parse(fin) - Date.parse(inicio)) / 1000));
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return `${m} min ${seg % 60} s`;
  return `${seg} s`;
}

// Agrupa las series del entreno por tarjeta de sesión (item_id) cuando existe; las sueltas también salen.
function gruposDeResumen(items: ItemSesion[], series: SerieGuardada[]) {
  const ordenados = [...series].sort((a, b) => a.orden - b.orden);
  const lista: { clave: string; ejercicioId: string; tituloItem?: ItemSesion; series: SerieGuardada[] }[] = [];
  const cubiertas = new Set<string>();
  for (const it of items) {
    const suyas = ordenados.filter(s => {
      if (s.ejercicio_id !== it.ejercicioId) return false;
      if (s.item_id) return s.item_id === it.key;
      const primera = items.find(x => x.ejercicioId === it.ejercicioId)?.key;
      return primera === it.key;
    });
    if (suyas.length) {
      suyas.forEach(s => cubiertas.add(s.id));
      lista.push({ clave: it.key, ejercicioId: it.ejercicioId, tituloItem: it, series: suyas });
    }
  }
  for (const s of ordenados) {
    if (cubiertas.has(s.id)) continue;
    const existente = lista.find(g => g.tituloItem == null && g.ejercicioId === s.ejercicio_id);
    if (existente) existente.series.push(s);
    else lista.push({ clave: `sin-item-${s.ejercicio_id}`, ejercicioId: s.ejercicio_id, series: [s] });
  }
  return lista;
}

export default function Resumen({ entrenoId }: PropsResumen) {
  const plan = usePlan();
  const hist = useHistorial();
  const editarEj = useEditarEjercicio();

  const sesionQ = useSesionPorId(entrenoId);
  const acciones = useAccionesSesion(entrenoId);

  const [notaGenDraft, setNotaGenDraft] = useState<string | null>(null);
  const [notaEjDraft, setNotaEjDraft] = useState<Record<string, string>>({});
  const [editarNotaEj, setEditarNotaEj] = useState<string | null>(null);
  const [fijadoMsg, setFijadoMsg] = useState<string | null>(null);

  const sData = sesionQ.data;
  const sinEste = useMemo(
    () => sinEntreno(hist.data?.porEjercicio ?? {}, entrenoId),
    [hist.data?.porEjercicio, entrenoId],
  );
  const grupos = useMemo(() => (sData ? gruposDeResumen(sData.entreno.items, sData.series) : []), [sData]);

  if (sesionQ.isPending) return <main className="pantalla resumen-pagina"><Cargando texto="Cargando resumen del entreno…" /></main>;
  if (sesionQ.error || !sData) {
    return (
      <main className="pantalla resumen-pagina">
        <Fallo error={sesionQ.error ?? new Error('No encontramos este entreno.')} reintentar={() => void sesionQ.refetch()} />
        <Link to="/entrenar" className="boton ancho">Ir a Entrenar</Link>
      </main>
    );
  }

  const tolerancia = plan.data?.plan.toleranciaBajoPiso ?? 2;
  const totalEfectivas = sData.series.filter(s => s.tipo !== 'calentamiento').length;
  const totalCalentamientos = sData.series.filter(s => s.tipo === 'calentamiento').length;
  const ejIdsConNotas = Array.from(new Set([
    ...grupos.filter(g => sData.notas[g.ejercicioId]).map(g => g.ejercicioId),
    ...Object.keys(sData.notas),
  ]));

  const nombresEfectivos = Array.from(new Set(
    grupos
      .filter(g => g.series.some(s => s.tipo !== 'calentamiento'))
      .map(g => infoEjercicioDe(plan.data, g.ejercicioId).nombre),
  )).slice(0, 6).join(', ');

  return (
    <main className="pantalla resumen-pagina">
      <header className="pantalla-cab">
        <div>
          <p className="sobre">Entreno terminado · {fmtFechaCorta(sData.entreno.fecha)}</p>
          <h1>{sData.entreno.titulo}</h1>
        </div>
        <Link to="/entrenar" className="enlace">Mis rutinas</Link>
      </header>

      <section className="tarjeta relleno resumen-stats-card">
        <div className="stats-tres">
          <div>
            <b>{duracionTexto(sData.entreno.iniciado_at, sData.entreno.terminado_at)}</b>
            <small>Duración</small>
          </div>
          <div>
            <b>{totalEfectivas}</b>
            <small>Series efectivas</small>
          </div>
          <div>
            <b>{totalCalentamientos}</b>
            <small>Calentamiento (C)</small>
          </div>
        </div>
        <p className="ayuda-mini centro-nota">Las series marcadas con <b className="marca-c-inline">C</b> (calentamiento) se guardan pero no cuentan en progresión, rangos ni mapa muscular.</p>
      </section>

      <h2 className="seccion">Resumen por ejercicio</h2>
      {hist.isPending && <p className="sub-rutina">Comparando con tu historial…</p>}
      <section className="tarjeta">
        <ul className="lista resumen-lista-ej">
          {grupos.map(g => {
            const info = infoEjercicioDe(plan.data, g.ejercicioId);
            const tm: TipoMedida = plan.data?.metaEjercicios[g.ejercicioId]?.tipoMedida ?? info.tipoMedida;
            const efectivas = g.series.filter(s => s.tipo !== 'calentamiento');
            const cal = g.series.filter(s => s.tipo === 'calentamiento');

            const metaItem: ItemSesion = g.tituloItem ?? {
              key: g.clave,
              ejercicioId: g.ejercicioId,
              descansoSeg: 90,
              series: efectivas.map(s => ({
                tipo: 'normal' as const,
                repsMin: Math.max(1, s.reps),
                repsMax: Math.max(1, s.reps),
                carga: tm === 'corporal_reps' ? null : s.carga,
                descansoSeg: null,
              })),
            };
            const hoyReg: Registro = {
              fecha: sData.entreno.fecha,
              sesion: sData.entreno.sesion_id,
              sets: efectivas.map(s => ({ carga: s.carga, reps: s.reps, tipo: 'normal' as const })),
            };
            const previo = sinEste[g.ejercicioId] ?? [];
            const ev = efectivas.length ? evaluacionDeItem(metaItem, tm, info.paso, [...previo, hoyReg], tolerancia) : null;
            const fijable = ev && tm === 'peso_reps' && ev.estado === 'sube' && ev.propuesta != null && plan.data?.plan.ejercicios[g.ejercicioId]?.carga !== ev.propuesta;

            return (
              <li key={g.clave} className="resumen-ej-bloque">
                <div className="resumen-ej-cab">
                  <b>{info.nombre}</b>
                  {g.tituloItem == null && <span className="tag-mini">Fuera de tarjetas</span>}
                </div>

                <ul className="resumen-series-lineas" aria-label={`Series realizadas de ${info.nombre}`}>
                  {g.series.map((s, idx) => {
                    const nEf = g.series.slice(0, idx + 1).filter(x => x.tipo !== 'calentamiento').length;
                    return (
                      <li key={s.id} className={`linea-serie-mini ${s.tipo === 'calentamiento' ? 'linea-cal-resumen' : ''}`}>
                        <span className={`marca-mini tipo-${s.tipo}`}>{s.tipo === 'calentamiento' ? 'C' : s.tipo === 'fallo' ? 'F' : s.tipo === 'descenso' ? 'D' : nEf}</span>
                        <span>{textoSerie(s, tm)}</span>
                        {s.tipo === 'calentamiento' && <small>(calentamiento)</small>}
                      </li>
                    );
                  })}
                </ul>
                {cal.length > 0 && <small className="ayuda-mini">Tus {cal.length === 1 ? 'serie C no suma' : `${cal.length} series C no suman`} a la recomendación.</small>}

                {ev && (
                  <div className="resumen-ev">
                    <span className={`pastilla ${ev.estado}`}>{NOMBRE_ESTADO_META[ev.estado]}</span>
                    <p>{ev.detalle}</p>
                  </div>
                )}
                {fijable && (
                  <button
                    type="button"
                    className="boton primario btn-chico btn-fijar"
                    disabled={editarEj.isPending}
                    onClick={() => editarEj.mutate(
                      { id: g.ejercicioId, cambio: { carga: ev!.propuesta } },
                      { onSuccess: () => setFijadoMsg(`Guardamos ${ev!.propuesta} lb como peso de partida de ${info.nombre}.`) },
                    )}
                  >
                    Fijar {ev!.propuesta} lb de partida
                  </button>
                )}
              </li>
            );
          })}
          {!grupos.length && <li className="vacio">Este entreno se terminó sin series registradas.</li>}
        </ul>
      </section>

      {fijadoMsg && <p className="aviso ok-aviso">{fijadoMsg}</p>}

      <h2 className="seccion">Tus notas privadas de este entreno</h2>
      <section className="tarjeta relleno notas-resumen-caja">
        <label className="campo">
          <span>Nota general privada <small>(solo la ves tú)</small></span>
          <textarea
            rows={3}
            maxLength={2000}
            value={notaGenDraft ?? sData.notaGeneral}
            placeholder="¿Cómo te sentiste hoy? Molestias, energía, apuntes para la próxima…"
            onChange={e => setNotaGenDraft(e.target.value)}
            onBlur={() => {
              if (notaGenDraft !== null && notaGenDraft.trim() !== sData.notaGeneral) acciones.anotar.mutate({ texto: notaGenDraft });
              setNotaGenDraft(null);
            }}
          />
        </label>

        {ejIdsConNotas.length > 0 && (
          <div className="resumen-notas-lista">
            {ejIdsConNotas.map(ejId => (
              <div key={ejId} className="resumen-nota-ej-caja">
                <div className="resumen-nota-ej-cab">
                  <b>{infoEjercicioDe(plan.data, ejId).nombre}</b>
                  <button type="button" className="enlace btn-chico-enlace" onClick={() => setEditarNotaEj(editarNotaEj === ejId ? null : ejId)}>
                    {editarNotaEj === ejId ? 'Cerrar' : 'Editar'}
                  </button>
                </div>
                {editarNotaEj === ejId ? (
                  <label className="campo">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={notaEjDraft[ejId] ?? sData.notas[ejId] ?? ''}
                      onChange={e => setNotaEjDraft(d => ({ ...d, [ejId]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="boton primario btn-chico"
                      disabled={acciones.anotar.isPending}
                      onClick={() => {
                        acciones.anotar.mutate(
                          { ejercicioId: ejId, texto: notaEjDraft[ejId] ?? sData.notas[ejId] ?? '' },
                          { onSuccess: () => { setEditarNotaEj(null); setNotaEjDraft({}); } },
                        );
                      }}
                    >
                      Guardar nota
                    </button>
                  </label>
                ) : (
                  <p className="nota-resumen-texto">“{sData.notas[ejId]}”</p>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="ayuda-mini">Estas notas viven guardadas en tu espacio privado protegido por usuario: no salen en el Feed aunque compartas el entreno.</p>
      </section>

      <TarjetaCompartir
        key={`${sData.entreno.publico}-${sData.entreno.notaPublica}`}
        publicoInicial={sData.entreno.publico}
        textoPublicoInicial={sData.entreno.notaPublica}
        ocupado={acciones.compartir.isPending}
        alGuardar={async (publico, textoPublico) => acciones.compartir.mutateAsync({ publico, textoPublico })}
        tituloEntreno={sData.entreno.titulo}
        resumenEjercicios={nombresEfectivos}
      />

      <div className="editor-pie-btns">
        <Link to={`/entrenar/nueva?desdeEntreno=${encodeURIComponent(entrenoId)}`} className="boton ancho">Guardar como rutina</Link>
        <button type="button" className="boton ancho" disabled={acciones.cerrar.isPending} onClick={() => acciones.cerrar.mutate(false)}>
          Reabrir entreno
        </button>
      </div>

      <Link to="/entrenar" className="boton primario ancho resumen-volver-hub">Ir a Entrenar y ver mis rutinas</Link>
    </main>
  );
}

function TarjetaCompartir({
  publicoInicial,
  textoPublicoInicial,
  ocupado,
  alGuardar,
  tituloEntreno,
  resumenEjercicios,
}: {
  publicoInicial: boolean;
  textoPublicoInicial: string;
  ocupado: boolean;
  alGuardar: (publico: boolean, texto: string) => Promise<unknown>;
  tituloEntreno: string;
  resumenEjercicios: string;
}) {
  const [editando, setEditando] = useState(false);
  const [txt, setTxt] = useState(textoPublicoInicial);
  const [msg, setMsg] = useState<string | null>(null);

  const enviar = async (publico: boolean) => {
    setMsg(null);
    try {
      await alGuardar(publico, publico ? txt : textoPublicoInicial);
      setEditando(false);
      setMsg(publico ? 'Publicado. En el Feed solo sale tu texto público y tus series efectivas (sin tus notas privadas).' : 'Entreno privado otra vez: ya no se ve en el Feed.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'No se pudo guardar el estado de publicación.');
    }
  };

  return (
    <section className="tarjeta relleno publicar-card">
      <div className="publicar-cab">
        <Icono nombre="portal" tamano="secundario" />
        <div>
          <h2 className="h2-tarjeta">{publicoInicial ? 'Compartido en el Feed' : 'Entreno privado (predeterminado)'}</h2>
          <p className="sub-rutina">
            {publicoInicial
              ? 'Está visible en el Feed para quien tenga permiso de verlo. Tus notas privadas siguen ocultas.'
              : 'Privado por defecto: no aparece en el Feed. Solo se comparte si tú lo decides abajo.'}
          </p>
        </div>
      </div>

      {!publicoInicial && !editando && (
        <button type="button" className="boton ancho" onClick={() => { setMsg(null); setEditando(true); }}>Compartir en el Feed</button>
      )}

      {!publicoInicial && editando && (
        <div className="compartir-form">
          <label className="campo">
            <span>Texto público para el Feed <small>(esto es lo único que se escribirá para otros)</small></span>
            <textarea
              rows={3}
              maxLength={280}
              value={txt}
              onChange={e => setTxt(e.target.value)}
              placeholder="Ej.: ¡Terminé mi rutina de hoy! (Pie de foto público, distinto de tus notas privadas)"
            />
            <small className="ayuda-mini">{txt.length}/280 caracteres · puedes dejarlo vacío.</small>
          </label>
          <div className="preview-publico">
            <small>Vista previa: lo que verán los demás en el Feed</small>
            <p className="preview-titulo"><b>{tituloEntreno}</b></p>
            {resumenEjercicios && <p><b>Ejercicios:</b> {resumenEjercicios}</p>}
            {txt.trim() && <p className="preview-caption">“{txt.trim()}”</p>}
            <p className="ayuda-mini">Nunca se muestran tus notas privadas ni tus apuntes de técnica.</p>
          </div>
          <div className="modal-acciones">
            <button type="button" className="boton" onClick={() => { setEditando(false); setTxt(textoPublicoInicial); }}>Cancelar</button>
            <button type="button" className="boton primario" disabled={ocupado} onClick={() => void enviar(true)}>
              {ocupado ? 'Publicando…' : 'Publicar en el Feed'}
            </button>
          </div>
        </div>
      )}

      {publicoInicial && (
        <button type="button" className="boton ancho" disabled={ocupado} onClick={() => void enviar(false)}>
          {ocupado ? 'Ocultando…' : 'Dejar de compartir (volver a privado)'}
        </button>
      )}
      {msg && <p className="ayuda-mini" role="status">{msg}</p>}
    </section>
  );
}
