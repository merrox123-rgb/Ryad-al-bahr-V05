import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportEncryptedPostgresBackup } from './postgres-backup.mjs';
import { saveVerifiedBackup } from './neon-backup-file.mjs';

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

try {
  console.log('RYAD — V05 — Neon PostgreSQL applicatif');
  console.log('Fonction : lecture du projet Neon V05 par le rôle v05_runtime pour exporter une sauvegarde chiffrée.');
  console.log('Saisie : cette fenêtre Terminal privée. Validité : jusqu’à rotation du mot de passe Neon.');
  console.log('Conservation : gestionnaire privé uniquement ; révocation par rotation du rôle v05_runtime dans Neon.');
  const connection = (await hiddenPrompt('RYAD — V05 — Neon PostgreSQL applicatif')).trim();
  let url;
  try { url = new URL(connection); } catch { throw Error('Connexion Neon V05 invalide.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
      url.username !== 'v05_runtime' || url.pathname !== '/neondb' || !url.password) throw Error('Rôle ou projet Neon V05 inattendu.');
  url.searchParams.set('sslmode', 'verify-full');

  console.log('RYAD — V05 — Coffre des sauvegardes');
  console.log('Fonction : chiffrer cette archive avec AES-256-GCM ; elle sera inutilisable sans cette phrase.');
  console.log('Saisie : cette fenêtre Terminal privée. Validité : tant que des archives chiffrées avec elle doivent être restaurées.');
  console.log('Conservation : gestionnaire privé et copie de récupération hors ligne ; révocation seulement après remplacement des archives nécessaires.');
  const passphrase = await hiddenPrompt('RYAD — V05 — Coffre des sauvegardes');
  if (passphrase.length < 20) throw Error('Phrase de sauvegarde trop courte.');
  const archive = await exportEncryptedPostgresBackup({ databaseUrl:url.toString(), ownerId, passphrase });
  const result = await saveVerifiedBackup({ archive, passphrase, directory:resolve(root, '.ryad-local/v05-neon-backups') });
  console.log(`PASS : sauvegarde chiffrée et relue (${result.bookings} réservations, ${result.invitations} invitations).`);
  console.log(`Archive : ${result.path}`);
  console.log(`SHA-256 du contenu : ${result.sha256}`);
} catch {
  console.error('FAIL : sauvegarde non terminée. Aucun détail de connexion ou secret affiché.');
  process.exitCode = 1;
}
