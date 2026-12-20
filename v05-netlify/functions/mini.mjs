// Adaptateur Netlify V05. La logique métier reste dans mini/server.mjs.
// Aucun identifiant ou secret n'est exposé au navigateur par ce module.
process.env.V05_SERVERLESS = '1';
process.env.V05_MINI_STATIC = '1';

const { handleRequest } = await import('../../mini/server.mjs');

export const config = { path: ['/api/mini', '/api/mini/*'] };

export default async function mini(request) {
  const url = new URL(request.url);
  const chunks = [];
  const headers = Object.fromEntries(request.headers.entries());
  headers.host = url.host;
  const size = Number(request.headers.get('content-length') || 0);
  if (size > 600000) return new Response('Requête trop grande.', { status: 413 });
  const incoming = [];
  let incomingLength = 0;
  if (request.body) for await (const chunk of request.body) {
    incomingLength += chunk.length;
    if (incomingLength > 600000) return new Response('Requête trop grande.', { status: 413 });
    incoming.push(Buffer.from(chunk));
  }
  const input = Buffer.concat(incoming, incomingLength);
  const req = {
    url: url.pathname + url.search,
    method: request.method,
    headers,
    // Ne pas utiliser un en-tête transmis par le client comme IP de confiance.
    socket: { remoteAddress: 'netlify' },
    async *[Symbol.asyncIterator]() { if (input.length) yield input; },
  };
  let status = 200;
  const outputHeaders = new Headers();
  const res = {
    setHeader(name, value) { outputHeaders.set(name, String(value)); },
    writeHead(code, values = {}) {
      status = code;
      for (const [name, value] of Object.entries(values)) outputHeaders.set(name, String(value));
    },
    write(value) { if (value != null) chunks.push(Buffer.from(value)); },
    end(value) { if (value != null) chunks.push(Buffer.from(value)); },
  };
  await handleRequest(req, res);
  return new Response(Buffer.concat(chunks), { status, headers: outputHeaders });
}
