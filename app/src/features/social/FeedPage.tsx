import { useState } from 'react';
import { fmtFechaCorta } from '../../shared/lib/formato';
import { Cargando, Fallo, Pantalla, Tarjeta } from '../../shared/ui/ui';
import { useComentar, useComentarios, useFeed, useMegusta, usePerfil, useSeguir, type Modo, type Post } from './api';
import './social.css';

// Feed social estilo Hevy: lo que entrenó la gente que sigo (Siguiendo)
// o los entrenos públicos de desconocidos (Descubrir), con like y comentarios.
export default function FeedPage() {
  const [modo, setModo] = useState<Modo>('siguiendo');
  const feed = useFeed(modo);
  usePerfil(); // crea el perfil propio en la primera visita

  return (
    <Pantalla titulo="Feed">
      <nav className="chips" aria-label="Vista del feed">
        <button className={modo === 'siguiendo' ? 'chip sel' : 'chip'} onClick={() => setModo('siguiendo')}>Siguiendo</button>
        <button className={modo === 'descubrir' ? 'chip sel' : 'chip'} onClick={() => setModo('descubrir')}>Descubrir</button>
      </nav>
      {feed.error && <Fallo error={feed.error} reintentar={() => void feed.refetch()} />}
      {feed.isPending && <Cargando />}
      {feed.data && feed.data.length === 0 && (
        <p className="vacio">
          {modo === 'siguiendo'
            ? 'Aún no sigues a nadie. Pasa a Descubrir para encontrar atletas.'
            : 'No hay entrenos públicos ahora mismo.'}
        </p>
      )}
      {feed.data?.map(p => <TarjetaFeed key={p.id} post={p} />)}
    </Pantalla>
  );
}

function TarjetaFeed({ post }: { post: Post }) {
  const [abierto, setAbierto] = useState(false);
  const megusta = useMegusta();
  const seguir = useSeguir();
  const fallo = megusta.error ?? seguir.error;

  return (
    <Tarjeta className="post">
      <header className="post-cab">
        <span className="post-avatar" aria-hidden="true">{(post.nombre || post.usuario).slice(0, 1).toUpperCase()}</span>
        <div className="post-quien">
          <b>{post.nombre || post.usuario}</b>
          <span>@{post.usuario} · {fmtFechaCorta(post.fecha)}</span>
        </div>
        {!post.esMio && (
          <button
            className={`boton post-seguir ${post.seguido ? '' : 'primario'}`}
            disabled={seguir.isPending}
            onClick={() => seguir.mutate({ seguido: post.user_id, seguir: !post.seguido })}
          >
            {post.seguido ? 'Siguiendo' : 'Seguir'}
          </button>
        )}
      </header>

      <div className="post-cuerpo">
        <h2>{post.titulo}</h2>
        <p className="post-meta">
          {post.minutos != null ? `${post.minutos} min · ` : ''}
          {post.ejercicios && post.ejercicios.length > 0 ? `${post.ejercicios.length} ejercicios` : 'entreno'}
        </p>
        {post.ejercicios && post.ejercicios.length > 0 && (
          <ul className="post-ejs">
            {post.ejercicios.slice(0, 4).map(e => <li key={e}>{e.replace(/-/g, ' ')}</li>)}
            {post.ejercicios.length > 4 && <li className="post-ejs-mas">+{post.ejercicios.length - 4}</li>}
          </ul>
        )}
      </div>

      <footer className="post-pie">
        <button
          className={`post-accion ${post.liked ? 'liked' : ''}`}
          aria-pressed={post.liked}
          disabled={megusta.isPending}
          onClick={() => megusta.mutate({ entreno: post.id, dar: !post.liked })}
        >
          ♥ {post.likes}
        </button>
        <button className="post-accion" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          💬 {post.comentarios}
        </button>
      </footer>
      {fallo && <p className="error post-error">{(fallo as Error).message}</p>}

      {abierto && <Comentarios entrenoId={post.id} />}
    </Tarjeta>
  );
}

function Comentarios({ entrenoId }: { entrenoId: string }) {
  const [texto, setTexto] = useState('');
  const lista = useComentarios(entrenoId);
  const comentar = useComentar(entrenoId);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    await comentar.mutateAsync(texto.trim());
    setTexto('');
  }

  return (
    <div className="post-comentarios">
      {lista.error && <Fallo error={lista.error} />}
      {lista.data?.length === 0 && <p className="post-com-vacio">Sé el primero en comentar.</p>}
      <ul className="post-com-lista">
        {lista.data?.map(c => (
          <li key={c.id}><b>@{c.usuario}</b> {c.texto}</li>
        ))}
      </ul>
      <form className="post-com-form" onSubmit={e => void enviar(e)}>
        <input
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Comenta…"
          maxLength={500}
          aria-label="Nuevo comentario"
        />
        <button className="boton primario" disabled={comentar.isPending || !texto.trim()}>Enviar</button>
      </form>
      {comentar.error && <p className="error">{(comentar.error as Error).message}</p>}
    </div>
  );
}
