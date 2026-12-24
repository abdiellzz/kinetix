# Kinetix

App de entrenamiento para el celular (PWA): registrar entrenos al estilo Hevy, doble progresión automática de cargas, peso y medidas, el plan completo (rutina, nutrición, metas) y un coach con Claude que lee los datos y propone cambios que el usuario confirma.

## Estructura

```
app/                      Frontend: Vite + React + TypeScript, TanStack Query, React Router
  src/app/                Arranque, rutas y barra inferior
  src/features/           Una carpeta por pestaña: entreno (Hoy), progreso, coach, cuerpo, plan, auth
  src/datos/              Lecturas y escrituras compartidas (plan, historial, documentos, memoria)
  src/dominio/            Lógica pura: doble progresión (con pruebas en vitest)
  src/shared/             Cliente de Supabase con tipos generados, UI común, formato
supabase/
  migrations/             Esquema completo, en orden (RLS por usuario en todas las tablas)
  functions/coach/        Edge Function del coach (Claude, herramientas de lectura y de propuesta)
  consultas/estado.sql    Foto del estado completo en JSON
  seed_ejemplo.sql        Datos ficticios para desarrollar
```

## Levantarlo con tu propio Supabase

1. Crea un proyecto en supabase.com. En **Authentication → Users** crea tu usuario (correo y contraseña).
2. En el **SQL Editor**, corre en orden los archivos de `supabase/migrations/` y después `supabase/seed_ejemplo.sql`.
3. En `app/`, crea `.env.local`:
   ```
   VITE_SUPABASE_URL=https://<tu-ref>.supabase.co
   VITE_SUPABASE_KEY=<tu publishable key>
   ```
4. `cd app && npm install && npm run dev`. Abre la URL que imprime y entra con tu usuario.

El coach es opcional: publica la función con `npx supabase functions deploy coach --remote=<tu-ref> --use-api` y guarda tu clave de Anthropic como secreto `ANTHROPIC_API_KEY` en el proyecto. La función usa además `SUPABASE_SERVICE_ROLE_KEY`, que Supabase inyecta por defecto. Sin esas claves, la pestaña Coach se muestra apagada.

El acceso al presupuesto compartido es explícito. Después de aplicar las migraciones, habilita solo las cuentas que deban usarlo desde el SQL Editor (nunca desde el cliente):

```sql
insert into public.coach_habilitaciones (user_id)
select id from auth.users where email = '<correo autorizado>'
on conflict (user_id) do update set habilitado = true, updated_at = now();
```

Los límites por usuario viven en `coach_habilitaciones`. Los límites globales y el interruptor de gasto viven en `coach_configuracion_global`; poner `habilitado = false` detiene nuevas llamadas antes de contactar a Anthropic.

## Antes de un commit

Dentro de `app/`: `npx tsc -b`, `npm test` y `npm run build`.

Migraciones nuevas: archivo `supabase/migrations/NNNN_descripcion.sql`. Cada tabla nueva lleva RLS (`user_id = auth.uid()`), `revoke all ... from anon` y `grant ... to authenticated` (el proyecto no da permisos automáticos). Después, regenerar `app/src/shared/api/database.types.ts` con `npx supabase gen types typescript --project-id <ref>`.

Nada de datos reales en el repo: ni `.env.local`, ni claves, ni datos de usuarios. Para probar, el seed ficticio.
