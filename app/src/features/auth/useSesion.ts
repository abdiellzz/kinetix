import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { sb } from '../../shared/api/supabase';

// undefined = todavía leyendo la sesión guardada; null = sin sesión.
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return sesion;
}
