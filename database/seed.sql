-- Datos de prueba para una base aislada. Ejecutar después de todas las
-- migraciones. No crea cuentas: los usuarios deben venir de Auth y las
-- asignaciones/matrículas deben hacerse por los flujos autorizados.
INSERT INTO public.instituciones (id,nombre,slug,plan,max_usuarios) VALUES
('10000000-0000-0000-0000-000000000001','Institución A','institucion-a','enterprise',150),
('20000000-0000-0000-0000-000000000002','Institución B','institucion-b','profesional',50)
ON CONFLICT (id) DO UPDATE SET nombre=EXCLUDED.nombre, slug=EXCLUDED.slug, plan=EXCLUDED.plan, max_usuarios=EXCLUDED.max_usuarios;

INSERT INTO public.suscripciones (institucion_id,plan,vigencia_hasta,estado) VALUES
('10000000-0000-0000-0000-000000000001','enterprise',NOW()+INTERVAL '1 year','activa'),
('20000000-0000-0000-0000-000000000002','profesional',NOW()+INTERVAL '1 year','activa')
ON CONFLICT (institucion_id) DO UPDATE SET plan=EXCLUDED.plan,vigencia_hasta=EXCLUDED.vigencia_hasta,estado=EXCLUDED.estado;

-- Periodos y catálogo académico base. Usuarios, asignaciones y matrículas
-- deben crearse después en Auth y mediante sp_asignar_docente/sp_matricular.
INSERT INTO public.periodos (id,institucion_id,nombre,inicio,fin,activo) VALUES
('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Ciclo 2026-I','2026-03-01','2026-07-31',TRUE),
('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','Ciclo 2026-I','2026-03-01','2026-07-31',TRUE)
ON CONFLICT (id) DO UPDATE SET nombre=EXCLUDED.nombre,inicio=EXCLUDED.inicio,fin=EXCLUDED.fin,activo=EXCLUDED.activo;

INSERT INTO public.cursos (id,institucion_id,docente_id,titulo,descripcion,estado,publicado,periodo_id) VALUES
('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',NULL,'Matemática aplicada','Resolución de problemas y razonamiento matemático.','borrador',FALSE,'30000000-0000-0000-0000-000000000001'),
('40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001',NULL,'Comunicación accesible','Lectura crítica, escritura y comunicación inclusiva.','borrador',FALSE,'30000000-0000-0000-0000-000000000001'),
('40000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001',NULL,'Ciencias digitales','Tecnología, datos y herramientas digitales.','borrador',FALSE,'30000000-0000-0000-0000-000000000001'),
('40000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000002',NULL,'Introducción a la ciencia','Método científico y experimentación.','borrador',FALSE,'30000000-0000-0000-0000-000000000002'),
('40000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000002',NULL,'Historia y ciudadanía','Historia local y participación democrática.','borrador',FALSE,'30000000-0000-0000-0000-000000000002')
ON CONFLICT (id) DO UPDATE SET titulo=EXCLUDED.titulo,descripcion=EXCLUDED.descripcion,periodo_id=EXCLUDED.periodo_id;

-- Contenido de demostración. Los cursos se mantienen en borrador hasta que
-- dirección asigne docentes, matricule estudiantes y los publique.
INSERT INTO public.modulos (id,curso_id,titulo,descripcion,orden) VALUES
('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Unidad 1: Números y proporciones','Estrategias para interpretar cantidades y resolver problemas cotidianos.',1),
('50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002','Unidad 1: Lectura crítica','Herramientas para comprender y comunicar ideas con claridad.',1),
('50000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000003','Unidad 1: Pensamiento digital','Conceptos iniciales de datos, algoritmos y seguridad digital.',1),
('50000000-0000-0000-0000-000000000004','40000000-0000-0000-0000-000000000004','Unidad 1: Exploramos la ciencia','Observación, preguntas e hipótesis para investigar el entorno.',1),
('50000000-0000-0000-0000-000000000005','40000000-0000-0000-0000-000000000005','Unidad 1: Memoria y ciudadanía','Fuentes, identidad local y participación responsable.',1)
ON CONFLICT (id) DO UPDATE SET
  curso_id=EXCLUDED.curso_id,titulo=EXCLUDED.titulo,descripcion=EXCLUDED.descripcion,orden=EXCLUDED.orden;

INSERT INTO public.lecciones (id,modulo_id,curso_id,titulo,orden,tipo,contenido_texto,publicada) VALUES
('60000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Porcentajes en situaciones reales',1,'texto','Un porcentaje representa una parte de cada cien. Para calcular el 25 % de 80, multiplicamos 80 por 0.25: el resultado es 20. Compara estrategias y explica cuál te resulta más clara.',TRUE),
('60000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002','Identificar la idea principal',1,'texto','Lee cada párrafo y pregúntate: ¿qué idea organiza la información?, ¿qué detalles la apoyan? Resume el texto en una oración usando tus propias palabras.',TRUE),
('60000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000003','Datos y decisiones',1,'texto','Una tabla organiza observaciones para encontrar patrones. Antes de decidir, revisa qué representa cada columna, qué unidades se usan y si hay datos faltantes.',TRUE),
('60000000-0000-0000-0000-000000000004','50000000-0000-0000-0000-000000000004','40000000-0000-0000-0000-000000000004','Observar y formular hipótesis',1,'texto','Una investigación comienza con una observación y una pregunta comprobable. Escribe una hipótesis que puedas contrastar mediante una prueba segura y registra lo que observas.',TRUE),
('60000000-0000-0000-0000-000000000005','50000000-0000-0000-0000-000000000005','40000000-0000-0000-0000-000000000005','Fuentes para conocer la historia',1,'texto','Las fotografías, testimonios y documentos aportan perspectivas distintas. Anota quién creó cada fuente, cuándo y con qué propósito antes de usarla como evidencia.',TRUE)
ON CONFLICT (id) DO UPDATE SET
  modulo_id=EXCLUDED.modulo_id,curso_id=EXCLUDED.curso_id,titulo=EXCLUDED.titulo,
  orden=EXCLUDED.orden,tipo=EXCLUDED.tipo,contenido_texto=EXCLUDED.contenido_texto,publicada=EXCLUDED.publicada;

INSERT INTO public.actividades (id,curso_id,titulo,instrucciones,fecha_limite,publicado,tipo,peso_pct) VALUES
('70000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Práctica: porcentajes','Resuelve tres ejemplos de porcentajes y explica uno de tus procedimientos. Puedes responder en texto.',NOW()+INTERVAL '3 days',TRUE,'tarea',50),
('70000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000002','Resumen de una noticia','Escribe la idea principal y dos detalles que la apoyen. Usa una noticia breve de tu elección.',NOW()+INTERVAL '5 days',TRUE,'tarea',50),
('70000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000003','Lectura de una tabla','Describe un patrón que encuentres en una tabla de datos y señala qué información usaste.',NOW()+INTERVAL '7 days',TRUE,'tarea',50),
('70000000-0000-0000-0000-000000000004','40000000-0000-0000-0000-000000000004','Pregunta de investigación','Propón una pregunta comprobable y una hipótesis. No realices experimentos que impliquen riesgos.',NOW()+INTERVAL '9 days',TRUE,'tarea',50),
('70000000-0000-0000-0000-000000000005','40000000-0000-0000-0000-000000000005','Análisis de una fuente','Describe una fuente histórica y explica qué información aporta y qué preguntas deja abiertas.',NOW()+INTERVAL '11 days',TRUE,'tarea',50)
ON CONFLICT (id) DO UPDATE SET
  curso_id=EXCLUDED.curso_id,titulo=EXCLUDED.titulo,instrucciones=EXCLUDED.instrucciones,
  fecha_limite=EXCLUDED.fecha_limite,publicado=EXCLUDED.publicado,tipo=EXCLUDED.tipo,peso_pct=EXCLUDED.peso_pct;

INSERT INTO public.cuestionarios (id,curso_id,titulo,tiempo_limite_minutos,nota_minima_pct) VALUES
('80000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Repaso de porcentajes',10,50)
ON CONFLICT (id) DO UPDATE SET
  curso_id=EXCLUDED.curso_id,titulo=EXCLUDED.titulo,
  tiempo_limite_minutos=EXCLUDED.tiempo_limite_minutos,nota_minima_pct=EXCLUDED.nota_minima_pct;

INSERT INTO public.preguntas (id,cuestionario_id,enunciado,tipo,orden) VALUES
('90000000-0000-0000-0000-000000000001','80000000-0000-0000-0000-000000000001','¿Cuánto es el 25 % de 80?','opcion_unica',1)
ON CONFLICT (id) DO UPDATE SET
  cuestionario_id=EXCLUDED.cuestionario_id,enunciado=EXCLUDED.enunciado,tipo=EXCLUDED.tipo,orden=EXCLUDED.orden;

INSERT INTO public.opciones (id,pregunta_id,letra,texto,es_correcta) VALUES
('a0000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000001','A','10',FALSE),
('a0000000-0000-0000-0000-000000000002','90000000-0000-0000-0000-000000000001','B','20',TRUE),
('a0000000-0000-0000-0000-000000000003','90000000-0000-0000-0000-000000000001','C','25',FALSE),
('a0000000-0000-0000-0000-000000000004','90000000-0000-0000-0000-000000000001','D','40',FALSE)
ON CONFLICT (id) DO UPDATE SET
  pregunta_id=EXCLUDED.pregunta_id,letra=EXCLUDED.letra,
  texto=EXCLUDED.texto,es_correcta=EXCLUDED.es_correcta;

INSERT INTO public.eventos (id,institucion_id,titulo,fecha_limite) VALUES
('b0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Encuentro de aprendizaje',NOW()+INTERVAL '14 days'),
('b0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','Reunión de familias',NOW()+INTERVAL '18 days'),
('b0000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002','Feria de ciencias',NOW()+INTERVAL '16 days')
ON CONFLICT (id) DO UPDATE SET
  institucion_id=EXCLUDED.institucion_id,titulo=EXCLUDED.titulo,fecha_limite=EXCLUDED.fecha_limite;
