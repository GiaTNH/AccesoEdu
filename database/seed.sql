-- Datos de prueba. Crear primero los usuarios en Auth y reemplazar UUIDs.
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
