import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportEncryptedPostgresBackup } from './postgres-backup.mjs';
import { saveVerifiedBackup } from './neon-backup-file.mjs';
import { parseBackupConnection } from './neon-backup-connection.mjs';
import { LiveDiagnostic, categorize, diagnosticMessage } from './neon-live-diagnostics.mjs';
import postgres from 'postgres';

const ownerId = '05000000-0000-4000-8000-000000000005';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

function hiddenPrompt(label) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw Error('Terminal interactif privé requis.');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write(`${label} : `);
  return new Promise((resolvePrompt, reject) => {
    let value = '';
    const cleanup = () => { process.stdin.off('data', onData); process.stdin.setRawMode(false); process.stdin.pause(); };
    const onData = bytes => {
      for (const character of bytes.toString('utf8')) {
        if (character === '\u0003') { cleanup(); reject(Error('Annulé.')); return; }
        if (character === '\r' || character === '\n') { cleanup(); process.stdout.write('\n'); resolvePrompt(value); return; }
        if (character === '\u007f') value = value.slice(0, -1);
        else value += character;
      }
    };
    process.stdin.on('data', onData);
  });
}

let stage = 'FORMAT';
let sql;
try {
  console.log('RYAD — V05 — Neon PostgreSQL applicatif');
  console.log('Fonction : lecture du projet Neon V05 par le rôle v05_runtime pour exporter une sauvegarde chiffrée.');
  console.log('Saisie : cette fenêtre Terminal privée. Validité : jusqu’à rotation du mot de passe Neon.');
  console.log('Conservation : gestionnaire privé uniquement ; révocation par rotation du rôle v05_runtime dans Neon.');
  const connection = parseBackupConnection(await hiddenPrompt('RYAD — V05 — Neon PostgreSQL applicatif'));
  stage = 'CONNECT';
  sql = postgres(connection, { max:1, connect_timeout:10, ssl:'verify-full', prepare:false });
  const [connected] = await sql`select current_user as username, current_database() as database`;
  if (connected?.username !== 'v05_runtime' || connected?.database !== 'neondb') throw new LiveDiagnostic('ROLE');
  stage = 'MIGRATION';
  const [schema] = await sql`select v05.runtime_owner_id() as owner_id,
    (select count(*)::int from pg_policies where schemaname='v05' and roles @> array['v05_runtime']::name[]) as policies`;
  if (schema?.owner_id !== ownerId) throw new LiveDiagnostic('ROLE');
  if (schema.policies < 9) throw new LiveDiagnostic('MIGRATION');
  stage = 'PERMISSION';
  const [rights] = await sql`select
    has_table_privilege(current_user,'v05.bookings','SELECT') as bookings,
    has_table_privilege(current_user,'v05.invitations','SELECT') as invitations,
    has_table_privilege(current_user,'v05.contracts','SELECT') as contracts,
    has_table_privilege(current_user,'v05.private_objects','SELECT') as documents`;
  if (!rights?.bookings || !rights.invitations || !rights.contracts || !rights.documents) throw new LiveDiagnostic('PERMISSION');
  await sql.end();
  sql = null;
  console.log('PASS : format, TLS, rôle, migrations et permissions de lecture vérifiés.');

  console.log('RYAD — V05 — Coffre des sauvegardes');
  console.log('Fonction : chiffrer cette archive avec AES-256-GCM ; elle sera inutilisable sans cette phrase.');
  console.log('Saisie : cette fenêtre Terminal privée. Validité : tant que des archives chiffrées avec elle doivent être restaurées.');
  console.log('Conservation : gestionnaire privé et copie de récupération hors ligne ; révocation seulement après remplacement des archives nécessaires.');
  const passphrase = await hiddenPrompt('RYAD — V05 — Coffre des sauvegardes');
  if (passphrase.length < 20) throw Error('Phrase de sauvegarde trop courte.');
  stage = 'BACKUP';
  const archive = await exportEncryptedPostgresBackup({ databaseUrl:connection, ownerId, passphrase });
  const result = await saveVerifiedBackup({ archive, passphrase, directory:resolve(root, '.ryad-local/v05-neon-backups') });
  console.log(`PASS : sauvegarde chiffrée et relue (${result.bookings} réservations, ${result.invitations} invitations).`);
  console.log(`Archive : ${result.path}`);
  console.log(`SHA-256 du contenu : ${result.sha256}`);
} catch (error) {
  console.error(`FAIL : ${diagnosticMessage(categorize(error, stage))}`);
  console.error('Aucun détail de connexion ou secret affiché.');
  process.exitCode = 1;
} finally {
  await sql?.end().catch(() => {});
}
