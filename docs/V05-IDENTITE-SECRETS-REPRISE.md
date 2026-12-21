# V05 — pièces, rotation et reprise (préparation sans activation)

## État vérifié dans le candidat

- `mini/server.mjs` répond 403 à `/api/mini/identity/*` une fois le propriétaire authentifié. Sans session, la réponse est 401. La collecte reste fermée.
- `mini/guest.mjs` rejette les clés de numéro CIN/passeport, photo, fichier et base64 ; seules les valeurs déclaratives normalisées sont conservées.
- `src/mini/GuestPortal.tsx` crée seulement des URL d'objet locales, limite l'aperçu aux images JPEG/PNG/WebP de 5 Mo et révoque ces URL au remplacement, à la suppression et au démontage. Aucune photo n'est transmise au serveur.
- `mini/server.mjs` expose séparément `declared`, `documentProvided`, `identityVerified`, `emailVerified` et `contractSigned`. Le dépôt de photo ne rend jamais l'identité vérifiée ; les trois statuts intermédiaires restent faux actuellement.

## Architecture minimale si la collecte est un jour validée

1. Faire confirmer par le propriétaire et conseil compétent la nécessité de conserver une copie de pièce, les personnes concernées et les formalités CNDP. La déclaration seule ne vaut pas décision d'activer le dépôt.
2. Créer un magasin privé **séparé des PDF signés** : une ligne par adulte et par face, liée à `owner_id`, `property_id`, `booking_id`, `invitation_id`, avec date de dépôt et échéance. Ne jamais inclure l'image dans le JSON de réservation, le contrat PDF, le dossier de preuves exporté ou les journaux.
3. Chiffrer avant stockage avec une clé distincte de la connexion PostgreSQL et des mots de passe. Authentifier chaque accès côté serveur : propriétaire avec session fraîche, ou adulte destinataire avec lien et code non expirés ; interdire l'accès transversal entre logements et adultes. Ne délivrer aucune URL publique permanente.
4. Contrôler réellement le type par signature de fichier, la taille, les dimensions et le nombre d'images côté serveur ; enlever les métadonnées EXIF, notamment GPS ; générer un aperçu dérivé sans exécuter de contenu actif. Refuser les archives, SVG et formats non attendus. Établir un quota avant activation.
5. Tenir un journal minimal des dépôts, lectures et suppressions sans image ni numéro de document. `documentProvided` ne peut devenir vrai qu'après persistance vérifiée ; `identityVerified` reste une décision humaine distincte. Aucun OCR automatique.
6. Définir une échéance par catégorie et une tâche de purge testée, y compris les copies de sauvegarde et les objets dérivés, sous réserve des obligations de conservation et de litige. Tester refus d'accès, concurrence, altération, restauration et suppression avant autorisation réelle.

**Blocage actuel :** aucun stockage photo chiffré ni politique de conservation validée n'existe. Ne pas rouvrir la route d'upload pour la première utilisation réelle tant que ces conditions ne sont pas réunies.

## Rotation ordonnée des secrets

Avant **chaque** création ou saisie, présenter dans la fenêtre privée le titre exact, la fonction, l'emplacement, la durée et la conservation/révocation. Ne jamais transmettre valeur, QR, URL de connexion ou code en conversation, rapport, Git ou argument de commande.

| Titre exact | État | Destination et procédure | Validité / conservation et révocation |
| --- | --- | --- | --- |
| **RYAD — V05 — Neon PostgreSQL applicatif** | Existant | Rôle `v05_runtime` uniquement dans Neon V05 ; sa connexion est remplacée dans `V05_DATABASE_URL` du seul site Netlify V05. Sauvegarder avant, vérifier nouvelle connexion et ancien PDF après rotation. | Jusqu'à rotation ; gestionnaire privé. L'ancien mot de passe devient invalide au changement Neon. Ne jamais modifier `neondb_owner`. |
| **RYAD — V05 — Propriétaire** | Existant | Nouveau mot de passe saisi localement en privé ; seul son dérivé scrypt va dans `V05_OWNER_PASSWORD_SCRYPT` du site V05. Tester une nouvelle connexion et révoquer toutes les sessions antérieures. | Jusqu'à changement ; mot de passe dans gestionnaire privé uniquement. |
| **RYAD — V05 — TOTP propriétaire** | Existant | Nouvel enrôlement uniquement après sauvegarde/récupération vérifiée ; le secret va dans l'application d'authentification privée et la variable V05 serveur. Tester un code avant révocation de l'ancien facteur. | Code 30 secondes ; facteur jusqu'au réenrôlement ; QR et codes de secours privés. |
| **RYAD — V05 — Coffre des sauvegardes** | Existant ou nouveau selon le gestionnaire | Phrase saisie masquée dans le Terminal du lanceur de sauvegarde. | Jusqu'à disparition des archives qu'elle protège ; garder l'ancienne phrase tant que de telles archives existent, avec copie de récupération hors ligne. |

Une rotation à la fois, avec fenêtre de maintenance. Les variables Netlify actuelles sont accessibles aux builds et fonctions dans l'offre Free ; cette exception n'a été approuvée que pour les essais fictifs. Décider de son acceptabilité ou changer de solution **avant** les données réelles. Aucun secret n'a été renouvelé lors de cette préparation.

## Sauvegarde et reprise simples

- **Après chaque dossier signé, et au minimum une fois par semaine** : lancer `Sauvegarder-Neon-V05.command` sur le candidat V05, saisir les deux secrets dans sa fenêtre privée, contrôler le message PASS et l'empreinte, puis copier l'archive `.v05enc` vers un support indépendant du Mac. Ce rythme est une proposition opérationnelle ; la durée de conservation est à valider juridiquement.
- **Chaque mois** : ouvrir une archive dans un projet de restauration V05 vide et isolé ; vérifier réservations, signatures, empreintes PDF et archive de preuves. Ne jamais restaurer directement sur la base active ni écraser un ancien dossier.
- **Si Netlify est en panne** : consulter statut et quotas Free ; ne pas créer de déploiement répété. Les archives restent disponibles hors fournisseur. Après rétablissement, vérifier connexion et ancien dossier signé.
- **Si Neon est en panne ou perdu** : garder le site en mode indisponible pour éviter toute écriture incohérente ; créer une cible V05 distincte avec rôle restreint et migrations, restaurer l'archive après validation de son empreinte dans une base vide, reconnecter Netlify via saisie privée, puis tester les deux logements et un PDF ancien avant réouverture. Un export depuis le projet de test ne doit jamais être restauré dans l'environnement réel.
- **Si mot de passe/TOTP sont perdus** : ne pas désactiver le second facteur. Utiliser les procédures officielles des fournisseurs et les copies de récupération privées, invalider les sessions, réenrôler puis tester. La perte de la phrase de sauvegarde rend les archives concernées irrécupérables.

Les offres gratuites n'offrent pas une garantie de disponibilité continue. La reprise dépend d'une archive chiffrée réellement conservée et d'un essai de restauration isolé ; ni l'un ni l'autre ne doit être supposé accompli par cette seule procédure.
