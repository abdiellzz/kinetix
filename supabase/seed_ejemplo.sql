-- Datos ficticios para desarrollar. Se asignan al primer usuario de Authentication.
-- Correr después de las migraciones, en el SQL Editor de tu propio proyecto.
do $$
declare u uuid := (select id from auth.users order by created_at limit 1); e uuid;
begin
  if u is null then raise exception 'Crea primero un usuario en Authentication'; end if;

  insert into ajustes (user_id, inicio, tolerancia_bajo_piso) values (u, current_date - 21, 2);

  insert into ejercicios (user_id, id, nombre, series, reps_min, reps_max, carga, paso, nota, activo) values
    (u, 'press-banca',   'Press de banca',            3, 6, 10,  95, 5,  null, true),
    (u, 'remo-polea',    'Remo en polea',             3, 8, 12,  80, 5,  null, true),
    (u, 'press-hombro',  'Press de hombro mancuerna', 3, 8, 12,  25, 5,  null, true),
    (u, 'dominadas',     'Dominadas',                 3, 5, 8,   null, 5, 'Peso corporal; agregar lastre al pasar de 3 × 8.', true),
    (u, 'curl-barra',    'Curl con barra',            3, 8, 12,  40, 5,  null, true),
    (u, 'prensa',        'Prensa',                    3, 10, 15, 180, 10, null, true),
    (u, 'curl-femoral',  'Curl femoral',              3, 10, 15, 50, 5,  null, true),
    (u, 'extension',     'Extensión de cuádriceps',   3, 10, 15, 70, 5,  null, true),
    (u, 'talon',         'Elevación de talón',        4, 10, 15, 90, 10, null, true);

  insert into sesiones_plan (user_id, id, nombre, dia, orden) values
    (u, 'torso',  'Torso',  1, 0),
    (u, 'pierna', 'Pierna', 2, 1);

  insert into sesion_ejercicios (user_id, sesion_id, ejercicio_id, orden, series) values
    (u, 'torso', 'press-banca', 0, 4), (u, 'torso', 'remo-polea', 1, null), (u, 'torso', 'press-hombro', 2, null),
    (u, 'torso', 'dominadas', 3, null), (u, 'torso', 'curl-barra', 4, null),
    (u, 'pierna', 'prensa', 0, null), (u, 'pierna', 'curl-femoral', 1, null), (u, 'pierna', 'extension', 2, null), (u, 'pierna', 'talon', 3, null);

  insert into entrenos (user_id, fecha, sesion_id, titulo, terminado_at, notas)
    values (u, current_date - 7, 'torso', 'Torso', now() - interval '7 days', '{"press-banca": "Última serie con pausa en el pecho."}') returning id into e;
  insert into series (user_id, entreno_id, ejercicio_id, orden, carga, reps) values
    (u, e, 'press-banca', 0, 95, 10), (u, e, 'press-banca', 1, 95, 10), (u, e, 'press-banca', 2, 95, 9), (u, e, 'press-banca', 3, 95, 8),
    (u, e, 'remo-polea', 4, 80, 12), (u, e, 'remo-polea', 5, 80, 12), (u, e, 'remo-polea', 6, 80, 12),
    (u, e, 'dominadas', 7, null, 6), (u, e, 'dominadas', 8, null, 5), (u, e, 'dominadas', 9, null, 5);

  insert into entrenos (user_id, fecha, sesion_id, titulo, terminado_at)
    values (u, current_date - 6, 'pierna', 'Pierna', now() - interval '6 days') returning id into e;
  insert into series (user_id, entreno_id, ejercicio_id, orden, carga, reps) values
    (u, e, 'prensa', 0, 180, 15), (u, e, 'prensa', 1, 180, 15), (u, e, 'prensa', 2, 180, 14),
    (u, e, 'curl-femoral', 3, 50, 9), (u, e, 'curl-femoral', 4, 50, 8), (u, e, 'curl-femoral', 5, 50, 7);

  insert into peso (user_id, fecha, lb) values
    (u, current_date - 14, 150.2), (u, current_date - 12, 150.8), (u, current_date - 7, 151.0),
    (u, current_date - 5, 151.6), (u, current_date - 2, 151.4);

  insert into mediciones (user_id, fecha, brazo_izq, brazo_der, hombros, pecho, cintura, muslo, pantorrilla)
    values (u, current_date - 14, 31.5, 32.0, 112, 96, 78, 53, 36);

  insert into documentos (user_id, clave, contenido) values
  (u, 'perfil', '{
    "nombre": "Atleta de prueba", "edad": 25, "estatura_cm": 172, "grasa_estimada_pct": 15,
    "estructura": {"muneca_cm": 16.5, "tobillo_cm": 22},
    "restricciones": ["Ejemplo: evitar peso muerto convencional por la espalda baja"],
    "limites": {"nota": "Valores de ejemplo.", "ffmi_hoy": 19.8, "ffmi_techo_realista": [22, 23], "ffmi_limite_natural": 25,
                "peso_techo_realista_lb": [165, 175], "casey_butt_cm": {"brazo": 38, "pecho": 108, "muslo": 58}}
  }'),
  (u, 'nutricion', '{
    "objetivos": {"kcal": 2800, "proteina_g": [130, 150], "grasa_g": [70, 90], "carbos_g": [330, 380], "vegetales_g": 300, "agua_l": 3,
                  "piso_dia_descontrolado_kcal": 2400, "por_que": "Superávit moderado para ganar ~0.5 lb por semana."},
    "plan_diario": {"total": {"kcal": 2800, "p": 140, "c": 350, "g": 80}, "tomas": [
      {"id": "desayuno", "nombre": "Desayuno", "hora": "7:00", "subtotal": {"kcal": 700, "p": 35, "c": 90, "g": 20},
       "items": [{"alimento": "Avena", "cantidad": 80, "unidad": "g"}, {"alimento": "Huevos", "cantidad": 3, "unidad": "u"}]},
      {"id": "almuerzo", "nombre": "Almuerzo", "hora": "12:30", "subtotal": {"kcal": 1000, "p": 50, "c": 130, "g": 25},
       "items": [{"alimento": "Arroz cocido", "cantidad": 300, "unidad": "g"}, {"alimento": "Pechuga de pollo", "cantidad": 180, "unidad": "g"}]},
      {"id": "cena", "nombre": "Cena", "hora": "19:30", "subtotal": {"kcal": 1100, "p": 55, "c": 130, "g": 35},
       "items": [{"alimento": "Papa", "cantidad": 400, "unidad": "g"}, {"alimento": "Carne molida", "cantidad": 180, "unidad": "g"}]}]},
    "desayunos": [{"id": 1, "nombre": "Avena con huevos", "descripcion": "Avena con leche y tres huevos revueltos.", "kcal": 700, "p": 35, "c": 90, "g": 20}],
    "snacks": [{"nombre": "Maní", "cantidad": "40 g", "kcal": 230, "sin_nevera": true, "nota": "Fácil de llevar."}],
    "intercambios": [{"base": "100 g de arroz cocido", "aprox": "130 kcal", "equivalentes": ["130 g de papa", "1 tortilla grande"]}],
    "suplementos": [{"nombre": "Creatina", "veredicto": "Sí", "dosis": "5 g al día"}]
  }'),
  (u, 'alimentos', '{"alimentos": [
    {"id": "avena", "nombre": "Avena", "unidad": "100 g", "compra": "Supermercado", "precio_usd": 0.4, "kcal": 380, "p": 13, "c": 66, "g": 7},
    {"id": "pollo", "nombre": "Pechuga de pollo", "unidad": "100 g", "compra": "Carnicería", "precio_usd": 0.9, "kcal": 165, "p": 31, "c": 0, "g": 4}]}'),
  (u, 'bloque', '{
    "modelo": "Doble progresión", "inicio": "2026-01-05",
    "hitos": [{"fecha": "2026-02-01", "que": "Medición"}, {"fecha": "2026-03-01", "que": "Revisión de calorías"}],
    "fases": [{"n": 1, "nombre": "Base", "desde": "2026-01-05", "hasta": "2026-03-01", "metas": ["Press de banca 115 × 8", "Dominadas 3 × 8"]},
              {"n": 2, "nombre": "Volumen", "desde": "2026-03-01", "hasta": "2026-06-01", "metas": ["Llegar a 158 lb"]}],
    "pendientes": [{"que": "Probar remo con mancuerna en vez de polea", "estado": "pendiente"}]
  }'),
  (u, 'medidas', '{"protocolo": {"cuando": "En ayunas, el mismo día cada 4 semanas", "como": "Cinta flexible, sin apretar"},
                   "objetivos": [{"fecha": "2026-06-01", "peso_lb": [156, 160], "nota": "Ejemplo"}]}'),
  (u, 'peso', '{"protocolo": "Pesarse en ayunas tres veces por semana y mirar el promedio semanal.",
                "regla_ajuste": {"cada": "2 semanas", "casos": [
                  {"si": "Sube menos de 0.25 lb por semana", "accion": "+150 kcal", "como": "Agregar un snack"},
                  {"si": "Sube más de 0.75 lb por semana", "accion": "−150 kcal", "como": "Quitar parte de la cena"}]}}');

  insert into memoria (user_id, texto, origen) values (u, 'Ejemplo: prefiere entrenar en la tarde.', 'manual');
end $$;
