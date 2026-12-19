# V05 MINI — documents synthétiques et confirmation de signature

## Documents d’identité

Le parcours ne contient aucun champ de numéro CIN ou de passeport. Le voyageur principal peut choisir une carte nationale (recto et verso) ou un passeport (page d’identité). L’adulte invité individuellement dispose des mêmes contrôles. Les boutons ouvrent la caméra ou la galerie ; l’image choisie peut être prévisualisée, remplacée ou supprimée. **Utiliser uniquement des images synthétiques pour les essais.**

Les images restent dans la mémoire du navigateur pendant la session. Elles ne sont ni envoyées ni conservées par le serveur. Aucune extraction OCR n’est effectuée. La route de dépôt demeure refusée. Un aperçu local ne donne donc jamais le statut « document fourni » ni « identité vérifiée » côté serveur. L’adresse e-mail n’est pas vérifiée non plus. Ces statuts sont affichés séparément dans l’espace propriétaire.

## Signature simple de démonstration

Après les onze engagements du règlement, la page de signature présente le récapitulatif du contrat, trois déclarations générales non précochées, un consentement explicite à la signature électronique et le tracé tactile. Le premier bouton prépare une confirmation liée à l’empreinte SHA-256 du contrat et du règlement exacts. Une fenêtre distincte affiche cette empreinte et demande la confirmation finale. Le serveur vérifie à nouveau l’empreinte et le tracé avant de signer. Un changement du contrat ou du règlement avant la confirmation oblige à relire et à accepter la nouvelle version.

Le reçu conserve la version du contrat et du règlement, les acceptations, l’empreinte, le tracé synthétique, l’identifiant du dossier, l’heure du serveur et la trace chronologique des étapes. Il prépare le dossier de preuves du lot 5. L’architecture réserve un état pour un futur OTP par e-mail ; aucun code n’est créé ni envoyé aujourd’hui. Aucun SMS ou service externe n’est utilisé.

La [FAQ officielle DGSSI relative à la loi 43-20, version 1.1](https://dgssi.gov.ma/sites/default/files/2024-09/FAQ%20relatif%20a%CC%80%20la%20loi%2043-20__v1.1.pdf) distingue les signatures simples, avancées et qualifiées et précise que la fiabilité d’une signature non qualifiée doit pouvoir être démontrée par un dossier de preuve. V05 MINI reste une démonstration locale de signature simple : elle ne revendique ni niveau avancé ou qualifié, ni horodatage certifié, ni vérification d’identité.

## Vérifications

`npm run test:mini` couvre notamment les trois déclarations, le consentement, la signature vide, la confirmation finale, la double soumission et l’invalidation après modification du contrat. `npm run test:mini:browser` parcourt la signature principale et individuelle dans Chrome avec des images PNG synthétiques, puis contrôle que les statuts « document fourni » et « identité vérifiée » restent à « non ». `npm run build` vérifie TypeScript et la compilation.
