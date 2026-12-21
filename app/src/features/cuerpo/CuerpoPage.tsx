import { useState } from 'react';
import { useDocumento } from '../../datos/documentos';
import { isoLocal } from '../../dominio/progresion';
import { fmtFechaCorta } from '../../shared/lib/formato';
import Grafica from '../../shared/ui/Grafica';
import { Cargando, Fallo, Pantalla, Paso, Tarjeta } from '../../shared/ui/ui';
import { MEDIDAS, NOMBRE_MEDIDA, promediosSemanales, useBorrarPeso, useGuardarMedicion, useGuardarPeso, useMediciones, usePesos, type Medida } from './api';
import './cuerpo.css';

export default function CuerpoPage() {
  const [vista, setVista] = useState<'peso' | 'medidas'>('peso');
  return (
    <Pantalla titulo="Cuerpo">
      <nav className="chips" aria-label="Vista">
        <button className={vista === 'peso' ? 'chip sel' : 'chip'} onClick={() => setVista('peso')}>Peso</button>
        <button className={vista === 'medidas' ? 'chip sel' : 'chip'} onClick={() => setVista('medidas')}>Medidas</button>
      </nav>
      {vista === 'peso' ? <SeccionPeso /> : <SeccionMedidas />}
    </Pantalla>
  );
}

function SeccionPeso() {
  const pesos = usePesos();
  const reglas = useDocumento('peso');
  const metas = useDocumento('medidas');
  const guardar = useGuardarPeso();
  const borrar = useBorrarPeso();
  const ultimo = pesos.data?.[pesos.data.length - 1];
  const [lb, setLb] = useState<number | null>(null);
  // Punto de partida interactivo. Si no hay registro previo y el usuario no tocó
  // los botones, no se puede guardar: evita registrar un peso inventado.
  const valor = lb ?? ultimo?.lb ?? 150;
  const listoParaGuardar = lb != null || ultimo != null;

  if (pesos.error) return <Fallo error={pesos.error} />;
  if (!pesos.data) return <Cargando />;

  const hoy = isoLocal();
  const yaHoy = pesos.data.find(p => p.fecha === hoy);
  const semanas = promediosSemanales(pesos.data);
  const meta = metas.data?.contenido.objetivos?.[0];

  return (
    <>
      <Tarjeta className="relleno">
        <div className="registro">
          <div>
            <p className="etiqueta">{yaHoy ? `Hoy registraste ${yaHoy.lb} lb` : 'Peso de hoy'}</p>
            <Paso etiqueta="lb" valor={valor} menos={() => setLb(Math.round((valor - 0.2) * 10) / 10)} mas={() => setLb(Math.round((valor + 0.2) * 10) / 10)} />
          </div>
          <button className="boton ok grande" disabled={guardar.isPending || !listoParaGuardar} onClick={() => guardar.mutate({ fecha: hoy, lb: valor })}>
            {yaHoy ? 'Corregir' : 'Guardar'}
          </button>
        </div>
        {guardar.error && <p className="error">{(guardar.error as Error).message}</p>}
        <p className="pie-grafica">{reglas.data?.contenido.protocolo}</p>
      </Tarjeta>

      <h2 className="seccion">Tendencia{meta?.peso_lb ? ` · meta ${meta.peso_lb[0]}–${meta.peso_lb[1]} lb para el ${fmtFechaCorta(meta.fecha)}` : ''}</h2>
      <Tarjeta className="relleno">
        <Grafica puntos={pesos.data.map(p => ({ fecha: p.fecha, valor: p.lb }))} unidad="lb" banda={meta?.peso_lb} />
        {meta?.peso_lb && <p className="pie-grafica">La franja verde es la meta.</p>}
      </Tarjeta>

      {semanas.length > 0 && (
        <>
          <h2 className="seccion">Promedio semanal</h2>
          <Tarjeta>
            <ul className="lista">
              {[...semanas].reverse().slice(0, 6).map((s, i, arr) => {
                const prev = arr[i + 1];
                const d = prev ? Math.round((s.promedio - prev.promedio) * 10) / 10 : null;
                return (
                  <li key={s.semana} className="fila">
                    <div><b>Semana del {fmtFechaCorta(s.semana)}</b><span className="sub">{s.n} lectura{s.n > 1 ? 's' : ''}{d != null ? ` · ${d > 0 ? '+' : ''}${d} lb` : ''}</span></div>
                    <span className="valor">{s.promedio}</span>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        </>
      )}

      {reglas.data && (
        <>
          <h2 className="seccion">Regla de ajuste · {reglas.data.contenido.regla_ajuste.cada}</h2>
          <Tarjeta>
            <ul className="lista">
              {reglas.data.contenido.regla_ajuste.casos.map(c => (
                <li key={c.si} className="fila"><div><b>{c.si}</b><span className="sub">{c.como}</span></div><span className="accion">{c.accion}</span></li>
              ))}
            </ul>
          </Tarjeta>
        </>
      )}

      <h2 className="seccion">Registros</h2>
      <Tarjeta>
        <ul className="lista">
          {[...pesos.data].reverse().map(p => (
            <li key={p.id} className="fila">
              <div><b>{fmtFechaCorta(p.fecha)}</b>{p.nota && <span className="sub">{p.nota}</span>}</div>
              <span className="valor">{p.lb}<button className="quitar" aria-label="Borrar registro" onClick={() => borrar.mutate(p.id)}>✕</button></span>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </>
  );
}

function SeccionMedidas() {
  const meds = useMediciones();
  const metas = useDocumento('medidas');
  const guardar = useGuardarMedicion();
  const [form, setForm] = useState<Partial<Record<Medida, string>>>({});
  const [abierto, setAbierto] = useState(false);

  if (meds.error) return <Fallo error={meds.error} />;
  if (!meds.data) return <Cargando />;

  const u = meds.data[meds.data.length - 1];
  const prev = meds.data[meds.data.length - 2];
  const reglas = metas.data?.contenido;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const valores = Object.fromEntries(MEDIDAS.map(m => [m, form[m] ? Number(form[m]!.replace(',', '.')) : null]));
    guardar.mutate({ fecha: isoLocal(), ...valores }, { onSuccess: () => { setForm({}); setAbierto(false); } });
  }

  return (
    <>
      {u && (
        <>
          <h2 className="seccion">Última medición · {fmtFechaCorta(u.fecha)}{prev ? ` (contra ${fmtFechaCorta(prev.fecha)})` : ''}</h2>
          <Tarjeta>
            <ul className="lista">
              {MEDIDAS.map(m => {
                const d = u[m] != null && prev?.[m] != null ? Math.round((u[m]! - prev[m]!) * 10) / 10 : null;
                return (
                  <li key={m} className="fila">
                    <b>{NOMBRE_MEDIDA[m]}</b>
                    <span className="valor">
                      {u[m] ?? '—'}<small className="unidad"> cm</small>
                      {d != null && d !== 0 && <small className={`delta ${(m === 'cintura' ? d < 0 : d > 0) ? 'sube' : 'baja'}`}>{d > 0 ? '+' : ''}{d}</small>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
        </>
      )}

      {abierto ? (
        <form className="tarjeta relleno form-medidas" onSubmit={enviar}>
          {MEDIDAS.map(m => (
            <label key={m} className="campo">{NOMBRE_MEDIDA[m]}
              <input inputMode="decimal" placeholder={u?.[m] != null ? String(u[m]) : 'cm'} value={form[m] ?? ''} onChange={e => setForm({ ...form, [m]: e.target.value })} />
            </label>
          ))}
          <div className="acciones">
            <button type="button" className="boton" onClick={() => setAbierto(false)}>Cancelar</button>
            <button className="boton ok" disabled={guardar.isPending}>Guardar medición de hoy</button>
          </div>
        </form>
      ) : (
        <button className="boton primario ancho" onClick={() => setAbierto(true)}>Registrar medición</button>
      )}

      {reglas && (
        <>
          <h2 className="seccion">Cómo medir</h2>
          <Tarjeta>
            <ul className="lista">
              {Object.entries(reglas.protocolo).map(([k, v]) => <li key={k} className="fila"><div><b style={{ textTransform: 'capitalize' }}>{k}</b><span className="sub">{v}</span></div></li>)}
            </ul>
          </Tarjeta>
          {reglas.senal_de_alarma && <p className="aviso">{reglas.senal_de_alarma}</p>}
        </>
      )}
    </>
  );
}
