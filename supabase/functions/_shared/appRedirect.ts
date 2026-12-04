export function getAppRedirectUrl(path: string): string | null {
  const appUrl = Deno.env.get('APP_URL');
  if (!appUrl) return null;

  try {
    const url = new URL(path, appUrl);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}
