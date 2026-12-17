import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';

const raiz = createRoot(document.getElementById('root')!);
const aviso = (titulo: string, detalle: string) =>
  raiz.render(
    <main style={{ padding: 24, maxWidth: 520, margin: '15vh auto', fontFamily: 'IBM Plex Sans, system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 22 }}>{titulo}</h1>
      <p style={{ opacity: 0.75 }}>{detalle}</p>
    </main>,
  );

// Sin las variables de Supabase la app no puede arrancar: mejor decirlo que dejar la pantalla en blanco.
const faltan = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_KEY'].filter(k => !import.meta.env[k]);
if (faltan.length) {
  aviso('Falta configuración', `Este despliegue no tiene ${faltan.join(' ni ')}. Agrégalas en Vercel (Settings → Environment Variables) y vuelve a desplegar.`);
} else {
  import('./app/App')
    .then(({ default: App }) => raiz.render(<StrictMode><App /></StrictMode>))
    .catch(err => aviso('No se pudo abrir la app', String(err)));
}

// instalable como app: el service worker solo en producción (en dev estorba con la recarga en caliente)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recargando) return;
      recargando = true;
      location.reload();
    });
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then(registro => registro.update())
      .catch(error => console.warn('No se pudo actualizar la app offline:', error));
  });
}
