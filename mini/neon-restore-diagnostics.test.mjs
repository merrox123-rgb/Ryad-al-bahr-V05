import test from 'node:test';
import assert from 'node:assert/strict';
import { RestoreDiagnostic, classifyRestoreFailure, restoreDiagnosticMessage } from './neon-restore-diagnostics.mjs';
import { restoreArchiveIsolated } from './neon-restore-isolated.mjs';

test('diagnostic restauration : étapes et codes SQL classés sans détail sensible', async () => {
  assert.equal(classifyRestoreFailure(new RestoreDiagnostic('DECRYPT')), 'DECRYPT');
  assert.equal(classifyRestoreFailure({ code:'42501', message:'secret' }, 'IMPORT'), 'PERMISSION');
  assert.equal(classifyRestoreFailure({ code:'23503', message:'secret' }, 'IMPORT'), 'CONSTRAINT');
  assert.equal(classifyRestoreFailure({ code:'42P01', message:'secret' }, 'IMPORT'), 'MIGRATION');
  assert.equal(classifyRestoreFailure(Error('secret'), 'COMPARE'), 'COMPARE');
  for (const category of ['DECRYPT','PERMISSION','CONSTRAINT','MIGRATION','COMPARE'])
    assert.doesNotMatch(restoreDiagnosticMessage(category), /secret|postgres:\/\//);
  await assert.rejects(restoreArchiveIsolated({archive:Buffer.from('invalide'),passphrase:'Phrase fictive suffisamment longue'}),
    { category:'DECRYPT' });
});
