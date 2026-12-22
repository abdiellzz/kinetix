import { useEffect, useState } from 'react';
import { ETIQUETA_TIPO_SERIE, type TipoMedida, type TipoSerie } from '../../dominio/progresion';
import { TIPOS_SERIE_INFO } from '../../dominio/rutinas';
import { ayudaCarga, etiquetaCarga, labelCortoTipo } from './formatoSeries';
import type { SerieGuardada } from './api';

import './entreno.css';
// Modal genérico sencillo para confirmaciones destructivas (sin window.confirm).
export function ModalConfirmar({
  titulo,
  mensaje,
  textoSi = 'Confirmar',
  textoNo = 'Cancelar',
  peligro = false,
  ocupado = false,
  alSi,
  alNo,
}: {
  titulo: string;
  mensaje: string;
  textoSi?: string;
  textoNo?: string;
  peligro?: boolean;
  ocupado?: boolean;
  alSi: () => void;
  alNo: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') alNo(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [alNo]);

  return (
    <div className="hoja-fondo modal-centrado-fondo" onClick={alNo}>
      <div className="hoja modal-centrado" role="alertdialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <h3 className="modal-titulo">{titulo}</h3>
        <p className="modal-texto">{mensaje}</p>
        <div className="modal-acciones">
          <button type="button" className="boton" onClick={alNo} disabled={ocupado}>{textoNo}</button>
          <button type="button" className={`boton ${peligro ? 'peligro' : 'primario'}`} onClick={alSi} disabled={ocupado}>
            {ocupado ? 'Un momento…' : textoSi}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ChipsTipoSerie({ valor, alElegir, compacto = false }: { valor: TipoSerie; alElegir: (t: TipoSerie) => void; compacto?: boolean }) {
  return (
    <div className={`tipo-chips ${compacto ? 'compacto' : ''}`} role="group" aria-label="Tipo de serie">
      {TIPOS_SERIE_INFO.map(t => (
        <button
          key={t.id}
          type="button"
          className={`tipo-chip tipo-${t.id} ${valor === t.id ? 'sel' : ''}`}
          aria-pressed={valor === t.id}
          onClick={() => alElegir(t.id)}
        >
          <b className="tipo-chip-marca">{t.corto === 'C' ? 'C' : t.corto === 'F' ? 'F' : t.corto === 'D' ? 'D' : 'N'}</b>
          <span>{t.id === 'normal' ? 'Normal' : t.id === 'calentamiento' ? 'Calentamiento' : t.id === 'fallo' ? 'Al fallo' : 'Descenso'}</span>
        </button>
      ))}
    </div>
  );
}

// Hoja «Editar serie»: solo se abre tocando una serie registrada. Tiene Eliminar aparte con doble confirmación.
export default function ModalEditarSerie({
  serie,
  tipoMedida,
  numeroEfectiva,
  ocupado = false,
  alGuardar,
  alEliminar,
  cerrar,
}: {
  serie: SerieGuardada;
  tipoMedida: TipoMedida;
  numeroEfectiva?: number;
  ocupado?: boolean;
  alGuardar: (v: { carga: number | null; reps: number; tipo: TipoSerie }) => void;
  alEliminar: () => void;
  cerrar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoSerie>(serie.tipo);
  const [cargaTxt, setCargaTxt] = useState(serie.carga != null ? String(serie.carga) : '');
  const [repsTxt, setRepsTxt] = useState(String(serie.reps));
  const [confirmandoBorrar, setConfirmandoBorrar] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [cerrar]);

  const numTxt = (t: string) => Number(t.trim().replace(',', '.'));

  const guardar = () => {
    const reps = Math.round(numTxt(repsTxt));
    if (!Number.isFinite(reps) || reps < 0 || reps > 1000) { setError('Revisa las repeticiones (0 o más).'); return; }
    let carga: number | null = null;
    if (tipoMedida !== 'corporal_reps') {
      if (cargaTxt.trim() === '') {
        carga = tipoMedida === 'peso_reps' ? null : 0;
      } else {
        carga = numTxt(cargaTxt);
        if (!Number.isFinite(carga) || carga < 0 || carga > 9999) { setError('Revisa el peso en libras (0 o más).'); return; }
      }
    }
    setError(null);
    alGuardar({ carga, reps, tipo });
  };

  const infoTipo = TIPOS_SERIE_INFO.find(t => t.id === tipo)!;
  const ayCarga = ayudaCarga(tipoMedida);

  return (
    <div className="hoja-fondo modal-centrado-fondo" onClick={cerrar}>
      <div className="hoja modal-centrado modal-editar-serie" role="dialog" aria-modal="true" aria-label="Editar serie" onClick={e => e.stopPropagation()}>
        <header className="hoja-cab">
          <b>Editar serie</b>
          <button type="button" className="enlace" onClick={cerrar}>Cerrar</button>
        </header>

        <div className="editar-serie-resumen">
          <span className={`marca-serie tipo-${tipo}`}>{tipo === 'calentamiento' ? 'C' : tipo === 'fallo' ? 'F' : tipo === 'descenso' ? 'D' : (numeroEfectiva ?? 1)}</span>
          <div>
            <b>{ETIQUETA_TIPO_SERIE[tipo]}</b>
            <small>{infoTipo.ayuda}</small>
          </div>
        </div>

        <label className="campo">
          <span>Tipo de esta serie</span>
          <ChipsTipoSerie valor={tipo} alElegir={setTipo} compacto />
        </label>

        <div className={`fila-dos-campos ${tipoMedida === 'corporal_reps' ? 'uno' : ''}`}>
          {tipoMedida !== 'corporal_reps' && (
            <label className="campo">
              <span>{etiquetaCarga(tipoMedida)}</span>
              <input
                inputMode="decimal"
                value={cargaTxt}
                onChange={e => setCargaTxt(e.target.value)}
                placeholder={tipoMedida === 'peso_reps' ? 'Sin peso (vacío)' : '0'}
              />
            </label>
          )}
          <label className="campo">
            <span>Repeticiones</span>
            <input inputMode="numeric" value={repsTxt} onChange={e => setRepsTxt(e.target.value)} />
          </label>
        </div>
        {ayCarga && <p className="ayuda-mini">{ayCarga}</p>}
        {tipo === 'calentamiento' && (
          <p className="aviso-c-limite">Esta serie se guarda con la etiqueta <b>C (calentamiento)</b>: no cuenta en progresión, rangos musculares ni Progreso.</p>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        <button type="button" className="boton primario ancho" disabled={ocupado} onClick={guardar}>
          {ocupado ? 'Guardando…' : 'Guardar cambios'}
        </button>

        {!confirmandoBorrar ? (
          <button type="button" className="boton btn-borrar-aparte" onClick={() => setConfirmandoBorrar(true)}>
            Eliminar serie
          </button>
        ) : (
          <div className="confirmar-borrar-caja" role="group" aria-label="Confirmar eliminar serie">
            <p><b>¿Eliminar esta serie de verdad?</b> Dejará de contar en este entreno.</p>
            <div className="modal-acciones">
              <button type="button" className="boton" onClick={() => setConfirmandoBorrar(false)}>No, conservarla</button>
              <button type="button" className="boton peligro" disabled={ocupado} onClick={alEliminar}>Sí, eliminar</button>
            </div>
          </div>
        )}
        <p className="ayuda-mini centro">Tipo actual guardado: {labelCortoTipo(serie.tipo)}</p>
      </div>
    </div>
  );
}
