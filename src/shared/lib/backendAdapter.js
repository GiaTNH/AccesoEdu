// Patrón: Adapter — Traduce la API de Supabase al backend uniforme de la aplicación.
export class BackendAdapter {
  constructor(client, enabled) {
    this.client = client;
    this.enabled = enabled;
  }

  async rpc(name, params = {}) {
    if (!this.enabled || !this.client) {
      return { ok: false, error: 'El servicio no está configurado.' };
    }
    const { data, error } = await this.client.rpc(name, params);
    return error ? { ok: false, error: error.message } : { ok: true, data };
  }

  async authAction(action, payload) {
    if (!this.enabled || !this.client) {
      return { ok: false, error: 'El servicio no está configurado.' };
    }
    const { data, error } = await this.client.auth[action](payload);
    return error ? { ok: false, error: 'No se pudo completar la operación.' } : { ok: true, data };
  }
}
