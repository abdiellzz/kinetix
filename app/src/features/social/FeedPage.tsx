import { useEffect, useRef, useState } from 'react';
import { Icono } from '../../shared/ui/Icono';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { useComentar, useComentarios, useEntrenosPerfil, useFeed, useGuardarPerfil, useMegusta, usePerfil, usePersonas, usePropiosParaCompartir, usePublicarEntreno, useRelacionesSocial, useSeguir, type Modo, type PersonaSocial, type PerfilSocial, type Post } from './api';
import './social.css';

const MAX_EJERCICIOS_FEED = 30;
const MAX_SERIES_POR_EJERCICIO_FEED = 30;

export default function FeedPage() {
  const [modo, setModo] = useState<Modo | 'personas'>('descubrir');
  const [publicar, setPublicar] = useState(false);
  const [abrirMiPerfil, setAbrirMiPerfil] = useState(false);
  const [personaSeleccionada, setPersonaSeleccionada] = useState<PersonaSocial | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [aviso, setAviso] = useState('');
  const [hiloInicial, setHiloInicial] = useState(() => new URLSearchParams(location.search).get('entreno'));
  const siguiendo = useFeed('siguiendo');
  const descubrir = useFeed('descubrir', modo === 'descubrir' || !!hiloInicial);
  const existeEnSiguiendo = siguiendo.data?.some(p => p.id === hiloInicial) ?? false;
  const existeEnDescubrir = descubrir.data?.some(p => p.id === hiloInicial) ?? false;
  const modoVisible = hiloInicial && existeEnDescubrir && !existeEnSiguiendo ? 'descubrir' : modo;
  const feed = modoVisible === 'siguiendo' ? siguiendo : descubrir;
  const propios = usePropiosParaCompartir(publicar);
  const perfil = usePerfil();
  const personas = usePersonas(modoVisible === 'personas');
  const relaciones = useRelacionesSocial(modoVisible === 'personas' || abrirMiPerfil);
  const siguiendoIds = new Set(relaciones.data?.siguiendo.map(p => p.user_id) ?? []);

  async function invitar() {
    const url = `${location.origin}/feed`;
    try {
      if (navigator.share) await navigator.share({ title: 'Kinetix', text: 'Entrena conmigo en Kinetix', url });
      else { await navigator.clipboard.writeText(url); setAviso('Enlace copiado'); }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setAviso('No se pudo compartir el enlace');
    }
    window.setTimeout(() => setAviso(''), 1800);
  }

  return (
    <Pantalla titulo="FEED" accion={<div className="feed-cab-acciones"><button className="feed-invite" onClick={() => void invitar()}>Invitar</button><button className="feed-invite" onClick={() => setAbrirMiPerfil(true)}>Mi perfil</button></div>}>
      <div className="feed-page">
        <div className="feed-tabs" role="tablist" aria-label="Feed social">
          {(['descubrir', 'siguiendo', 'personas'] as const).map(v => (
            <button key={v} role="tab" aria-selected={modoVisible === v} className={modoVisible === v ? 'activa' : ''} onClick={() => { setModo(v); setHiloInicial(null); history.replaceState(null, '', '/feed'); }}>
              {v === 'siguiendo' ? 'Siguiendo' : v === 'personas' ? 'Personas' : 'Descubrir'}
            </button>
          ))}
          <i className={modoVisible === 'descubrir' ? 'izquierda' : modoVisible === 'siguiendo' ? 'centro' : 'derecha'} />
        </div>

        {modoVisible !== 'personas' ? <>
          <button className="feed-comparte" onClick={() => setPublicar(true)}>
            <span className="feed-plus">+</span><span><b>Comparte un entreno</b><small>Tu gente lo verá en su feed</small></span>
          </button>
          {aviso && <p className="feed-toast" role="status">{aviso}</p>}
          {feed.error && <Fallo error={feed.error} reintentar={() => void feed.refetch()} />}
          {feed.isPending && <Cargando />}
          {feed.data?.length === 0 && (
            <p className="feed-vacio">{modoVisible === 'siguiendo' ? 'Aún no sigues a nadie. Entra en Personas para encontrar atletas.' : 'No hay entrenos públicos ahora mismo.'}</p>
          )}
          <div className="feed-linea">
            {feed.data?.map(post => <Entrada key={post.id} post={post} hiloInicial={post.id === hiloInicial} abrirPerfil={persona => setPersonaSeleccionada(persona)} avisar={mensaje => { setAviso(mensaje); window.setTimeout(() => setAviso(''), 1800); }} />)}
          </div>
        </> : <>
          <label className="feed-search"><span>⌕</span><input aria-label="Buscar atletas" placeholder="Encuentra atletas por nombre o usuario" onChange={e => setBusqueda(e.target.value)} /></label>
          {personas.error && <Fallo error={personas.error} reintentar={() => void personas.refetch()} />}
          {relaciones.error && <Fallo error={relaciones.error} reintentar={() => void relaciones.refetch()} />}
          {(personas.isPending || relaciones.isPending) && <Cargando />}
          <p className="feed-counts">{relaciones.data?.seguidores.length ?? 0} te siguen · {relaciones.data?.siguiendo.length ?? 0} siguiendo</p>
          {(personas.data ?? []).filter(p => `${p.nombre} ${p.usuario}`.toLowerCase().includes(busqueda.toLowerCase())).map(p => <TarjetaPersona key={p.user_id} persona={p} siguiendo={siguiendoIds.has(p.user_id)} abrir={() => setPersonaSeleccionada(p)} />)}
          {personas.data && personas.data.filter(p => `${p.nombre} ${p.usuario}`.toLowerCase().includes(busqueda.toLowerCase())).length === 0 && <p className="feed-vacio">No encontramos atletas con ese nombre.</p>}
        </>}
      </div>
      {abrirMiPerfil && perfil.data && <PerfilSheet key={perfil.data.user_id} perfil={perfil.data} propio cerrar={() => setAbrirMiPerfil(false)} abrirPersona={p => { setAbrirMiPerfil(false); setPersonaSeleccionada(p); }} />}
      {personaSeleccionada && <PerfilSheet key={personaSeleccionada.user_id} perfil={personaSeleccionada} propio={personaSeleccionada.user_id === perfil.data?.user_id} cerrar={() => setPersonaSeleccionada(null)} abrirPersona={p => setPersonaSeleccionada(p)} />}

      {publicar && <PublicarSheet posts={propios.data?.filter(p => p.esMio) ?? []} error={propios.error} cerrar={() => setPublicar(false)} alCambiar={esPublico => {
        setModo('siguiendo'); setHiloInicial(null); history.replaceState(null, '', '/feed');
        setAviso(esPublico ? 'Entreno publicado en tu Feed.' : 'Entreno retirado de Descubrir.');
        window.setTimeout(() => setAviso(''), 2200);
      }} />}
    </Pantalla>
  );
}

function Entrada({ post, hiloInicial, abrirPerfil, avisar }: { post: Post; hiloInicial: boolean; abrirPerfil: (persona: PersonaSocial) => void; avisar: (mensaje: string) => void }) {
  const [abierto, setAbierto] = useState(hiloInicial);
  const [compartiendo, setCompartiendo] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  useEffect(() => { if (abierto && hiloInicial) articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [abierto, hiloInicial]);
  const megusta = useMegusta();
  const seguir = useSeguir();
  const ejercicios = (post.ejercicios ?? post.series.map(e => e.ejercicioId)).slice(0, MAX_EJERCICIOS_FEED);
  const seriesPorEjercicio = new Map(post.series.map(e => [e.ejercicioId, e.sets]));
  return (
    <article className={`feed-entry ${abierto ? 'hilo-abierto' : ''}`} ref={articleRef}>
      <div className="feed-avatar" aria-hidden="true">
        <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /><circle className="feed-ring" cx="24" cy="24" r="21" style={{ strokeDasharray: `${Math.min(1, post.racha / 30) * 132} 132` }} /></svg>
        <b>{(post.nombre || post.usuario).slice(0, 1).toUpperCase()}</b>
      </div>
      <header className="feed-entry-top">
        <button className="feed-author" onClick={() => abrirPerfil({ user_id: post.user_id, usuario: post.usuario, nombre: post.nombre, bio: null })} aria-label={`Ver perfil de ${post.nombre || post.usuario}`}><b>{post.nombre || post.usuario}</b><span>@{post.usuario}</span></button>
        <time>{hace(post.iniciadoAt)}</time>
        {!post.esMio && <button className={`feed-follow ${post.seguido ? 'siguiendo' : ''}`} onClick={() => seguir.mutate({ seguido: post.user_id, seguir: !post.seguido })} disabled={seguir.isPending}>{post.seguido ? 'Siguiendo' : 'Seguir'}</button>}
      </header>
      <h2 className="feed-workout">{post.titulo}</h2>
      {post.nota && <p className="feed-caption">{post.nota}</p>}
      <div className="feed-meta"><span>{post.minutos ?? '—'} min</span><span>{ejercicios.length} ejercicios</span><span className="feed-racha"><Icono nombre="racha" tamano="compacto" tono="inactivo" />Racha de {post.racha} días</span></div>
      <div className="feed-ejercicios">
        {ejercicios.map((id, i) => {
          return <Ejercicio key={`${id}-${i}`} id={id} series={(seriesPorEjercicio.get(id) ?? []).slice(0, MAX_SERIES_POR_EJERCICIO_FEED)} />;
        })}
      </div>
      <div className="feed-acciones">
        <button className={`feed-aplauso ${post.liked ? 'on' : ''}`} aria-pressed={post.liked} disabled={megusta.isPending} onClick={() => megusta.mutate({ entreno: post.id, dar: !post.liked })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V10m0 0V4.5a1.5 1.5 0 0 1 3 0V10m0 0V6a1.5 1.5 0 0 1 3 0v7m0-3a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.5-2.7L4 15.5a1.5 1.5 0 0 1 2.3-1.9L7 14.5" /></svg>
          <span>{post.likes}</span>
        </button>
        <button className={`feed-icon-action ${abierto ? 'seleccionado' : ''}`} onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-label={abierto ? 'Cerrar hilo de comentarios' : `Abrir hilo de comentarios, ${post.comentarios} comentarios`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>{post.comentarios}<span>{abierto ? 'Cerrar hilo' : 'Abrir hilo'}</span>
        </button>
        <button className="feed-icon-action" aria-label="Compartir entreno" onClick={() => { setCompartiendo(true); void compartir(post, avisar).finally(() => setCompartiendo(false)); }} disabled={compartiendo}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7zM11 13l5-5" /></svg>Enviar
        </button>
      </div>
      {(megusta.error || seguir.error) && <p className="feed-error">{String(megusta.error ?? seguir.error)}</p>}
      {abierto && <section className="feed-thread" aria-label={`Hilo del entreno ${post.titulo}`}><header><b>Hilo de conversación</b><button onClick={() => { void compartir(post, avisar); }}>Compartir hilo ↗</button></header><Comentarios entrenoId={post.id} /></section>}
    </article>
  );
}

function TarjetaPersona({ persona, siguiendo, abrir }: { persona: PersonaSocial; siguiendo: boolean; abrir: () => void }) {
  const seguir = useSeguir();
  return (
    <article className="feed-persona">
      <button className="feed-persona-info" onClick={abrir}>
        <b className="feed-persona-avatar">{(persona.nombre || persona.usuario).slice(0, 1).toUpperCase()}</b>
        <span><strong>{persona.nombre || persona.usuario}</strong><small>@{persona.usuario}</small>{persona.bio && <small className="feed-persona-bio">{persona.bio}</small>}</span>
      </button>
      <button className={`feed-follow ${siguiendo ? 'siguiendo' : ''}`} onClick={() => seguir.mutate({ seguido: persona.user_id, seguir: !siguiendo })} disabled={seguir.isPending}>{siguiendo ? 'Siguiendo' : 'Seguir'}</button>
      {seguir.error && <p className="feed-error">{String(seguir.error)}</p>}
    </article>
  );
}

function PerfilSheet({ perfil, propio, cerrar, abrirPersona }: { perfil: PerfilSocial | PersonaSocial; propio: boolean; cerrar: () => void; abrirPersona: (persona: PersonaSocial) => void }) {
  const relaciones = useRelacionesSocial(propio);
  const seguir = useSeguir();
  const guardar = useGuardarPerfil();
  const entrenos = useEntrenosPerfil(perfil.user_id);
  const siguiendo = relaciones.data?.siguiendo.some(p => p.user_id === perfil.user_id) ?? false;
  const [editando, setEditando] = useState(false);
  const [lista, setLista] = useState<'seguidores' | 'siguiendo' | null>(null);
  const [nombre, setNombre] = useState(perfil.nombre);
  const [usuario, setUsuario] = useState(perfil.usuario);
  const [bio, setBio] = useState(perfil.bio ?? '');
  const items = lista === 'seguidores' ? relaciones.data?.seguidores : relaciones.data?.siguiendo;
  return (
    <div className="feed-scrim" onClick={cerrar}>
      <section className="feed-sheet feed-profile-sheet" role="dialog" aria-modal="true" aria-labelledby="social-profile-title" onClick={e => e.stopPropagation()}>
        <i className="feed-grab" />
        <button className="feed-profile-close" onClick={cerrar} aria-label="Cerrar perfil">×</button>
        <div className="feed-profile-head"><b className="feed-profile-avatar">{(perfil.nombre || perfil.usuario).slice(0, 1).toUpperCase()}</b><div><small>PERFIL SOCIAL</small><h2 id="social-profile-title">{perfil.nombre || 'Atleta'}</h2><p>@{perfil.usuario}</p></div></div>
        {perfil.bio && <p className="feed-profile-bio">{perfil.bio}</p>}
        {propio && <div className="feed-profile-stats">
          <button onClick={() => setLista('seguidores')}><b>{relaciones.data?.seguidores.length ?? '—'}</b><small>Seguidores</small></button>
          <button onClick={() => setLista('siguiendo')}><b>{relaciones.data?.siguiendo.length ?? '—'}</b><small>Siguiendo</small></button>
          <span><b>{entrenos.data?.length ?? '—'}</b><small>Entrenos públicos</small></span>
        </div>}
        {!propio && <button className={`feed-profile-follow ${siguiendo ? 'siguiendo' : ''}`} disabled={seguir.isPending} onClick={() => seguir.mutate({ seguido: perfil.user_id, seguir: !siguiendo })}>{siguiendo ? 'Siguiendo · Dejar de seguir' : 'Seguir atleta'}</button>}
        {seguir.error && <p className="feed-error">{String(seguir.error)}</p>}
        {propio && <>
          {editando ? <form className="feed-profile-form" onSubmit={e => { e.preventDefault(); guardar.mutate({ nombre, usuario, bio }, { onSuccess: () => setEditando(false) }); }}>
            <label>Nombre<input value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={40} /></label>
            <label>Usuario<input value={usuario} onChange={e => setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))} required minLength={3} maxLength={20} pattern="[a-z0-9_.]{3,20}" /></label>
            <label>Bio<textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={160} placeholder="Cuéntale a la comunidad sobre ti" /></label>
            <button className="feed-profile-follow" disabled={guardar.isPending}>Guardar perfil</button>
            <button type="button" className="feed-profile-cancel" onClick={() => setEditando(false)}>Cancelar</button>
          </form> : <button className="feed-profile-follow" onClick={() => setEditando(true)}>Editar mi perfil</button>}
          {guardar.error && <p className="feed-error">No se pudo guardar: {String(guardar.error)}</p>}
        </>}
        {lista && propio && <section className="feed-profile-list"><header><b>{lista === 'seguidores' ? 'Personas que te siguen' : 'Personas que sigues'}</b><button onClick={() => setLista(null)}>Volver</button></header>
          {relaciones.error && <Fallo error={relaciones.error} />}
          {!relaciones.isPending && items?.length === 0 && <p className="feed-vacio">Todavía no hay personas aquí.</p>}
          {items?.map(persona => <button className="feed-persona-link" key={persona.user_id} onClick={() => abrirPersona(persona)}><b className="feed-persona-avatar">{(persona.nombre || persona.usuario).slice(0, 1).toUpperCase()}</b><span><strong>{persona.nombre || persona.usuario}</strong><small>@{persona.usuario}</small></span><span>Ver perfil →</span></button>)}
        </section>}
        {!lista && <section className="feed-profile-workouts"><h3>Entrenos compartidos</h3>{entrenos.error && <Fallo error={entrenos.error} />}{entrenos.isPending && <Cargando />}{entrenos.data?.length === 0 && <p>Aún no hay entrenos públicos.</p>}{entrenos.data?.map(e => <article key={e.id}><b>{e.titulo}</b><small>{new Date(`${e.fecha}T12:00:00`).toLocaleDateString('es')}</small>{e.nota && <p>{e.nota}</p>}</article>)}</section>}
        <button className="feed-close" onClick={cerrar}>Listo</button>
      </section>
    </div>
  );
}

function Ejercicio({ id, series }: { id: string; series: Post['series'][number]['sets'] }) {
  const cargas = series.map(s => s.carga).filter((v): v is number => v != null);
  const max = cargas.length ? Math.max(...cargas) : 0;
  const min = cargas.length ? Math.min(...cargas) : 0;
  const descripcion = series.length ? `${series.length} series · ${max || 'peso corporal'} lb` : 'Sin series registradas';
  return (
    <div className="feed-row">
      <div className="feed-ex-info"><b>{id.replace(/-/g, ' ')}</b><small>{descripcion}</small>{series.some(s => s.pr) && <span className="feed-pr">Récord personal</span>}</div>
      <div className="feed-sets" aria-label={`${series.length} series`}>
        {series.map((s, i) => {
          const altura = s.carga == null || max === min ? 18 : 10 + ((s.carga - min) / (max - min)) * 18;
          return <i key={i} className={s.pr ? 'pr' : ''} style={{ height: `${altura}px` }} title={`${s.carga ?? 'Peso corporal'} lb × ${s.reps}`} />;
        })}
      </div>
    </div>
  );
}

function Comentarios({ entrenoId }: { entrenoId: string }) {
  const [texto, setTexto] = useState('');
  const lista = useComentarios(entrenoId);
  const comentar = useComentar(entrenoId);
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (!texto.trim()) return;
    try { await comentar.mutateAsync(texto.trim()); setTexto(''); } catch { /* el error de mutación se muestra abajo */ }
  }
  return (
    <div className="feed-comentarios">
      {lista.error && <Fallo error={lista.error} />}
      {lista.data?.length === 0 && <p>Sé el primero en comentar.</p>}
      {lista.data?.map(c => <div className="feed-comment" key={c.id}><b className="feed-comment-avatar">{c.usuario.slice(0, 1).toUpperCase()}</b><span><strong>{c.usuario}</strong> {c.texto}</span></div>)}
      <div className="feed-quick">{['¡Qué bestia!', '¿Qué peso usas?', 'Me la guardo'].map(q => <button key={q} onClick={() => setTexto(q)}>{q}</button>)}</div>
      <form onSubmit={e => void enviar(e)} className="feed-compose"><input value={texto} onChange={e => setTexto(e.target.value)} placeholder="Escribe un comentario" maxLength={500} /><button disabled={!texto.trim() || comentar.isPending}>Enviar</button></form>
      {comentar.error && <p className="feed-error">{String(comentar.error)}</p>}
    </div>
  );
}

function PublicarSheet({ posts, error, cerrar, alCambiar }: { posts: Post[]; error: unknown; cerrar: () => void; alCambiar: (publico: boolean) => void }) {
  const publicar = usePublicarEntreno();
  const [comentario, setComentario] = useState('');
  return (
    <div className="feed-scrim" onClick={cerrar}>
      <section className="feed-sheet" role="dialog" aria-modal="true" aria-labelledby="publicar-titulo" onClick={e => e.stopPropagation()}>
        <i className="feed-grab" />
        <h2 id="publicar-titulo">Comparte un entreno</h2><p>Hazlo público para que otros puedan verlo en Descubrir.</p>
        <textarea className="feed-share-note" value={comentario} onChange={e => setComentario(e.target.value)} maxLength={280} placeholder="Agrega un comentario para tu gente (opcional)" aria-label="Comentario al compartir" />
        {error != null && <Fallo error={error} />}
        {posts.length === 0 && error == null ? <p className="feed-no-mios">Aún no tienes entrenos terminados para compartir. Completa uno y vuelve aquí.</p> : <div className="feed-propios">
          {posts.map(p => <div className="feed-propio" key={p.id}><span><b>{p.titulo}</b><small>{p.minutos ?? '—'} min · {p.ejercicios?.length ?? 0} ejercicios</small></span><button className={p.publico ? 'publicado' : ''} disabled={publicar.isPending} onClick={() => publicar.mutate({ entreno: p.id, publico: !p.publico, nota: comentario.trim() || p.nota }, { onSuccess: () => { cerrar(); alCambiar(!p.publico); } })}>{p.publico ? 'Retirar' : 'Publicar'}</button></div>)}
        </div>}
        {publicar.error && <p className="feed-error">{String(publicar.error)}</p>}
        <button className="feed-close" onClick={cerrar}>Listo</button>
      </section>
    </div>
  );
}

function hace(fecha: string) {
  const horas = Math.max(0, Math.floor((Date.now() - Date.parse(fecha)) / 3_600_000));
  if (horas < 1) return 'ahora';
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

async function compartir(post: Post, avisar: (mensaje: string) => void) {
  const url = `${location.origin}/feed?entreno=${encodeURIComponent(post.id)}`;
  const data = { title: `Entreno: ${post.titulo}`, text: `${post.nombre || post.usuario} completó ${post.titulo} en Kinetix`, url };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(url); avisar('Enlace directo al hilo copiado'); }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return;
    avisar('No se pudo compartir. Intenta copiar el enlace.');
  }
}
