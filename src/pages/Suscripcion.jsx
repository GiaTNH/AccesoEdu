import { useState } from 'react';
import { CalendarClock, CreditCard, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { useFeatureData } from '../shared/hooks/useFeatureData';

const PLAN_LIMITS = { basico: 30, profesional: 150, enterprise: 500 };
const PLAN_NAMES = { basico: 'Básico', profesional: 'Profesional', enterprise: 'Enterprise' };

export default function Suscripcion() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [renewalError, setRenewalError] = useState('');
  const { data: subscriptionData, loading, error, reload } = useFeatureData(
    async () => {
      if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
      const subscriptionQuery = await supabase
        .from('suscripciones')
        .select('plan,estado,vigencia_desde,vigencia_hasta,renovada_en')
        .maybeSingle();
      const usersQuery = await supabase
        .from('usuarios')
        .select('id', { count: 'exact', head: true });
      if (subscriptionQuery.error) return { ok: false, error: subscriptionQuery.error.message };
      if (usersQuery.error) return { ok: false, error: usersQuery.error.message };
      return {
        ok: true,
        data: {
          subscription: subscriptionQuery.data || null,
          usersCount: usersQuery.count || 0,
        },
      };
    },
    [user?.id],
    'subscription',
  );
  const subscription = subscriptionData?.subscription || null;
  const usersCount = subscriptionData?.usersCount || 0;

  const renew = async () => {
    if (!supabase) return;
    setBusy(true);
    setMessage('');
    setRenewalError('');
    const { error: renewError } = await supabase.rpc('sp_renovar_suscripcion', {
      p_institucion: user.institucion_id,
      p_plan: subscription?.plan || 'basico',
      p_dias: 365,
    });
    setBusy(false);
    if (renewError) {
      setRenewalError(renewError.message);
      return;
    }
    setMessage('Suscripción renovada correctamente.');
    announce('Suscripción renovada');
    await reload();
  };

  const limit = PLAN_LIMITS[subscription?.plan] || 0;
  const percent = limit ? Math.min(100, Math.round((usersCount / limit) * 100)) : 0;

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1 id="page-heading" tabIndex={-1}>Suscripción</h1>
          <p>Plan, vigencia y capacidad de usuarios.</p>
        </div>
      </div>
      {(error || renewalError) && <div className="alert alert-error" role="alert">{error || renewalError}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      {loading && <div className="card" role="status">Cargando suscripción…</div>}
      {!loading && !subscription && <div className="empty-state"><CreditCard size={32} aria-hidden="true" /><p>No hay una suscripción registrada.</p></div>}
      {!loading && subscription && (
        <section className="subscription-card" aria-labelledby="subscription-title">
          <h2 id="subscription-title"><CreditCard size={22} aria-hidden="true" /> Plan {PLAN_NAMES[subscription.plan] || subscription.plan}</h2>
          <div className="subscription-meta">
            <div><span>Estado del plan</span><strong><ShieldCheck size={15} aria-hidden="true" /> {subscription.estado}</strong></div>
            <div><span>Vigencia hasta</span><strong><CalendarClock size={15} aria-hidden="true" /> {subscription.vigencia_hasta ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'long' }).format(new Date(subscription.vigencia_hasta)) : 'Sin definir'}</strong></div>
            <div><span>Usuarios de la institución</span><strong><Users size={15} aria-hidden="true" /> {usersCount} / {limit}</strong></div>
          </div>
          <div className="subscription-progress" aria-label={`${percent}% de la capacidad utilizada`}>
            <progress value={percent} max="100">{percent}%</progress>
            <span>{percent}% de la capacidad utilizada</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={renew} disabled={busy}>
            <RefreshCw size={16} aria-hidden="true" /> {busy ? 'Renovando…' : 'Renovar 365 días'}
          </button>
        </section>
      )}
    </AppLayout>
  );
}
