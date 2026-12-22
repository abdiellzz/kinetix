import { useEffect, useState } from 'react';
import { useCrearEjercicio, useEditarEjercicio, usePlan } from '../../datos/plan';
import type { TipoMedida } from '../../dominio/progresion';
import { ETIQUETA_TIPO_MEDIDA } from '../../dominio/progresion';
import { EQUIPOS, nombreEquipo } from '../../dominio/rutinas';
import { MUSCULOS, asociacionPorNombre, type MusculoId } from '../perfil/musculos';
import { MUSCULOS_POR_EJERCICIO } from '../perfil/musculos';
import { Paso } from '../../shared/ui/ui';

import './entreno.css';
export type EjercicioEditable = {
  id: string;
  nombre: string;
  tipoMedida: TipoMedida;
  equipo: string | null;
  musculosPrincipal: MusculoId[];
  musculosSecundarios: MusculoId[];
  series: number;
  repsMin: number;
  repsMax: number;
  paso: number;
  carga: number | null;
  nota: string;
  activo: boolean;
};

const AYUDA_TIPO: Record<TipoMedida, string> = {
  peso_reps: 'Barra, mancuernas o banda de resistencia: anotas cuántas lb usa y cuántas repeticiones haces.',
  corporal_reps: 'Dominadas o flexiones sin peso extra: solo cuentan las repeticiones (no muestra «0 lb»).',
  corporal_lastrado: 'Dominadas o fondos con cinturón lastrado: sumas las lb extra que llevas encima.',
  corporal_asistido: 'Dominadas con banda que te ayuda: anotas las lb de ayuda; progresas usando menos ayuda.',
};

function sugerirEquipo(nombre: string): string | null {
  const n = nombre.toLowerCase();
  if (/banda/.test(n)) return 'banda';
  if (/mancuerna|dumbbell/.test(n)) return 'mancuerna';
  if (/barra|barbell|landmine/.test(n)) return 'barra';
  if (/polea|cable/.test(n)) return 'polea';
  if (/maquina|prensa|smith/.test(n)) return 'maquina';
  if (/dominada|flexion|plancha|crunch|puente|pistol/.test(n)) return 'corporal';
  return null;
}

export default function FormularioEjercicio({
  inicial,
  nombreInicial = '',
  modoMedidaPorDefecto = 'peso_reps',
  alGuardarCreado,
  cerrar,
}: {
  inicial?: EjercicioEditable;
  nombreInicial?: string;
  modoMedidaPorDefecto?: TipoMedida;
  alGuardarCreado?: (id: string) => void;
  cerrar: () => void;
}) {
  const plan = usePlan();
  const crear = useCrearEjercicio();
  const editar = useEditarEjercicio();

  const [nombre, setNombre] = useState(inicial?.nombre ?? nombreInicial);
  const [tipoMedida, setTipoMedida] = useState<TipoMedida>(inicial?.tipoMedida ?? modoMedidaPorDefecto);
  const [equipo, setEquipo] = useState<string | null>(inicial?.equipo ?? sugerirEquipo(nombreInicial) ?? null);
  const [principales, setPrincipales] = useState<MusculoId[]>(inicial?.musculosPrincipal ?? asociacionPorNombre(nombreInicial).principales as MusculoId[]);
  const [secundarios, setSecundarios] = useState<MusculoId[]>(inicial?.musculosSecundarios ?? asociacionPorNombre(nombreInicial).secundarios as MusculoId[]);
  const [series, setSeries] = useState(inicial?.series ?? 3);
  const [repsMin, setRepsMin] = useState(inicial?.repsMin ?? 8);
  const [repsMax, setRepsMax] = useState(inicial?.repsMax ?? 12);
  const [paso, setPaso] = useState(inicial?.paso ?? 5);
  const [nota, setNota] = useState(inicial?.nota ?? '');
  const [activo, setActivo] = useState(inicial?.activo ?? true);
  const [tocoMusculos, setTocoMusculos] = useState(!!inicial);
  const [tocoEquipo, setTocoEquipo] = useState(!!inicial?.equipo);
  const [error, setError] = useState<string | null>(null);
  const [archivando, setArchivando] = useState(false);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [cerrar]);

  const onNombre = (valor: string) => {
    setNombre(valor);
    if (!tocoMusculos) {
      const a = asociacionPorNombre(valor);
      setPrincipales(a.principales as MusculoId[]);
      setSecundarios(a.secundarios as MusculoId[]);
    }
    if (!tocoEquipo) {
      const eq = sugerirEquipo(valor);
      if (eq) setEquipo(eq);
    }
  };

  const alternarPrincipal = (m: MusculoId) => {
    setTocoMusculos(true);
    setPrincipales(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
    setSecundarios(prev => prev.filter(x => x !== m));
  };

  const alternarSecundario = (m: MusculoId) => {
    setTocoMusculos(true);
    if (principales.includes(m)) return;
    setSecundarios(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
  };

  const cambiarTipo = (t: TipoMedida) => {
    setTipoMedida(t);
    if (t === 'corporal_reps') setPaso(5);
    else if (tipoMedida === 'corporal_reps') setPaso(2.5);
  };

  const guardar = async () => {
    const limpio = nombre.trim();
    if (!limpio) { setError('Ponle un nombre al ejercicio.'); return; }
    if (!principales.length) { setError('Elige al menos un músculo principal (así suma en tu mapa muscular de Perfil).'); return; }
    if (repsMin < 1 || repsMax < repsMin) { setError('Revisa las repeticiones: el máximo debe ser igual o mayor que el mínimo.'); return; }
    setError(null);
    try {
      if (inicial) {
        await editar.mutateAsync({
          id: inicial.id,
          cambio: {
            nombre: limpio,
            series: Math.min(10, Math.max(1, series)),
            reps_min: repsMin,
            reps_max: Math.max(repsMin, repsMax),
            tipo_medida: tipoMedida,
            carga: tipoMedida === 'corporal_reps' ? null : (inicial.carga ?? 0),
            paso: Math.max(0.25, paso),
            nota: nota.trim() || null,
            equipo: tipoMedida === 'corporal_reps' && !equipo ? 'corporal' : equipo,
            musculos_principal: principales,
            musculos_secundarios: secundarios,
            activo,
          },
        });
        alGuardarCreado?.(inicial.id);
        cerrar();
      } else {
        const id = await crear.mutateAsync({
          nombre: limpio,
          tipoMedida,
          equipo: tipoMedida === 'corporal_reps' && !equipo ? 'corporal' : equipo,
          musculosPrincipal: principales,
          musculosSecundarios: secundarios,
          series: Math.min(10, Math.max(1, series)),
          repsMin,
          repsMax: Math.max(repsMin, repsMax),
          paso: Math.max(0.25, paso),
          carga: tipoMedida === 'corporal_reps' ? null : 0,
          nota: nota.trim() || null,
          existentes: Object.keys(plan.data?.catalogo ?? {}),
        });
        alGuardarCreado?.(id);
        cerrar();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el ejercicio.');
    }
  };

  const archivarYA = async () => {
    if (!inicial) return;
    setArchivando(true);
    setError(null);
    try {
      await editar.mutateAsync({ id: inicial.id, cambio: { activo: !activo } });
      setActivo(!activo);
      cerrar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar el estado del ejercicio.');
      setArchivando(false);
    }
  };

  const ocupado = crear.isPending || editar.isPending;
  const esPropio = inicial ? !MUSCULOS_POR_EJERCICIO[inicial.id] : true;

  return (
    <div className="hoja-fondo form-ej-fondo" onClick={cerrar}>
      <div className="hoja form-ej" role="dialog" aria-modal="true" aria-label={inicial ? 'Editar ejercicio' : 'Crear ejercicio propio'} onClick={e => e.stopPropagation()}>
        <header className="hoja-cab">
          <b>{inicial ? (esPropio ? 'Editar ejercicio propio' : 'Ajustar ejercicio') : 'Crear ejercicio propio'}</b>
          <button className="enlace" onClick={cerrar}>Cerrar</button>
        </header>

        <div className="form-ej-cuerpo">
          <label className="campo">
            <span>Nombre del ejercicio</span>
            <input value={nombre} onChange={e => onNombre(e.target.value)} placeholder="Ej.: Apertura con banda de pie" maxLength={80} autoFocus={!inicial && !nombreInicial} />
          </label>

          <div className="campo">
            <span>¿Cómo se mide?</span>
            <div className="tipo-opciones">
              {(Object.keys(ETIQUETA_TIPO_MEDIDA) as TipoMedida[]).map(t => (
                <button key={t} type="button" className={`tipo-opcion ${tipoMedida === t ? 'sel' : ''}`} onClick={() => cambiarTipo(t)}>
                  <b>{ETIQUETA_TIPO_MEDIDA[t]}</b>
                </button>
              ))}
            </div>
            <p className="ayuda-mini">{AYUDA_TIPO[tipoMedida]}</p>
          </div>

          <div className="campo">
            <span>Músculos principales <small>(elige al menos 1 · alimentan tu mapa y rangos)</small></span>
            <div className="chips-wrap">
              {MUSCULOS.map(m => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip-mini ${principales.includes(m.id) ? 'sel' : ''}`}
                  aria-pressed={principales.includes(m.id)}
                  onClick={() => alternarPrincipal(m.id)}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
          </div>

          <div className="campo">
            <span>Músculos secundarios <small>(suman media serie · opcional)</small></span>
            <div className="chips-wrap">
              {MUSCULOS.map(m => {
                const esP = principales.includes(m.id);
                const esS = secundarios.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={esP}
                    className={`chip-mini ${esS ? 'sel' : ''}`}
                    aria-pressed={esS}
                    onClick={() => alternarSecundario(m.id)}
                  >
                    {m.nombre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="campo">
            <span>Equipo o material</span>
            <div className="chips-wrap">
              {EQUIPOS.map(eq => (
                <button
                  key={eq.id}
                  type="button"
                  className={`chip-mini ${equipo === eq.id ? 'sel' : ''}`}
                  aria-pressed={equipo === eq.id}
                  onClick={() => { setTocoEquipo(true); setEquipo(equipo === eq.id ? null : eq.id); }}
                >
                  {eq.nombre}
                </button>
              ))}
            </div>
          </div>

          <div className="fila-pasos-form">
            <div className="campo">
              <span>Series por defecto</span>
              <Paso etiqueta="series" valor={series} menos={() => setSeries(s => Math.max(1, s - 1))} mas={() => setSeries(s => Math.min(10, s + 1))} />
            </div>
            <div className="campo">
              <span>Paso de peso (lb)</span>
              <Paso etiqueta="lb" valor={paso} menos={() => setPaso(p => Math.max(0.5, +(p - 0.5).toFixed(2)))} mas={() => setPaso(p => +(p + 0.5).toFixed(2))} />
            </div>
          </div>

          <div className="fila-pasos-form">
            <div className="campo">
              <span>Reps mínimas</span>
              <Paso etiqueta="reps" valor={repsMin} menos={() => setRepsMin(r => { const v = Math.max(1, r - 1); setRepsMax(mx => Math.max(mx, v)); return v; })} mas={() => setRepsMin(r => { const v = r + 1; setRepsMax(mx => Math.max(mx, v)); return v; })} />
            </div>
            <div className="campo">
              <span>Reps máximas</span>
              <Paso etiqueta="reps" valor={repsMax} menos={() => setRepsMax(r => Math.max(repsMin, r - 1))} mas={() => setRepsMax(r => r + 1)} />
            </div>
          </div>

          <label className="campo">
            <span>Nota técnica <small>(privada · solo la ves tú)</small></span>
            <textarea rows={3} value={nota} onChange={e => setNota(e.target.value)} maxLength={1000}
              placeholder="Ej.: hombros atrás, agarre a la altura de la cadera, pausa arriba…" />
          </label>

          {inicial && !esPropio && (
            <p className="ayuda-mini">Estás personalizando un ejercicio del catálogo: al guardarlo, tu catálogo usa tus preferencias de nombre, series, tipo y músculos.</p>
          )}
          {inicial && (
            <div className="archivar-ej-box">
              <div>
                <b>{activo ? '¿No lo usas ahora?' : 'Está archivado'}</b>
                <p>Archivar oculta el ejercicio del buscador normal, pero conserva todas tus series y gráficas.</p>
              </div>
              <button type="button" className="boton" disabled={archivando} onClick={archivarYA}>
                {activo ? 'Archivar' : 'Reactivar'}
              </button>
            </div>
          )}

          {error && <p className="error" role="alert">{error}</p>}
        </div>

        <div className="form-ej-pie">
          <button className="boton primario boton-ancho-pie" disabled={ocupado} onClick={guardar}>
            {ocupado ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Crear ejercicio'}
          </button>
          {inicial && <span className="ayuda-mini centro">Equipo actual: {nombreEquipo(equipo)}</span>}
        </div>
      </div>
    </div>
  );
}
