import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { sealBackup, openBackup } from './secure-backup.mjs';

const dataPath = process.env.V05_MINI_DATA_PATH || '/data/data.json';
const command = process.argv[2];
const source = process.argv[3];
const sha = value => createHash('sha256').update(value).digest('hex');
async function stdin() { const chunks=[]; for await(const chunk of process.stdin) chunks.push(chunk); return Buffer.concat(chunks); }
function backupName(value) { if(!/^v05-secure-[0-9TZ-]+\.v05enc$/.test(value||'')) throw Error('Nom de sauvegarde chiffrée invalide.'); return value; }
function valid(bytes) {
  const data = JSON.parse(bytes.toString('utf8'));
  if (!data || !Array.isArray(data.bookings) || !Array.isArray(data.invitations) || (data.rules !== undefined && !Array.isArray(data.rules))) throw Error('Format de données V05 MINI invalide.');
  return bytes;
}
async function absent(path) { try { await stat(path); return false; } catch (error) { if (error.code === 'ENOENT') return true; throw error; } }
async function install(bytes) {
  if (!await absent(dataPath)) throw Error('Volume non vide : aucune donnée remplacée.');
  await mkdir(dirname(dataPath), { recursive: true, mode: 0o700 });
  const temp = `${dataPath}.import-${process.pid}`;
  await writeFile(temp, valid(bytes), { flag: 'wx', mode: 0o600 });
  await rename(temp, dataPath);
}
if (command === 'migrate') {
  if (!await absent(dataPath)) process.stdout.write('Volume déjà initialisé.\n');
  else if (await absent('/import/data.json')) process.stdout.write('Aucune donnée locale à importer.\n');
  else { await install(await readFile('/import/data.json')); process.stdout.write('Données V05 locales importées.\n'); }
} else if (command === 'migrate-stdin') {
  if (!await absent(dataPath)) process.stdout.write('Volume déjà initialisé.\n');
  else { const chunks = []; for await (const chunk of process.stdin) chunks.push(chunk); await install(Buffer.concat(chunks)); process.stdout.write('Données V05 locales importées.\n'); }
} else if (command === 'export') {
  process.stdout.write(valid(await readFile(dataPath)));
} else if (command === 'restore') {
  if (!source || !/^v05-mini-[0-9T-Z]+\.json$/.test(source)) throw Error('Nom de sauvegarde invalide.');
  const bytes = await readFile(`/backup/${source}`);
  await install(bytes);
  process.stdout.write(`Restauration vérifiée : ${sha(bytes)}\n`);
} else if (command === 'restore-stdin') {
  const chunks = []; for await (const chunk of process.stdin) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  await install(bytes);
  process.stdout.write(`Restauration vérifiée : ${sha(bytes)}\n`);
} else if (command === 'backup-encrypted') {
  const phrase=(await stdin()).toString('utf8');
  const snapshot=JSON.parse(valid(await readFile(dataPath)));
  process.stdout.write(sealBackup(snapshot,phrase));
} else if (command === 'verify-encrypted') {
  const phrase=(await stdin()).toString('utf8');
  const result=openBackup(await readFile(`/backup/${backupName(source)}`),phrase);
  valid(Buffer.from(JSON.stringify(result.snapshot)));
  process.stdout.write(`Sauvegarde chiffrée vérifiée : ${result.sha256}\n`);
} else if (command === 'restore-encrypted') {
  const phrase=(await stdin()).toString('utf8');
  const result=openBackup(await readFile(`/backup/${backupName(source)}`),phrase);
  const bytes=valid(Buffer.from(JSON.stringify(result.snapshot)));
  await install(bytes);
  if(sha(await readFile(dataPath))!==sha(bytes)) throw Error('Restauration non vérifiée.');
  process.stdout.write(`Restauration isolée vérifiée : ${result.sha256}\n`);
} else if (command === 'digest') {
  process.stdout.write(`${sha(valid(await readFile(dataPath)))}\n`);
} else throw Error('Commande inconnue.');
