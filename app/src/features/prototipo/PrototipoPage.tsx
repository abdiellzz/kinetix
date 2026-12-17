// Prototipo UX — datos 100% simulados, sin backend.
// Mezcla los tres pedidos del chat: navegación tipo Hevy (logger con PREVIOUS,
// check por serie, rest timer), ecosistema Fitia+Hevy (entreno y nutrición en el
// mismo dashboard) y sistema de animaciones (solo transform/opacity, con
// prefers-reduced-motion para gama baja).
import { useEffect, useRef, useState } from 'react';
import './prototipo.css';
import './perfil-prototipo.css';
import '../social/social.css';
import LAMINA_MUSCULAR from '../perfil/lamina-muscular.svg?raw';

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

// ─── Pantalla: Feed basado en el HTML de referencia ───────────────────────
const RUTINAS_COMPARTIR = [
  { titulo:'Torso A', min:55, ejercicios:['Press inclinado','Jalón al pecho','Remo con barra'] },
  { titulo:'Pierna B', min:58, ejercicios:['Prensa 45°','Sentadilla búlgara','Curl femoral'] },
  { titulo:'Empuje', min:47, ejercicios:['Press militar','Fondos'] },
];

const SERIES_MOCK: Record<string, number[]> = {
  'Prensa 45°': [150, 170, 180, 180], 'Sentadilla búlgara': [35, 40, 40], 'Curl femoral': [60, 70, 70],
  'Press inclinado': [145, 165, 175, 185], 'Jalón al pecho': [100, 115, 120], 'Remo con barra': [115, 125, 135],
  'Curl martillo': [20, 25, 25], 'Sentadilla': [115, 135, 145], 'Press militar': [45, 50, 55],
  'Dominadas': [0, 0, 0], 'Curl predicador': [25, 30, 30], 'Fondos': [0, 0, 0],
};

function Feed() {
  const [vista, setVista] = useState<'siguiendo' | 'descubrir'>('siguiendo');
  const [invitado, setInvitado] = useState(false);
  const [publicaciones, setPublicaciones] = useState(POSTS);
  const [notasFeed, setNotasFeed] = useState<Record<string, string>>({});
  const [notaCompartir, setNotaCompartir] = useState('');
  const [compartir, setCompartir] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [estado, setEstado] = useState(() => Object.fromEntries(POSTS.map(p => [p.id, { liked: p.liked, likes: p.likes, seguido: p.seguido }])) as Record<string, { liked: boolean; likes: number; seguido: boolean }>);
  const posts = publicaciones.filter(p => (vista === 'siguiendo' ? estado[p.id]?.seguido : !estado[p.id]?.seguido));
  const like = (id: string) => setEstado(s => { const p=s[id]; return p ? {...s,[id]:{...p,liked:!p.liked,likes:p.likes+(p.liked?-1:1)}} : s; });
  const seguir = (id: string) => setEstado(s => { const p=s[id]; return p ? {...s,[id]:{...p,seguido:!p.seguido}} : s; });
  const compartirRutina = (r: typeof RUTINAS_COMPARTIR[number]) => {
    const id = `rutina-${Date.now()}`;
    const post = { id, usuario:'tu', nombre:'Tú', titulo:r.titulo, hace:'ahora', min:r.min, ejercicios:[...r.ejercicios], likes:0, liked:false, coms:0, seguido:true };
    setPublicaciones(ps => [post,...ps]);
    setEstado(es => ({...es,[id]:{liked:false,likes:0,seguido:true}}));
    if (notaCompartir.trim()) setNotasFeed(ns => ({...ns,[id]:notaCompartir.trim()}));
    setNotaCompartir(''); setCompartir(false); setVista('siguiendo');
  };
  const invitar = async () => {
    try { await navigator.clipboard.writeText(location.origin); } catch { /* copia no disponible */ }
    setInvitado(true); window.setTimeout(() => setInvitado(false), 1800);
  };
  return (
    <div className="px-pantalla px-feed-mock">
      <header className="px-titulo"><h1>Feed</h1><button className="feed-invite" onClick={() => void invitar()}>{invitado ? 'Copiado ✓' : 'Invitar'}</button></header>
      <div className="feed-page">
        <div className="feed-tabs" role="tablist" aria-label="Entrenos del feed">
          {(['siguiendo','descubrir'] as const).map(v=><button key={v} role="tab" aria-selected={vista===v} className={vista===v?'activa':''} onClick={()=>setVista(v)}>{v==='siguiendo'?'Siguiendo':'Descubrir'}</button>)}
          <i className={vista==='siguiendo'?'izquierda':'derecha'}/>
        </div>
        <button className="feed-comparte" onClick={()=>setCompartir(true)}><span className="feed-plus">+</span><span><b>Comparte una rutina</b><small>Tu gente la guarda y la usa en su entreno</small></span></button>
        {posts.length===0&&<p className="feed-vacio">Nadie por aquí todavía. Pasa a Descubrir.</p>}
        <div className="feed-linea">{posts.map(p=>{
          const e=estado[p.id]!; const racha=({p1:21,p2:9,p3:14,p4:4} as Record<string,number>)[p.id]??7;
          return <article className="feed-entry" key={p.id}>
            <div className="feed-avatar" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/><circle className="feed-ring" cx="24" cy="24" r="21" style={{strokeDasharray:`${Math.min(1,racha/30)*132} 132`}}/></svg><b>{p.nombre.slice(0,1)}</b></div>
            <header className="feed-entry-top"><div className="feed-author"><b>{p.nombre}</b><span>@{p.usuario}</span></div><time>{p.hace}</time>{vista==='descubrir'&&<button className={`feed-follow ${e.seguido?'siguiendo':''}`} onClick={()=>seguir(p.id)}>{e.seguido?'Siguiendo':'Seguir'}</button>}</header>
            <h2 className="feed-workout">{p.titulo}</h2>{notasFeed[p.id]&&<p className="feed-caption">{notasFeed[p.id]}</p>}<div className="feed-meta"><span>{p.min} min</span><span>{p.ejercicios.length} ejercicios</span><span>Racha de {racha} días</span></div>
            <div className="feed-ejercicios">{p.ejercicios.map((ej,j)=>{const sets=SERIES_MOCK[ej]??[20,25,25];const mx=Math.max(...sets);const mn=Math.min(...sets);return <div className="feed-row" key={ej}><div className="feed-ex-info"><b>{ej}</b><small>{sets.length} series · {mx||'peso corporal'} lb</small>{((p.id==='p2'&&ej==='Press inclinado')||(p.id==='p1'&&j===0))&&<span className="feed-pr">Récord personal</span>}</div><div className="feed-sets" aria-label={`${sets.length} series`}>{sets.map((v,k)=><i key={k} className={((p.id==='p2'&&ej==='Press inclinado'&&k===3)||(p.id==='p1'&&j===0&&k===3))?'pr':''} style={{height:`${mx===mn?18:10+(v-mn)/(mx-mn)*18}px`}}/>)}</div></div>})}</div>
            <div className="feed-acciones"><button className={`feed-aplauso ${e.liked?'on':''}`} onClick={()=>like(p.id)} aria-pressed={e.liked}><span>👏</span>{e.likes}</button><button className="feed-icon-action" onClick={()=>setAbierto(v=>v===p.id?null:p.id)}><span>💬</span>{COMENTARIOS[p.id]?.length??0}</button><button className="feed-icon-action" onClick={()=>void invitar()}><span>↗</span>Enviar</button></div>
            {abierto===p.id&&<ComentariosMock id={p.id} titulo={p.titulo}/>}
          </article>;
        })}</div>
      </div>
      {compartir&&<div className="feed-scrim" onClick={()=>setCompartir(false)}><section className="feed-sheet" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><i className="feed-grab"/><h2>Comparte una rutina</h2><p>Agrega un comentario para tu gente (opcional).</p><textarea className="feed-share-note" value={notaCompartir} onChange={e=>setNotaCompartir(e.target.value)} maxLength={280} placeholder="Escribe un comentario…" aria-label="Comentario al compartir la rutina"/>{RUTINAS_COMPARTIR.map(r=><div className="feed-propio" key={r.titulo}><span><b>{r.titulo}</b><small>{r.ejercicios.length} ejercicios · {r.min} min</small></span><button onClick={()=>compartirRutina(r)}>Publicar</button></div>)}<button className="feed-close" onClick={()=>setCompartir(false)}>Cerrar</button></section></div>}
    </div>
  );
}

function ComentariosMock({id,titulo}:{id:string;titulo:string}) {
  const [texto,setTexto]=useState('');
  const [comentarios,setComentarios]=useState(COMENTARIOS[id]??[]);
  return <div className="feed-comentarios">{comentarios.map((c,i)=><div className="feed-comment" key={i}><b className="feed-comment-avatar">{c.u.slice(0,1)}</b><span><strong>@{c.u}</strong> {c.t}</span></div>)}<div className="feed-quick">{['¡Qué bestia!','¿Qué peso usas?','Me la guardo'].map(q=><button key={q} onClick={()=>setTexto(q)}>{q}</button>)}</div><form className="feed-compose" onSubmit={e=>{e.preventDefault();if(texto.trim()){setComentarios([...comentarios,{u:'tú',t:texto.trim()}]);setTexto('')}}}><input aria-label={`Comentar ${titulo}`} placeholder="Escribe un comentario" value={texto} onChange={e=>setTexto(e.target.value)}/><button disabled={!texto.trim()}>Enviar</button></form></div>;
}

// ─── Pantalla: Perfil muscular ───────────────────────────────────────────
const PERFIL_MUSCULOS = [
  { id: 'hombros', nombre: 'Hombros', anatomia: 'Deltoides', series: 14, nivel: 2, fecha: 'hace 2 días', estado: 'reciente' },
  { id: 'pecho', nombre: 'Pecho', anatomia: 'Pectoral mayor', series: 18, nivel: 3, fecha: 'hace 2 días', estado: 'reciente' },
  { id: 'biceps', nombre: 'Bíceps', anatomia: 'Bíceps braquial', series: 11, nivel: 2, fecha: 'hace 2 días', estado: 'reciente' },
  { id: 'abdomen', nombre: 'Abdomen', anatomia: 'Recto abdominal y oblicuos', series: 6, nivel: 1, fecha: 'hace 9 días', estado: 'activo' },
  { id: 'antebrazos', nombre: 'Antebrazo', anatomia: 'Flexores y extensores', series: 0, nivel: 0, fecha: 'sin sesiones', estado: 'sin-datos' },
  { id: 'cuadriceps', nombre: 'Cuádriceps', anatomia: 'Cuádriceps femoral', series: 16, nivel: 3, fecha: 'hace 5 días', estado: 'reciente' },
  { id: 'trapecio', nombre: 'Trapecio', anatomia: 'Trapecio', series: 0, nivel: 0, fecha: 'sin sesiones', estado: 'sin-datos' },
  { id: 'espalda', nombre: 'Dorsal', anatomia: 'Dorsal ancho y redondo mayor', series: 17, nivel: 3, fecha: 'hace 3 días', estado: 'reciente' },
  { id: 'triceps', nombre: 'Tríceps', anatomia: 'Tríceps braquial', series: 12, nivel: 2, fecha: 'hace 2 días', estado: 'reciente' },
  { id: 'gluteos', nombre: 'Glúteo', anatomia: 'Glúteo mayor', series: 10, nivel: 2, fecha: 'hace 5 días', estado: 'reciente' },
  { id: 'isquios', nombre: 'Femoral', anatomia: 'Isquiotibiales', series: 8, nivel: 2, fecha: 'hace 5 días', estado: 'reciente' },
  { id: 'pantorrillas', nombre: 'Gemelos', anatomia: 'Gastrocnemio', series: 0, nivel: 0, fecha: 'sin sesiones', estado: 'sin-datos' },
];

function laminaPrototipo() {
  const doc = new DOMParser().parseFromString(LAMINA_MUSCULAR, 'image/svg+xml');
  const svg = doc.documentElement;
  for (const m of PERFIL_MUSCULOS) {
    svg.querySelectorAll(`[data-zone="${m.id}"]`).forEach(z => {
      z.setAttribute('data-heat', m.estado);
      z.setAttribute('fill', `url(#${m.estado === 'reciente' ? 'n3' : m.estado === 'activo' ? 'n2' : m.estado === 'antiguo' ? 'n1' : 'n0'})`);
    });
  }
  return new XMLSerializer().serializeToString(svg);
}

function Perfil() {
  const lamina = laminaPrototipo();
  return (
    <div className="px-pantalla px-perfil">
      <header className="px-titulo"><div><span className="px-perfil-overline">IDENTIDAD DE ENTRENAMIENTO</span><h1>Mi perfil</h1></div><span className="px-perfil-badge">✦ NIVEL 08</span></header>
      <section className="px-perfil-hero px-entrada" style={{ '--orden': 0 } as React.CSSProperties}>
        <div className="px-perfil-avatar">A</div><div className="px-perfil-nombre"><h2>Alex Rivera</h2><span>@alex_entrena · 12 días de racha 🔥</span></div><span className="px-perfil-insignia">✦</span>
        <div className="px-perfil-stats"><span><b>24</b><small>entrenos</small></span><span><b>9</b><small>zonas activas</small></span><span><b>112</b><small>series · mes</small></span></div>
      </section>
      <section className="px-card px-perfil-lamina px-entrada" style={{ '--orden': 1 } as React.CSSProperties}>
        <div className="px-perfil-cab"><div><h2 className="px-seccion">Tu mapa muscular</h2></div><span className="px-perfil-live">● ACTUALIZADO</span></div>
        <div className="px-perfil-lamina-svg" dangerouslySetInnerHTML={{ __html: lamina }} />
      </section>
    </div>
  );
}

// ─── Page + nav ──────────────────────────────────────────────────────────
export default function PrototipoPage() {
  const [pestaña, setPestaña] = useState<Pestaña>('hoy');

  return (
    <div className="px-app">
      <div className="px-scroll" key={pestaña}>
        {pestaña === 'hoy' && <Hoy empezar={() => setPestaña('entrenar')} />}
        {pestaña === 'feed' && <Feed />}
        {pestaña === 'entrenar' && <Entrenar salir={() => setPestaña('hoy')} />}
        {pestaña === 'progreso' && <Progreso />}
        {pestaña === 'perfil' && <Perfil />}
      </div>

      <nav className="px-nav" aria-label="Navegación principal">
        {([['hoy', 'Hoy'], ['feed', 'Feed']] as const).map(([id, txt]) => (
          <button key={id} className={pestaña === id ? 'px-nav-btn activa' : 'px-nav-btn'} onClick={() => setPestaña(id)} aria-current={pestaña === id}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO[id]}</svg><span>{txt}</span>{id === 'feed' && <i className="px-dock-dot" aria-hidden="true" />}
          </button>
        ))}
        <button className={pestaña === 'entrenar' ? 'px-nav-go activo' : 'px-nav-go'} aria-label="Entrenar" aria-pressed={pestaña === 'entrenar'} onClick={() => setPestaña('entrenar')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO.entrenar}</svg><b>Entrenar</b>
        </button>
        {([['progreso', 'Progreso'], ['perfil', 'Perfil']] as const).map(([id, txt]) => (
          <button key={id} className={pestaña === id ? 'px-nav-btn activa' : 'px-nav-btn'} onClick={() => setPestaña(id)} aria-current={pestaña === id}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONO[id]}</svg><span>{txt}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
