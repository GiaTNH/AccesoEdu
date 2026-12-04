export function getAdminKey(): string | null {
  const encodedKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (encodedKeys) {
    try {
      const keys: unknown = JSON.parse(encodedKeys);
      if (keys && typeof keys === 'object' && 'default' in keys) {
        const defaultKey = (keys as Record<string, unknown>).default;
        if (typeof defaultKey === 'string' && defaultKey.length > 0) return defaultKey;
      }
    } catch {
      // Fall back to the legacy environment variable below.
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || null;
}
