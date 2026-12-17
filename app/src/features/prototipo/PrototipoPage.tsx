// Prototipo UX — datos 100% simulados, sin backend.
// Mezcla los tres pedidos del chat: navegación tipo Hevy (logger con PREVIOUS,
// check por serie, rest timer), ecosistema Fitia+Hevy (entreno y nutrición en el
// mismo dashboard) y sistema de animaciones (solo transform/opacity, con
// prefers-reduced-motion para gama baja).
import { useEffect, useRef, useState } from 'react';
import './prototipo.css';
import './perfil-prototipo.css';

const ICONO = {
  hoy: <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />,
  feed: <path d="M12 20.5S4.5 16 4.5 10.6A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.6C19.5 16 12 20.5 12 20.5Z" fill="none" strokeWidth="2" strokeLinejoin="round" />,
  entrenar: <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" fill="none" strokeWidth="2" strokeLinecap="round" />,
  progreso: <path d="M4 18 9 12l4 3 7-8M15 7h5v5" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  perfil: <path d="M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 21a7 7 0 0 1 14 0M7 12l-3 5m13-5 3 5" fill="none" strokeWidth="2" strokeLinecap="round" />,
};

type Pestaña = 'hoy' | 'feed' | 'entrenar' | 'progreso' | 'perfil';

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

// Feed simulado (estilo Hevy): entrenos de gente que sigues + descubrimiento.
const POSTS = [
  { id: 'p1', usuario: 'karla_g', nombre: 'Karla Gómez', titulo: 'Pierna B', hace: 'hace 2 h', min: 58, ejercicios: ['Prensa 45°', 'Sentadilla búlgara', 'Curl femoral'], likes: 12, liked: false, coms: 3, seguido: true },
  { id: 'p2', usuario: 'diego.lift', nombre: 'Diego Ruiz', titulo: 'Torso A', hace: 'hace 5 h', min: 64, ejercicios: ['Press inclinado', 'Jalón al pecho', 'Remo con barra', 'Curl martillo'], likes: 8, liked: true, coms: 1, seguido: true },
  { id: 'p3', usuario: 'lau_fit', nombre: 'Laura Fernández', titulo: 'Full body', hace: 'ayer', min: 45, ejercicios: ['Sentadilla', 'Press militar'], likes: 21, liked: false, coms: 6, seguido: false },
  { id: 'p4', usuario: 'mario.rk', nombre: 'Mario Ríos', titulo: 'Espalda y bíceps', hace: 'hace 2 días', min: 52, ejercicios: ['Dominadas', 'Remo con barra', 'Curl predicador'], likes: 5, liked: false, coms: 0, seguido: false },
];
const COMENTARIOS: Record<string, { u: string; t: string }[]> = {
  p1: [{ u: 'diego.lift', t: '¡Qué buena progresión en la prensa!' }, { u: 'lau_fit', t: 'Se ve sólido 💪' }],
  p2: [{ u: 'karla_g', t: 'Ese volumen está durísimo' }],
  p3: [{ u: 'mario.rk', t: 'Mañana voy por el mismo rutina' }, { u: 'karla_g', t: 'Buen trabajo' }],
  p4: [],
};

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

// ─── Pantalla: Feed (social estilo Hevy) ─────────────────────────────────
function Feed() {
  const [vista, setVista] = useState<'siguiendo' | 'descubrir'>('siguiendo');
  const [invitado, setInvitado] = useState(false);
  const [estado, setEstado] = useState(() => Object.fromEntries(POSTS.map(p => [p.id, { liked: p.liked, likes: p.likes, seguido: p.seguido }])) as Record<string, { liked: boolean; likes: number; seguido: boolean }>);
  const [abierto, setAbierto] = useState<string | null>(null);

  const posts = POSTS.filter(p => (vista === 'siguiendo' ? estado[p.id]?.seguido : !estado[p.id]?.seguido));

  const like = (id: string) => setEstado(s => {
    const p = s[id]; if (!p) return s;
    return { ...s, [id]: { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) } };
  });
  const seguir = (id: string) => setEstado(s => {
    const p = s[id]; if (!p) return s;
    return { ...s, [id]: { ...p, seguido: !p.seguido } };
  });

  return (
    <div className="px-pantalla">
      <header className="px-titulo">
        <h1>Feed</h1>
        <button className="px-crono px-link" onClick={() => setInvitado(true)}>
          {invitado ? 'Enlace copiado ✓' : 'Invitar'}
        </button>
      </header>

      <div className="px-chips px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        {(['siguiendo', 'descubrir'] as const).map(v => (
          <button key={v} className={vista === v ? 'px-chip activa' : 'px-chip'} onClick={() => setVista(v)}>
            {v === 'siguiendo' ? 'Siguiendo' : 'Descubrir'}
          </button>
        ))}
      </div>

      {posts.length === 0 && <p className="px-vacio">Nadie por aquí todavía. Pasa a Descubrir.</p>}

      {posts.map((p, i) => {
        const e = estado[p.id]!;
        return (
          <section key={p.id} className="px-card px-post px-entrada" style={{ '--orden': i + 1 } as React.CSSProperties}>
            <div className="px-post-cab">
              <span className="px-avatar">{p.nombre.slice(0, 1)}</span>
              <div className="px-post-quien">
                <b>{p.nombre}</b>
                <span>@{p.usuario} · {p.hace}</span>
              </div>
              {!e.seguido && vista === 'descubrir' && (
                <button className="px-pill px-pill-azul px-seguir" onClick={() => seguir(p.id)}>Seguir</button>
              )}
              {e.seguido && vista === 'descubrir' && (
                <button className="px-pill px-seguir" onClick={() => seguir(p.id)}>Siguiendo</button>
              )}
            </div>

            <div className="px-post-cuerpo">
              <b>{p.titulo}</b>
              <span>{p.min} min · {p.ejercicios.length} ejercicios</span>
              <ul className="px-post-ejs">
                {p.ejercicios.slice(0, 3).map(ej => <li key={ej}>{ej}</li>)}
                {p.ejercicios.length > 3 && <li className="px-mas">+{p.ejercicios.length - 3}</li>}
              </ul>
            </div>

            <div className="px-post-pie">
              <button className={`px-accion ${e.liked ? 'liked' : ''}`} onClick={() => like(p.id)} aria-pressed={e.liked}>
                ♥ {e.likes}
              </button>
              <button className="px-accion" onClick={() => setAbierto(abierto === p.id ? null : p.id)} aria-expanded={abierto === p.id}>
                💬 {COMENTARIOS[p.id]?.length ?? 0}
              </button>
            </div>

            {abierto === p.id && (
              <div className="px-comentarios">
                {(COMENTARIOS[p.id] ?? []).length === 0 && <p className="px-vacio">Sé el primero en comentar.</p>}
                {(COMENTARIOS[p.id] ?? []).map((c, ci) => (
                  <p key={ci}><b>@{c.u}</b> {c.t}</p>
                ))}
                <div className="px-com-form">
                  <input placeholder="Comenta…" aria-label={`Comentar ${p.titulo}`} />
                  <button className="px-pill px-pill-azul">Enviar</button>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ─── Pantalla: Perfil muscular ───────────────────────────────────────────
const PERFIL_MUSCULOS = [
  { id: 'pecho', nombre: 'Pecho', series: 18, nivel: 3, fecha: 'hace 2 días', estado: 'px-z-reciente' },
  { id: 'espalda', nombre: 'Espalda', series: 14, nivel: 2, fecha: 'hace 3 días', estado: 'px-z-reciente' },
  { id: 'hombros', nombre: 'Hombros', series: 8, nivel: 2, fecha: 'hace 2 días', estado: 'px-z-reciente' },
  { id: 'brazos', nombre: 'Brazos', series: 12, nivel: 2, fecha: 'hace 2 días', estado: 'px-z-reciente' },
  { id: 'abdomen', nombre: 'Abdomen', series: 4, nivel: 1, fecha: 'hace 9 días', estado: 'px-z-activo' },
  { id: 'gluteos', nombre: 'Glúteos', series: 10, nivel: 2, fecha: 'hace 5 días', estado: 'px-z-reciente' },
  { id: 'cuadriceps', nombre: 'Cuádriceps', series: 22, nivel: 3, fecha: 'hace 5 días', estado: 'px-z-reciente' },
  { id: 'isquios', nombre: 'Isquiotibiales', series: 8, nivel: 2, fecha: 'hace 5 días', estado: 'px-z-reciente' },
  { id: 'pantorrillas', nombre: 'Pantorrillas', series: 0, nivel: 0, fecha: 'sin sesiones', estado: 'px-z-vacio' },
];

function Perfil() {
  const [seleccionado, setSeleccionado] = useState('pecho');
  const musculo = PERFIL_MUSCULOS.find(m => m.id === seleccionado) ?? PERFIL_MUSCULOS[0]!;
  const cuerpo = (lado: 'Frente' | 'Espalda') => (
    <div className="px-cuerpo-fig">
      <svg viewBox="0 0 120 310" role="img" aria-label={`Silueta de ${lado.toLowerCase()}`}>
        <path className="px-cuerpo-base" d="M60 22a15 15 0 1 0 0 30 15 15 0 0 0 0-30M53 54h14l5 24 14 8 8 47-8 3-8-37-4 50 7 14-3 62-8 7 7 45-6 28h-9l-5-43-5-31-5 31-5 43h-9l-6-28 7-45-8-7-3-62 7-14-4-50-8 37-8-3 8-47 14-8Z" />
        {(lado === 'Frente' ? [
          ['hombros','M38 82q11-9 22-3l-2 15q-10 5-18-2Z'],['hombros','M62 79q10-6 21 3l-2 10q-8 7-18 2Z'],
          ['pecho','M43 96q8-5 17-2v18q-8 4-16-1Z'],['pecho','M61 94q9-3 17 2l-1 15q-8 5-16 1Z'],
          ['brazos','M33 96q5-4 9 1l-4 32-7-2Z'],['brazos','M78 97q4-5 9-1l2 31-7 2Z'],
          ['abdomen','M46 116q14 4 28 0l-3 35q-12 5-22 0Z'],['cuadriceps','M45 158q8 3 15 0l-2 50q-8 3-14-2Z'],['cuadriceps','M62 158q7 3 14 0l1 48q-6 5-14 2Z'],
          ['pantorrillas','M46 254q7 3 13 0l-2 37h-9Z'],['pantorrillas','M62 254q7 3 13 0l-2 37h-9Z'],
        ] : [
          ['hombros','M38 82q11-9 22-3l-2 15q-10 5-18-2Z'],['hombros','M62 79q10-6 21 3l-2 10q-8 7-18 2Z'],
          ['espalda','M42 91q18-9 36 0l-3 33q-15 7-30 0Z'],['espalda','M45 126q15 5 30 0l-3 24q-12 6-24 0Z'],
          ['brazos','M33 96q5-4 9 1l-4 32-7-2Z'],['brazos','M78 97q4-5 9-1l2 31-7 2Z'],
          ['gluteos','M45 153q15-6 30 0l-2 25q-14 8-26 0Z'],['isquios','M46 180q7 3 14-1l-2 27q-8 4-14-1Z'],['isquios','M62 179q7 4 14 1l2 26q-6 5-14 1Z'],
          ['pantorrillas','M46 254q7 3 13 0l-2 37h-9Z'],['pantorrillas','M62 254q7 3 13 0l-2 37h-9Z'],
        ]).map(([id, path], i) => {
          const entry = PERFIL_MUSCULOS.find(m => m.id === id);
          return <path key={`${id}-${i}`} d={path as string} className={`px-cuerpo-zona ${entry?.estado ?? 'px-z-vacio'} ${seleccionado === id ? 'sel' : ''}`} onClick={() => setSeleccionado(id as string)} />;
        })}
        <path className="px-cuerpo-lineas" d="M60 55v96m-14 8h28m-17 1v54" />
      </svg>
      <span>{lado}</span>
    </div>
  );
  return (
    <div className="px-pantalla px-perfil">
      <header className="px-titulo"><div><span className="px-perfil-overline">IDENTIDAD DE ENTRENAMIENTO</span><h1>Mi perfil</h1></div><span className="px-perfil-badge">✦ NIVEL 08</span></header>
      <section className="px-perfil-hero px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        <div className="px-perfil-avatar">A</div><div className="px-perfil-nombre"><h2>Alex Rivera</h2><span>@alex_entrena · 12 días de racha 🔥</span></div><span className="px-perfil-insignia">✦</span>
        <div className="px-perfil-stats"><span><b>24</b><small>entrenos</small></span><span><b>9</b><small>zonas activas</small></span><span><b>112</b><small>series · mes</small></span></div>
      </section>
      <section className="px-card px-entrada" style={{ '--orden': 1 } as React.CSSProperties}>
        <div className="px-perfil-cab"><div><span className="px-perfil-overline">MAPA MUSCULAR</span><h2 className="px-seccion">Cada sesión deja huella</h2></div><span className="px-perfil-live">● ACTUALIZADO</span></div>
        <div className="px-cuerpos">{cuerpo('Frente')}<div className="px-cuerpo-ayuda">TOCA<br/>UNA ZONA</div>{cuerpo('Espalda')}</div>
        <div className="px-perfil-leyenda"><span><i className="px-z-reciente"/>Últimos 7 días</span><span><i className="px-z-activo"/>Últimos 30 días</span><span><i className="px-z-vacio"/>Sin entrenar</span></div>
      </section>
      <section className="px-card px-rango-card px-entrada" style={{ '--orden': 2 } as React.CSSProperties}>
        <div className="px-rango-letra">{musculo.nombre.slice(0,1)}</div><div className="px-rango-datos"><span className="px-perfil-overline">RANGO MUSCULAR</span><h2>{musculo.nombre} <b>{musculo.nivel >= 3 ? 'Fuerte' : musculo.nivel ? 'Constante' : 'Por empezar'}</b></h2><p>{musculo.series} series este mes · {musculo.fecha}</p><div className="px-rango-segmentos">{[1,2,3,4].map(n=><i key={n} className={n <= musculo.nivel ? 'lleno' : ''}/>)}</div><small>{musculo.nivel === 0 ? 'Registra una sesión para activar esta zona' : `${musculo.nivel === 1 ? '1–7' : musculo.nivel === 2 ? '8–15' : '16+'} series en 30 días`}</small></div>
      </section>
      <section className="px-card px-entrada" style={{ '--orden': 3 } as React.CSSProperties}>
        <div className="px-perfil-cab"><div><span className="px-perfil-overline">VISTA COMPLETA</span><h2 className="px-seccion">Rangos por zona</h2></div><span className="px-perfil-link">30 DÍAS</span></div>
        <ul className="px-perfil-lista">{PERFIL_MUSCULOS.map(m=><li key={m.id}><button className={m.id === seleccionado ? 'px-perfil-zona elegida' : 'px-perfil-zona'} onClick={()=>setSeleccionado(m.id)}><i className={m.estado}/><span><b>{m.nombre}</b><small>{m.series} series · {m.series ? (m.nivel >= 3 ? 'Fuerte' : 'Constante') : 'Sin datos'}</small></span><div className="px-perfil-barra"><i style={{width:`${m.nivel*25}%`}}/></div><strong>{m.nivel}/4</strong></button></li>)}</ul>
      </section>
      <p className="px-perfil-nota">Rangos calculados con las series registradas del último mes; no representan una valoración médica.</p>
    </div>
  );
}

// ─── Page + nav ──────────────────────────────────────────────────────────
export default function PrototipoPage() {
  const [pestaña, setPestaña] = useState<Pestaña>('hoy');
  const idx = ({ hoy: 0, feed: 1, entrenar: 2, progreso: 3, perfil: 4 })[pestaña];

  return (
    <div className="px-app">
      <div className="px-scroll" key={pestaña}>
        {pestaña === 'hoy' && <Hoy empezar={() => setPestaña('entrenar')} />}
        {pestaña === 'feed' && <Feed />}
        {pestaña === 'entrenar' && <Entrenar salir={() => setPestaña('hoy')} />}
        {pestaña === 'progreso' && <Progreso />}
        {pestaña === 'perfil' && <Perfil />}
      </div>

      <nav className="px-nav" aria-label="Secciones del prototipo">
        <div className="px-nav-indicador" style={{ transform: `translateX(${idx * 100}%)` }} />
        {([['hoy', 'Hoy'], ['feed', 'Feed'], ['entrenar', 'Entrenar'], ['progreso', 'Progreso'], ['perfil', 'Perfil']] as const).map(([id, txt]) => (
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
