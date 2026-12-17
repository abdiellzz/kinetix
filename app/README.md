# Kinetix AI · app

PWA de entrenamiento personal (React + TypeScript + Vite) que habla con Supabase
(plan, historial, cuerpo, memoria) y con la función `coach` (SSE + Claude).

## Requisitos

- Node 20 o superior
- Un proyecto Supabase con las migraciones de `../supabase/migrations` aplicadas

## Puesta en marcha

```bash
npm ci
cp .env.example .env.local   # y completa VITE_SUPABASE_URL / VITE_SUPABASE_KEY
npm run dev
```

| Comando           | Qué hace                                   |
| ----------------- | ------------------------------------------ |
| `npm run dev`     | Servidor de desarrollo con HMR             |
| `npm run build`   | Typecheck (`tsc -b`) + build de producción |
| `npm run lint`    | oxlint                                     |
| `npm test`        | Vitest (unitario, funciones puras)         |
| `npm run preview` | Sirve `dist/` en local                     |

## Estructura

```
src/
  app/        App, Layout, rutas (cada pantalla es un chunk con React.lazy)
  dominio/    Doble progresión: funciones puras y sus tests
  datos/      Queries de TanStack Query: plan, historial, documentos, memoria
  features/   Pantallas: entreno, progreso, coach, cuerpo, plan, auth
  shared/     api/supabase, lib/formato, ui (Tarjeta, Grafica, Paso…)
```

La lógica de negocio vive en `dominio/` sin dependencias: ahí están los tests
(`progresion.test.ts`). Las pantallas solo pintan y llaman queries.

## Entorno (.env.local)

| Variable              | Descripción                              |
| --------------------- | ---------------------------------------- |
| `VITE_SUPABASE_URL`   | URL del proyecto Supabase                |
| `VITE_SUPABASE_KEY`   | anon key (pública; el control de acceso es por RLS) |

La Edge Function del coach además necesita `ANTHROPIC_API_KEY` y, opcionalmente,
`ORIGENES_PERMITIDOS` (lista separada por comas de orígenes permitidos en CORS).

## Despliegue

- **Vercel**: raíz del proyecto = `app/`, build `npm run build`, output `dist` (ya hay `vercel.json`).
- **Service worker**: `public/sw.js` cachea los assets con hash y la última página;
  no cachea llamadas a Supabase ni al coach.
