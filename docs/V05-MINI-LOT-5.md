# V05 MINI — lot 5 : contrats PDF et preuves

Après chaque confirmation de signature, le serveur rend automatiquement un PDF A4 et le conserve avec le reçu signé dans le volume V05. Une erreur de rendu empêche l'enregistrement de la signature : aucun dossier n'est présenté comme signé sans son PDF. Le PDF porte la référence unique du contrat, la réservation, les voyageurs concernés, les textes exacts acceptés, les engagements, le consentement documenté, le tracé disponible, l'heure du serveur, les empreintes et les événements. Le journal est lié à une empreinte et n'est plus modifié à la réouverture d'un dossier signé. Le français, l'anglais et l'arabe utilisent le même instantané ; l'arabe est composé en RTL par Chromium avec une police Noto intégrée à l'image Docker.

Chaque adulte invité signe et reçoit son PDF individuel. Le dossier de preuves du responsable regroupe les PDF et signatures déjà enregistrés. Son indicateur `complete` ne devient vrai que lorsque toutes les signatures adultes requises existent. Les mineurs n'ont pas de signature.

L'archive `.tar.gz` contient `dossier.json`, les PDF, les PNG de signature disponibles, `manifest.json`, `README.txt` et `verifier.mjs`. Le vérificateur est autonome : Node.js suffit après extraction, sans accès à l'application. Il contrôle les SHA-256 des fichiers, la cohérence des textes acceptés et signés, les reçus et les images de signature. Une empreinte de l'archive elle-même doit être conservée séparément pour détecter son remplacement intégral. Il ne s'agit pas d'une attestation de temps certifiée ni d'une vérification d'identité.

Les anciens dossiers signés restent inchangés. Leur PDF est généré à la lecture depuis les instantanés enregistrés ; les informations qui n'existaient pas dans leur reçu restent signalées comme absentes. Leur contenu JSON n'est jamais réécrit pour ajouter un PDF.

Dans l'espace propriétaire, l'onglet **Invitations** permet d'ouvrir et imprimer le PDF, de le télécharger, de télécharger les preuves et de vérifier l'intégrité. Les exports sont limités au serveur local ; aucune identité réelle ni pièce d'identité n'est activée.

Tests : génération PDF arabe et extraction du texte par PDFKit macOS, archive et vérificateur indépendant, altération d'un PDF et d'un instantané, ancien dossier non modifié, parcours API et navigateur des deux signatures, Docker et sauvegarde/restauration. Les résultats détaillés figurent dans `V05-PLAN-LIVRAISON.md`.
