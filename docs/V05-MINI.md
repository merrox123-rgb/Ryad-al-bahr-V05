# V05 MINI — lots 1 et 2

## Démarrer

Double-cliquer sur `Ouvrir-V05-MINI.command` dans le dossier V05. Le lanceur vérifie la branche `codex/v05-echeckin`, démarre le serveur sur `127.0.0.1:4305`, ouvre Chrome et ajoute deux réservations fictives si le dossier de données est vierge. Arrêter avec Ctrl+C dans Terminal. Aucun service distant n'est contacté par l'application.

Les données locales sont dans `.ryad-local/v05-mini/data.json`, ignoré par Git et créé avec des permissions privées. Supprimer ce fichier, serveur arrêté, remet la démonstration à zéro. Les dépendances doivent être installées dans V05 (`npm ci`) ; dans cet environnement isolé, une copie locale des dépendances existantes a été placée dans `node_modules`, également ignoré par Git.

## Terminé

- Interface propriétaire responsive, identité Ryad Al Bahr, tableau de bord, deux logements.
- Réservations créées et modifiées avec référence aléatoire unique, provenance, coordonnées, voyageurs, montants, caution, annulation, dates et statuts. Un chevauchement actif sur un même logement est refusé ; une réservation annulée libère ses dates.
- Recherche et filtres par logement et statut.
- Invitations individuelles : lien opaque aléatoire, code séparé, empreintes SHA-256 conservées côté serveur, expiration de 24 heures à 30 jours, suivi par invitation, révocation et renouvellement. L'annulation d'une réservation révoque ses invitations.
- Brouillon professionnel à copier ou télécharger en `.eml`. Le code n'est pas intégré à l'e-mail ; il doit être communiqué séparément. La préparation ou le téléchargement ne modifie jamais le statut « préparée ». Le statut « envoyée manuellement » exige une action explicite.
- Parcours local d'ouverture : le code correct valide le lien et marque l'invitation « ouverte ». Les lots 3 et 4 ajoutent ensuite le formulaire et la signature fictifs.

## Sécurité et limites de la démonstration

Le serveur n'écoute que sur `127.0.0.1`. Aucune identité réelle, aucun secret V04, aucun e-mail réel, aucune connexion Supabase, aucun déploiement ni coût. Les liens et codes ne sont renvoyés qu'à la création ou au renouvellement ; le fichier local contient leurs empreintes, jamais leurs valeurs. Ils restent des secrets de démonstration : ne pas les utiliser avec de vraies réservations. Cette interface propriétaire locale n'a pas d'authentification et n'est pas destinée à être exposée sur un réseau.

## Lots 3 et 4

Le portail voyageur, le contrat, les règlements versionnés et la signature simple sont décrits dans [V05-MINI-LOTS-3-4.md](V05-MINI-LOTS-3-4.md). Le PDF et le dossier de preuves exportable sont décrits dans [V05-MINI-LOT-5.md](V05-MINI-LOT-5.md).

## Vérifications

`npm run test:mini` teste les règles métier et l'API locale, dont le refus des chevauchements, l'expiration, les codes incorrects, l'envoi manuel, le renouvellement, la révocation et l'annulation. `npm run build` vérifie TypeScript et construit les deux entrées V04 et V05 MINI. L'application V04 reste sous `index.html` ; V05 MINI est sous `mini.html`.
