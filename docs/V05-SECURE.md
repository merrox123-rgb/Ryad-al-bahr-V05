# V05 SECURE — état local et cible distante (aucune activation)

## Réemploi de V04 en lecture seule

| V04 | Décision V05 |
| --- | --- |
| `server/owner/api.mjs` | Reprendre la séparation des routes et les durées de session (15 min d'inactivité, 1 h absolue). La session V04 de démonstration ne prouve pas AAL2 et n'est pas copiée. |
| `server/owner/http.mjs` | Reprendre les contrôles d'origine, méthode, taille, en-têtes privés ; adapter l'origine HTTPS et les cookies à V05. |
| `server/owner/store.mjs` | Reprendre le principe AES-256-GCM, empreinte, copie préventive et restauration isolée. Aucune clé, archive ou donnée V04 n'est reprise. |
| `server/owner/individual.mjs`, `proof.mjs`, `pdf.mjs` | Conserver les principes d'invitations individuelles et de vérification ; les reçus V05 ont un format et des langues propres. |
| `docs/distant/ARCHITECTURE.md`, `001-v03.sql` | Référence de conception MFA/RLS uniquement ; migration V05 indépendante. |

Le code V05 local ajoute `mini/owner-auth.mjs` : mot de passe vérifié par scrypt, TOTP, limitation progressive des essais, cookie HttpOnly SameSite Strict, session mémoire avec durées courtes, déconnexion et réauthentification de cinq minutes pour le règlement et l'export de preuves. Le mode `V05_OWNER_AUTH=1` refuse de démarrer si ses deux paramètres d'authentification sont absents. **Aucun mot de passe ni facteur réel n'est configuré ou créé.** Le mode MINI quotidien reste une démonstration locale sur `127.0.0.1` ; il ne doit jamais être publié tel quel. Le mode SECURE local est une étape de test, pas l'authentification Internet définitive. Sa récupération après perte totale des facteurs exigera une procédure fournisseur vérifiée, révocation des sessions et nouvel enrôlement ; aucun contournement par e-mail seul n'est prévu.

Les nouveaux liens voyageurs mettent le jeton dans le fragment `#invite=` ; le navigateur le retire immédiatement de la barre d'adresse après chargement. Les anciens liens `?invite=` restent lisibles et sont aussi nettoyés. Le code d'accès distinct reste nécessaire. Le jeton ne doit pas figurer dans les journaux serveur, les outils d'analyse ou les messages de support.

## Architecture distante proposée

1. Dépôt GitHub privé V05, sans données ni secrets ; aucune liaison ou push avant autorisation.
2. Netlify Free pour les fichiers web responsive FR/AR/EN et une passerelle de fonctions légères, avec séparation des chemins propriétaire/voyageur. La passerelle doit vérifier hôte, origine, méthode, taille, session, droits et quotas. Aucun jeton de service ne va dans le navigateur.
3. Projet Supabase Free **nouveau et distinct de V04** pour Auth avec MFA TOTP, base PostgreSQL, RLS et Storage privé. Les tables V05 seront isolées par `property_id` et `owner_id`. Une politique restrictive AAL2 doit s'appliquer à l'accès propriétaire ; une invitation voyageur ne donne jamais un accès direct aux tables.
4. Le candidat `supabase/migrations/202612190001_v05_secure.sql` crée seulement des tables et des politiques de lecture propriétaire fermées aux accès anonymes et aux écritures. Il **n'a pas été exécuté**. Les fonctions de mutation, l'autorisation voyageur, les règles Storage et la migration des données doivent être testées avant exécution distante.
5. Les contrats et preuves iront dans des objets privés, adressés par identifiant non devinable et empreinte. Le serveur devra refuser remplacement et suppression sans procédure de rétention autorisée. L'accès sera authentifié ; tout lien signé éventuel sera très bref et doit être traité comme transmissible jusqu'à son expiration.

**Incompatibilité à résoudre :** le conteneur actuel utilise Node et Chromium pour le PDF ; il ne se déploie pas directement comme site statique Netlify ni comme Edge Function Supabase. Le moteur PDF distant doit être remplacé ou validé sur un hébergement gratuit compatible, avec les tests FR/AR/EN, RTL, signatures et archives, avant de parler de READY TO USE. Docker reste le moteur local de référence.

## Limites gratuites vérifiées le 19 décembre 2026

| Service | Offre gratuite et limite utile | Conséquence |
| --- | --- | --- |
| [GitHub Free](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) | Dépôts privés illimités pour un compte personnel, fonctionnalités réduites. | Dépôt privé V05 possible, sans push autorisé à ce stade. |
| [Supabase Free](https://supabase.com/pricing) | 500 Mo de base par projet, 1 Go Storage, 5 Go de trafic sortant et 5 Go mis en cache, 50 000 utilisateurs actifs mensuels ; deux projets actifs gratuits ; pause possible après une semaine d'inactivité. Sauvegardes automatiques absentes. | Mesurer volume et trafic avant ouverture ; export chiffré hors fournisseur et contrôle de disponibilité requis. Ne jamais passer au plan payant automatiquement. |
| [Netlify Free](https://www.netlify.com/pricing/) | 300 crédits mensuels avec limite ferme ; crédits communs au déploiement, calcul et trafic. | Pas de facturation sur Free, mais interruption possible à la limite. Surveiller et arrêter avant tout changement d'offre. |
| [Supabase Edge Functions](https://supabase.com/docs/guides/functions/limits) | 256 Mo de mémoire, 2 s de CPU par worker et 20 Mo de bundle CLI. | Chromium PDF ne convient pas à cette cible sans preuve contraire par recette. |

Les quotas peuvent changer : les revérifier dans les consoles officielles avant toute création. La pause Supabase et l'épuisement Netlify empêchent de garantir une disponibilité continue gratuite. Pour un usage réel 24 h/24, cette limite doit être acceptée explicitement ou la cible revue, tout en conservant 0 DH.

## Sauvegardes et conservation

`mini/secure-backup.mjs` définit un format indépendant de l'hébergeur : JSON V05 complet (PDF et signatures déjà inclus dans l'instantané), AES-256-GCM avec scrypt et sel aléatoire, empreinte SHA-256 du clair, vérification au déchiffrement. Le lanceur Docker local crée maintenant une archive `.v05enc`, la vérifie puis la conserve sans écraser les précédentes. Deux lanceurs supplémentaires vérifient l'archive ou la restaurent dans un volume de test vide. La bibliothèque et le flux Docker sont testés avec des données et une phrase **synthétiques**. Aucun coffre réel n'est initialisé. Il reste à raccorder un export authentifié des objets Storage et de la base distante, une rétention versionnée, une copie indépendante sur iPhone et une restauration complète en projet distant isolé. La restauration ne doit jamais écraser la production directement. La suppression à échéance exige une politique juridiquement validée et un journal d'exécution.

## Mission groupée pour ChatGPT Work après autorisation

1. **GitHub** : vérifier le dépôt privé V05 et ses permissions, activer une protection de branche adaptée au plan gratuit, contrôler `.gitignore` et l'absence de données/secrets, puis préparer le push pour approbation explicite. Ne pas transférer V04.
2. **Supabase** : créer un projet V05 Free distinct après autorisation, relever région et quotas, restreindre l'inscription, préparer propriétaire et TOTP via interface privée, appliquer les migrations revues, tester RLS (anon, propriétaire AAL1/AAL2, autre utilisateur, deux logements), bucket privé, téléchargement, restauration isolée. Ne saisir aucun secret dans la conversation.
3. **Netlify** : créer un site Free privé après autorisation, configurer seulement les variables côté serveur, vérifier les crédits et les limites fermes, déployer une version de recette synthétique, tester Safari iPhone et Chrome Android, PDF RTL, interruption réseau, quotas et retour arrière. Ne publier aucun lien réel avant feu vert.
4. **Activation** : revue juridique et formalités, textes définitifs, authentification/récupération, sauvegarde chiffrée testée, tests de sécurité et appareils, autorisation écrite du propriétaire. Aucune collecte d'identité avant validation séparée.

Lors de toute future saisie d'un secret V05, afficher dans la fenêtre privée son titre exact, son utilité, sa destination, sa durée et sa conservation/révocation. Les titres V04 du fichier `AGENTS.md` restent inchangés et ne sont jamais utilisés pour V05. Aucun secret n'est demandé dans le chat ni généré pendant cette préparation.
