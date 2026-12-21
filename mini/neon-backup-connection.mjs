import { LiveDiagnostic } from './neon-live-diagnostics.mjs';

export function parseBackupConnection(connection) {
  const input = String(connection || '').trim();
  if (!/^postgres(?:ql)?:\/\//i.test(input)) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) throw new LiveDiagnostic('FORMAT_SCHEME');
    throw new LiveDiagnostic('FORMAT_URI');
  }
  let url;
  try { url = new URL(input); } catch { throw new LiveDiagnostic('FORMAT_URI'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new LiveDiagnostic('FORMAT_SCHEME');
  if (!url.hostname.toLowerCase().endsWith('.neon.tech')) throw new LiveDiagnostic('FORMAT_HOST');
  if (url.username !== 'v05_runtime') throw new LiveDiagnostic('FORMAT_ROLE');
  if (url.pathname !== '/neondb') throw new LiveDiagnostic('FORMAT_DB');
  if (!url.password) throw new LiveDiagnostic('FORMAT_PASSWORD');
  const sslMode = url.searchParams.get('sslmode');
  if (sslMode && !['require', 'verify-ca', 'verify-full'].includes(sslMode)) throw new LiveDiagnostic('FORMAT_SSL');
  if (url.hash) throw new LiveDiagnostic('FORMAT_URI');
  url.searchParams.set('sslmode', 'verify-full');
  return url.toString();
}
