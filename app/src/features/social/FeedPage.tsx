import { useEffect, useRef, useState } from 'react';
import { Cargando, Fallo, Pantalla } from '../../shared/ui/ui';
import { useComentar, useComentarios, useFeed, useMegusta, usePerfil, usePublicarEntreno, useSeguir, type Modo, type Post } from './api';
import './social.css';

export default function FeedPage() {
  const [modo, setModo] = useState<Modo>('descubrir');
  const [publicar, setPublicar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [hiloInicial, setHiloInicial] = useState(() => new URLSearchParams(location.search).get('entreno'));
  const siguiendo = useFeed('siguiendo');
  const descubrir = useFeed('descubrir', modo === 'descubrir' || !!hiloInicial);
  const existeEnSiguiendo = siguiendo.data?.some(p => p.id === hiloInicial) ?? false;
  const existeEnDescubrir = descubrir.data?.some(p => p.id === hiloInicial) ?? false;
  const modoVisible = hiloInicial && existeEnDescubrir && !existeEnSiguiendo ? 'descubrir' : modo;
  const feed = modoVisible === 'siguiendo' ? siguiendo : descubrir;
  const propios = siguiendo;
  usePerfil();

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
    <Pantalla titulo="FEED" accion={<button className="feed-invite" onClick={() => void invitar()}>Invitar</button>}>
      <div className="feed-page">
        <div className="feed-tabs" role="tablist" aria-label="Entrenos del feed">
          {(['descubrir', 'siguiendo'] as const).map(v => (
            <button key={v} role="tab" aria-selected={modoVisible === v} className={modoVisible === v ? 'activa' : ''} onClick={() => { setModo(v); setHiloInicial(null); history.replaceState(null, '', '/feed'); }}>
              {v === 'siguiendo' ? 'Siguiendo' : 'Descubrir'}
            </button>
          ))}
          <i className={modoVisible === 'descubrir' ? 'izquierda' : 'derecha'} />
        </div>

        <button className="feed-comparte" onClick={() => setPublicar(true)}>
          <span className="feed-plus">+</span><span><b>Comparte un entreno</b><small>Tu gente lo verá en su feed</small></span>
        </button>

        {aviso && <p className="feed-toast" role="status">{aviso}</p>}
        {feed.error && <Fallo error={feed.error} reintentar={() => void feed.refetch()} />}
        {feed.isPending && <Cargando />}
        {feed.data?.length === 0 && (
          <p className="feed-vacio">{modoVisible === 'siguiendo' ? 'Aún no sigues a nadie. Pasa a Descubrir para encontrar atletas.' : 'No hay entrenos públicos ahora mismo.'}</p>
        )}
        <div className="feed-linea">
          {feed.data?.map(post => <Entrada key={post.id} post={post} hiloInicial={post.id === hiloInicial} avisar={mensaje => { setAviso(mensaje); window.setTimeout(() => setAviso(''), 1800); }} />)}
        </div>
      </div>

      {publicar && <PublicarSheet posts={propios.data?.filter(p => p.esMio) ?? []} error={propios.error} cerrar={() => setPublicar(false)} alCambiar={esPublico => {
        setModo('siguiendo'); setHiloInicial(null); history.replaceState(null, '', '/feed');
        setAviso(esPublico ? 'Entreno publicado en tu Feed.' : 'Entreno retirado de Descubrir.');
        window.setTimeout(() => setAviso(''), 2200);
      }} />}
    </Pantalla>
  );
}

function Entrada({ post, hiloInicial, avisar }: { post: Post; hiloInicial: boolean; avisar: (mensaje: string) => void }) {
  const [abierto, setAbierto] = useState(hiloInicial);
  const [compartiendo, setCompartiendo] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  useEffect(() => { if (abierto && hiloInicial) articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [abierto, hiloInicial]);
  const megusta = useMegusta();
  const seguir = useSeguir();
  const ejercicios = post.ejercicios ?? post.series.map(e => e.ejercicioId);
  const seriesPorEjercicio = new Map(post.series.map(e => [e.ejercicioId, e.sets]));
  return (
    <article className={`feed-entry ${abierto ? 'hilo-abierto' : ''}`} ref={articleRef}>
      <div className="feed-avatar" aria-hidden="true">
        <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /><circle className="feed-ring" cx="24" cy="24" r="21" style={{ strokeDasharray: `${Math.min(1, post.racha / 30) * 132} 132` }} /></svg>
        <b>{(post.nombre || post.usuario).slice(0, 1).toUpperCase()}</b>
      </div>
      <header className="feed-entry-top">
        <div className="feed-author"><b>{post.nombre || post.usuario}</b><span>@{post.usuario}</span></div>
        <time>{hace(post.iniciadoAt)}</time>
        {!post.esMio && <button className={`feed-follow ${post.seguido ? 'siguiendo' : ''}`} onClick={() => seguir.mutate({ seguido: post.user_id, seguir: !post.seguido })} disabled={seguir.isPending}>{post.seguido ? 'Siguiendo' : 'Seguir'}</button>}
      </header>
      <h2 className="feed-workout">{post.titulo}</h2>
      {post.nota && <p className="feed-caption">{post.nota}</p>}
      <div className="feed-meta"><span>{post.minutos ?? '—'} min</span><span>{ejercicios.length} ejercicios</span><span>Racha de {post.racha} días</span></div>
      <div className="feed-ejercicios">
        {ejercicios.map((id, i) => {
          return <Ejercicio key={`${id}-${i}`} id={id} series={seriesPorEjercicio.get(id) ?? []} />;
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
