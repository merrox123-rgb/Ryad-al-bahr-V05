import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sealBackup, openBackup } from './secure-backup.mjs';
import { saveVerifiedBackup } from './neon-backup-file.mjs';

test('export chiffré : fichier privé, lecture et absence d’écrasement', async t => {
  const parent = await mkdtemp(join(tmpdir(), 'v05-neon-backup-'));
  t.after(() => rm(parent, { recursive:true, force:true }));
  const passphrase = 'Phrase longue totalement fictive pour le test V05';
  const snapshot = { bookings:[{ id:'fictif' }], invitations:[], rules:[] };
  const archive = sealBackup(snapshot, passphrase);
  const directory = join(parent, 'archives');
  const first = await saveVerifiedBackup({ archive, passphrase, directory });
  const second = await saveVerifiedBackup({ archive, passphrase, directory });
  assert.notEqual(first.path, second.path);
  assert.equal((await stat(first.path)).mode & 0o777, 0o600);
  assert.equal((await stat(directory)).mode & 0o777, 0o700);
  assert.deepEqual(openBackup(await readFile(first.path), passphrase).snapshot, snapshot);
  assert.equal(first.bookings, 1);
  await assert.rejects(saveVerifiedBackup({ archive, passphrase:'Phrase incorrecte mais assez longue', directory }));
});
