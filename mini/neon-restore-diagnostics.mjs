const messages = {
  ARCHIVE_FILE:'ARCHIVE/FICHIER — archive absente, multiple ou illisible.',
  ARCHIVE_FORMAT:'ARCHIVE/FORMAT — enveloppe chiffrée invalide ou tronquée.',
  DECRYPT:'DÉCHIFFREMENT — phrase incorrecte ou archive altérée ; aucune écriture effectuée.',
  OWNER:'ARCHIVE/PROPRIÉTAIRE — archive liée à un autre environnement.',
  EVIDENCE:'ARCHIVE/INTÉGRITÉ — reçu, signature, PDF ou preuve incohérent.',
  DOCKER:'DOCKER — démarrage du conteneur local refusé.',
  POSTGRES:'POSTGRESQL — le serveur temporaire ne devient pas disponible.',
  MIGRATION:'MIGRATIONS — schéma PostgreSQL 17 non préparé.',
  PORT:'POSTGRESQL/PORT — port local temporaire indisponible.',
  ROLE:'POSTGRESQL/RÔLE — rôle de restauration inattendu.',
  PERMISSION:'POSTGRESQL/PERMISSIONS — droit SQL ou RLS refusé.',
  EMPTY:'POSTGRESQL/CIBLE — la base de restauration n’est pas vide.',
  CONSTRAINT:'POSTGRESQL/CONTRAINTE — une ligne de l’archive enfreint une contrainte du schéma.',
  IMPORT:'POSTGRESQL/IMPORT — écriture des données restaurées refusée.',
  READBACK:'POSTGRESQL/LECTURE — relecture des données restaurées impossible.',
  COMPARE:'POSTGRESQL/INTÉGRITÉ — données restaurées différentes de l’archive.',
  UNKNOWN:'INCONNU — restauration interrompue à une étape non classée.'
};

export class RestoreDiagnostic extends Error {
  constructor(category) { super(messages[category] || messages.UNKNOWN); this.category = category; }
}

export function classifyRestoreFailure(error, stage='UNKNOWN') {
  if (error instanceof RestoreDiagnostic) return error.category;
  const code = String(error?.code || '').toUpperCase();
  if (['42501','42502','44000'].includes(code)) return 'PERMISSION';
  if (['23502','23503','23505','23514','23P01'].includes(code)) return 'CONSTRAINT';
  if (['42P01','42703','42883','3F000'].includes(code)) return 'MIGRATION';
  if (stage === 'DECRYPT') return 'DECRYPT';
  if (stage === 'EVIDENCE') return 'EVIDENCE';
  if (stage === 'ROLE') return 'ROLE';
  if (stage === 'EMPTY') return 'EMPTY';
  if (stage === 'IMPORT') return 'IMPORT';
  if (stage === 'READBACK') return 'READBACK';
  if (stage === 'COMPARE') return 'COMPARE';
  return messages[stage] ? stage : 'UNKNOWN';
}

export function restoreDiagnosticMessage(category) { return messages[category] || messages.UNKNOWN; }
