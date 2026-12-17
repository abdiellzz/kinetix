# Qué se le puede añadir (Hevy + Fitia) — investigación

Comparativa de las dos apps que mencionó tu amigo contra lo que ya tiene Kinetix
(archivo `kinetix-app-main.zip`), con lo que falta y prioridad sugerida.

## Lo que Kinetix YA tiene (no repetir)

| Área | Kinetix ya lo hace |
| --- | --- |
| Entrenamiento | Rutinas, series con carga/reps, rest timer, notas por ejercicio, historial, reemplazo/quitar ejercicios |
| Progresión | **Doble progresión automática** (más avanzado que Hevy: sube/baja solo según tolerancia) |
| Coach IA | Edge Function con Claude, herramientas de lectura, propuestas que el usuario aprueba. **Ya existe** — necesita Supabase real + `ANTHROPIC_API_KEY` para correr (en local no arranca por eso) |
| Cuerpo | Peso, mediciones, gráficas, regla de ajuste |
| Plan | Entrenamiento, nutrición (plan estático), metas, perfil, memoria del coach |
| Multiusuario | Todo con `user_id` + RLS, listo para añadir gente sin rehacer el esquema |

## Faltan — de Hevy

1. **Feed social** (Home + Discover): entrenos de quienes sigues, likes, comentarios, perfiles públicos/privados, follow. Requiere tablas nuevas: `perfiles`, `seguimientos`, `likes`, `comentarios` + exponer `entrenos` con visibilidad. Es la pieza grande que pidió tu amigo.
2. **Biblioteca de ejercicios** con demo/gráfico y "How to" (Hevy: 400+ con animación). Kinetix solo tiene el catálogo propio del plan.
3. **Calendario de entrenos** (días entrenados en un mes).
4. **Estadísticas avanzadas**: series por grupo muscular, distribución de volumen por parte del cuerpo, tiempo total entrenando, informe mensual, "año en revisión".
5. **Fotos de progreso** (antes/después con fecha).
6. **PRs en vivo durante el entreno** (avisar al marcar la serie que es récord) — parcial con `evaluar`, falta el aviso al instante.
7. **Herramientas de entreno**: RPE por serie, series de calentamiento, supersets, calculadora de placas, calculadora de calentamiento.
8. **Leaderboards** y comparar stats con amigos (amigos, gimnasio).
9. **Widgets + notificaciones** (PWA ya instalable: falta iconos de widgets y push de PRs/recordatorios).
10. **Carpetas de rutinas** y compartir/guardar rutinas de otros.
11. **Strava / reloj** (Wear OS, watchOS) — futuro, opcional.

## Faltan — de Fitia

1. **Diario de comidas real** (lo más grande de Fitia): registrar lo que comiste contra las metas del día. Kinetix tiene el *plan* de nutrición pero no el *seguimiento diario*. Requiere: tabla `comidas`, base de alimentos, pantallas de registro y el anillo de macros (el prototipo ya muestra cómo se ve).
2. **Escáner de código de barras** (API tipo Open Food Facts — gratis).
3. **Registro con foto o voz usando IA** — ya hay coach con Claude; se le puede agregar la herramienta `registrar_comida` que estime macros desde texto/foto.
4. **Racha (streak) + recordatorios** (comida, agua, peso).
5. **Agua**: meta diaria + tap para registrar.
6. **Ayuno intermitente**: temporizador de ventana de comida.
7. **Ajuste dinámico de calorías** según la tendencia de peso (la regla de ajuste existe como documento; falta aplicarla automática al plan de comidas).
8. **Nutrition Score / calidad de alimentos** (ultra-procesados, fibra, sodio…).
9. **Plan de comidas automático + recetas + lista de compras** (Kinetix genera menú estático con el coach; falta convertirlo en plan semanal editable y lista de compra).
10. **Tiempo estimado a la meta de peso** (proyección con la tendencia actual).
11. **Sync Apple Health / Google Fit** (pasos y peso).
12. **Fitia Social**: equipos, retos, chat de grupo (depende de que exista el feed/social primero).

## Prioridad sugerida

| # | Qué | Por qué |
| --- | --- | --- |
| 1 | **Diario de comidas + anillo de macros** (estilo Fitia) | Cierra el ecosistema entreno+comida que quería tu amigo; sin esto "nutrición" es solo un plan muerto |
| 2 | **Feed social básico** (perfil público, seguir, feed de entrenos, like/comentario) | Lo que pidió tu amigo explícitamente; el esquema ya está preparado para multiusuario |
| 3 | Calendario + series por grupo + fotos de progreso | Estadísticas "de Hevy" baratas de implementar con datos que ya se guardan |
| 4 | PRs en vivo + racha + recordatorios (widgets/PWA) | Engagement diario, bajo esfuerzo |
| 5 | Biblioteca de ejercicios con demos | Hevy lo usa como diferenciador; se puede sembrar con ejercicios libres |
| 6 | Escáner de barras + registro rápido (foto/voz con el coach) | Potencia el diario de comidas |
| 7 | Leaderboards, Strava, reloj | Solo cuando haya suficientes usuarios |

## Nota sobre el coach

El coach **no falta**: está en `supabase/functions/coach/` y la pestaña Coach en la app.
En este entorno local no corre porque no hay Supabase real detrás (el modo local
redirige al prototipo). Con las variables de `.env.example` reales + secreto
`ANTHROPIC_API_KEY` aparece tal cual.
