# V05 MINI — lots 3 et 4

## Essai complet

1. Fermer l'ancien Terminal V05 MINI s'il est encore ouvert, puis double-cliquer sur `Ouvrir-V05-MINI.command`. Chrome ouvre `http://127.0.0.1:4305/mini.html`.
2. Dans **Réservations**, créer une réservation fictive. Dans **Invitations**, choisir la durée. Cliquer **Inviter** sur la réservation ; le lien et le code ne s'affichent qu'une fois. Copier le lien et le code séparément. Le brouillon `.eml` ne contient pas le code et n'envoie aucun e-mail.
3. Ouvrir le lien dans un autre onglet Chrome et saisir le code. Parcourir l'accueil, l'identité, les accompagnateurs, le contrat, les 28 articles de démonstration, les 11 engagements distincts et la signature tactile. Le bouton de langue conserve la saisie et l'arabe s'affiche de droite à gauche.
4. Si un accompagnateur adulte doit signer, cocher **Signature individuelle requise** et renseigner son e-mail fictif. Après l'étape identité, l'espace propriétaire propose **Inviter [prénom]**. L'adulte reçoit un lien et un code distincts dans la démonstration ; il ne voit pas les données privées du voyageur principal. Le dossier principal est terminé lorsque toutes les signatures requises sont enregistrées.
5. Dans **Règlements**, consulter les 28 articles de chaque logement. **Créer une nouvelle version** enregistre de nouveaux textes sans modifier les versions déjà acceptées. Les textes initiaux sont explicitement des démonstrations.

## Données et sécurité

Tout reste sur `127.0.0.1` et dans `.ryad-local/v05-mini/data.json`, ignoré par Git. Les liens et codes sont conservés sous forme d'empreintes ; ils ne sont jamais réaffichés. Les numéros d’identité et les routes de dépôt de photos sont refusés côté serveur ; les aperçus synthétiques restent dans le navigateur. Pour les enfants, seul le prénom est conservé. Chaque invitation est vérifiée séparément ; un accompagnateur n'a accès qu'à son propre parcours.

La signature tactile réutilise le composant existant. Le serveur rejette les signatures vides ou trop courtes, horodate la signature, crée une référence aléatoire et une empreinte SHA-256 du dossier accepté, et conserve la version exacte du règlement. Une réservation signée et son dossier ne peuvent plus être modifiés. Le journal local conserve les événements d'ouverture, de progression, d'acceptation et de signature. Il s'agit d'une signature électronique simple de démonstration, sans qualification ni certification juridique.

Pour une réservation Airbnb, le modèle ne remplace pas les conditions de la réservation, notamment l'annulation : [Airbnb indique que la politique applicable varie selon la réservation](https://www.airbnb.com/help/article/4052). Les textes définitifs doivent être revus avant toute utilisation réelle.

## Vérifications

`npm run test:mini` couvre les règles métier et l'API : dates, chevauchements, code incorrect, expiration, révocation, champs requis, refus des justificatifs, versions distinctes, engagements individuels, signature vide, double soumission, verrouillage après signature et isolation des accompagnateurs. `npm run test:mini:browser` lance Chrome en mode automatique pour le parcours mobile FR/AR/EN, le changement de langue sans perte de saisie, les deux signatures et le tableau propriétaire sur ordinateur. `npm run build` vérifie TypeScript et compile les entrées V04 et V05 MINI.

La validation de l'identité est désormais commune au navigateur et au serveur dès l'étape 2. Chaque erreur apparaît sous son champ et un échec détecté à l'étape 3 ramène au champ concerné sans effacer la saisie. Le test de régression utilise 2 adultes et 1 enfant, une date de naissance future, un aller-retour entre étapes et un changement de langue. Les types CIN et passeport sont acceptés sans numéro ; les photos synthétiques ne sont pas transmises au serveur.

## Suite

Le lot 5 produit les PDF et le dossier de preuves exportable à partir des instantanés signés ; voir [V05-MINI-LOT-5.md](V05-MINI-LOT-5.md). Avant toute donnée réelle ou exposition réseau, une revue juridique des textes définitifs, une authentification propriétaire et un stockage adapté restent nécessaires. Aucun de ces éléments n'est activé dans cette démonstration locale.

Les contrôles locaux de photos synthétiques et la confirmation de signature renforcée sont décrits dans [V05-MINI-RECTIFICATION.md](V05-MINI-RECTIFICATION.md).
