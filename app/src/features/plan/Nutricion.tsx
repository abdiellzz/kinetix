import { useState } from 'react';
import { useDocumento, useGuardarDocumento, type Nutricion as N } from '../../datos/documentos';
import { Cargando, Fallo, Tarjeta } from '../../shared/ui/ui';

const rango = (r: [number, number]) => `${r[0]}–${r[1]}`;

export default function Nutricion() {
  const nut = useDocumento('nutricion');
  const ali = useDocumento('alimentos');
  const [editando, setEditando] = useState(false);
  if (nut.error) return <Fallo error={nut.error} />;
  if (!nut.data) return <Cargando />;
  const n = nut.data.contenido;
  const nombre = (id: string) => ali.data?.contenido.alimentos.find(a => a.id === id)?.nombre ?? id;

  return (
    <>
      <Tarjeta className="relleno">
        <div className="kcal">
          <div><b>{n.objetivos.kcal.toLocaleString('es-PA')}</b><span>kcal al día, los 7 días</span></div>
          <button className="enlace" onClick={() => setEditando(!editando)}>{editando ? 'Cerrar' : 'Editar'}</button>
        </div>
        <div className="macros">
          <span><b>{rango(n.objetivos.proteina_g)}</b> g proteína</span>
          <span><b>{rango(n.objetivos.carbos_g)}</b> g carbos</span>
          <span><b>{rango(n.objetivos.grasa_g)}</b> g grasa</span>
          <span><b>{n.objetivos.agua_l}</b> L agua</span>
        </div>
        {editando && <EditarObjetivos n={n} cerrar={() => setEditando(false)} />}
        <p className="pie-grafica">{n.objetivos.por_que}</p>
      </Tarjeta>

      <h2 className="seccion">Plan diario · {n.plan_diario.total.kcal} kcal · {n.plan_diario.total.p} g proteína</h2>
      {n.plan_diario.tomas.map(t => (
        <details key={t.id} className="tarjeta toma">
          <summary className="fila">
            <div><b>{t.nombre}</b><span className="sub">{t.hora} · {t.subtotal.p} g proteína</span></div>
            <span className="valor">{t.subtotal.kcal}<small className="unidad"> kcal</small></span>
          </summary>
          <ul className="items">
            {t.items.map((i, k) => <li key={`${i.alimento}-${k}`}><span>{nombre(i.alimento)}</span><span>{i.cantidad} {i.unidad}{i.nota ? ` · ${i.nota}` : ''}</span></li>)}
          </ul>
          {t.nota && <p className="pie-grafica sangria">{t.nota}</p>}
        </details>
      ))}

      <h2 className="seccion">Desayunos equivalentes</h2>
      <Tarjeta>
        <ul className="lista">
          {n.desayunos.map(d => <li key={d.id} className="fila"><div><b>{d.nombre}</b><span className="sub">{d.descripcion}</span></div><span className="valor">{d.kcal}</span></li>)}
        </ul>
      </Tarjeta>

      <h2 className="seccion">Snacks</h2>
      <Tarjeta>
        <ul className="lista">
          {n.snacks.map((s, k) => <li key={`${s.nombre}-${k}`} className="fila"><div><b>{s.nombre}</b><span className="sub">{s.cantidad}{s.sin_nevera ? ' · sin nevera' : ''}{s.nota ? ` · ${s.nota}` : ''}</span></div><span className="valor">{s.kcal}</span></li>)}
        </ul>
      </Tarjeta>

      <h2 className="seccion">Intercambios</h2>
      <Tarjeta>
        <ul className="lista">
          {n.intercambios.map((i, k) => <li key={`${i.base}-${k}`} className="fila"><div><b>{i.base} <small className="unidad">≈ {i.aprox}</small></b><span className="sub">{i.equivalentes.join(' · ')}</span></div></li>)}
        </ul>
      </Tarjeta>

      {n.perilla && (
        <>
          <h2 className="seccion">Si el peso no se mueve</h2>
          <Tarjeta>
            <ul className="lista">
              {n.perilla.escalones.map((e, k) => <li key={`${e.kcal}-${k}`} className="fila"><div><b>+{e.kcal} kcal</b><span className="sub">{e.como}</span></div></li>)}
            </ul>
          </Tarjeta>
        </>
      )}

      <h2 className="seccion">Suplementos</h2>
      <Tarjeta>
        <ul className="lista">
          {n.suplementos.map((s, k) => <li key={`${s.nombre}-${k}`} className="fila"><div><b>{s.nombre}</b><span className="sub">{s.veredicto}{s.dosis ? ` · ${s.dosis}` : ''}</span></div></li>)}
        </ul>
      </Tarjeta>
    </>
  );
}

function EditarObjetivos({ n, cerrar }: { n: N; cerrar: () => void }) {
  const guardar = useGuardarDocumento('nutricion');
  const o = n.objetivos;
  const [f, setF] = useState({ kcal: String(o.kcal), p0: String(o.proteina_g[0]), p1: String(o.proteina_g[1]), c0: String(o.carbos_g[0]), c1: String(o.carbos_g[1]), g0: String(o.grasa_g[0]), g1: String(o.grasa_g[1]) });
  const v = (k: keyof typeof f) => Number(f[k]);
  const campo = (k: keyof typeof f, txt: string) => <label className="campo">{txt}<input inputMode="numeric" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    guardar.mutate({ ...n, objetivos: { ...o, kcal: v('kcal'), proteina_g: [v('p0'), v('p1')], carbos_g: [v('c0'), v('c1')], grasa_g: [v('g0'), v('g1')] } }, { onSuccess: cerrar });
  }

  return (
    <form className="editor" onSubmit={enviar}>
      <div className="ancho">{campo('kcal', 'Calorías al día')}</div>
      {campo('p0', 'Proteína mín. (g)')}{campo('p1', 'Proteína máx. (g)')}
      {campo('c0', 'Carbos mín. (g)')}{campo('c1', 'Carbos máx. (g)')}
      {campo('g0', 'Grasa mín. (g)')}{campo('g1', 'Grasa máx. (g)')}
      {guardar.error && <p className="error ancho">{(guardar.error as Error).message}</p>}
      <div className="acciones ancho">
        <button type="button" className="boton" onClick={cerrar}>Cancelar</button>
        <button className="boton ok" disabled={guardar.isPending}>Guardar</button>
      </div>
    </form>
  );
}
