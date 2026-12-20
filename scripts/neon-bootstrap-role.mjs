import postgres from 'postgres';

const ownerId = '05000000-0000-4000-8000-000000000005';
// Marqueur public et inutilisable : le rôle reste NOLOGIN jusqu'après la rotation privée Neon.
const publicPlaceholder = 'V05-PUBLIC-NOLOGIN-7pK4mB9qL2xR6tY8vC3nD5sF1hJ0wZ';

async function hiddenPrompt() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw Error('Saisie privée dans Terminal requise.');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdout.write('Connexion administrateur Neon (saisie masquée) : ');
  return new Promise((resolve, reject) => {
    let value = '';
    const onData = bytes => {
      for (const character of bytes.toString('utf8')) {
        if (character === '\u0003') { cleanup(); reject(Error('Annulé.')); return; }
        if (character === '\r' || character === '\n') { cleanup(); process.stdout.write('\n'); resolve(value); return; }
        if (character === '\u007f') value = value.slice(0, -1);
        else value += character;
      }
    };
    const cleanup = () => { process.stdin.off('data', onData); process.stdin.setRawMode(false); process.stdin.pause(); };
    process.stdin.on('data', onData);
  });
}

console.log('RYAD — V05 — Neon PostgreSQL');
console.log('Fonction : connexion administrateur temporaire au seul projet Neon V05 pour initialiser le rôle restreint.');
console.log('Saisie : cette invite privée du Terminal. Validité : jusqu’à rotation Neon.');
console.log('Conservation : gestionnaire de mots de passe uniquement ; ni Git, ni fichier, ni conversation. Révocation : rotation dans Neon.');

let sql;
try {
  const connection = await hiddenPrompt();
  const url = new URL(connection);
  if (!['postgres:','postgresql:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
      url.username !== 'neondb_owner' || url.pathname !== '/neondb' || !url.password) throw Error('Connexion attendue : propriétaire neondb du projet Neon V05.');
  sql = postgres(connection, { max:1, connect_timeout:10, ssl:'require' });
  const [check] = await sql`select current_user as username, current_database() as database,
    (select rolcanlogin from pg_roles where rolname='v05_runtime') as can_login,
    (select owner_id from v05.runtime_owners where role_name='v05_runtime') as mapped_owner`;
  if (check?.username !== 'neondb_owner' || check.database !== 'neondb' || check.can_login !== false || check.mapped_owner !== ownerId) throw Error('Schéma ou rôle V05 inattendu : aucune modification effectuée.');
  // Neon garde la requête SQL : ce marqueur est donc public, jamais un identifiant utilisable.
  await sql.unsafe(`alter role v05_runtime password '${publicPlaceholder}'`);
  const [after] = await sql`select rolcanlogin from pg_roles where rolname='v05_runtime'`;
  if (after?.rolcanlogin !== false) throw Error('État du rôle inattendu après initialisation.');
  console.log('Marqueur public initialisé. Le rôle reste sans connexion.');
  console.log('Étape suivante : générer le vrai secret via Reset password dans Neon Console, puis activer LOGIN.');
} catch {
  // Les erreurs de connexion et de SQL peuvent contenir des éléments sensibles.
  console.error('Initialisation refusée. Vérifiez la connexion Neon V05 et le rôle v05_runtime.');
  process.exitCode = 1;
} finally {
  await sql?.end();
}
