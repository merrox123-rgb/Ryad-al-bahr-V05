const messages = {
  FORMAT:'FORMAT — collez l’URI PostgreSQL complète du rôle v05_runtime (base neondb), sans commande psql ni guillemets ; SSL requis.',
  FORMAT_URI:'FORMAT/URI — une URI postgresql:// complète est attendue, sans commande psql ni guillemets.',
  FORMAT_SCHEME:'FORMAT/PROTOCOLE — le préfixe doit être postgresql:// ou postgres://.',
  FORMAT_HOST:'FORMAT/HÔTE — l’hôte doit être celui du projet Neon V05, sous neon.tech.',
  FORMAT_ROLE:'FORMAT/RÔLE — le nom utilisateur de l’URI doit être v05_runtime.',
  FORMAT_DB:'FORMAT/BASE — le nom de base de l’URI doit être neondb.',
  FORMAT_PASSWORD:'FORMAT/MOT DE PASSE — l’URI ne contient pas de mot de passe ; ne collez pas le mot de passe seul.',
  FORMAT_SSL:'FORMAT/SSL — la valeur sslmode de l’URI doit être require, verify-ca ou verify-full.',
  TLS:'TLS/SSL — la liaison chiffrée ou le certificat a été refusé.',
  NETWORK:'RÉSEAU — Neon est inaccessible depuis ce Mac ; vérifiez la connexion Internet et le pare-feu.',
  AUTH:'AUTHENTIFICATION — mot de passe, rôle ou autorisation LOGIN refusé par Neon ; ne réinitialisez rien.',
  PERMISSION:'PERMISSIONS/RLS — connexion établie, mais un droit SQL ou une politique RLS bloque l’opération.',
  MIGRATION:'MIGRATIONS — un objet V05 attendu est absent dans neondb.',
  ROLE:'RÔLE — le rôle connecté ou son propriétaire fictif ne correspond pas à v05_runtime.',
  SERVER:'SERVEUR — le processus V05 local ne démarre pas ou ne répond pas.',
  OWNER_AUTH:'APPLICATION/AUTH — connexion propriétaire fictive refusée.',
  BOOKING:'APPLICATION/RÉSERVATION — écriture fictive refusée dans Neon.',
  INVITATION:'APPLICATION/INVITATION — création ou ouverture fictive refusée.',
  PERSISTENCE:'APPLICATION/PERSISTANCE — données absentes après redémarrage.',
  SIGNATURE:'APPLICATION/SIGNATURE — parcours de signature fictive ou verrouillage refusé.',
  PDF_ACCESS:'APPLICATION/PDF — consultation du PDF privé refusée ou indisponible.',
  PDF_INTEGRITY:'APPLICATION/PDF — contenu ou empreinte SHA-256 du PDF incorrect.',
  BUNDLE_ACCESS:'APPLICATION/PREUVES — téléchargement du dossier refusé ou indisponible.',
  BUNDLE_INTEGRITY:'APPLICATION/PREUVES — archive, manifeste ou empreinte SHA-256 incorrects.',
  BACKUP:'APPLICATION/SAUVEGARDE — export chiffré ou contrôle du contenu refusé.',
  UNKNOWN:'INCONNU — échec non classé ; aucune donnée sensible affichée.'
};

export class LiveDiagnostic extends Error {
  constructor(category) { super(messages[category] || messages.UNKNOWN); this.category = category; }
}

export function categorize(error, stage='UNKNOWN') {
  if (error instanceof LiveDiagnostic) return error.category;
  const code = String(error?.code || '').toUpperCase();
  if (['28P01','28000','28P02','INVALID_PASSWORD'].includes(code)) return 'AUTH';
  if (['42501','42502','44000'].includes(code)) return 'PERMISSION';
  if (['42P01','42703','42883','3F000','3D000'].includes(code)) return 'MIGRATION';
  if (code.startsWith('ERR_TLS') || code.startsWith('ERR_SSL') || code.includes('CERT') || code.includes('SSL') ||
      ['UNABLE_TO_VERIFY_LEAF_SIGNATURE','DEPTH_ZERO_SELF_SIGNED_CERT'].includes(code)) return 'TLS';
  if (['ENOTFOUND','EAI_AGAIN','ETIMEDOUT','ECONNREFUSED','ECONNRESET','EHOSTUNREACH','ENETUNREACH'].includes(code)) return 'NETWORK';
  if (stage === 'FORMAT') return 'FORMAT';
  if (stage === 'CONNECT') return 'NETWORK';
  return messages[stage] ? stage : 'UNKNOWN';
}

export function diagnosticMessage(category) { return messages[category] || messages.UNKNOWN; }
