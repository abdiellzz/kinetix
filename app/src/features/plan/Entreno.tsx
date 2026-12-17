import { useState } from 'react';
import { useEditarEjercicio, usePlan, type CambioEjercicio } from '../../datos/plan';
import { ejercicioEn, type Ejercicio } from '../../dominio/progresion';
import { fmtCarga } from '../../shared/lib/formato';
import { Cargando, Fallo, Tarjeta } from '../../shared/ui/ui';

export default function Entreno() {
  const plan = usePlan();
  const [editando, setEditando] = useState<string | null>(null);
  if (plan.error) return <Fallo error={plan.error} />;
  if (!plan.data) return <Cargando />;
  const { plan: p } = plan.data;

  return (
    <>
      <p className="intro">Bloque desde el {new Date(p.inicio + 'T12:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'long' })}. Toca un ejercicio para cambiar su carga o su rango.</p>
      {p.ciclo.map(sid => {
        const s = p.sesiones[sid];
        if (!s) return null;
        return (
          <div key={sid}>
            <h2 className="seccion">{s.nombre}{s.dia && ` · ${s.dia}`}</h2>
            <Tarjeta>
              <ul className="lista">
                {s.ejercicios.map(r => {
                  const id = typeof r === 'string' ? r : r.id;
                  const ej = ejercicioEn(p, sid, id); // lanza si el id no existe: base garantizada abajo
                  const base = p.ejercicios[id];
                  const clave = `${sid}:${id}`;
                  if (!base) return null;
                  return (
                    <li key={id}>
                      <button className="fila" onClick={() => setEditando(editando === clave ? null : clave)} aria-expanded={editando === clave}>
                        <div><b>{ej.nombre}</b><span className="sub">{ej.series} × {ej.reps[0]}–{ej.reps[1]}{ej.paso ? ` · paso ${ej.paso} lb` : ''}</span></div>
                        <span className="valor">{fmtCarga(ej.carga)}</span>
                      </button>
                      {editando === clave && <Editor id={id} ej={base} cerrar={() => setEditando(null)} />}
                    </li>
                  );
                })}
              </ul>
            </Tarjeta>
          </div>
        );
      })}
    </>
  );
}

function Editor({ id, ej, cerrar }: { id: string; ej: Ejercicio; cerrar: () => void }) {
  const editar = useEditarEjercicio();
  const [f, setF] = useState({
    carga: ej.carga == null ? '' : String(ej.carga), series: String(ej.series), min: String(ej.reps[0]), max: String(ej.reps[1]),
    paso: String(ej.paso ?? 5), nota: ej.nota ?? '',
  });
  const n = (s: string) => Number(s.replace(',', '.'));

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    const cambio: CambioEjercicio = {
      carga: f.carga.trim() === '' ? null : n(f.carga), series: n(f.series), reps_min: n(f.min), reps_max: n(f.max), paso: n(f.paso), nota: f.nota.trim() || null,
    };
    editar.mutate({ id, cambio }, { onSuccess: cerrar });
  }

  const campo = (k: keyof typeof f, txt: string, modo: 'decimal' | 'numeric' = 'numeric') => (
    <label className="campo">{txt}<input inputMode={modo} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>
  );

  return (
    <form className="editor" onSubmit={guardar}>
      {campo('carga', 'Carga (lb, vacío = corporal)', 'decimal')}
      {campo('paso', 'Paso (lb)', 'decimal')}
      {campo('series', 'Series')}
      <div className="rango">{campo('min', 'Reps mín.')}{campo('max', 'Reps máx.')}</div>
      <label className="campo ancho">Nota<textarea rows={2} value={f.nota} onChange={e => setF({ ...f, nota: e.target.value })} /></label>
      {editar.error && <p className="error ancho">{(editar.error as Error).message}</p>}
      <div className="acciones ancho">
        <button type="button" className="boton" onClick={cerrar}>Cancelar</button>
        <button className="boton ok" disabled={editar.isPending}>Guardar</button>
      </div>
    </form>
  );
}
