# Missions groupées ChatGPT Work — V05 de test

Périmètre autorisé : créer un dépôt GitHub privé `Ryad-al-bahr-V05`, un projet Supabase **Free** `ryad-al-bahr-v05-test` et un site Netlify **Free** `ryad-al-bahr-v05-test` si le nom est libre. Utiliser les comptes existants. **Aucun push, aucune migration, aucun déploiement et aucune collecte réelle avant autorisation séparée.** Ne jamais accéder au projet V04, copier ses secrets, demander des secrets dans le chat ou activer un paiement.

## Mission 1 — GitHub

1. Identifier le compte connecté `merrox123-rgb` et vérifier que la création d'un dépôt privé personnel est disponible sans coût.
2. Créer **un dépôt vide privé** `Ryad-al-bahr-V05` : aucun README, licence, modèle, branche initiale ou import automatique. Vérifier `private=true` et les droits du compte. Aucun collaborateur ajouté.
3. Lire [le rapport pré-push](V05-RAPPORT-SECURITE-PRE-PUSH.md). Le dossier source du futur push est `.ryad-local/v05-publish-ready/`, **pas** le worktree Git historique V05 dont `origin` pointe encore vers V04. Il doit avoir un seul commit racine et aucun fichier de données.
4. Préparer la commande de push et les réglages de protection accessibles en Free, mais **s'arrêter avant le premier push**. Rendre l'URL du dépôt privé et la liste des vérifications.

## Mission 2 — Supabase

1. Avec le compte existant, vérifier les projets Free actifs, les quotas, la région européenne disponible et l'absence de coût. Si un plan payant, une carte ou un dépassement prévisible apparaît, arrêter.
2. Créer un **nouveau** projet `ryad-al-bahr-v05-test` sur Free, séparé de V04. Avant toute saisie de mot de passe ou de facteur, afficher dans la fenêtre privée le titre exact, l'utilité, l'emplacement, la durée et la conservation/révocation (voir ci-dessous). Le propriétaire saisit lui-même les valeurs dans l'interface officielle.
3. Vérifier TLS, fermer les inscriptions publiques et les connexions anonymes, configurer Auth propriétaire et TOTP seulement après l'enrôlement privé du propriétaire. Ne jamais utiliser les secrets V04. Ne pas inscrire de voyageurs dans Auth.
4. Préparer une revue de `supabase/migrations/202612190001_v05_secure.sql`, des politiques RLS `aal2`, des buckets privés et des tests multi-logements. **Ne pas appliquer la migration** : présentation et autorisation séparée obligatoires.
5. Relever l'URL du projet, l'identifiant, la région, le plan, les quotas, les paramètres d'inscription et le résultat des vérifications, sans aucune clé secrète dans le rapport.

## Mission 3 — Netlify

1. Vérifier que le compte existant permet un site Free sans carte et avec plafond ferme de crédits. Contrôler que le nom `ryad-al-bahr-v05-test` est disponible ; si non, choisir le suffixe libre le plus proche et le signaler.
2. Créer un site **sans déploiement public** et sans liaison Git automatique. Ne pas créer de variables secrètes avant que les fonctions distantes soient prêtes et que leur destination soit revue.
3. Préparer la configuration de fonctions serveur, les plafonds d'usage, les en-têtes, l'accès propriétaire et la recette PDF FR/AR/EN RTL. Le conteneur Node/Chromium actuel n'est pas directement compatible avec la cible Netlify/Supabase Edge ; documenter un moteur PDF distant testé avant déploiement.
4. Rendre l'identifiant du site, son statut non déployé, le plan Free et les limites observées. **Aucune URL de démonstration accessible en ligne** avant autorisation séparée.

## Fenêtres privées de secrets V05 — titres fixes

| Titre exact | Utilité et destination | Validité et conservation/révocation |
| --- | --- | --- |
| **RYAD — V05 — PostgreSQL** | Nouveau mot de passe de base du **projet V05 uniquement** ; saisie dans la fenêtre officielle Supabase lors de la création. | Jusqu'à rotation ; gestionnaire privé, copie de récupération séparée, révocation par rotation dans V05. |
| **RYAD — V05 — Propriétaire** | Mot de passe du seul propriétaire V05 ; saisie dans l'interface privée Supabase Auth, puis formulaire propriétaire V05. | Jusqu'à changement ; gestionnaire privé, révocation par changement et invalidation des sessions. |
| **RYAD — V05 — TOTP propriétaire** | Secret d'enrôlement et codes de l'application d'authentification ; saisie/lecture dans l'interface officielle privée, puis code dans V05. | Codes de 30 secondes ; conserver le facteur dans l'application privée, révoquer et réenrôler via procédure vérifiée. QR jamais partagé. |
| **RYAD — V05 — Coffre des sauvegardes** | Phrase de chiffrement des archives `.v05enc` ; saisie masquée dans le Terminal local du lanceur V05. | Jusqu'à rotation ; conserver l'ancienne phrase tant que des archives l'utilisent, gestionnaire privé et copie de récupération distincte. |

Aucune de ces valeurs n'est précréée. Avant **chaque** création, saisie, confirmation ou renouvellement, la fenêtre concernée doit rappeler le titre exact, l'utilité, le lieu de saisie, la durée et la conservation ou révocation. Ne jamais transmettre valeur, QR ou code à ChatGPT Work ou dans une conversation. Les titres V04 restent propres à V04.
