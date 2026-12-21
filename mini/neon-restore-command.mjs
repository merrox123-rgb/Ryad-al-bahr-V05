import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { restoreArchiveIsolated } from './neon-restore-isolated.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const directory = resolve(root, '.ryad-local/v05-neon-backups');

function hiddenPrompt() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw Error('Terminal privé requis.');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write('RYAD — V05 — Coffre des sauvegardes : ');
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
  const files = (await readdir(directory)).filter(name => /^v05-neon-[0-9TZ-]+-[a-f0-9]{8}\.v05enc$/.test(name));
  if (files.length !== 1) throw Error('Une seule archive attendue pour ce contrôle.');
  const path = join(directory, files[0]);
  if (!(await stat(path)).isFile()) throw Error('Archive non régulière.');
  const archive = await readFile(path);
  console.log(`Archive chiffrée : ${files[0]}`);
  console.log(`SHA-256 du fichier chiffré : ${createHash('sha256').update(archive).digest('hex')}`);
  console.log('Restauration : PostgreSQL 17 temporaire local, données en mémoire, port 127.0.0.1 ; Neon inchangé.');
  console.log('RYAD — V05 — Coffre des sauvegardes (secret existant)');
  console.log('Fonction : déchiffrer et vérifier cette archive dans un conteneur isolé.');
  console.log('Saisie : cette fenêtre Terminal privée. Validité : tant que cette archive doit être restaurée.');
  console.log('Conservation : gestionnaire privé et copie de récupération hors ligne ; révocation après remplacement des archives nécessaires.');
  const passphrase = await hiddenPrompt();
  const result = await restoreArchiveIsolated({ archive, passphrase });
  console.log(`PASS : restauration isolée vérifiée (${result.bookings} réservations, ${result.invitations} invitations).`);
  console.log(`SHA-256 du contenu : ${result.sha256}`);
} catch {
  console.error('FAIL : restauration isolée non terminée. Aucun secret ni contenu personnel affiché.');
  process.exitCode = 1;
}
