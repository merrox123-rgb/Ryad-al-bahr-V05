import { chmod, lstat, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { openBackup } from './secure-backup.mjs';

export async function saveVerifiedBackup({ archive, passphrase, directory, now = new Date() }) {
  const checked = openBackup(archive, passphrase);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const info = await lstat(directory);
  if (!info.isDirectory() || info.isSymbolicLink()) throw Error('Dossier de sauvegarde non sûr.');
  await chmod(directory, 0o700);
  const stamp = now.toISOString().replaceAll(/[:.]/g, '-');
  const path = join(directory, `v05-neon-${stamp}-${randomBytes(4).toString('hex')}.v05enc`);
  try {
    await writeFile(path, archive, { flag: 'wx', mode: 0o600 });
    const reread = openBackup(await readFile(path), passphrase);
    if (reread.sha256 !== checked.sha256) throw Error('Sauvegarde écrite incohérente.');
    return { path, sha256: checked.sha256, bookings: checked.snapshot.bookings.length, invitations: checked.snapshot.invitations.length };
  } catch (error) {
    await unlink(path).catch(() => {});
    throw error;
  }
}
