# Guide propriétaire — V05 MINI locale

## Démarrer et arrêter

Dans Finder, double-cliquer sur `Demarrer-V05-Docker.command`. Le lanceur ouvre Docker Desktop si nécessaire, attend le serveur puis ouvre Chrome. Sur ce Mac, l'adresse est `http://127.0.0.1:4310/mini.html` car 4305 est déjà utilisé par le lanceur de secours. Pour arrêter : `Arreter-V05-Docker.command`. Pour redémarrer : `Redemarrer-V05-Docker.command`. `Ouvrir-V05-MINI.command` reste la solution locale de secours, avec des données séparées du volume Docker après migration initiale.

## Réservation et invitation fictives

Créer une réservation dans **Réservations** en choisissant Harhoura ou Marchica. Vérifier les dates, le nombre d'adultes et d'enfants, le prix et l'annulation. Depuis la réservation, préparer une invitation. Le lien et le code distinct ne sont visibles qu'une fois. Le brouillon `.eml` ne s'envoie pas automatiquement. Le code se transmet séparément du lien. L'onglet **Invitations** permet de déclarer un envoi manuel, de révoquer ou de renouveler.

Le calendrier de **Réservations** montre les séjours actifs du mois ; les boutons ‹ et › changent de mois. Les filtres logement et statut s'appliquent au calendrier et à la liste.

Les nouveaux liens contiennent `#invite=` ; ce fragment disparaît de la barre d'adresse après ouverture. Si la page est rechargée avant de terminer, rouvrir le lien original conservé séparément du code.

Le voyageur fictif suit les sept étapes, dans la langue choisie. Si un autre adulte doit signer, cocher sa signature individuelle, puis créer son invitation distincte depuis l'espace propriétaire. Les enfants ne signent pas.

## Contrat et preuves

Après signature, l'onglet **Invitations** propose **Voir / imprimer PDF**, **Télécharger PDF**, **Dossier de preuves** et **Vérifier l'intégrité**. Le PDF s'ouvre dans le lecteur du navigateur, dont la commande d'impression est disponible. Chaque adulte signataire possède son propre PDF. Le dossier de preuves du responsable regroupe ses pièces et celles des autres adultes déjà signés ; il précise s'il est complet.

Le fichier `.tar.gz` contient les PDF, les signatures disponibles, `dossier.json`, `manifest.json`, un guide et `verifier.mjs`. Après extraction, exécuter `node verifier.mjs` dans le dossier extrait : `PASS` confirme les empreintes des fichiers, des reçus et du contenu signé. Pour détecter un remplacement complet de l'archive, calculer son empreinte SHA-256 après téléchargement et la conserver séparément. Les anciens dossiers restent lisibles ; certaines métadonnées absentes à l'époque sont signalées comme telles.

## Sauvegarde et limites

Double-cliquer sur `Sauvegarder-V05-Docker.command`. Le lanceur demande une phrase de coffre **RYAD — V05 — Coffre des sauvegardes** dans le Terminal local, sans afficher les caractères, puis crée et vérifie un fichier `.v05enc` chiffré dans `.ryad-local/v05-mini-backups/`. La phrase doit être conservée dans le gestionnaire privé et dans une copie de récupération distincte : sans elle, la restauration est impossible. Les anciennes sauvegardes `.json` non chiffrées restent présentes ; elles ne sont ni supprimées ni transférées automatiquement. Une restauration chiffrée dans un volume de test indépendant est décrite dans `DOCKER-V05-MINI.md`.

Pour une copie indépendante sur iPhone, transférer **seulement le fichier `.v05enc`** par AirDrop vers Fichiers, puis vérifier sa présence et sa taille. Ne pas transférer la phrase avec le fichier. Cette étape sur iPhone reste à tester physiquement.

Utiliser uniquement des noms et images fictifs. Les photos de pièces restent en aperçu dans le navigateur et le serveur refuse leur dépôt.

Le lanceur quotidien reste en mode MINI local sans connexion propriétaire. Un mode SECURE local optionnel avec mot de passe et TOTP est développé et testé, mais aucun compte réel n'est configuré. Il ne rend pas l'application apte à recevoir des données réelles ni à être exposée sur Internet. Les étapes et limites sont détaillées dans [V05 SECURE](V05-SECURE.md).
