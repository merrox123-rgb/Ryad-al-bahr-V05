import { createPostgresStorage } from './postgres-storage.mjs';
import { defaultRules } from './agreement.mjs';
import { signedRecord } from './evidence.mjs';
import { sealBackup, openBackup } from './secure-backup.mjs';
import { isDeepStrictEqual } from 'node:util';

const empty = () => ({ bookings:[], invitations:[], rules:structuredClone(defaultRules) });
const tables = ['properties','bookings','invitations','contracts','events','rules_state','private_objects','owner_sessions','owner_login_gate'];

function checkEvidence(snapshot) {
  for (const invitation of snapshot.invitations) {
    if (invitation.signed) signedRecord(snapshot, invitation);
  }
}
function canonical(snapshot) {
  return {
    bookings:[...snapshot.bookings].sort((a,b)=>a.id.localeCompare(b.id)),
    invitations:[...snapshot.invitations].sort((a,b)=>a.id.localeCompare(b.id)),
    rules:snapshot.rules
  };
}

function storage(databaseUrl, ownerId) {
  return createPostgresStorage({ databaseUrl, ownerId, empty });
}

export async function exportEncryptedPostgresBackup({ databaseUrl, ownerId, passphrase }) {
  const db = storage(databaseUrl, ownerId);
  try {
    await db.assertSafeRole();
    const snapshot = await db.serialized(() => db.readData());
    checkEvidence(snapshot);
    return sealBackup({ ...snapshot, ownerId }, passphrase);
  } finally { await db.close(); }
}

export async function restoreEncryptedPostgresBackupToEmpty({ databaseUrl, ownerId, archive, passphrase, onStage = () => {} }) {
  onStage('DECRYPT');
  const { snapshot, sha256 } = openBackup(archive, passphrase);
  if (snapshot.ownerId !== ownerId) throw Error('Sauvegarde destinée à un autre propriétaire.');
  onStage('EVIDENCE');
  checkEvidence(snapshot);
  const db = storage(databaseUrl, ownerId);
  try {
    onStage('ROLE');
    await db.assertSafeRole();
    await db.serialized(async tx => {
      onStage('EMPTY');
      for (const table of tables) {
        const [{ count }] = await tx.unsafe(`select count(*)::int as count from v05.${table} where owner_id = $1`, [ownerId]);
        if (count !== 0) throw Error('Restauration refusée : base cible non vide.');
      }
      onStage('IMPORT');
      await db.saveData(snapshot);
    });
    onStage('READBACK');
    const restored = await db.serialized(() => db.readData());
    checkEvidence(restored);
    onStage('COMPARE');
    if (!isDeepStrictEqual(canonical(restored), canonical(snapshot))) throw Error('Restauration non identique.');
    return { sha256, bookings:restored.bookings.length, invitations:restored.invitations.length };
  } finally { await db.close(); }
}
