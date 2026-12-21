import { useState } from 'react';
import { useEditarMemoria, useMemoria, type Recuerdo } from '../../datos/memoria';
import { isoLocal } from '../../dominio/progresion';
import { fmtFechaCorta } from '../../shared/lib/formato';
import { Cargando, Fallo, Tarjeta } from '../../shared/ui/ui';

function Fila({ m, hoy, borrar, ocupado }: { m: Recuerdo; hoy: string; borrar: (id: string) => void; ocupado: boolean }) {
  return (
    <li className="fila">
      <div>
        <span>{m.texto}</span>
        <span className="sub">
          {m.origen === 'coach' ? 'Del coach' : 'Escrito por ti'} · {fmtFechaCorta(m.created_at.slice(0, 10))}
          {m.hasta && <> · {m.hasta < hoy ? 'venció' : 'hasta'} {fmtFechaCorta(m.hasta)}</>}
        </span>
      </div>
      <button className="quitar" onClick={() => borrar(m.id)} disabled={ocupado} aria-label="Olvidar">Olvidar</button>
    </li>
  );
}

// Lo que el coach recuerda entre conversaciones. Entra por propuesta del coach (confirmada) o escrito aquí.
export default function Memoria() {
  const memoria = useMemoria();
  const { agregar, borrar } = useEditarMemoria();
  const [texto, setTexto] = useState('');
  const [hasta, setHasta] = useState('');
  if (memoria.error) return <Fallo error={memoria.error} />;
  if (!memoria.data) return <Cargando />;

  const hoy = isoLocal();
  const vigentes = memoria.data.filter(m => !m.hasta || m.hasta >= hoy);
  const vencidas = memoria.data.filter(m => m.hasta && m.hasta < hoy);

  return (
    <>
      <p className="pie-grafica sangria">El coach lee esto al empezar cada conversación. Lo temporal deja de contar solo cuando vence.</p>
      <Tarjeta>
        <ul className="lista">
          {vigentes.map(m => <Fila key={m.id} m={m} hoy={hoy} borrar={id => borrar.mutate(id)} ocupado={borrar.isPending} />)}
          {!vigentes.length && <li className="vacio">Todavía no hay nada. Cuando le cuentes algo al coach que deba recordar, te lo propone aquí.</li>}
        </ul>
      </Tarjeta>

      <h2 className="seccion">Agregar</h2>
      <form className="tarjeta relleno memoria-form" onSubmit={e => { e.preventDefault(); agregar.mutate({ texto, hasta: hasta || null }, { onSuccess: () => { setTexto(''); setHasta(''); } }); }}>
        <textarea rows={2} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Ej.: Molestia en el codo izquierdo, evitar skull crusher." aria-label="Qué debe recordar" />
        <label className="campo">Vence (opcional)<input type="date" value={hasta} min={hoy} onChange={e => setHasta(e.target.value)} /></label>
        <button className="boton primario" disabled={!texto.trim() || agregar.isPending}>Guardar</button>
        {agregar.error && <p className="error">{(agregar.error as Error).message}</p>}
      </form>

      {vencidas.length > 0 && (
        <>
          <h2 className="seccion">Vencidas</h2>
          <Tarjeta className="pasada"><ul className="lista">{vencidas.map(m => <Fila key={m.id} m={m} hoy={hoy} borrar={id => borrar.mutate(id)} ocupado={borrar.isPending} />)}</ul></Tarjeta>
        </>
      )}
    </>
  );
}
