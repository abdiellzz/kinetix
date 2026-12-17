# Kinetix

Repo compartido para desarrollar la app. Lee el `README.md` para la estructura y cómo levantarla.

- Aquí no van datos reales de nadie: ni en código, ni en seeds, ni en commits. Para probar, `supabase/seed_ejemplo.sql`.
- La lógica de progresión vive en `app/src/dominio/progresion.ts` y tiene pruebas; cualquier cambio de regla va con su prueba.
- Migraciones nuevas en `supabase/migrations/NNNN_*.sql` con RLS, revoke a `anon` y grant a `authenticated`; después regenerar `app/src/shared/api/database.types.ts`.
- El coach (`supabase/functions/coach`) solo lee y propone; los cambios los aplica la app cuando el usuario confirma. No darle herramientas que escriban directo.
- Claves solo como secretos del proyecto de Supabase o variables de Vercel; nunca en el repo.
- Verificar con `npx tsc -b`, `npm test` y `npm run build` dentro de `app/` antes de cada commit.
