# V05 — préparation de l’usage réel (21 décembre 2026)

Ce document concerne le candidat V05 isolé et le site de test public, avec données fictives seulement. Le test iPhone en données mobiles, Mac éteint, a été confirmé par le propriétaire. Il ne vaut pas autorisation de collecte réelle.

## Audit technique constaté

| Contrôle | Résultat | Limite |
| --- | --- | --- |
| Site HTTPS distant, ordinateur et iPhone | PASS : site de test et essai physique iPhone | Pas de garantie de disponibilité des offres Free. |
| Accès API propriétaire sans session | PASS : HTTP 401, contrôle direct le 21 décembre | Ne prouve pas l'absence de toutes les failles. |
| Mot de passe et TOTP, session et réauthentification | PASS : tests locaux, cookie HttpOnly / Secure / SameSite Strict | Rotation et récupération opérationnelles restent à pratiquer. |
| Hôte, origine, taille de requête | PASS : tests locaux et code candidat | Vérifier après chaque changement de domaine. |
| RLS Neon, rôle restreint, séparation propriétaire et logement | PASS : migrations et tests PostgreSQL ; rôle applicatif sans BYPASSRLS | Audit formel des permissions distantes avant toute donnée réelle. |
| Contrat, PDF, archive et empreintes | PASS : tests FR/AR/EN et archive téléchargée puis vérifiée localement | La signature est simple, l'identité n'est pas vérifiée. |
| Pièces d'identité | PASS : route serveur fermée, statut « document fourni » faux | Aucun dépôt réel autorisé. La prévisualisation reste dans le navigateur. |
| Sauvegarde chiffrée / restauration | PASS : format AES-256-GCM, test de restauration isolée synthétique | Aucun export conservé régulièrement hors de Neon n'est confirmé. |
| Portée des secrets Netlify Free | Site de test autorisé avec secrets accessibles aux builds et fonctions, prévisualisations PR et publication automatique désactivées | Cette exception approuvée pour données fictives doit être revue avant des données réelles. |

Le candidat publié `c02b080` reste inchangé. Le lanceur local `Sauvegarder-Neon-V05.command` est **préparé mais non exécuté avec une connexion réelle** ; il exige une saisie privée du rôle `v05_runtime` et d'une phrase de sauvegarde, écrit dans `.ryad-local/v05-neon-backups/` avec permissions 0700/0600, puis relit l'archive. Aucun secret n'est fourni en argument ni enregistré dans le dépôt. La copie hors Mac et la restauration sur un projet de test séparé restent à organiser.

## Rotation des secrets — opération préparée, non effectuée

Ne pas renouveler un secret sans annoncer avant sa saisie son titre, sa fonction, son emplacement, sa validité et sa conservation/révocation dans la fenêtre privée concernée. Aucun code, QR, URL de connexion ou phrase ne doit être transmis en conversation.

| Titre exact | Fonction et emplacement de saisie | Validité, conservation et révocation |
| --- | --- | --- |
| **RYAD — V05 — Neon PostgreSQL applicatif** | Connexion `v05_runtime` dans Neon Console, puis variable secrète `V05_DATABASE_URL` du seul site Netlify V05 et lanceur local privé. | Jusqu'à rotation ; gestionnaire privé. Vérifier le nouveau rôle et l'application, puis révoquer l'ancien accès. Ne pas toucher à `neondb_owner`. Une courte interruption est possible lors du remplacement. |
| **RYAD — V05 — Propriétaire** | Mot de passe dans le gestionnaire privé ; seul son dérivé scrypt est placé dans `V05_OWNER_PASSWORD_SCRYPT` sur Netlify. | Jusqu'à changement ; conserver le mot de passe uniquement dans le gestionnaire. Après changement, invalider les sessions existantes et tester une connexion neuve. |
| **RYAD — V05 — TOTP propriétaire** | Secret d'enrôlement dans l'application d'authentification privée ; valeur serveur dans `V05_OWNER_TOTP_BASE32` sur Netlify. Le code de 6 chiffres est saisi dans V05. | Code valable 30 secondes ; secret jusqu'au réenrôlement. Protéger le facteur et sa récupération, révoquer l'ancien après essai du nouveau. Ne partager ni QR ni code. |
| **RYAD — V05 — Coffre des sauvegardes** | Phrase de chiffrement saisie uniquement dans le Terminal privé du lanceur. | Tant que des archives utilisent cette phrase ; gestionnaire privé et copie de récupération distincte. Conserver l'ancienne phrase jusqu'à remplacement vérifié de toutes les archives requises. |

Ne pas lancer une rotation groupée : sauvegarde vérifiée d'abord, puis rotation d'un seul secret à la fois, test de connexion/lecture d'ancien dossier et retour arrière défini. Le remplacement des variables Netlify exige un nouveau déploiement de test autorisé séparément. Aucune rotation n'a été lancée.

## Pièces d'identité et données personnelles

La route `/api/mini/identity/*` demeure fermée côté serveur. L'interface peut prévisualiser localement une photo de carte nationale recto/verso ou de passeport, mais ne l'enregistre pas et ne conclut jamais à une identité vérifiée. Avant une éventuelle activation : déterminer la base et la nécessité de chaque pièce, réduire le nombre de personnes concernées, valider les informations voyageurs et la durée de conservation, choisir un stockage privé chiffré avec contrôle d'accès par dossier, journaliser chaque accès, prévoir suppression à échéance et purge des sauvegardes selon une politique validée. Effectuer une revue de sécurité dédiée. Aucun OCR ni transfert vers un service tiers n'est prévu.

## Formalités à valider avant usage réel

| Sujet | Travaux techniques | Validation extérieure indispensable |
| --- | --- | --- |
| Loi 09-08 / CNDP | Inventaire des données, finalités, destinataires, notice FR/AR/EN, droits des personnes, délais de conservation. | Déterminer et accomplir la déclaration ou l'autorisation applicable ; obtenir le récépissé/accord approprié. |
| Hébergement Neon + Netlify hors Maroc | Documenter régions exactes et sous-traitants, flux, garanties contractuelles et sauvegardes. | Notifier le transfert à l'étranger et vérifier les conditions/autorisation applicables auprès de la CNDP avant toute donnée réelle. |
| Loi 43-20 / signature | Garder version exacte, consentement, confirmation distincte, heure serveur, PDF et preuves vérifiables. | Faire valider contrats, règlement, information préalable et valeur probatoire attendue ; ne présenter que la signature électronique simple. |
| Pièces d'identité | Maintenir la route fermée et la distinction identité déclarée / document fourni / identité vérifiée. | Confirmer l'obligation de demander des photos, la durée et les formalités applicables avant décision d'activation. |
| Conservation et effacement | Définir suppression par catégorie et sort des sauvegardes ; garder un journal sans données superflues. | Faire valider les durées et exceptions légales, notamment les contrats signés et litiges. |

Sources primaires : [CNDP — notifier un traitement](https://www.cndp.ma/notifier-un-traitement/), [CNDP — conformité des sites web](https://www.cndp.ma/conformite-des-sites-web/), [CNDP — procédures et transfert à l'étranger](https://www.cndp.ma/procedures-de-notification-process/), [loi 09-08](https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf), [DGSSI — loi 43-20 et FAQ v1.1](https://www.dgssi.gov.ma/fr/textes-legislatifs-et-reglementaires/loi-ndeg-43-20-relative-aux-services-de-confiance-pour-les/), [Neon Free](https://neon.com/docs/introduction/plans), [Netlify Free](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/).

## Nettoyage du jeu fictif

**Aucune suppression n'a été effectuée.** Le projet de test contient des contrats signés et des preuves immuables ; effacer les seules réservations visibles casserait leur chaîne de preuve. La voie sûre est : conserver une archive chiffrée du projet de test, vérifier sa restauration dans un environnement indépendant, puis préparer un environnement V05 réel **distinct et vide** sur une offre Free, avec nouveau rôle et secrets privés, après formalités et autorisations. Ne pas réutiliser V04, les projets Supabase existants ni les PDF signés fictifs. La décision de retirer le projet de test et ses archives doit être séparée de la mise en service réelle.

## Interventions restantes et durée de travail estimée

1. **Sauvegarde distante conservée et test de restauration isolée** : 1 à 2 h techniques, plus une saisie privée de connexion et phrase ; copie hors Mac à confirmer. Gratuit, sans carte. Le lanceur est prêt, pas encore exécuté.
2. **Dossier CNDP, transfert et validation des textes / durées** : 2 à 4 h de préparation technique puis délai administratif et avis juridique non prévisibles. Le propriétaire fournit ses informations d'activité et signe les formalités.
3. **Environnement réel distinct, vide, et rotation/enrôlement des secrets V05** : 2 à 4 h techniques, 2 à 3 saisies privées/validations du propriétaire. Vérifier les quotas gratuits avant création. Nécessite autorisation distincte de création, push/déploiement et activation réelle.
4. **Recette finale sans pièces d'identité et autorisation d'usage réel** : 1 à 2 h techniques, essai propriétaire de 15 à 30 min. La collecte de pièces reste hors périmètre tant que sa nécessité et sa conformité ne sont pas validées séparément.

Le délai technique restant est estimé à **6 à 12 heures de travail**, hors délais CNDP et revue juridique. Neon Free ne fournit qu'une courte fenêtre de restauration instantanée et pas de sauvegardes planifiées ; Netlify Free impose un plafond ferme de crédits. Une routine d'export chiffré et une surveillance des quotas sont nécessaires pour rester à 0 DH sans promettre une disponibilité continue.
