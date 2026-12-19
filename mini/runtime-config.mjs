export function runtimeConfig(env = process.env) {
  const port = Number(env.V05_MINI_PORT || 4305);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Port V05 invalide.');
  const publicOrigin = env.V05_PUBLIC_ORIGIN || `http://127.0.0.1:${Number(env.V05_MINI_PUBLIC_PORT || port)}`;
  const url = new URL(publicOrigin);
  if (url.origin !== publicOrigin || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Origine publique V05 invalide.');
  const local = url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (!local && url.protocol !== 'https:') throw Error('Une origine V05 distante exige HTTPS.');
  if (!local && env.V05_OWNER_AUTH !== '1') throw Error('Une origine V05 distante exige l’authentification propriétaire.');
  if (!local && env.V05_MINI_SEED === '1') throw Error('Jeu de démonstration refusé sur une origine distante.');
  return { port, allowedOrigin: url.origin, allowedHosts: new Set([url.host, `127.0.0.1:${port}`]), secureCookie: !local };
}
