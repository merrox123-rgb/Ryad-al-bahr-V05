# V05 — environnement réel distinct : étude sans création

État au 21 décembre 2026. Aucun projet, site, rôle, secret ou service supplémentaire n'a été créé. Le site Netlify actuel et le projet Neon `ryad-al-bahr-v05` restent dédiés aux essais fictifs. Aucun historique ni projet V04/Supabase n'est concerné. Le propriétaire a confirmé **PASS** pour l'export chiffré Neon ; l'intégrité de l'archive créée, sa copie hors Mac et sa restauration isolée restent à vérifier avant de considérer la sauvegarde opérationnelle.

## Choix technique minimal

Créer **après autorisation distincte** un nouveau projet Neon Free vide, par exemple `ryad-al-bahr-v05-reel`, et un nouveau site Netlify Free relié au seul dépôt privé V05. Déployer le même code V05 audité, sans recopier les réservations, invitations, contrats, signatures ou PDF fictifs. Employer de nouveaux rôles et facteurs propriétaire. Garder le site réel fermé tant que les formalités et la recette ne sont pas validées. Le nouveau projet doit avoir une région explicitement choisie avant création : Neon indique qu'on ne peut pas changer sa région ensuite sans migration vers un autre projet. [Neon — régions et migration](https://neon.com/faqs).

**Point juridique préalable :** une région européenne, comme Frankfurt `aws-eu-central-1`, ne rend pas les données « hébergées au Maroc ». La CNDP indique qu'un traitement sur site web doit être notifié et qu'un hébergement de données personnelles à l'étranger nécessite la formalité de transfert applicable. Documenter la région exacte de Neon et les sous-traitants/flux Netlify avant toute donnée réelle ; validation CNDP/juridique requise. [CNDP — conformité des sites web](https://www.cndp.ma/conformite-des-sites-web/), [CNDP — demande de transfert](https://www.cndp.ma/notifier-une-demande-de-transfert-a-letranger/).

## Gratuité et limites vérifiées

| Service | Conditions officielles Free | Conséquence V05 |
| --- | --- | --- |
| Neon | 0 $/mois, jusqu'à 100 projets, 1 Go PostgreSQL/projet et 20 Go tous projets, 100 CU-heures et 5 Go de sortie réseau/projet/mois ; restauration instantanée jusqu'à 6 h, une capture manuelle, pas de sauvegardes planifiées ni de SLA. [Neon — plans](https://neon.com/docs/introduction/plans) | Deux projets V05 (test et réel) sont théoriquement compatibles avec les limites publiées, sous réserve de vérifier le tableau de bord du compte au moment de la création. Quotas atteints : interruption ou écritures refusées, sans achat automatique sur Free. Sauvegarde chiffrée indépendante nécessaire. |
| Netlify | Free : 300 crédits/mois, limite ferme, sans recharge automatique. [Netlify — plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | Test et réel partagent le budget de crédits du compte ; surveiller avant chaque build et l'usage des fonctions. Pas de garantie de disponibilité permanente. |
| Netlify GitHub | Import d'un dépôt privé pris en charge pour un compte personnel, accès à limiter au seul dépôt V05. [Netlify — flux Git](https://docs.netlify.com/build/git-workflows/overview/) | Reprendre le dépôt privé existant, sans nouveau dépôt ni push automatique. Désactiver les déploiements automatiques et les previews PR pour le site réel. |

**Secrets sur Netlify Free :** la portée « Functions uniquement » est disponible sur Pro et plus ; sur Free les secrets du site peuvent être visibles au build. Limiter les valeurs au contexte Production, désactiver les previews/PR et vérifier les permissions GitHub. Cette contrainte avait été acceptée pour les essais fictifs seulement : avant données réelles, faire approuver explicitement le modèle de risque ou choisir une autre solution gratuite qui assure une séparation suffisante. Aucune valeur ne doit aller dans Git, `netlify.toml`, un argument CLI ou le chat. [Netlify — variables et Functions](https://docs.netlify.com/build/functions/environment-variables/), [Netlify — contextes](https://docs.netlify.com/build/environment-variables/overview/).

## Séquence de création proposée

1. Finaliser notice, textes, formalités CNDP et qualification du transfert. Relever les régions et sous-traitants contractuels exacts dans les consoles ; aucune donnée réelle avant validation.
2. Vérifier dans Neon et Netlify que les comptes sont toujours Free, sans carte ni recharge, avec quota suffisant. Arrêter si une offre payante ou une carte est demandée.
3. Après autorisation de création, créer le projet Neon **vide**, choisir et consigner sa région, appliquer les migrations V05 auditées avec le rôle administrateur du seul nouveau projet. Créer ensuite un rôle applicatif restreint distinct et tester RLS, chevauchement et immuabilité, avec données fictives dans ce nouvel environnement encore fermé.
4. Après autorisation de déploiement, créer le site Netlify séparé et privé, lier seulement le dépôt V05, configurer les secrets via l'interface officielle privée et les variables non secrètes pour la nouvelle origine. Publier manuellement un candidat approuvé. Tester API sans session, propriétaire + TOTP, deux logements, signatures/PDF/archives et restauration isolée.
5. Sauvegarder le nouvel environnement vide/changé, documenter la récupération et les quotas. Demander une autorisation finale **distincte** avant première collecte réelle. La collecte de pièces d'identité demeure désactivée jusqu'à validation spécifique.

## Portes de passage vérifiables

| Porte | Preuve attendue avant usage réel |
| --- | --- |
| Formalités | Notice sans champs en attente, règlement définitif versionné pour chaque logement, identité juridique du bailleur, traitement et transfert CNDP validés selon la procédure applicable. Les articles de démonstration actuels bloquent la recette réelle. |
| Réversibilité | Archive de test chiffrée vérifiée, copie indépendante du Mac, restauration vers une base de test vide, ancien contrat et PDF contrôlés après restauration. Puis même procédure documentée pour l'environnement réel distinct. |
| Coût | Consoles Neon et Netlify indiquent toujours Free, sans carte ni recharge ; quotas suffisants et règle d'arrêt avant dépassement. Aucune promesse de disponibilité continue. |
| Secrets | Décision explicite sur la portée des secrets Netlify Free aux builds ; nouveaux secrets propres au réel saisis dans les interfaces privées, récupération propriétaire testée. |
| Publication | Autorisations distinctes avant push, création du site, déploiement et première collecte réelle ; aucun jeu fictif copié vers le réel. |

L'export PASS améliore la réversibilité du **test** ; il ne résout pas les formalités, la portée des secrets Netlify ni l'absence de sauvegardes planifiées gratuites. Une restauration isolée doit être réussie avant d'utiliser cet export comme plan de reprise.

Interventions propriétaire minimales : validation des formalités et de la région, autorisation de créer le projet/site, saisie privée des nouveaux secrets selon les titres V05 du protocole, autorisations séparées de push/déploiement si un nouveau code est nécessaire, puis autorisation finale de collecte. Aucun mot de passe de `neondb_owner` du projet de test ne doit être touché.
