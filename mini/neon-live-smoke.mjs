import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes, createHash } from 'node:crypto';
import postgres from 'postgres';
import { PNG } from 'pngjs';
import { passwordDigest, totpCode } from './owner-auth.mjs';
import { LiveDiagnostic, categorize, diagnosticMessage } from './neon-live-diagnostics.mjs';
import { exportEncryptedPostgresBackup } from './postgres-backup.mjs';
import { openBackup } from './secure-backup.mjs';
import { verifyEvidenceArchive } from './evidence-archive.mjs';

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
let stage = 'FORMAT';
try {
  const connection = (await hiddenPrompt()).trim();
  let url;
  try { url = new URL(connection); } catch { throw new LiveDiagnostic('FORMAT'); }
  const sslMode = url.searchParams.get('sslmode');
  if (!['postgres:','postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
      url.username !== 'v05_runtime' || url.pathname !== '/neondb' || !url.password ||
      (sslMode && !['require','verify-ca','verify-full'].includes(sslMode))) throw new LiveDiagnostic('FORMAT');
  url.searchParams.set('sslmode','verify-full');
  const secureConnection = url.toString();
  stage = 'CONNECT';
  sql = postgres(secureConnection, { max:1, connect_timeout:10, ssl:'verify-full' });
  const [connected] = await sql`select current_user as username, current_database() as database`;
  if (connected?.username !== 'v05_runtime' || connected.database !== 'neondb') throw new LiveDiagnostic('ROLE');
  stage = 'MIGRATION';
  const [role] = await sql`select v05.runtime_owner_id() as owner_id,
    (select rolbypassrls from pg_roles where rolname=current_user) as bypass_rls,
    (select count(*)::int from pg_policies where schemaname='v05' and roles @> array['v05_runtime']::name[]) as policies`;
  if (role?.owner_id !== ownerId || role.bypass_rls) throw new LiveDiagnostic('ROLE');
  if (role.policies < 9) throw new LiveDiagnostic('MIGRATION');
  stage = 'PERMISSION';
  const [rights] = await sql`select
    (has_table_privilege(current_user,'v05.bookings','SELECT') and has_table_privilege(current_user,'v05.bookings','INSERT') and has_table_privilege(current_user,'v05.bookings','UPDATE')) as bookings,
    (has_table_privilege(current_user,'v05.invitations','SELECT') and has_table_privilege(current_user,'v05.invitations','INSERT') and has_table_privilege(current_user,'v05.invitations','UPDATE')) as invitations,
    (has_table_privilege(current_user,'v05.events','SELECT') and has_table_privilege(current_user,'v05.events','INSERT')) as events`;
  if (!rights.bookings || !rights.invitations || !rights.events) throw new LiveDiagnostic('PERMISSION');

  stage = 'SERVER';
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  async function start() {
    child = spawn(process.execPath, ['mini/server.mjs'], {
      cwd:new URL('..', import.meta.url).pathname,
      env:{ ...process.env, V05_MINI_STATIC:'1', V05_MINI_PORT:String(port), V05_MINI_HOST:'127.0.0.1',
        V05_PUBLIC_ORIGIN:'', V05_MINI_SEED:'0', V05_SERVERLESS:'0', V05_MINI_DOCKER_LOOPBACK:'0',
        V05_DATABASE_URL:secureConnection, V05_OWNER_ID:ownerId, V05_OWNER_AUTH:'1',
        V05_OWNER_PASSWORD_SCRYPT:passwordRecord, V05_OWNER_TOTP_BASE32:totpSecret },
      stdio:'ignore'
    });
    for (let i=0;i<80;i++) {
      if (child.exitCode !== null) break;
      try { if ((await fetch(`${origin}/api/mini/health`)).ok) return; } catch {}
      await pause(100);
    }
    throw new LiveDiagnostic('SERVER');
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
  stage = 'OWNER_AUTH';
  if ((await api('')).status !== 401) throw new LiveDiagnostic('OWNER_AUTH');
  const login = await api('/owner/login','POST',{password,code:totpCode(totpSecret)});
  if (login.status !== 200 || !login.cookie) throw new LiveDiagnostic('OWNER_AUTH');
  const cookie = login.cookie.split(';')[0];
  const before = await api('', 'GET', undefined, cookie);
  if (before.status !== 200) throw new LiveDiagnostic('OWNER_AUTH');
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
  stage = 'BOOKING';
  const harhoura = await api('/bookings','POST',sample('harhoura'),cookie);
  const marchica = await api('/bookings','POST',sample('marchica'),cookie);
  if (harhoura.status !== 201 || marchica.status !== 201) throw new LiveDiagnostic('BOOKING');
  const conflict = await api('/bookings','POST',sample('harhoura'),cookie);
  if (conflict.status !== 400) throw new LiveDiagnostic('BOOKING');
  stage = 'INVITATION';
  const invitation = await api('/invitations','POST',{bookingId:harhoura.body.booking.id,hours:24},cookie);
  if (invitation.status !== 201) throw new LiveDiagnostic('INVITATION');
  const opened = await api('/open','POST',{token:invitation.body.token,code:invitation.body.code});
  if (opened.status !== 200) throw new LiveDiagnostic('INVITATION');
  stage = 'PERSISTENCE';
  await stop();
  await start();
  const after = await api('', 'GET', undefined, cookie);
  if (after.status !== 200 || ![harhoura.body.booking.id,marchica.body.booking.id].every(id => after.body.bookings.some(b => b.id===id)) ||
      !after.body.invitations.some(i => i.id===invitation.body.invitation.id && i.status==='opened')) throw new LiveDiagnostic('PERSISTENCE');
  const [count] = await sql`select count(*)::int as bookings from v05.bookings where owner_id=${ownerId} and id in (${harhoura.body.booking.id},${marchica.body.booking.id})`;
  if (count.bookings !== 2) throw new LiveDiagnostic('PERSISTENCE');
  stage = 'SIGNATURE';
  const auth = { token:invitation.body.token, code:invitation.body.code };
  const guest = { groupTravel:'solo',childrenOwn:'',primary:{ firstName:'Amina', lastName:'Fictive', nationality:'Marocaine', birthDate:'1990-05-02', residenceCountry:'Maroc', residenceCity:'Rabat', phone:'+212600000000', email:'amina@example.invalid', documentType:'cin' }, adults:[], children:[] };
  const completed = await api('/guest/complete','POST',{...auth,guest,lang:'fr'});
  if (completed.status !== 200) throw new LiveDiagnostic('SIGNATURE');
  const context = await api('/guest/context','POST',{...auth,lang:'fr'});
  if (context.status !== 200) throw new LiveDiagnostic('SIGNATURE');
  const checks = Object.fromEntries(['accuracy','houseRules','noParties','neighbors','noSmoking','noVisitors','pool','cameras','reportIssues','damage','contract'].map(key=>[key,true]));
  const accepted = await api('/guest/accept','POST',{...auth,lang:'fr',ruleId:context.body.rules.id,checks});
  if (accepted.status !== 200) throw new LiveDiagnostic('SIGNATURE');
  const png = new PNG({width:220,height:80}); png.data.fill(255);
  for (let x=30;x<180;x++) for (let y=20;y<55;y++) if (Math.abs(y-(20+Math.floor((x-30)/5)))<3) {
    const n=(y*220+x)*4; png.data[n]=20; png.data[n+1]=30; png.data[n+2]=40;
  }
  const signature='data:image/png;base64,'+PNG.sync.write(png).toString('base64');
  const intentResult = await api('/guest/prepare-sign','POST',{...auth,signature,signer:'Amina Fictive',contentSha256:accepted.body.acceptance.contentSha256,generalChecks:{identityDeclared:true,contractRead:true,rulesRead:true},electronicConsent:true});
  if (intentResult.status !== 200) throw new LiveDiagnostic('SIGNATURE');
  const intent = intentResult.body.intent;
  const confirmed = await api('/guest/sign','POST',{...auth,signature,signer:'Amina Fictive',intentId:intent.id,contentSha256:intent.contentSha256,confirm:true});
  if (confirmed.status !== 201) throw new LiveDiagnostic('SIGNATURE');
  const reused = await api('/guest/sign','POST',{...auth,signature,signer:'Amina Fictive',intentId:intent.id,contentSha256:intent.contentSha256,confirm:true});
  if (reused.status !== 409) throw new LiveDiagnostic('SIGNATURE');
  stage = 'PDF_ACCESS';
  const evidenceId = invitation.body.invitation.id;
  const verified = await api(`/evidence/${evidenceId}/check`,'GET',undefined,cookie);
  if (verified.status !== 200 || !verified.body.valid) throw new LiveDiagnostic('PDF_ACCESS');
  const pdfResponse = await fetch(`${origin}/api/mini/evidence/${evidenceId}/pdf`,{headers:{Cookie:cookie}});
  const pdf = Buffer.from(await pdfResponse.arrayBuffer());
  if (pdfResponse.status !== 200) throw new LiveDiagnostic('PDF_ACCESS');
  stage = 'PDF_INTEGRITY';
  if (pdf.subarray(0,5).toString() !== '%PDF-' || createHash('sha256').update(pdf).digest('hex') !== verified.body.pdfSha256 ||
      pdfResponse.headers.get('x-document-sha256') !== verified.body.pdfSha256) throw new LiveDiagnostic('PDF_INTEGRITY');
  stage = 'BUNDLE_ACCESS';
  const bundleResponse = await fetch(`${origin}/api/mini/evidence/${evidenceId}/bundle`,{headers:{Cookie:cookie}});
  const bundle = Buffer.from(await bundleResponse.arrayBuffer());
  if (bundleResponse.status !== 200) throw new LiveDiagnostic('BUNDLE_ACCESS');
  stage = 'BUNDLE_INTEGRITY';
  if (bundleResponse.headers.get('x-evidence-sha256') !== createHash('sha256').update(bundle).digest('hex')) throw new LiveDiagnostic('BUNDLE_INTEGRITY');
  try { verifyEvidenceArchive(bundle, verified.body.pdfSha256); }
  catch { throw new LiveDiagnostic('BUNDLE_INTEGRITY'); }
  stage = 'BACKUP';
  const phrase = 'Phrase fictive de test V05 uniquement, longue et locale';
  const archive = await exportEncryptedPostgresBackup({databaseUrl:secureConnection,ownerId,passphrase:phrase});
  const {snapshot} = openBackup(archive,phrase);
  if (!snapshot.invitations.some(i=>i.id===evidenceId && i.signed?.pdfSha256===verified.body.pdfSha256) || archive.includes(Buffer.from('Amina Fictive'))) throw new LiveDiagnostic('BACKUP');
  await stop(); await start();
  const old = await api(`/evidence/${evidenceId}/check`,'GET',undefined,cookie);
  if (old.status !== 200 || old.body.pdfSha256 !== verified.body.pdfSha256) throw new LiveDiagnostic('PERSISTENCE');
  await stop();
  console.log('PASS : réservations et invitation Neon, signature fictive, PDF privé, preuve, sauvegarde chiffrée et intégrité après redémarrage.');
} catch (error) {
  console.error(`FAIL : ${diagnosticMessage(categorize(error,stage))}`);
  console.error('Aucune connexion, valeur secrète ou donnée personnelle n’a été affichée.');
  process.exitCode = 1;
} finally {
  if (child) { child.kill('SIGINT'); await Promise.race([new Promise(resolve=>child.once('exit',resolve)),pause(3000)]); }
  await sql?.end();
}
