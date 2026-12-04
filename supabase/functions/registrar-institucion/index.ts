import { createClient } from 'npm:@supabase/supabase-js@2';
import { getAdminKey } from '../_shared/adminKey.ts';
import { getAppRedirectUrl } from '../_shared/appRedirect.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método no permitido.' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = getAdminKey();
  const redirectTo = getAppRedirectUrl('/establecer-contrasena');
  if (!url || !serviceRoleKey) return jsonResponse({ error: 'Servicio no disponible.' }, 500);
  if (!redirectTo) return jsonResponse({ error: 'Falta configurar APP_URL en los secretos de Edge Functions.' }, 500);

  try {
    const body = await request.json();
    const nombre = typeof body.nombre === 'string' ? body.nombre.trim() : '';
    const nombreAdmin = typeof body.nombreAdmin === 'string' ? body.nombreAdmin.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const plan = body.plan;
    const slug = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/g, '');

    if (!nombre || nombre.length > 150 || !nombreAdmin || nombreAdmin.length > 100
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || !['basico', 'profesional', 'enterprise'].includes(plan)
      || !slug || slug.length > 80) {
      return jsonResponse({ error: 'Datos de registro no válidos.' }, 400);
    }

    const admin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: institutionId, error: institutionError } = await admin.rpc(
      'sp_registrar_institucion',
      { p_nombre: nombre, p_slug: slug, p_plan: plan },
    );
    if (institutionError || !institutionId) {
      console.error('Institution provisioning RPC failed', { code: institutionError?.code });
      if (institutionError?.code === '23505') {
        return jsonResponse({ error: 'Ya existe una institución con ese nombre. Prueba con otro.' }, 409);
      }
      if (['PGRST202', '42883'].includes(institutionError?.code || '')) {
        return jsonResponse({ error: 'Falta aplicar la migración que crea sp_registrar_institucion.' }, 500);
      }
      return jsonResponse({ error: 'No se pudo completar el registro. Revisa los logs de registrar-institucion.' }, 409);
    }

    const requestId = crypto.randomUUID();
    const { error: pendingError } = await admin.from('pending_auth_provisioning').insert({
      id: requestId,
      institucion_id: institutionId,
      nombre: nombreAdmin,
      rol: 'admin',
      primer_admin: true,
    });
    if (pendingError) {
      console.error('Pending institution admin provisioning failed', { code: pendingError.code });
      await admin.from('instituciones').delete().eq('id', institutionId);
      return jsonResponse({ error: 'No se pudo completar el registro.' }, 409);
    }

    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: { accesoedu_provisioning_id: requestId },
    });
    if (inviteError || !invited?.user) {
      console.error('Institution admin invitation failed', {
        code: inviteError?.code,
        status: inviteError?.status,
      });
      await admin.from('pending_auth_provisioning').delete().eq('id', requestId);
      if (invited?.user) await admin.auth.admin.deleteUser(invited.user.id);
      await admin.from('instituciones').delete().eq('id', institutionId);
      return jsonResponse({ error: 'No se pudo enviar la invitación. Verifica la configuración de correo.' }, 409);
    }
    const { data: profile, error: profileError } = await admin.from('usuarios')
      .select('id, institucion_id, rol')
      .eq('id', invited.user.id)
      .maybeSingle();
    if (profileError || profile?.institucion_id !== institutionId || profile?.rol !== 'admin') {
      console.error('Institution admin profile provisioning failed', { code: profileError?.code });
      await admin.auth.admin.deleteUser(invited.user.id);
      await admin.from('instituciones').delete().eq('id', institutionId);
      return jsonResponse({ error: 'No se pudo preparar la cuenta administradora.' }, 500);
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error('Institution registration request failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
    });
    return jsonResponse({ error: 'No se pudo completar el registro.' }, 500);
  }
});
