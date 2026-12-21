import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { openBackup } from './secure-backup.mjs';
import { restoreEncryptedPostgresBackupToEmpty } from './postgres-backup.mjs';
import { RestoreDiagnostic, classifyRestoreFailure } from './neon-restore-diagnostics.mjs';

const ownerId = '05000000-0000-4000-8000-000000000005';
const migrations = [
  '../neon/migrations/202612190001_v05_closed.sql',
  '../supabase/migrations/202612190002_v05_booking_overlap.sql',
  '../neon/migrations/202612190003_v05_runtime.sql',
  '../neon/migrations/202612190004_v05_owner_sessions.sql',
  '../neon/migrations/202612190005_v05_runtime_role.sql',
  '../neon/migrations/202612190006_v05_signed_lock.sql'
];

function docker(args, input, env, category='DOCKER') {
  const result = spawnSync('docker', args, {
    input, env:env || process.env, encoding:'utf8', timeout:90_000, maxBuffer:2_000_000
  });
  if (result.error || result.status !== 0) throw new RestoreDiagnostic(category);
  return result.stdout.trim();
}

export async function restoreArchiveIsolated({ archive, passphrase }) {
  let stage = 'DECRYPT';
  let opened;
  try { opened = openBackup(archive, passphrase); }
  catch { throw new RestoreDiagnostic('DECRYPT'); }
  if (opened.snapshot.ownerId !== ownerId) throw new RestoreDiagnostic('OWNER');
  const password = randomBytes(32).toString('hex');
  const name = `v05-restore-${randomBytes(6).toString('hex')}`;
  let started = false;
  try {
    docker(['run','--rm','-d','--name',name,'--tmpfs','/var/lib/postgresql/data:rw,nosuid,size=1g',
      '--security-opt','no-new-privileges','-p','127.0.0.1::5432',
      '-e','POSTGRES_PASSWORD','postgres:17-alpine'], undefined, { ...process.env, POSTGRES_PASSWORD:password });
    started = true;
    stage = 'POSTGRES';
    let ready = false;
    for (let attempt=0;attempt<60;attempt++) {
      const probe = spawnSync('docker',['exec',name,'pg_isready','-U','postgres'],{encoding:'utf8',timeout:5000});
      if (probe.status === 0) { ready = true; break; }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!ready) throw new RestoreDiagnostic('POSTGRES');
    stage = 'MIGRATION';
    const sql = (await Promise.all(migrations.map(path => readFile(new URL(path, import.meta.url), 'utf8')))).join('\n');
    docker(['exec','-i',name,'psql','-U','postgres','-v','ON_ERROR_STOP=1'],
      `${sql}\nalter role v05_runtime login password '${password}';\n`,undefined,'MIGRATION');
    stage = 'PORT';
    const mapped = docker(['port',name,'5432/tcp'],undefined,undefined,'PORT');
    const port = Number(mapped.match(/127\.0\.0\.1:(\d+)/)?.[1]);
    if (!Number.isInteger(port) || port < 1) throw new RestoreDiagnostic('PORT');
    const databaseUrl = `postgres://v05_runtime:${password}@127.0.0.1:${port}/postgres`;
    stage = 'ROLE';
    const result = await restoreEncryptedPostgresBackupToEmpty({ databaseUrl, ownerId, archive, passphrase, onStage:value => { stage = value; } });
    stage = 'COMPARE';
    if (result.sha256 !== opened.sha256) throw new RestoreDiagnostic('COMPARE');
    return { bookings:result.bookings, invitations:result.invitations, sha256:result.sha256 };
  } catch (error) {
    throw new RestoreDiagnostic(classifyRestoreFailure(error, stage));
  } finally {
    if (started) {
      try { docker(['stop','--time','2',name]); } catch { /* arrêt best effort ; le nom aléatoire reste identifiable */ }
    }
  }
}
