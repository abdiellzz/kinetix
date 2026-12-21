import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from '../../shared/api/supabase';

// undefined = todavía leyendo la sesión guardada; null = sin sesión.
// Cualquier fallo (storage bloqueado en un iframe, red caída…) cae a null:
// nunca nos quedamos en undefined: eso dejaba la app en pantalla blanca.
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const fijar = (s: Session | null | undefined) => {
      if (!vivo || s === undefined) return;
      if (timeout) clearTimeout(timeout);
      setSesion(s);
    };

    // No dejes la pantalla en "Cargando" si el almacenamiento o la red quedan pendientes.
    timeout = setTimeout(() => fijar(null), 8_000);
    try {
      sb.auth.getSession()
        .then(({ data }) => fijar(data.session))
        .catch(() => fijar(null));
      const { data } = sb.auth.onAuthStateChange((_e, s) => fijar(s));
      return () => {
        vivo = false;
        if (timeout) clearTimeout(timeout);
        data.subscription.unsubscribe();
      };
    } catch {
      fijar(null);
      return () => {
        vivo = false;
        if (timeout) clearTimeout(timeout);
      };
    }
  }, []);
  return sesion;
}
