import { useEffect, useMemo, useState } from 'react';
import { usePlan } from '../../datos/plan';
import { sinAcentos } from '../../shared/lib/formato';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo } from '../../shared/ui/ui';
import { EQUIPOS, nombreEquipo } from '../../dominio/rutinas';
import { MUSCULOS, type MusculoId } from '../perfil/musculos';
import { MUSCULOS_POR_EJERCICIO } from '../perfil/musculos';
import { visualEjercicio } from './catalogoVisual';
import FormularioEjercicio, { type EjercicioEditable } from './FormularioEjercicio';

import './entreno.css';
type PropsSelector = {
  titulo: string;
  modo: 'varios' | 'uno';
  excluir?: string[];
  alElegir: (ids: string[]) => void; // para modo 'varios' (y al crear uno propio directo)
  alElegirUno?: (id: string) => void; // para modo 'uno' (reemplazar)
  cerrar: () => void;
};

const nombreMusculo = (id: string) => MUSCULOS.find(m => m.id === id)?.nombre ?? id;

const TEXTO_TIPO_CORTO: Record<string, string> = {
  corporal_reps: ' · solo reps',
  corporal_lastrado: ' · con lastre',
  corporal_asistido: ' · banda de ayuda',
};

// Hoja inferior para buscar, filtrar, seleccionar varios y crear ejercicios propios bien clasificados.
export default function Selector({ titulo, modo, excluir = [], alElegir, alElegirUno, cerrar }: PropsSelector) {
  const datos = usePlan();
  const [q, setQ] = useState('');
  const [musculoFiltro, setMusculoFiltro] = useState<string>(''); // '' = todos (MusculoId)
  const [equipoFiltro, setEquipoFiltro] = useState<string>(''); // '' = todos
  const [soloPropios, setSoloPropios] = useState(false);
  const [incluirArchivados, setIncluirArchivados] = useState(false);
  const [ordenSel, setOrdenSel] = useState<string[]>([]);
  const [form, setForm] = useState<{ modo: 'crear' } | { modo: 'editar'; id: string } | null>(null);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const catalogo = useMemo(() => datos.data?.catalogo ?? {}, [datos.data]);
  const meta = useMemo(() => datos.data?.metaEjercicios ?? {}, [datos.data]);
  const ejPlan = datos.data?.plan.ejercicios ?? {};

  const opciones = useMemo(() => {
    const t = sinAcentos(q.trim());
    return Object.entries(catalogo)
      .filter(([id, c]) => {
        if (!incluirArchivados && !c.activo) return false;
        if (soloPropios && MUSCULOS_POR_EJERCICIO[id]) return false;
        if (excluir.includes(id)) return false;
        const m = meta[id];
        if (musculoFiltro && !(m?.musculosPrincipal ?? []).includes(musculoFiltro as MusculoId)) return false;
        if (equipoFiltro && (m?.equipo ?? '') !== equipoFiltro) return false;
        if (t) {
          const mTexto = (m?.musculosPrincipal ?? []).map(nombreMusculo).join(' ');
          const textoBusqueda = sinAcentos(`${c.nombre} ${nombreEquipo(m?.equipo)} ${mTexto}`);
          if (!textoBusqueda.includes(t)) return false;
        }
        return true;
      })
      .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es'));
  }, [catalogo, meta, excluir, q, musculoFiltro, equipoFiltro, soloPropios, incluirArchivados]);

  const alternarSel = (id: string) => {
    setOrdenSel(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const inicialEdicion = (id: string): EjercicioEditable | null => {
    const e = ejPlan[id];
    const c = catalogo[id];
    const m = meta[id];
    if (!e || !c) return null;
    return {
      id,
      nombre: e.nombre,
      tipoMedida: m?.tipoMedida ?? e.tipoMedida ?? (e.carga == null ? 'corporal_reps' : 'peso_reps'),
      equipo: m?.equipo ?? null,
      musculosPrincipal: m?.musculosPrincipal ?? (MUSCULOS_POR_EJERCICIO[id]?.principales as MusculoId[] | undefined) ?? [],
      musculosSecundarios: m?.musculosSecundarios ?? (MUSCULOS_POR_EJERCICIO[id]?.secundarios as MusculoId[] | undefined) ?? [],
      series: e.series,
      repsMin: e.reps[0],
      repsMax: e.reps[1],
      paso: e.paso ?? 5,
      carga: e.carga,
      nota: e.nota ?? '',
      activo: c.activo,
    };
  };

  const seleccionar = (id: string) => {
    if (modo === 'uno') {
      alElegirUno?.(id);
      cerrar();
    } else {
      alternarSel(id);
    }
  };

  return (
    <div className="hoja-fondo" onClick={cerrar}>
      <div className="hoja selector-hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <header className="hoja-cab">
          <b>{titulo}</b>
          <button className="enlace" onClick={cerrar}>Cerrar</button>
        </header>

        <input type="search" placeholder="Buscar ejercicio (sin importar acentos)…" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar ejercicio" />

        <div className="selector-filtros-linea">
          <select value={equipoFiltro} onChange={e => setEquipoFiltro(e.target.value)} aria-label="Filtrar por equipo">
            <option value="">Todo el equipo</option>
            {EQUIPOS.map(eq => <option key={eq.id} value={eq.id}>{eq.nombre}</option>)}
          </select>
          <div className="chips-filtro-mini">
            <button type="button" className={`chip-mini ${soloPropios ? 'sel' : ''}`} onClick={() => setSoloPropios(v => !v)}>Creados por mí</button>
            <button type="button" className={`chip-mini ${incluirArchivados ? 'sel' : ''}`} onClick={() => setIncluirArchivados(v => !v)}>Incluir archivados</button>
          </div>
        </div>

        <div className="chips selector-musculos" role="group" aria-label="Filtrar por músculo">
          <button type="button" className={`chip ${musculoFiltro === '' ? 'sel' : ''}`} onClick={() => setMusculoFiltro('')}>Todos</button>
          {MUSCULOS.map(m => (
            <button key={m.id} type="button" className={`chip ${musculoFiltro === m.id ? 'sel' : ''}`} onClick={() => setMusculoFiltro(musculoFiltro === m.id ? '' : m.id)}>
              {m.nombre}
            </button>
          ))}
        </div>

        <button type="button" className="boton boton-nuevo-propio" onClick={() => setForm({ modo: 'crear' })}>
          + Crear ejercicio propio {q.trim() ? `«${q.trim()}»` : ''}
        </button>

        <ul className="lista hoja-lista">
          {datos.isPending && <li className="selector-cargando"><Cargando texto="Cargando catálogo…" /></li>}
          {datos.error && <li className="selector-fallo"><Fallo error={datos.error} /></li>}
          {opciones.map(([id, c]) => {
            const visual = visualEjercicio(id);
            const m = meta[id];
            const msP = (m?.musculosPrincipal.length ? m.musculosPrincipal : (MUSCULOS_POR_EJERCICIO[id]?.principales ?? [])) as readonly string[];
            const tipoTxt = TEXTO_TIPO_CORTO[m?.tipoMedida ?? 'peso_reps'] ?? '';
            const posSel = ordenSel.indexOf(id);
            const seleccionado = posSel >= 0;
            const propio = !MUSCULOS_POR_EJERCICIO[id];
            return (
              <li key={id} className={`selector-fila ${seleccionado ? 'sel' : ''}`}>
                <button type="button" className="selector-principal" onClick={() => seleccionar(id)} aria-pressed={modo === 'varios' ? seleccionado : undefined}>
                  {visual
                    ? <img className="selector-ejercicio-imagen" src={visual.src} alt="" loading="lazy" />
                    : <span className="selector-ejercicio-sin-imagen" aria-hidden="true"><Icono nombre="entrenar" tamano="secundario" /></span>}
                  <div className="selector-textos">
                    <b>{c.nombre}</b>
                    <span className="sub">
                      {(msP.length ? msP.map(nombreMusculo).slice(0, 2).join(', ') : nombreEquipo(m?.equipo))} · {nombreEquipo(m?.equipo)}{tipoTxt}
                      {!c.activo && <em className="etiqueta-mini"> · Archivado</em>}
                    </span>
                  </div>
                  {modo === 'varios'
                    ? <span className={`sel-burbuja ${seleccionado ? 'on' : ''}`} aria-hidden="true">{seleccionado ? posSel + 1 : '+'}</span>
                    : <span className="mas-ico" aria-hidden>›</span>}
                </button>
                {propio && (
                  <button type="button" className="selector-editar-btn" onClick={() => setForm({ modo: 'editar', id })}>
                    Editar
                  </button>
                )}
              </li>
            );
          })}
          {!datos.isPending && !opciones.length && (
            <li className="vacio selector-vacio">
              <p>No hay ejercicios con ese filtro{q.trim() ? ` para «${q.trim()}»` : ''}.</p>
              <button className="boton primario" onClick={() => setForm({ modo: 'crear' })}>Crear «{q.trim() || 'ejercicio'}» como propio</button>
            </li>
          )}
        </ul>

        {modo === 'varios' && (
          <div className="selector-pie">
            <button
              className="boton primario boton-ancho-pie"
              disabled={!ordenSel.length}
              onClick={() => { alElegir(ordenSel); cerrar(); }}
            >
              {ordenSel.length
                ? `Agregar ${ordenSel.length} ${ordenSel.length === 1 ? 'ejercicio' : 'ejercicios'}`
                : 'Toca los ejercicios que quieras agregar'}
            </button>
          </div>
        )}

        {form?.modo === 'crear' && (
          <FormularioEjercicio
            nombreInicial={q.trim()}
            alGuardarCreado={nuevoId => {
              if (modo === 'uno') alElegirUno?.(nuevoId);
              else alElegir([...ordenSel.filter(x => x !== nuevoId), nuevoId]);
              setForm(null);
              cerrar();
            }}
            cerrar={() => setForm(null)}
          />
        )}
        {form?.modo === 'editar' && inicialEdicion(form.id) && (
          <FormularioEjercicio inicial={inicialEdicion(form.id)!} cerrar={() => setForm(null)} />
        )}
      </div>
    </div>
  );
}
