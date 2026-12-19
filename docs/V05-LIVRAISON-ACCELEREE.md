# V05 — chemin accéléré vers une première utilisation distante

État au 19 décembre 2026. **Aucun push, déploiement ou traitement réel n'est autorisé par ce plan.** Le candidat local couvre déjà réservations et calendrier, invitations, e-check-in FR/AR/EN, contrats, signatures simples, PDF et espace propriétaire avec authentification locale optionnelle. **14 tests** du candidat isolé et un contrôle supplémentaire des migrations sur PostgreSQL 17 réel passent. La reconstruction complète de l'image Docker et le contrôle de son contenu passent. Le projet Neon Free de test `ryad-al-bahr-v05` est créé avec son schéma V05 fermé ; une requête de catalogue y confirme les cinq tables et leurs protections. Le serveur utilise encore un fichier JSON local : l'application n'est pas encore reliée à Neon ni disponible lorsque le Mac est éteint.

## Décision de plateforme

| Chemin | Réutilisation | Blocage | Estimation technique avant recette privée |
| --- | --- | --- | --- |
| **A. Supabase Free + Netlify Free** | Interface React, règles métier, modèles de contrat, dossier de preuves et SQL candidat | Les deux emplacements Supabase Free sont occupés (`ryad-al-bahr-v04-test` et `merrox123-rgb's Project`). La lecture seule du second a révélé une table `ryad_contract_versions` non vide ; son abandon n'est pas démontré. Le serveur Node/Chromium et son JSON ne se déploient pas tels quels dans Netlify. | **24–40 h** si un emplacement Supabase est disponible, hors délais de validation et aléas fournisseurs. |
| **B. Neon Free + Netlify Free**, retenu sans carte | Interface React, règles métier, modèles de contrat et PostgreSQL ; pas de projet précédent à toucher | Projet Neon et schéma fermé créés. Auth, stockage privé, API et PDF doivent être adaptés et testés ; disponibilité sous quotas Free. | **26–44 h** estimées initialement, à réviser après intégration. |
| **C. Docker local** | Tout le code existant | Le Mac doit rester allumé ; ne remplit pas l'objectif de disponibilité distante. | Déjà prêt pour données fictives. |

**Chemin opérationnel retenu :** l'organisation Supabase Free supplémentaire ne contourne pas le plafond officiel de deux projets actifs par propriétaire, [toutes organisations confondues](https://supabase.com/docs/guides/platform/billing-on-supabase). Les deux projets existants restent intacts. Le projet **Neon Free** indépendant est créé ; Netlify Free reste à préparer sans déploiement. [Neon Free](https://neon.com/faqs) annonce un plan à 0 $ sans carte et [Netlify Free](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) a un plafond de crédits ferme. Voir la [comparaison détaillée](V05-DECISION-HEBERGEMENT.md). Oracle est écarté à la demande du propriétaire.

## Travaux strictement nécessaires

1. **Destination et accès :** confirmer le plan gratuit, la région, le plafond de coût et l'isolement V05 ; obtenir les autorisations distinctes avant le premier push et le déploiement. Ne jamais pousser la branche dont l'historique remonte à V04 : utiliser uniquement `.ryad-local/v05-publish-ready/`.
2. **Données et propriétaire :** remplacer le JSON local par PostgreSQL privé avec écriture concurrente sûre sur A ou B. Activer l'authentification propriétaire, le TOTP, la session sécurisée, les droits par logement, la sauvegarde chiffrée et la journalisation minimale.
3. **Parcours et preuves :** exposer l'API derrière HTTPS, valider hôte/origine et cookie `Secure`, préserver les contrôles d'invitation et le verrouillage des dossiers signés. Produire le PDF FR/AR/EN avec les mêmes instantanés et vérifier son empreinte et l'archive après transfert. Remplacer les mentions de démonstration avant un usage réel, après validation des textes.
4. **Recette privée fictive :** deux logements, adultes et mineurs, trois langues, invitations expirées/révoquées/renouvelées, concurrence de réservations, signatures individuelles et incomplètes, PDF arabe, altération, sauvegarde/restauration, mobile et ordinateur, panne réseau et reprise. Vérifier l'impossibilité d'accéder aux données d'un autre logement et aux documents sans droit.
5. **Portes réelles :** validation des contrats, règlements, notice voyageurs, conservation, formalités CNDP et hébergement/transferts ; collecte des photos d'identité toujours désactivée. Première collecte réelle seulement après recette et autorisation explicite.

## Calendrier en heures de travail

| Séquence | A : Supabase + Netlify | B : Neon + Netlify |
| --- | ---: | ---: |
| Préparer accès, environnement V05 et secrets via interface privée | 2–4 h | 2–4 h |
| Adapter persistance, propriétaire, HTTPS et isolation | 10–16 h | 12–18 h |
| Adapter ou valider le PDF, preuves et sauvegardes | 6–10 h | 6–10 h |
| Recette distante fictive et corrections | 6–10 h | 6–12 h |
| **Total technique estimé** | **24–40 h** | **26–44 h** |

Ces heures ne comprennent ni validation juridique ou administrative, ni essais physiques que seul le propriétaire peut faire. Elles seront révisées après la première recette distante. Une offre gratuite peut suspendre ou limiter le service ; aucun SLA de disponibilité continue n'est promis.

## Validations indispensables, dans l'ordre

1. **Effectué :** projet Neon Free distinct et schéma V05 fermé, avec données fictives uniquement. Les deux projets Supabase existants restent actifs.
2. À faire : intégrer et tester l'authentification, les droits, l'API, le stockage privé et les PDF distants sur V05.
3. Accord sur les accès limités aux seuls services V05 et sur le **premier push du candidat isolé**, après lecture du rapport de sécurité.
4. Accord séparé pour un **déploiement privé de test fictif** ; aucun secret dans Git, les commandes ou les conversations.
5. Validation des textes, des formalités et de la recette propriétaire sur appareils avant toute donnée réelle ou mise à disposition des voyageurs.

Fonctionnalités reportées après cette première livraison : envoi automatique des e-mails et OTP, collecte des photos d'identité, OCR, identité vérifiée automatiquement, services payants, signature avancée ou qualifiée.

### Préparation locale déjà réalisée

Le serveur accepte une origine distante canonique `V05_PUBLIC_ORIGIN=https://…` uniquement avec `V05_OWNER_AUTH=1`, refuse le jeu de démonstration sur cette origine et ajoute le drapeau `Secure` au cookie propriétaire. Les contrôles d'hôte et d'origine restent actifs. Cette configuration est testée avec un serveur local simulant un domaine HTTPS ; elle ne constitue ni un déploiement ni une validation du stockage distant.
