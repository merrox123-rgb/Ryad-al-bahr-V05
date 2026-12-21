# V05 — dossier CNDP à compléter avant toute donnée réelle

Statut : **brouillon de préparation, non déposé, non validé juridiquement**. Aucun numéro de récépissé n'est disponible. Ne pas saisir de données de voyageurs réels dans l'application tant que le traitement et le transfert ne sont pas régularisés et que le propriétaire n'a pas autorisé l'activation.

## Fiche de traitement proposée

| Rubrique | Contenu V05 à déclarer ou vérifier | Information manquante |
| --- | --- | --- |
| Responsable de traitement | Propriétaire / exploitant de Ryad Al Bahr Harhoura et Marchica Atalayoun, Nador | Identité ou raison sociale, adresse, qualité, coordonnées officielles. |
| Finalités | Gérer réservations, e-check-in, règlement et contrat, signatures simples, preuves, communications manuelles et sécurité | Confirmer nécessité de chaque finalité et base applicable avec conseil juridique. |
| Personnes | Voyageur principal, adultes accompagnants, mineurs accompagnants (sans signature), propriétaire | Confirmer obligations applicables aux mineurs. |
| Données réservation | Logement, source Airbnb/directe, référence, nom, prénom, téléphone, e-mail, dates, occupants, prix, caution, annulation, statut | Vérifier minimisation par canal et durée. |
| Données e-check-in | Nom, prénom, nationalité, date de naissance, ville/pays de résidence, téléphone, e-mail, type de document déclaré ; accompagnants | Confirmer champs requis et information préalable. Numéro CIN/passeport non saisi. |
| Données contractuelles | Version du règlement et contrat, consentements, signature tactile, date serveur, événements, empreintes, PDF et preuves | Durée de conservation par catégorie et traitement des litiges. |
| Pièces d'identité | **Aucune photo stockée actuellement** ; route serveur bloquée | Justifier nécessité éventuelle, forme recto/verso/page identité, accès, suppression, formalité spécifique. Activation séparée. |
| Destinataires | Propriétaire autorisé ; fournisseurs techniques Neon et Netlify pour V05 | Entités contractantes, régions et éventuels sous-traitants à confirmer dans leurs consoles et conditions. |
| Mesures | HTTPS, MFA propriétaire, liens individuels + code, RLS, rôle restreint, PDF privé, empreintes, sauvegarde chiffrée | Vérifier politique d'incident, accès internes fournisseurs, surveillance et récupération. |
| Conservation | Pas de durée définitive validée | Fixer durée des réservations, invitations, contrats/preuves, journaux et sauvegardes ; documenter exceptions légales. |
| Droits | Accès, rectification, opposition et autres droits applicables | Canal officiel de demande, identité du répondant, procédure et délais. |

## Formalités et ordre

1. Déterminer avec la CNDP le régime du traitement de réservation/e-check-in/contrat : déclaration normale **F-211** ou autorisation **F-112** selon les caractéristiques. Le dépôt n'est pas fait. La CNDP précise que les traitements sont en principe déclarés préalablement, sous réserve des exclusions ou autorisations particulières : [notifier un traitement](https://www.cndp.ma/notifier-un-traitement/), [procédures](https://www.cndp.ma/procedures-de-notification-process/).
2. Remplir les identités, finalités, catégories, destinataires, durées et mesures ci-dessus ; joindre la notice voyageurs, le modèle de collecte et les documents demandés par le formulaire officiel. Ne pas inventer de numéro de récépissé.
3. Documenter les flux **Maroc → Neon / Netlify**. Vérifier le pays effectif de chaque hébergement, les clauses fournisseurs et la liste CNDP des pays de protection suffisante. Préparer **F-118**, puis obtenir la décision applicable. La CNDP indique que le traitement de base doit être approuvé avant l'autorisation de transfert : [CNDP, transfert à l'étranger](https://www.cndp.ma/notifier-un-traitement/), [procédure F-118](https://www.cndp.ma/procedures-de-notification-process/). Les articles 43–44 de la [loi 09-08](https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf) fixent le cadre du transfert.
4. Déterminer séparément le régime de **photos d'identité**, si leur collecte est réellement nécessaire. Garder la route serveur fermée jusqu'à validation spécifique.
5. Insérer la notice validée sur chaque point de collecte, avec les coordonnées, la finalité, les destinataires, la durée et le moyen d'exercer les droits. La [CNDP décrit les mentions attendues d'un site web](https://www.cndp.ma/conformite-des-sites-web/).

## Contrats et règlements à valider

**Blocage actuel :** `mini/agreement.mjs` contient, pour chacun des deux logements, **28 articles de démonstration** (`demo:true`) ; la version réellement acceptée est conservée avec les signatures fictives. Ces textes ne doivent pas être réutilisés pour une réservation réelle. Le contrat utilise « Ryad Al Bahr (propriétaire ou gestionnaire) » sans identité juridique complète. Préparer deux règlements définitifs distincts, leur version FR/AR/EN cohérente, les coordonnées légales des parties, adresse exacte, horaires, prix/caution, canal Airbnb/direct, annulation, responsabilités, litiges et information préalable. Relire le texte de chaque logement et les traductions avec le propriétaire et un juriste compétent, puis publier une **nouvelle version** sans modifier les anciens contrats signés.

La signature V05 associe consentements, confirmation distincte, instantané du contrat, date serveur, empreintes et dossier de preuves. Elle reste une **signature électronique simple**, sans identité ni adresse e-mail vérifiées. La [FAQ DGSSI loi 43-20 v1.1](https://www.dgssi.gov.ma/fr/textes-legislatifs-et-reglementaires/loi-ndeg-43-20-relative-aux-services-de-confiance-pour-les/) décrit les limites de preuve de ce niveau. Ne pas afficher « avancée », « qualifiée », « horodatage certifié » ni « identité vérifiée ».

## Éléments à fournir par le propriétaire, une seule fois

- Identité/raison sociale, qualité juridique pour chaque logement, adresse de contact et canal de réponse aux droits.
- Adresses exactes des logements, conditions de séjour et règlements définitifs par logement ; décision sur les traductions.
- Délais de conservation et politique de sauvegarde à valider juridiquement.
- Contrats/conditions des fournisseurs, régions d'hébergement constatées en console, éventuels sous-traitants.
- Décision motivée sur la nécessité des photos d'identité. Leur collecte reste désactivée.

Ce fichier est une fiche de travail ; il ne remplace ni le formulaire officiel ni un avis juridique.
