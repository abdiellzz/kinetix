import { useState } from 'react';
import { sb } from '../../shared/api/supabase';
import './login.css';

export default function Login() {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
      if (error) setError(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message);
    } catch {
      setError('No se pudo conectar con Supabase. Revisa la URL del proyecto y que el servicio esté disponible.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <form onSubmit={entrar}>
        <h1 className="marca">Kinetix<span>AI</span></h1>
        <label className="campo">Correo<input type="email" autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)} required /></label>
        <label className="campo">Contraseña<input type="password" autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} required /></label>
        {error && <p className="error">{error}</p>}
        <button className="boton primario" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
