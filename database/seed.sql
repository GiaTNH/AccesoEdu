-- Datos de prueba. Crear primero los usuarios en Auth y reemplazar UUIDs.
INSERT INTO public.instituciones (id,nombre,slug,plan,max_usuarios) VALUES
('10000000-0000-0000-0000-000000000001','Institución A','institucion-a','enterprise',150),
('20000000-0000-0000-0000-000000000002','Institución B','institucion-b','profesional',50)
ON CONFLICT (id) DO UPDATE SET nombre=EXCLUDED.nombre, slug=EXCLUDED.slug, plan=EXCLUDED.plan, max_usuarios=EXCLUDED.max_usuarios;

INSERT INTO public.suscripciones (institucion_id,plan,vigencia_hasta,estado) VALUES
('10000000-0000-0000-0000-000000000001','enterprise',NOW()+INTERVAL '1 year','activa'),
('20000000-0000-0000-0000-000000000002','profesional',NOW()+INTERVAL '1 year','activa')
ON CONFLICT (institucion_id) DO UPDATE SET plan=EXCLUDED.plan,vigencia_hasta=EXCLUDED.vigencia_hasta,estado=EXCLUDED.estado;
