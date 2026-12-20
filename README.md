# RYAD AL BAHR — V05

Candidat indépendant de V04. Le dépôt ne contient ni données, ni connexion privée, ni sauvegarde. Le projet Neon de test doit rester réservé aux données fictives. Aucun push ou déploiement n'est effectué par cette préparation.

## Netlify Free

Le fichier `netlify.toml` construit `dist/mini.html` et la fonction `/api/mini/*`. Utiliser exclusivement le plan Free et vérifier son plafond ferme avant publication. Créer un site de test lié uniquement à ce dépôt privé. Désactiver toute publication automatique avant la première recette. Ne pas exposer de variables serveur avec le préfixe `VITE_`.

Variables de la fonction à configurer dans l'interface privée du site, une fois son URL connue. Limiter `V05_DATABASE_URL`, `V05_OWNER_PASSWORD_SCRYPT` et `V05_OWNER_TOTP_BASE32` à la portée **Functions**, au contexte de test, et les marquer comme valeurs secrètes. Ne pas les placer dans `netlify.toml` :

| Variable | Valeur attendue |
| --- | --- |
| `V05_DATABASE_URL` | URI privée Neon de `v05_runtime`, certificat TLS vérifié par le serveur |
| `V05_OWNER_ID` | `05000000-0000-4000-8000-000000000005` (identifiant fictif de test) |
| `V05_OWNER_AUTH` | `1` |
| `V05_OWNER_PASSWORD_SCRYPT` | empreinte scrypt du mot de passe propriétaire de test, générée localement |
| `V05_OWNER_TOTP_BASE32` | secret TOTP propriétaire de test, généré localement |
| `V05_PUBLIC_ORIGIN` | origine HTTPS exacte du site de test, sans chemin ni barre finale |
| `V05_MINI_SEED` | `0` |

Les titres privés sont `RYAD — V05 — Neon PostgreSQL applicatif`, `RYAD — V05 — Propriétaire` et `RYAD — V05 — TOTP propriétaire`. Avant chaque saisie ou création, afficher dans la fenêtre concernée le titre, la fonction, l'emplacement, la validité et la conservation/révocation. Ne jamais transmettre de valeur dans un chat, Git ou un rapport. Les anciens identifiants V04 et `neondb_owner` ne sont pas utilisés.

Lancer `Tester-Neon-V05.command` sur Mac pour la recette privée fictive : réservations, invitation, signature, PDF, preuve et export chiffré. La restauration chiffrée vers une base indépendante est exercée par `V05_POSTGRES_TEST=1 node --test mini/neon-storage-tests.mjs`. La collecte des photos d'identité reste désactivée côté serveur.
