import { createClient } from 'npm:@supabase/supabase-js@2';
import { getAdminKey } from '../_shared/adminKey.ts';
import { getAppRedirectUrl } from '../_shared/appRedirect.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const allowedRoles = ['estudiante', 'docente', 'admin'];
const defaultAccessibilitySettings = {
  tamano_fuente_pct: 100,
  familia_tipografica: 'interfaz',
  contraste: 'normal',
  tema: 'automatico',
  alto_contraste: false,
  subtitulos: true,
  subtitulos_tamano_pct: 100,
  reducir_animaciones: false,
  lector_pantalla: false,
  guia_voz: false,
  interlineado: 1.5,
  espaciado_letras: 0,
  espaciado_palabras: 0,
  espaciado_parrafos: 2,
  ancho_linea_em: 72,
  cursor_grande: false,
  resaltar_enlaces: false,
  regla_lectura: false,
  lectura_sin_distracciones: false,
  velocidad_audio: 1,
  velocidad_voz: 1,
  voz_nombre: null,
  voz_tono: 1,
  voz_volumen: 1,
  voz_modo: 'navigation',
  voz_local: false,
  reproduccion_automatica: false,
};
const accessibilityProfileOverrides = {
  standard: {},
  'external-reader': {
    reducir_animaciones: true,
    resaltar_enlaces: true,
    lectura_sin_distracciones: true,
  },
  'accesoedu-voice': {
    reducir_animaciones: true,
    guia_voz: true,
    lector_pantalla: true,
    lectura_sin_distracciones: true,
  },
};
const accessibilityPreferenceColumns = {
  fontSize: 'tamano_fuente_pct',
  contrast: 'contraste',
  subtitles: 'subtitulos',
  reduceMotion: 'reducir_animaciones',
  voiceGuide: 'guia_voz',
  cursorLarge: 'cursor_grande',
  highlightLinks: 'resaltar_enlaces',
  readingRuler: 'regla_lectura',
  distractionFree: 'lectura_sin_distracciones',
};
const defaultEditableAccessibilityPreferences = {
  fontSize: 100,
  contrast: 'normal',
  subtitles: true,
  reduceMotion: false,
  voiceGuide: false,
  cursorLarge: false,
  highlightLinks: false,
  readingRuler: false,
  distractionFree: false,
};
const accessibilityBooleanFields = new Set([
  'subtitles',
  'reduceMotion',
  'voiceGuide',
  'cursorLarge',
  'highlightLinks',
  'readingRuler',
  'distractionFree',
]);
const allowedContrasts = new Set(['normal', 'alto', 'oscuro', 'alto-amarillo', 'daltonismo']);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function getAccessibilitySettings(profile: string) {
  if (!Object.prototype.hasOwnProperty.call(accessibilityProfileOverrides, profile)) return null;
  const overrides = accessibilityProfileOverrides[profile as keyof typeof accessibilityProfileOverrides];
  return { ...defaultAccessibilitySettings, ...overrides };
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = getAdminKey();
  const authorization = request.headers.get('Authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!url || !serviceRoleKey || !token) return jsonResponse({ error: 'Sin autorización.' }, 401);

  try {
    const body = await request.json();
    const admin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ error: 'Sin autorización.' }, 401);

    const { data: actor, error: actorError } = await admin.from('usuarios')
      .select('id, institucion_id, rol, activo')
      .eq('id', authData.user.id).maybeSingle();
    if (actorError || !actor?.activo) return jsonResponse({ error: 'Sin permiso.' }, 403);

    if (body.action === 'complete-password-change') {
      const { data: profile, error: profileError } = await admin.from('usuarios')
        .select('debe_cambiar_contrasena, creado_en')
        .eq('id', actor.id)
        .maybeSingle();
      if (profileError || !profile) return jsonResponse({ error: 'No se pudo validar el perfil.' }, 500);
      if (!profile.debe_cambiar_contrasena) return jsonResponse({ ok: true });

      const { data: account, error: accountError } = await admin.auth.admin.getUserById(actor.id);
      if (accountError || !account.user?.updated_at
        || new Date(account.user.updated_at).getTime() <= new Date(profile.creado_en).getTime()) {
        return jsonResponse({ error: 'Debes guardar una contraseña nueva antes de continuar.' }, 409);
      }

      const { error: completionError } = await admin.from('usuarios')
        .update({ debe_cambiar_contrasena: false })
        .eq('id', actor.id)
        .eq('activo', true);
      if (completionError) return jsonResponse({ error: 'No se pudo completar el cambio obligatorio.' }, 500);
      return jsonResponse({ ok: true });
    }

    if (actor.rol !== 'admin') return jsonResponse({ error: 'Sin permiso.' }, 403);

    if (body.action === 'list') {
      const { data: profiles, error: profilesError } = await admin.from('usuarios')
        .select('id, nombre, rol, activo, debe_cambiar_contrasena, creado_en')
        .eq('institucion_id', actor.institucion_id)
        .order('creado_en', { ascending: false });
      if (profilesError) return jsonResponse({ error: 'No se pudo cargar la lista de usuarios.' }, 500);

      const authAccounts = new Map<string, {
        email: string;
        lastSignInAt: string | null;
        emailConfirmedAt: string | null;
      }>();
      const pendingIds = new Set((profiles || []).map((profile) => profile.id));
      for (let page = 1; pendingIds.size > 0; page += 1) {
        const { data: authUsers, error: listError } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        if (listError) return jsonResponse({ error: 'No se pudieron cargar los correos de usuario.' }, 500);
        for (const authUser of authUsers.users) {
          if (pendingIds.delete(authUser.id)) {
            authAccounts.set(authUser.id, {
              email: authUser.email || '',
              lastSignInAt: authUser.last_sign_in_at || null,
              emailConfirmedAt: authUser.email_confirmed_at || null,
            });
          }
        }
        if (authUsers.users.length < 1000) break;
      }

      return jsonResponse({
        users: (profiles || []).map((profile) => ({
          ...profile,
          email: authAccounts.get(profile.id)?.email || '',
          last_sign_in_at: authAccounts.get(profile.id)?.lastSignInAt || null,
          email_confirmed_at: authAccounts.get(profile.id)?.emailConfirmedAt || null,
        })),
      });
    }

    if (body.action === 'resend-access-email') {
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const { data: target, error: targetError } = await admin.from('usuarios')
        .select('id')
        .eq('id', userId)
        .eq('institucion_id', actor.institucion_id)
        .maybeSingle();
      if (targetError) return jsonResponse({ error: 'No se pudo validar el usuario.' }, 500);
      if (!target) return jsonResponse({ error: 'El usuario no existe en tu institución.' }, 404);

      const { data: authAccount, error: authAccountError } = await admin.auth.admin.getUserById(target.id);
      if (authAccountError || !authAccount.user?.email) {
        return jsonResponse({ error: 'No se pudo obtener el correo de este usuario.' }, 404);
      }
      const redirectTo = getAppRedirectUrl('/establecer-contrasena');
      if (!redirectTo) {
        return jsonResponse({ error: 'Falta configurar APP_URL para los correos de acceso.' }, 500);
      }
      if (authAccount.user.email_confirmed_at) {
        const { error: recoveryError } = await admin.auth.resetPasswordForEmail(
          authAccount.user.email,
          { redirectTo },
        );
        if (recoveryError) {
          console.error('User password recovery email resend failed', {
            code: recoveryError.code,
            status: recoveryError.status,
          });
          return jsonResponse({ error: 'No se pudo enviar el enlace para restablecer la contraseña.' }, 409);
        }
        return jsonResponse({ ok: true, emailType: 'recovery' });
      }

      const { data: invitation, error: invitationError } = await admin.auth.admin.inviteUserByEmail(
        authAccount.user.email,
        { redirectTo },
      );
      if (invitationError || !invitation.user) {
        console.error('User invitation resend failed', {
          code: invitationError?.code,
          status: invitationError?.status,
        });
        return jsonResponse({ error: 'No se pudo reenviar la invitación. Verifica la configuración de correo.' }, 409);
      }
      return jsonResponse({ ok: true, emailType: 'invitation' });
    }

    if (body.action === 'get-accessibility-preferences'
      || body.action === 'update-accessibility-preferences') {
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const { data: target, error: targetError } = await admin.from('usuarios')
        .select('id, rol')
        .eq('id', userId)
        .eq('institucion_id', actor.institucion_id)
        .maybeSingle();
      if (targetError) return jsonResponse({ error: 'No se pudo validar el usuario.' }, 500);
      if (!target) return jsonResponse({ error: 'El usuario no existe en tu institución.' }, 404);
      if (target.rol !== 'estudiante') {
        return jsonResponse({ error: 'Solo se pueden editar las preferencias de estudiantes.' }, 409);
      }

      if (body.action === 'get-accessibility-preferences') {
        const { data: storedPreferences, error: preferencesError } = await admin
          .from('preferencias_accesibilidad')
          .select('*')
          .eq('usuario_id', target.id)
          .maybeSingle();
        if (preferencesError) {
          console.error('Error al cargar preferencias de accesibilidad del estudiante.', {
            code: preferencesError.code,
            message: preferencesError.message,
            details: preferencesError.details,
          });
          return jsonResponse({ error: 'No se pudieron cargar las preferencias de accesibilidad.' }, 500);
        }
        if (!storedPreferences) return jsonResponse({ error: 'El estudiante aún no tiene preferencias guardadas.' }, 404);

        const preferences = Object.fromEntries(
          Object.entries(accessibilityPreferenceColumns).map(([field, column]) => [
            field,
            storedPreferences[column] ?? defaultEditableAccessibilityPreferences[field as keyof typeof defaultEditableAccessibilityPreferences],
          ]),
        );
        return jsonResponse({ preferences });
      }

      const requestedPreferences = body.preferences;
      if (!requestedPreferences || typeof requestedPreferences !== 'object' || Array.isArray(requestedPreferences)) {
        return jsonResponse({ error: 'Las preferencias solicitadas no son válidas.' }, 400);
      }

      const entries = Object.entries(requestedPreferences);
      if (entries.length === 0 || entries.some(
        ([field]) => !Object.prototype.hasOwnProperty.call(accessibilityPreferenceColumns, field),
      )) {
        return jsonResponse({ error: 'Selecciona al menos un ajuste válido de accesibilidad.' }, 400);
      }

      const updates: Record<string, unknown> = {};
      for (const [field, value] of entries) {
        if (field === 'fontSize') {
          if (typeof value !== 'number' || !Number.isInteger(value) || value < 100 || value > 200) {
            return jsonResponse({ error: 'El tamaño de letra debe estar entre 100 y 200%.' }, 400);
          }
        } else if (field === 'contrast') {
          if (typeof value !== 'string' || !allowedContrasts.has(value)) {
            return jsonResponse({ error: 'El contraste seleccionado no es válido.' }, 400);
          }
        } else if (accessibilityBooleanFields.has(field) && typeof value !== 'boolean') {
          return jsonResponse({ error: `El valor de ${field} debe ser verdadero o falso.` }, 400);
        }
        updates[accessibilityPreferenceColumns[field as keyof typeof accessibilityPreferenceColumns]] = value;
      }

      const { data: updatedPreference, error: updatePreferenceError } = await admin
        .from('preferencias_accesibilidad')
        .update({ ...updates, actualizado_en: new Date().toISOString() })
        .eq('usuario_id', target.id)
        .select('usuario_id')
        .maybeSingle();
      if (updatePreferenceError) {
        console.error('Error al actualizar preferencias de accesibilidad del estudiante.', updatePreferenceError);
        return jsonResponse({ error: 'No se pudieron guardar las preferencias de accesibilidad.' }, 500);
      }
      if (!updatedPreference) return jsonResponse({ error: 'No se encontraron preferencias para actualizar.' }, 404);
      return jsonResponse({ ok: true });
    }

    if (body.action === 'update') {
      const userId = typeof body.userId === 'string' ? body.userId : '';
      const { data: target, error: targetError } = await admin.from('usuarios')
        .select('id, rol, activo')
        .eq('id', userId)
        .eq('institucion_id', actor.institucion_id)
        .maybeSingle();
      if (targetError || !target) return jsonResponse({ error: 'El usuario no existe en tu institución.' }, 404);

      const role = body.rol === undefined ? target.rol : body.rol;
      const active = body.activo === undefined ? target.activo : body.activo;
      if (!allowedRoles.includes(role) || typeof active !== 'boolean') {
        return jsonResponse({ error: 'Los cambios solicitados no son válidos.' }, 400);
      }
      if (target.id === actor.id && (role !== 'admin' || !active)) {
        return jsonResponse({ error: 'No puedes quitarte tu propio acceso de administrador.' }, 409);
      }
      if (target.rol === 'admin' && target.activo && (role !== 'admin' || !active)) {
        const { count, error: countError } = await admin.from('usuarios')
          .select('id', { count: 'exact', head: true })
          .eq('institucion_id', actor.institucion_id)
          .eq('rol', 'admin')
          .eq('activo', true);
        if (countError) return jsonResponse({ error: 'No se pudo validar la administración institucional.' }, 500);
        if ((count || 0) <= 1) {
          return jsonResponse({ error: 'La institución debe conservar al menos un administrador activo.' }, 409);
        }
      }

      const { error: updateError } = await admin.from('usuarios')
        .update({ rol: role, activo: active })
        .eq('id', target.id)
        .eq('institucion_id', actor.institucion_id);
      if (updateError) return jsonResponse({ error: 'No se pudo actualizar el usuario.' }, 500);
      return jsonResponse({ ok: true });
    }

    if (body.action !== 'create' && body.action !== undefined) {
      return jsonResponse({ error: 'Acción no válida.' }, 400);
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
    const rol = body.rol;
    const mode = body.mode;
    const password = typeof body.password === 'string' ? body.password : '';
    const accessibilityProfile = typeof body.accessibilityProfile === 'string'
      ? body.accessibilityProfile
      : 'standard';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !nombre || nombre.length > 100
      || !allowedRoles.includes(rol) || !['invite', 'temporary'].includes(mode)
      || !getAccessibilitySettings(accessibilityProfile)
      || (rol !== 'estudiante' && accessibilityProfile !== 'standard')
      || (mode === 'temporary' && Array.from(password).length < 12)
      || (mode === 'temporary' && password.length > 128)) {
      return jsonResponse({ error: 'Datos de usuario no válidos.' }, 400);
    }

    const requestId = crypto.randomUUID();
    const { error: pendingError } = await admin.from('pending_auth_provisioning').insert({
      id: requestId,
      institucion_id: actor.institucion_id,
      nombre,
      rol,
      perfil_accesibilidad: rol === 'estudiante' ? accessibilityProfile : 'standard',
      solicitante_id: actor.id,
    });
    if (pendingError) return jsonResponse({ error: 'No se pudo crear la invitación.' }, 409);

    let createdUser;
    let creationError;
    if (mode === 'invite') {
      const redirectTo = getAppRedirectUrl('/establecer-contrasena');
      if (!redirectTo) {
        await admin.from('pending_auth_provisioning').delete().eq('id', requestId);
        return jsonResponse({ error: 'Falta configurar APP_URL para las invitaciones.' }, 500);
      }
      const result = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo,
        data: { accesoedu_provisioning_id: requestId },
      });
      createdUser = result.data.user;
      creationError = result.error;
    } else {
      const result = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { accesoedu_provisioning_id: requestId },
      });
      createdUser = result.data.user;
      creationError = result.error;
    }

    if (creationError || !createdUser) {
      await admin.from('pending_auth_provisioning').delete().eq('id', requestId);
      if (createdUser) await admin.auth.admin.deleteUser(createdUser.id);
      return jsonResponse({ error: mode === 'invite' ? 'No se pudo enviar la invitación.' : 'No se pudo crear el usuario.' }, 409);
    }

    if (mode === 'temporary') {
      const { error: profileRpcError } = await admin.rpc('sp_crear_usuario', {
        p_usuario: createdUser.id,
        p_nombre: nombre,
        p_rol: rol,
        p_institucion: actor.institucion_id,
        p_solicitante: actor.id,
        p_debe_cambiar: true,
      });
      if (profileRpcError) {
        await admin.auth.admin.deleteUser(createdUser.id);
        return jsonResponse({ error: 'No se pudo preparar el perfil del usuario.' }, 409);
      }
    }

    const { data: profile, error: profileError } = await admin.from('usuarios')
      .select('id, institucion_id, rol, debe_cambiar_contrasena')
      .eq('id', createdUser.id)
      .maybeSingle();
    if (profileError || profile?.institucion_id !== actor.institucion_id || profile?.rol !== rol
      || (mode === 'temporary' && !profile.debe_cambiar_contrasena)) {
      await admin.auth.admin.deleteUser(createdUser.id);
      return jsonResponse({ error: 'No se pudo preparar el perfil del usuario.' }, 500);
    }

    return jsonResponse({ id: createdUser.id, mode });
  } catch {
    return jsonResponse({ error: 'No se pudo completar la solicitud.' }, 500);
  }
});
