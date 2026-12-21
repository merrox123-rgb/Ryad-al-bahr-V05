import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBackupConnection } from './neon-backup-connection.mjs';

const prefix = 'postgresql://v05_runtime:synthetic@ep-example.neon.tech/neondb';

test('connexion sauvegarde : URL Neon valide, TLS renforcé sans exposer le secret', () => {
  const result = parseBackupConnection(`${prefix}?sslmode=require`);
  assert.equal(new URL(result).searchParams.get('sslmode'), 'verify-full');
  assert.throws(() => parseBackupConnection('synthetic'), { category:'FORMAT_URI' });
  assert.throws(() => parseBackupConnection('psql '+prefix), { category:'FORMAT_URI' });
  assert.throws(() => parseBackupConnection('https://ep-example.neon.tech/neondb'), { category:'FORMAT_SCHEME' });
  assert.throws(() => parseBackupConnection('postgresql://other:synthetic@ep-example.neon.tech/neondb'), { category:'FORMAT_ROLE' });
  assert.throws(() => parseBackupConnection('postgresql://v05_runtime:synthetic@ep-example.neon.tech/postgres'), { category:'FORMAT_DB' });
  assert.throws(() => parseBackupConnection('postgresql://v05_runtime@ep-example.neon.tech/neondb'), { category:'FORMAT_PASSWORD' });
  assert.throws(() => parseBackupConnection(`${prefix}?sslmode=disable`), { category:'FORMAT_SSL' });
  assert.throws(() => parseBackupConnection('postgresql://v05_runtime:synthetic@other.example/neondb'), { category:'FORMAT_HOST' });
});
