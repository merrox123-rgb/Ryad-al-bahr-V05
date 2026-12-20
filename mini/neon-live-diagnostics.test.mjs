import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveDiagnostic, categorize, diagnosticMessage } from './neon-live-diagnostics.mjs';

test('classe les erreurs PostgreSQL et TLS sans exposer le message brut', () => {
  const samples = [
    ['28P01', 'AUTH'], ['28000', 'AUTH'],
    ['42501', 'PERMISSION'], ['44000', 'PERMISSION'],
    ['42P01', 'MIGRATION'], ['42883', 'MIGRATION'],
    ['ERR_TLS_CERT_ALTNAME_INVALID', 'TLS'], ['SELF_SIGNED_CERT_IN_CHAIN', 'TLS'],
    ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'TLS'],
    ['ENOTFOUND', 'NETWORK'], ['ETIMEDOUT', 'NETWORK']
  ];
  for (const [code, expected] of samples) {
    const error = Object.assign(new Error('postgres://v05_runtime:secret@example.neon.tech/neondb'), { code });
    const category = categorize(error, 'CONNECT');
    assert.equal(category, expected);
    assert.doesNotMatch(diagnosticMessage(category), /secret|example\.neon\.tech|postgres:\/\//);
  }
});

test('classe les étapes applicatives sans divulguer les détails sensibles', () => {
  for (const stage of ['FORMAT','ROLE','SERVER','OWNER_AUTH','BOOKING','INVITATION','PERSISTENCE','SIGNATURE','PDF_ACCESS','PDF_INTEGRITY','BUNDLE_ACCESS','BUNDLE_INTEGRITY','BACKUP']) {
    assert.equal(categorize(new Error('password=secret'), stage), stage);
    assert.doesNotMatch(diagnosticMessage(stage), /password=secret/);
    assert.equal(categorize(new LiveDiagnostic(stage), 'UNKNOWN'), stage);
  }
});
