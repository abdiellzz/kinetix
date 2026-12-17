import { useEffect, useMemo, useState } from 'react';
import type { Catalogo } from '../../datos/plan';
import { sinAcentos } from '../../shared/lib/formato';
import type { Plan } from '../../dominio/progresion';
import { visualEjercicio } from './catalogoVisual';

type Props = {
  titulo: string; plan: Plan; catalogo: Catalogo; excluir: string[];
  elegir: (id: string) => void; crear: (nombre: string, conPeso: boolean) => Promise<void>; cerrar: () => void;
};

const norm = sinAcentos;

// Hoja inferior para buscar un ejercicio del catálogo (o crear uno nuevo).
export default function Selector({ titulo, plan, catalogo, excluir, elegir, crear, cerrar }: Props) {
  const [q, setQ] = useState('');
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [cerrar]);

  // en qué rutinas aparece cada ejercicio
  const enRutinas = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const sid of plan.ciclo) for (const r of plan.sesiones[sid]?.ejercicios ?? []) {
      const id = typeof r === 'string' ? r : r.id;
      (m[id] ??= []).push((plan.sesiones[sid]?.nombre ?? sid).split('·')[0]?.trim() ?? sid);
    }
    return m;
  }, [plan]);

  const t = norm(q.trim());
  const opciones = Object.entries(catalogo)
    .filter(([id, c]) => !excluir.includes(id) && (!t || norm(c.nombre).includes(t)))
    .sort((a, b) => Number(!!enRutinas[b[0]]) - Number(!!enRutinas[a[0]]) || a[1].nombre.localeCompare(b[1].nombre));
  const exacto = Object.values(catalogo).some(c => norm(c.nombre) === t);

  async function nuevo(conPeso: boolean) {
    setCreando(true); setError(null);
    try { await crear(q.trim(), conPeso); } catch (e) { setError((e as Error).message); setCreando(false); }
  }

  return (
    <div className="hoja-fondo" onClick={cerrar}>
      <div className="hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <header className="hoja-cab">
          <b>{titulo}</b>
          <button className="enlace" onClick={cerrar}>Cerrar</button>
        </header>
        <input type="search" placeholder="Buscar ejercicio" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar ejercicio" />
        <ul className="lista hoja-lista">
          {opciones.map(([id, c]) => {
            const visual = visualEjercicio(id);
            return <li key={id}>
              <button className="fila selector-ejercicio" onClick={() => elegir(id)}>
                {visual ? <img className="selector-ejercicio-imagen" src={visual.src} alt="" loading="lazy" /> : <span className="selector-ejercicio-sin-imagen" aria-hidden="true">↗</span>}
                <div>
                  <b>{c.nombre}</b>
                  <span className="sub">{enRutinas[id]?.join(' · ') ?? 'Fuera de las rutinas'}{plan.ejercicios[id]?.carga == null ? ' · corporal' : ''}{visual && ` · ${visual.grupo}`}</span>
                </div>
                <span className="mas-ico" aria-hidden>+</span>
              </button>
            </li>;
          })}
          {!opciones.length && <li className="vacio">Nada con «{q}».</li>}
        </ul>
        {t && !exacto && (
          <div className="hoja-crear">
            <span>Crear «{q.trim()}»</span>
            <button className="boton" disabled={creando} onClick={() => nuevo(true)}>Con peso</button>
            <button className="boton" disabled={creando} onClick={() => nuevo(false)}>Corporal</button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
