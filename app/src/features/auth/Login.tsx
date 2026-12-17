import { useState } from 'react';
import { sb } from '../../shared/api/supabase';
import './login.css';

export default function Login() {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [registro, setRegistro] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    setAviso('');
    try {
      if (registro) {
        const { data, error } = await sb.auth.signUp({
          email: correo,
          password: clave,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) setError(error.message);
        else if (data.session) setAviso('Cuenta creada. Ya puedes entrar al Feed.');
        else setAviso('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.');
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
        if (error) setError(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message);
      }
    } catch {
      setError('No se pudo conectar con Supabase. Revisa la configuración del proyecto.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <form onSubmit={e => void entrar(e)}>
        <h1 className="marca">Kinetix<span>AI</span></h1>
        <h2 className="login-titulo">{registro ? 'Crear cuenta' : 'Iniciar sesión'}</h2>
        <label className="campo">Correo<input type="email" autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)} required /></label>
        <label className="campo">Contraseña<input type="password" autoComplete={registro ? 'new-password' : 'current-password'} minLength={6} value={clave} onChange={e => setClave(e.target.value)} required /></label>
        {error && <p className="login-mensaje error" role="alert">{error}</p>}
        {aviso && <p className="login-mensaje" role="status">{aviso}</p>}
        <button className="boton primario" disabled={enviando}>{enviando ? 'Un momento…' : registro ? 'Crear cuenta' : 'Entrar'}</button>
        <button className="login-toggle" type="button" onClick={() => { setRegistro(v => !v); setError(''); setAviso(''); }}>
          {registro ? 'Ya tengo una cuenta' : 'Crear una cuenta nueva'}
        </button>
      </form>
    </main>
  );
}
