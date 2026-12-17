// Prototipo UX — datos 100% simulados, sin backend.
// Mezcla los tres pedidos del chat: navegación tipo Hevy (logger con PREVIOUS,
// check por serie, rest timer), ecosistema Fitia+Hevy (entreno y nutrición en el
// mismo dashboard) y sistema de animaciones (solo transform/opacity, con
// prefers-reduced-motion para gama baja).
import { useEffect, useRef, useState } from 'react';
import './prototipo.css';

const ICONO = {
  hoy: <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />,
  entrenar: <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" fill="none" strokeWidth="2" strokeLinecap="round" />,
  progreso: <path d="M4 18 9 12l4 3 7-8M15 7h5v5" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
};

type Pestaña = 'hoy' | 'entrenar' | 'progreso';

const MACROS = { kcal: 1680, kcalMeta: 2400, proteina: 128, proteinaMeta: 165, carbos: 185, carbosMeta: 270, grasas: 48, grasasMeta: 75 };

const EJERCICIOS = [
  { nombre: 'Press inclinado', anterior: '45 × 8·8·7·6', carga: 45, reps: 8, series: 4, grupo: 'Pecho' },
  { nombre: 'Jalón al pecho', anterior: '95 × 10·9·8', carga: 95, reps: 10, series: 3, grupo: 'Espalda' },
  { nombre: 'Curl martillo', anterior: '25 × 12·11·10', carga: 25, reps: 12, series: 3, grupo: 'Brazos' },
  { nombre: 'Extensión tríceps', anterior: '60 × 12·10·10', carga: 60, reps: 12, series: 3, grupo: 'Brazos' },
];

const PRS = [
  { ej: 'Prensa 45°', txt: '180 lb × 8', hace: 'hoy' },
  { ej: 'Press inclinado', txt: '45 lb × 8 (1RM est. 57)', hace: 'hace 3 días' },
  { ej: 'Dominadas', txt: '+25 lb × 5', hace: 'la semana pasada' },
];

const COMIDAS = [
  { nombre: 'Desayuno', detalle: 'Avena, huevos, plátano', kcal: 620, p: 38 },
  { nombre: 'Comida', detalle: 'Arroz, pollo, ensalada', kcal: 740, p: 52 },
  { nombre: 'Cena', detalle: 'Pendiente', kcal: 0, p: 0, pendiente: true },
];

const VOL_SEMANAS = [8200, 9600, 9100, 10400, 11200, 10800, 12300];

function anillo(pct: number, className: string) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="50" cy="50" r={r} className="pista" />
      <circle cx="50" cy="50" r={r} className="relleno" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))} />
    </svg>
  );
}

// Conteo animado de números (solo cambia texto; sin layout ni paint extra).
function Conteo({ valor, sufijo = '' }: { valor: number; sufijo?: string }) {
  const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [n, setN] = useState(() => (sinMovimiento() ? valor : 0));
  useEffect(() => {
    if (sinMovimiento()) return;
    let cuadro = 0; const t0 = performance.now(); const dur = 700;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setN(Math.round(valor * (1 - (1 - k) ** 3)));
      if (k < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [valor]);
  return <>{n}{sufijo}</>;
}

// ─── Pantalla: Hoy (dashboard ecosistema) ────────────────────────────────
function Hoy({ empezar }: { empezar: () => void }) {
  const pctKcal = MACROS.kcal / MACROS.kcalMeta;
  return (
    <div className="px-pantalla">
      <header className="px-titulo">
        <h1>Hoy</h1>
        <span className="px-racha">🔥 12 días</span>
      </header>

      <section className="px-card px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        <div className="px-ring-wrap">
          <div className="px-ring">
            {anillo(pctKcal, 'px-svg')}
            <div className="px-ring-num"><b><Conteo valor={MACROS.kcal} /></b><small>de {MACROS.kcalMeta} kcal</small></div>
          </div>
          <ul className="px-macros">
            {([['Proteína', MACROS.proteina, MACROS.proteinaMeta], ['Carbos', MACROS.carbos, MACROS.carbosMeta], ['Grasas', MACROS.grasas, MACROS.grasasMeta]] as const).map(([n, v, m]) => (
              <li key={n}>
                <span>{n}</span>
                <div className="px-barra"><i style={{ width: `${(v / m) * 100}%` }} /></div>
                <em>{v}/{m} g</em>
              </li>
            ))}
          </ul>
        </div>
        <p className="px-nota">Faltan {MACROS.kcalMeta - MACROS.kcal} kcal · {MACROS.proteinaMeta - MACROS.proteina} g de proteína para cerrar el día.</p>
      </section>

      <section className="px-card px-entrada px-entreno-hoy" style={{ '--orden': 1 } as React.CSSProperties}>
        <div className="px-card-cab">
          <div>
            <h2>Torso A</h2>
            <p>4 ejercicios · ~55 min · lastrado +5 lb vs la vez pasada</p>
          </div>
          <span className="px-pill px-pill-azul">hoy toca</span>
        </div>
        <button className="px-btn-primario" onClick={empezar}>Empezar entreno</button>
      </section>

      <section className="px-card px-entrada" style={{ '--orden': 2 } as React.CSSProperties}>
        <h2 className="px-seccion">Comidas de hoy</h2>
        <ul className="px-comidas">
          {COMIDAS.map(c => (
            <li key={c.nombre} className={c.pendiente ? 'px-pendiente' : ''}>
              <div>
                <b>{c.nombre}</b>
                <span>{c.detalle}</span>
              </div>
              <span className="px-kcal">{c.pendiente ? '—' : `${c.kcal} kcal`}</span>
            </li>
          ))}
        </ul>
        <p className="px-nota">Proteína del día: {MACROS.proteina}/{MACROS.proteinaMeta} g</p>
      </section>
    </div>
  );
}

// ─── Pantalla: Entrenar (logger estilo Hevy) ─────────────────────────────
function Entrenar({ salir }: { salir: () => void }) {
  const [hechas, setHechas] = useState<Record<string, boolean>>({});
  const [descanso, setDescanso] = useState<number | null>(null);
  const [seg, setSeg] = useState(0);
  const [finalizado, setFinalizado] = useState(false);
  const refDescanso = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setSeg(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const total = EJERCICIOS.reduce((m, e) => m + e.series, 0);
  const listas = Object.values(hechas).filter(Boolean).length;

  // volumen real: solo series marcadas
  const volReal = EJERCICIOS.reduce((acc, e) => {
    const claves = Array.from({ length: e.series }, (_, i) => `${e.nombre}-${i}`);
    const hechasDeEj = claves.filter(k => hechas[k]).length;
    return acc + e.carga * e.reps * hechasDeEj;
  }, 0);

  const marcar = (ej: string, i: number) => {
    const k = `${ej}-${i}`;
    setHechas(h => ({ ...h, [k]: !h[k] }));
    if (!hechas[k]) {
      // al completar una serie arranca el descanso (como en Hevy)
      setDescanso(90);
      if (refDescanso.current) clearInterval(refDescanso.current);
      refDescanso.current = setInterval(() => {
        setDescanso(d => {
          if (d == null) { if (refDescanso.current) clearInterval(refDescanso.current); return null; }
          if (d <= 1) { if (refDescanso.current) clearInterval(refDescanso.current); return null; }
          return d - 1;
        });
      }, 1000);
    }
  };

  useEffect(() => () => { if (refDescanso.current) clearInterval(refDescanso.current); }, []);

  if (finalizado) {
    return (
      <div className="px-pantalla">
        <div className="px-resumen px-entrada">
          <div className="px-check-grande">✓</div>
          <h1>¡Entreno terminado!</h1>
          <div className="px-resumen-stats">
            <div><b><Conteo valor={Math.floor(seg / 60)} sufijo=" min" /></b><span>duración</span></div>
            <div><b><Conteo valor={Math.round(volReal / 100) / 10} sufijo=" k" /></b><span>libras movidas</span></div>
            <div><b><Conteo valor={listas} /></b><span>series</span></div>
          </div>
          <p className="px-pr-nuevo">🎉 Nuevo PR en Press inclinado: 45 × 8</p>
          <button className="px-btn-primario" onClick={salir}>Guardar y volver</button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-pantalla">
      <header className="px-titulo">
        <h1>Torso A</h1>
        <span className="px-crono">{String(Math.floor(seg / 60)).padStart(2, '0')}:{String(seg % 60).padStart(2, '0')}</span>
      </header>

      <div className="px-progreso-entreno px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        <div className="px-progreso-datos">
          <span>{listas}/{total} series</span>
          <span>{Math.round(volReal).toLocaleString()} lb</span>
        </div>
        <div className="px-barra px-barra-gruesa"><i style={{ width: `${(listas / total) * 100}%` }} /></div>
      </div>

      {EJERCICIOS.map((e, idx) => (
        <section key={e.nombre} className="px-card px-ejercicio px-entrada" style={{ '--orden': idx + 1 } as React.CSSProperties}>
          <div className="px-card-cab">
            <div>
              <h2>{e.nombre}</h2>
              <p className="px-prev">Antes: {e.anterior}</p>
            </div>
            <span className="px-pill">{e.grupo}</span>
          </div>
          <div className="px-grid-series">
            <span className="px-grid-head">kg</span>
            <span className="px-grid-head">reps</span>
            <span className="px-grid-head">hecha</span>
            {Array.from({ length: e.series }, (_, i) => {
              const k = `${e.nombre}-${i}`;
              const ok = !!hechas[k];
              return (
                <div key={k} className={`px-serie ${ok ? 'px-serie-ok' : ''}`}>
                  <span>{e.carga}</span>
                  <span>{e.reps}</span>
                  <button
                    className={`px-check ${ok ? 'ok' : ''}`}
                    onClick={() => marcar(e.nombre, i)}
                    aria-label={`Marcar serie ${i + 1} de ${e.nombre}`}
                    aria-pressed={ok}
                  >✓</button>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <button className="px-btn-primario px-btn-terminar" onClick={() => setFinalizado(true)} disabled={listas === 0}>
        Terminar entreno
      </button>

      {descanso != null && (
        <div className="px-descanso" role="timer">
          <svg viewBox="0 0 100 100" className="px-svg">
            <circle cx="50" cy="50" r="44" className="pista" />
            <circle
              cx="50" cy="50" r="44" className="relleno px-descanso-anim"
              strokeDasharray={2 * Math.PI * 44}
              strokeDashoffset={2 * Math.PI * 44 * (1 - descanso / 90)}
            />
          </svg>
          <div className="px-ring-num"><b>{Math.floor(descanso / 60)}:{String(descanso % 60).padStart(2, '0')}</b><small>descanso</small></div>
          <button className="px-saltar" onClick={() => setDescanso(null)}>Saltar</button>
        </div>
      )}
    </div>
  );
}

// ─── Pantalla: Progreso (métricas animadas) ──────────────────────────────
function Progreso() {
  const max = Math.max(...VOL_SEMANAS);
  const pts = VOL_SEMANAS.map((v, i) => `${(i / (VOL_SEMANAS.length - 1)) * 280},${100 - (v / max) * 90}`).join(' ');
  return (
    <div className="px-pantalla">
      <header className="px-titulo"><h1>Progreso</h1></header>

      <section className="px-card px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        <h2 className="px-seccion">Volumen semanal (lb)</h2>
        <div className="px-stats-fila">
          <div className="px-stat"><b><Conteo valor={12300} /></b><span>esta semana</span></div>
          <div className="px-stat px-stat-sube"><b>+14%</b><span>vs la pasada</span></div>
          <div className="px-stat"><b><Conteo valor={4} /></b><span>entrenos</span></div>
        </div>
        <svg viewBox="0 0 280 110" className="px-grafica" role="img" aria-label="Volumen por semana">
          <polyline key={pts} points={pts} className="px-linea" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {VOL_SEMANAS.map((v, i) => (
            <circle key={i} cx={(i / (VOL_SEMANAS.length - 1)) * 280} cy={100 - (v / max) * 90} r="3.5" className="px-punto" />
          ))}
        </svg>
        <div className="px-grafica-dias">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => <span key={d}>{d}</span>)}
        </div>
      </section>

      <section className="px-card px-entrada" style={{ '--orden': 1 } as React.CSSProperties}>
        <h2 className="px-seccion">Récords personales</h2>
        <ul className="px-prs">
          {PRS.map(p => (
            <li key={p.ej}>
              <span className="px-pr-ico">🏆</span>
              <div><b>{p.ej}</b><span>{p.txt}</span></div>
              <em>{p.hace}</em>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-card px-entrada" style={{ '--orden': 2 } as React.CSSProperties}>
        <h2 className="px-seccion">Series por grupo (mes)</h2>
        <ul className="px-grupos">
          {[['Pecho', 42], ['Espalda', 38], ['Piernas', 30], ['Brazos', 26], ['Hombros', 18]].map(([g, n], i) => (
            <li key={g as string}>
              <span>{g}</span>
              <div className="px-barra"><i style={{ width: `${((n as number) / 42) * 100}%`, transitionDelay: `${i * 80}ms` }} /></div>
              <em>{n}</em>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// ─── Page + nav ──────────────────────────────────────────────────────────
export default function PrototipoPage() {
  const [pestaña, setPestaña] = useState<Pestaña>('hoy');
  const idx = ({ hoy: 0, entrenar: 1, progreso: 2 })[pestaña];

  return (
    <div className="px-app">
      <div className="px-scroll" key={pestaña}>
        {pestaña === 'hoy' && <Hoy empezar={() => setPestaña('entrenar')} />}
        {pestaña === 'entrenar' && <Entrenar salir={() => setPestaña('hoy')} />}
        {pestaña === 'progreso' && <Progreso />}
      </div>

      <nav className="px-nav" aria-label="Secciones del prototipo">
        <div className="px-nav-indicador" style={{ transform: `translateX(${idx * 100}%)` }} />
        {([['hoy', 'Hoy'], ['entrenar', 'Entrenar'], ['progreso', 'Progreso']] as const).map(([id, txt]) => (
          <button
            key={id}
            className={pestaña === id ? 'px-nav-btn activa' : 'px-nav-btn'}
            onClick={() => setPestaña(id)}
            aria-current={pestaña === id}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" aria-hidden="true">{ICONO[id]}</svg>
            <span>{txt}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
