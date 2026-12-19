# V05 — préparation de la mise en service réelle (aucune activation)

## Composants déjà disponibles

- V05 MINI : réservations séparées par logement, liens individuels, codes distincts, versionnement des règlements, signatures simples et dossier de preuves local. Le serveur propriétaire local n'a pas d'authentification ; le JSON et les sauvegardes ne sont pas adaptés à des données réelles.
- V04 : `server/owner/pdf.mjs` rend un PDF de démonstration via Chrome ; V05 réutilise ce principe de rendu, avec ses propres instantanés. `server/owner/proof.mjs` contrôle un reçu local, mais dépend de DEMO-2049 et ne convient pas à V05. `server/owner/store.mjs` met en œuvre AES-256-GCM et une restauration contrôlée pour une simulation ; son modèle et sa clé locale sont propres à V04 et ne sont pas copiés. `server/owner/api.mjs` possède une session propriétaire temporaire et `server/owner/http.mjs` impose hôte, origine et en-têtes de sécurité ; ces principes sont à adapter à une authentification V05 réelle. Les schémas candidats et le second facteur sont décrits dans `docs/distant/ARCHITECTURE.md`. **Aucune donnée, clé, projet ou configuration V04 ne doit être copiée ou connectée**.

## Architecture cible à préparer

1. **Propriétaire** : identité propriétaire unique, second facteur, session serveur courte, contrôle d'autorisation à chaque opération et journal sans valeurs secrètes. Les mécanismes V04 sont des références à auditer, pas un accès V05 déjà actif.
2. **Données privées** : base et stockage V05 distincts, chiffrement adapté, droits par logement et par dossier, compte de service minimal, clés propres à V05. Aucun projet Supabase V04 réutilisé.
3. **Pièces d'identité** : collecte toujours désactivée. Après validation des formalités : dépôt privé limité en taille/type, examen humain explicite, accès journalisé, expiration et suppression contrôlées. Le statut « document fourni » reste distinct de « identité vérifiée ».
4. **Conservation et sauvegardes** : calendrier documenté, suppression à échéance avec exceptions justifiées, export chiffré hors site, clé séparée, restauration périodiquement testée. Les sauvegardes locales Docker actuelles ne sont pas chiffrées.
5. **Disponibilité** : pour fonctionner Mac éteint et depuis iPhone, Android ou ordinateur, il faudra un hébergement distant HTTPS distinct du Mac. Ce choix exige un contrôle des quotas gratuits, de la région, des transferts, de l'authentification et des formalités. Aucun fournisseur ni domaine n'est activé.
6. **Communication** : brouillons `.eml` et transmission manuelle restent le mode local. Un futur OTP par e-mail est prévu dans le modèle, mais aucun envoi ni service n'est activé.

## Portes avant données réelles

- Textes FR/AR/EN définitifs relus pour les deux logements.
- Matrice juridique et formalités CNDP validées ; politique de conservation et notice voyageurs approuvées.
- Authentification, stockage privé, sauvegarde chiffrée et restauration validés avec données synthétiques.
- Tests d'accès refusé, isolation entre logements, révocation, interruptions et restauration exécutés sur l'environnement V05 de préproduction.
- Autorisation explicite du propriétaire avant toute connexion distante, publication ou collecte réelle.

Le budget cible reste 0 DH. Aucune disponibilité continue ni capacité illimitée ne peut être promise sur une offre gratuite ; arrêter avant tout quota pouvant entraîner un coût.
