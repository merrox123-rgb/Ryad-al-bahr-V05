import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { passwordDigest, totpCode } from './owner-auth.mjs';

const ownerId = '05000000-0000-4000-8000-000000000005';
const password = 'MotDePasseFictif-PourTests-Uniquement';
const totpSecret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const salt = '11223344556677889900aabbccddeeff';
const passwordRecord = `scrypt:${salt}:${passwordDigest(password,salt)}`;

async function hiddenPrompt() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw Error('Saisie privée dans Terminal requise.');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write('Connexion applicative Neon (saisie masquée) : ');
  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => { process.stdin.off('data', onData); process.stdin.setRawMode(false); process.stdin.pause(); };
    const onData = bytes => {
      for (const character of bytes.toString('utf8')) {
        if (character === '\u0003') { cleanup(); reject(Error('Annulé.')); return; }
        if (character === '\r' || character === '\n') { cleanup(); process.stdout.write('\n'); resolve(value); return; }
        if (character === '\u007f') value = value.slice(0, -1);
        else value += character;
      }
    };
    process.stdin.on('data', onData);
  });
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const date = value => value.toISOString().slice(0, 10);

console.log('RYAD — V05 — Neon PostgreSQL applicatif');
console.log('Fonction : test fictif de la persistance V05 avec le rôle v05_runtime, sans déploiement.');
console.log('Saisie : cette invite privée du Terminal. Validité : jusqu’à rotation du rôle dans Neon.');
console.log('Conservation : gestionnaire de mots de passe uniquement ; aucune sauvegarde locale de cette connexion. Révocation : Reset password ou NOLOGIN dans Neon.');

let child;
let sql;
try {
  const connection = await hiddenPrompt();
  const url = new URL(connection);
  if (!['postgres:','postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
      url.username !== 'v05_runtime' || url.pathname !== '/neondb' || !url.password ||
      url.searchParams.get('sslmode') !== 'require') throw Error('Connexion applicative V05 attendue.');
  sql = postgres(connection, { max:1, connect_timeout:10, ssl:'require' });
  const [role] = await sql`select current_user as username, v05.runtime_owner_id() as owner_id,
    (select rolbypassrls from pg_roles where rolname=current_user) as bypass_rls`;
  if (role?.username !== 'v05_runtime' || role.owner_id !== ownerId || role.bypass_rls) throw Error('Rôle V05 restreint non confirmé.');

  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  async function start() {
    child = spawn(process.execPath, ['mini/server.mjs'], {
      cwd:new URL('..', import.meta.url).pathname,
      env:{ ...process.env, V05_MINI_STATIC:'1', V05_MINI_PORT:String(port), V05_MINI_HOST:'127.0.0.1',
        V05_PUBLIC_ORIGIN:'', V05_MINI_SEED:'0', V05_SERVERLESS:'0', V05_MINI_DOCKER_LOOPBACK:'0',
        V05_DATABASE_URL:connection, V05_OWNER_ID:ownerId, V05_OWNER_AUTH:'1',
        V05_OWNER_PASSWORD_SCRYPT:passwordRecord, V05_OWNER_TOTP_BASE32:totpSecret },
      stdio:'ignore'
    });
    for (let i=0;i<80;i++) {
      if (child.exitCode !== null) break;
      try { if ((await fetch(`${origin}/api/mini/health`)).ok) return; } catch {}
      await pause(100);
    }
    throw Error('Démarrage du serveur V05 impossible.');
  }
  async function stop() {
    if (!child) return;
    const running = child;
    child = null;
    running.kill('SIGINT');
    await Promise.race([new Promise(resolve => running.once('exit', resolve)), pause(6000).then(() => { throw Error('Arrêt du serveur expiré.'); })]);
  }
  async function api(path, method='GET', payload, cookie='') {
    const result = await fetch(`${origin}/api/mini${path}`, { method,
      headers:{ ...(payload ? {'Content-Type':'application/json',Origin:origin} : {}), ...(cookie ? {Cookie:cookie} : {}) },
      body:payload ? JSON.stringify(payload) : undefined });
    return { status:result.status, body:await result.json(), cookie:result.headers.get('set-cookie') };
  }

  await start();
  if ((await api('')).status !== 401) throw Error('Accès propriétaire anonyme non refusé.');
  const login = await api('/owner/login','POST',{password,code:totpCode(totpSecret)});
  if (login.status !== 200 || !login.cookie) throw Error('Connexion propriétaire fictive refusée.');
  const cookie = login.cookie.split(';')[0];
  const before = await api('', 'GET', undefined, cookie);
  if (before.status !== 200) throw Error('Lecture propriétaire refusée.');
  const existing = before.body.bookings || [];
  let arrival, departure;
  for (let i=0;i<100;i++) {
    const offset = 1000 + randomBytes(4).readUInt32BE() % 18000;
    const day = new Date(Date.UTC(2030,0,1) + offset*86400000);
    arrival = date(day);
    departure = date(new Date(day.getTime()+2*86400000));
    if (!existing.some(b => b.status !== 'cancelled' && arrival < b.departure && b.arrival < departure)) break;
    if (i === 99) throw Error('Aucune date fictive disponible.');
  }
  const sample = propertyId => ({ propertyId, source:'direct', firstName:'Amina', lastName:'Fictive',
    phone:'+212600000000', email:'amina@example.invalid', arrival, departure, adults:1, children:0,
    totalMad:1500, depositMad:0, cancellation:'Conditions fictives de test.', status:'confirmed' });
  const harhoura = await api('/bookings','POST',sample('harhoura'),cookie);
  const marchica = await api('/bookings','POST',sample('marchica'),cookie);
  if (harhoura.status !== 201 || marchica.status !== 201) throw Error('Création fictive dans Neon refusée.');
  const conflict = await api('/bookings','POST',sample('harhoura'),cookie);
  if (conflict.status !== 400) throw Error('Chevauchement non refusé.');
  const invitation = await api('/invitations','POST',{bookingId:harhoura.body.booking.id,hours:24},cookie);
  if (invitation.status !== 201) throw Error('Invitation Neon non créée.');
  const opened = await api('/open','POST',{token:invitation.body.token,code:invitation.body.code});
  if (opened.status !== 200) throw Error('Invitation Neon non ouverte.');
  await stop();
  await start();
  const after = await api('', 'GET', undefined, cookie);
  if (after.status !== 200 || ![harhoura.body.booking.id,marchica.body.booking.id].every(id => after.body.bookings.some(b => b.id===id)) ||
      !after.body.invitations.some(i => i.id===invitation.body.invitation.id && i.status==='opened')) throw Error('Persistance après redémarrage non confirmée.');
  const [count] = await sql`select count(*)::int as bookings from v05.bookings where owner_id=${ownerId} and id in (${harhoura.body.booking.id},${marchica.body.booking.id})`;
  if (count.bookings !== 2) throw Error('Écriture PostgreSQL distante non confirmée.');
  await stop();
  console.log('PASS : 2 réservations fictives, 2 logements, chevauchement refusé, invitation ouverte, données conservées après redémarrage.');
} catch {
  console.error('FAIL : test V05 interrompu. Vérifiez le rôle applicatif, la connexion privée et l’état Neon. Aucun secret n’a été affiché.');
  process.exitCode = 1;
} finally {
  if (child) { child.kill('SIGINT'); await Promise.race([new Promise(resolve=>child.once('exit',resolve)),pause(3000)]); }
  await sql?.end();
}
