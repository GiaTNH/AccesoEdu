-- AccesoEdu 0003: helpers y políticas RLS multi-tenant
CREATE OR REPLACE FUNCTION public.mi_institucion_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$ SELECT u.institucion_id FROM public.usuarios u WHERE u.id = auth.uid() LIMIT 1 $$;

CREATE OR REPLACE FUNCTION public.mi_rol()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$ SELECT u.rol FROM public.usuarios u WHERE u.id = auth.uid() AND u.activo = TRUE LIMIT 1 $$;

REVOKE ALL ON FUNCTION public.mi_institucion_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mi_rol() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mi_institucion_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mi_rol() TO authenticated;

-- Tablas sujetas a aislamiento
ALTER TABLE public.instituciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferencias_accesibilidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contenidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progreso_lecciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuestionarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preguntas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tiempos_extra ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actividades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entregas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comentarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reportes_soporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consentimientos ENABLE ROW LEVEL SECURITY;

-- Institución
DROP POLICY IF EXISTS instituciones_select ON public.instituciones;
CREATE POLICY instituciones_select ON public.instituciones FOR SELECT TO authenticated
USING (id = public.mi_institucion_id());
DROP POLICY IF EXISTS instituciones_update ON public.instituciones;
CREATE POLICY instituciones_update ON public.instituciones FOR UPDATE TO authenticated
USING (id = public.mi_institucion_id() AND public.mi_rol() = 'admin')
WITH CHECK (id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

-- Suscripciones
DROP POLICY IF EXISTS suscripciones_select ON public.suscripciones;
CREATE POLICY suscripciones_select ON public.suscripciones FOR SELECT TO authenticated
USING (institucion_id = public.mi_institucion_id());
DROP POLICY IF EXISTS suscripciones_update ON public.suscripciones;
CREATE POLICY suscripciones_update ON public.suscripciones FOR UPDATE TO authenticated
USING (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin')
WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

-- Usuarios
DROP POLICY IF EXISTS usuarios_select ON public.usuarios;
CREATE POLICY usuarios_select ON public.usuarios FOR SELECT TO authenticated
USING (institucion_id = public.mi_institucion_id());
DROP POLICY IF EXISTS usuarios_insert ON public.usuarios;
CREATE POLICY usuarios_insert ON public.usuarios FOR INSERT TO authenticated
WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');
DROP POLICY IF EXISTS usuarios_update ON public.usuarios;
CREATE POLICY usuarios_update ON public.usuarios FOR UPDATE TO authenticated
USING (institucion_id = public.mi_institucion_id() AND (id = auth.uid() OR public.mi_rol() = 'admin'))
WITH CHECK (institucion_id = public.mi_institucion_id() AND (id = auth.uid() OR public.mi_rol() = 'admin'));
DROP POLICY IF EXISTS usuarios_delete ON public.usuarios;
CREATE POLICY usuarios_delete ON public.usuarios FOR DELETE TO authenticated
USING (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

-- Preferencias propias
DROP POLICY IF EXISTS preferencias_select ON public.preferencias_accesibilidad;
CREATE POLICY preferencias_select ON public.preferencias_accesibilidad FOR SELECT TO authenticated
USING (usuario_id = auth.uid());
DROP POLICY IF EXISTS preferencias_insert ON public.preferencias_accesibilidad;
CREATE POLICY preferencias_insert ON public.preferencias_accesibilidad FOR INSERT TO authenticated
WITH CHECK (usuario_id = auth.uid());
DROP POLICY IF EXISTS preferencias_update ON public.preferencias_accesibilidad;
CREATE POLICY preferencias_update ON public.preferencias_accesibilidad FOR UPDATE TO authenticated
USING (usuario_id = auth.uid()) WITH CHECK (usuario_id = auth.uid());
DROP POLICY IF EXISTS preferencias_delete ON public.preferencias_accesibilidad;
CREATE POLICY preferencias_delete ON public.preferencias_accesibilidad FOR DELETE TO authenticated
USING (usuario_id = auth.uid());

-- Cursos y estructura
DROP POLICY IF EXISTS cursos_select ON public.cursos;
CREATE POLICY cursos_select ON public.cursos FOR SELECT TO authenticated
USING (institucion_id = public.mi_institucion_id());
DROP POLICY IF EXISTS cursos_insert ON public.cursos;
CREATE POLICY cursos_insert ON public.cursos FOR INSERT TO authenticated
WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() IN ('docente','admin'));
DROP POLICY IF EXISTS cursos_update ON public.cursos;
CREATE POLICY cursos_update ON public.cursos FOR UPDATE TO authenticated
USING (institucion_id = public.mi_institucion_id() AND (docente_id = auth.uid() OR public.mi_rol() = 'admin'))
WITH CHECK (institucion_id = public.mi_institucion_id() AND (docente_id = auth.uid() OR public.mi_rol() = 'admin'));
DROP POLICY IF EXISTS cursos_delete ON public.cursos;
CREATE POLICY cursos_delete ON public.cursos FOR DELETE TO authenticated
USING (institucion_id = public.mi_institucion_id() AND (docente_id = auth.uid() OR public.mi_rol() = 'admin'));

-- Lecciones, módulos y contenidos usan el mismo tenant del curso
DROP POLICY IF EXISTS modulos_select ON public.modulos;
CREATE POLICY modulos_select ON public.modulos FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id = modulos.curso_id AND c.institucion_id = public.mi_institucion_id()));
DROP POLICY IF EXISTS modulos_write ON public.modulos;
CREATE POLICY modulos_write ON public.modulos FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id = modulos.curso_id AND c.institucion_id = public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')))
WITH CHECK (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id = modulos.curso_id AND c.institucion_id = public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')));

DROP POLICY IF EXISTS lecciones_select ON public.lecciones;
CREATE POLICY lecciones_select ON public.lecciones FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id = COALESCE(lecciones.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=lecciones.modulo_id)) AND c.institucion_id=public.mi_institucion_id()));
DROP POLICY IF EXISTS lecciones_write ON public.lecciones;
CREATE POLICY lecciones_write ON public.lecciones FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id=COALESCE(lecciones.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=lecciones.modulo_id)) AND c.institucion_id=public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')))
WITH CHECK (EXISTS (SELECT 1 FROM public.cursos c WHERE c.id=COALESCE(lecciones.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=lecciones.modulo_id)) AND c.institucion_id=public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')));

DROP POLICY IF EXISTS contenidos_select ON public.contenidos;
CREATE POLICY contenidos_select ON public.contenidos FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.lecciones l JOIN public.cursos c ON c.id=COALESCE(l.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=l.modulo_id)) WHERE l.id=contenidos.leccion_id AND c.institucion_id=public.mi_institucion_id()));
DROP POLICY IF EXISTS contenidos_write ON public.contenidos;
CREATE POLICY contenidos_write ON public.contenidos FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.lecciones l JOIN public.cursos c ON c.id=COALESCE(l.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=l.modulo_id)) WHERE l.id=contenidos.leccion_id AND c.institucion_id=public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')))
WITH CHECK (EXISTS (SELECT 1 FROM public.lecciones l JOIN public.cursos c ON c.id=COALESCE(l.curso_id,(SELECT m.curso_id FROM public.modulos m WHERE m.id=l.modulo_id)) WHERE l.id=contenidos.leccion_id AND c.institucion_id=public.mi_institucion_id() AND (c.docente_id=auth.uid() OR public.mi_rol()='admin')));

-- Storage
INSERT INTO storage.buckets (id, name, public) VALUES ('contenidos','contenidos',false), ('audios-feedback','audios-feedback',false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS contenidos_storage_select ON storage.objects;
CREATE POLICY contenidos_storage_select ON storage.objects FOR SELECT TO authenticated
USING (bucket_id='contenidos' AND (storage.foldername(name))[1] = public.mi_institucion_id()::text);
DROP POLICY IF EXISTS contenidos_storage_insert ON storage.objects;
CREATE POLICY contenidos_storage_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id='contenidos' AND (storage.foldername(name))[1]=public.mi_institucion_id()::text AND public.mi_rol() IN ('docente','admin'));
DROP POLICY IF EXISTS audios_storage_all ON storage.objects;
CREATE POLICY audios_storage_all ON storage.objects FOR ALL TO authenticated
USING (bucket_id='audios-feedback' AND (storage.foldername(name))[1]=public.mi_institucion_id()::text)
WITH CHECK (bucket_id='audios-feedback' AND (storage.foldername(name))[1]=public.mi_institucion_id()::text);
