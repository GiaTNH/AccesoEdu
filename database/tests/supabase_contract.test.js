import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = path => readFileSync(join(process.cwd(), path), 'utf8');
const rls = read('database/migrations/0003_rls_storage.sql');
const users = read('database/migrations/0004_sp_functions.sql');
const signup = read('database/migrations/0002b_pending_auth_provisioning.sql');
const initialAccessibilityProfiles = read('database/migrations/20261208_initial_accessibility_profiles.sql');
const accessibilityPermissions = read('database/migrations/20261209_service_role_accessibility_permissions.sql');
const quizSingleAttempt = read('database/migrations/20261210_quiz_single_attempt.sql');
const activity = read('database/migrations/0005_sp_functions_rest.sql');
const workflows = read('database/migrations/20261203_academic_workflows.sql');
const registration = read('supabase/functions/registrar-institucion/index.ts');
const userProvisioning = read('supabase/functions/crear-usuario/index.ts');
const adminPage = read('src/pages/Admin.jsx');

describe('Supabase migration contract', () => {
  it('enables RLS and defines policies for every tenant-owned table', () => {
    const tables = [
      'instituciones', 'suscripciones', 'usuarios', 'preferencias_accesibilidad',
      'cursos', 'modulos', 'lecciones', 'contenidos', 'inscripciones',
      'progreso_lecciones', 'cuestionarios', 'preguntas', 'opciones',
      'tiempos_extra', 'actividades', 'entregas', 'comentarios',
      'notificaciones', 'reportes_soporte', 'consentimientos',
      'intentos_cuestionario',
    ];

    for (const table of tables) {
      expect(rls).toMatch(new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i'));
      expect(rls).toMatch(new RegExp(`CREATE POLICY \\w+ ON public\\.${table}`, 'i'));
    }
  });

  it('limits each private Storage bucket to all four tenant-checked operations', () => {
    for (const bucket of ['contenidos', 'audios']) {
      for (const operation of ['select', 'insert', 'update', 'delete']) {
        expect(rls).toMatch(new RegExp(`CREATE POLICY ${bucket}_storage_${operation} ON storage\\.objects`, 'i'));
      }
    }
    expect(rls).toMatch(/ON CONFLICT \(id\) DO UPDATE SET public = FALSE/i);
    expect(rls).toMatch(/public\.puede_gestionar_curso\(\(\(storage\.foldername\(name\)\)\[2\]\)::uuid\)/i);
  });

  it('scopes student activity policies to the referenced course', () => {
    const timePolicy = rls.match(/CREATE POLICY tiempos_extra_read_participant[\s\S]*?;/i)?.[0] ?? '';
    const deliveryPolicy = rls.match(/CREATE POLICY entregas_read_participant[\s\S]*?;/i)?.[0] ?? '';
    const attemptPolicy = rls.match(/CREATE POLICY intentos_read_participant[\s\S]*?;/i)?.[0] ?? '';

    expect(timePolicy).toContain('tiempos_extra.cuestionario_id');
    expect(timePolicy).not.toContain('entregas.');
    expect(deliveryPolicy).toContain('entregas.actividad_id');
    expect(attemptPolicy).toContain('intentos_cuestionario.cuestionario_id');
    expect(attemptPolicy).not.toContain('tiempos_extra.');
    expect(rls).not.toMatch(/FOR ALL TO authenticated/i);
  });

  it('keeps quiz scoring and student submissions inside permission-checked RPCs', () => {
    expect(workflows).toMatch(/nota_minima_pct SMALLINT NOT NULL DEFAULT 50/i);
    expect(workflows).toMatch(/CREATE OR REPLACE FUNCTION public\.sp_registrar_intento_cuestionario/i);
    expect(workflows).toMatch(/o\.es_correcta = TRUE/i);
    expect(workflows).toMatch(/REVOKE INSERT ON public\.intentos_cuestionario FROM authenticated/i);
    expect(workflows).toMatch(/CREATE OR REPLACE FUNCTION public\.sp_registrar_entrega/i);
    expect(workflows).toMatch(/public\.puede_ver_curso\(a\.curso_id\)/i);
    expect(workflows).toMatch(/WHERE existing_delivery\.estado <> 'calificada'/i);
    expect(workflows).toMatch(/\(curso_id IS NULL AND public\.mi_rol\(\) = 'admin'\)/i);
  });

  it('keeps registration and profile provisioning behind trusted server roles', () => {
    expect(users).toMatch(/sp_registrar_institucion\(\s*p_nombre TEXT,\s*p_slug TEXT,\s*p_plan TEXT/is);
    expect(users).toMatch(/sp_registrar_institucion\(TEXT,TEXT,TEXT\) TO service_role/i);
    expect(users).toMatch(/sp_crear_usuario\(UUID,TEXT,TEXT,UUID,UUID,BOOLEAN\) TO service_role/i);
    expect(users).toMatch(/v_count >= v_cap/i);
    expect(users).toMatch(/INSERT INTO public\.preferencias_accesibilidad\(usuario_id\)/i);
    expect(signup).toMatch(/pending_auth_provisioning/i);
    expect(signup).toMatch(/accesoedu_provisioning_id/i);
    expect(signup).toMatch(/NEW\.raw_user_meta_data ->> 'accesoedu_provisioning_id'/i);
    expect(signup).toMatch(/INSERT INTO public\.preferencias_accesibilidad/i);
    expect(signup).toMatch(/v_count >= v_cap/i);
    expect(registration).toMatch(/auth\.admin\.inviteUserByEmail/);
    expect(registration).toMatch(/pending_auth_provisioning/);
    expect(registration).toMatch(/getAdminKey\(\)/);
    expect(userProvisioning).toMatch(/getAdminKey\(\)/);
    expect(userProvisioning).toMatch(/auth\.getUser\(token\)/);
    expect(userProvisioning).toMatch(/actor\.rol !== 'admin'/);
    expect(activity).toMatch(/i\.curso_id=a\.curso_id AND i\.estudiante_id=auth\.uid\(\)/i);
  });

  it('prevents a student from creating a second attempt for a quiz', () => {
    expect(quizSingleAttempt).toMatch(/CREATE OR REPLACE FUNCTION public\.prevent_quiz_resubmission/i);
    expect(quizSingleAttempt).toMatch(/FROM public\.cuestionarios[\s\S]*?FOR UPDATE/i);
    expect(quizSingleAttempt).toMatch(/attempt\.estudiante_id = NEW\.estudiante_id/i);
    expect(quizSingleAttempt).toMatch(/attempt\.cuestionario_id = NEW\.cuestionario_id/i);
    expect(quizSingleAttempt).toMatch(/CREATE TRIGGER prevent_quiz_resubmission[\s\S]*?BEFORE INSERT ON public\.intentos_cuestionario/i);
  });

  it('applies initial profiles and preserves untouched preferences when admins edit students', () => {
    expect(initialAccessibilityProfiles).toMatch(/perfil_accesibilidad IN \('standard','external-reader','accesoedu-voice'\)/i);
    expect(initialAccessibilityProfiles).toMatch(/v_pending\.perfil_accesibilidad = 'external-reader'/i);
    expect(initialAccessibilityProfiles).toMatch(/v_pending\.perfil_accesibilidad = 'accesoedu-voice'/i);
    expect(userProvisioning).toMatch(/perfil_accesibilidad: rol === 'estudiante' \? accessibilityProfile : 'standard'/);
    expect(userProvisioning).toMatch(/body\.action === 'get-accessibility-preferences'/);
    expect(userProvisioning).toMatch(/body\.action === 'update-accessibility-preferences'/);
    expect(userProvisioning).toMatch(/\.select\('\*'\)[\s\S]*?\.maybeSingle\(\)/);
    expect(userProvisioning).toMatch(/Error al cargar preferencias de accesibilidad del estudiante/);
    expect(userProvisioning).toMatch(/\.update\(\{ \.\.\.updates, actualizado_en:/);
    expect(userProvisioning).toMatch(/target\.rol !== 'estudiante'/);
    expect(userProvisioning).toMatch(/last_sign_in_at: authAccounts\.get\(profile\.id\)/);
    expect(adminPage).toMatch(/Los demás ajustes personalizados del estudiante se conservan/);
    expect(adminPage).toMatch(/Editar accesibilidad de \$\{account\.nombre\}/);
  });

  it('grants the admin Edge Function only the required preference privileges', () => {
    expect(rls).toMatch(/GRANT SELECT ON TABLE public\.preferencias_accesibilidad TO service_role/i);
    expect(rls).toMatch(/GRANT UPDATE \([\s\S]*?actualizado_en[\s\S]*?\) ON public\.preferencias_accesibilidad TO service_role/i);
    expect(accessibilityPermissions).toMatch(/GRANT SELECT ON TABLE public\.preferencias_accesibilidad TO service_role/i);
    expect(accessibilityPermissions).toMatch(/GRANT UPDATE \([\s\S]*?actualizado_en[\s\S]*?\) ON public\.preferencias_accesibilidad TO service_role/i);
  });
});
