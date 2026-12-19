# Plan de livraison V05 — MINI, SECURE et READY TO USE

Pour la priorité actuelle d'une première version accessible Mac éteint, voir le [chemin accéléré](V05-LIVRAISON-ACCELEREE.md). Les estimations ci-dessous décrivent le plan initial et seront recalées après le choix de la plateforme distante.

## Périmètre et avancement

Le **MVP local de démonstration** couvre les cinq lots : réservations, invitations, formulaire voyageur, règlement et signatures simples, PDF et dossier de preuves. Avancement fonctionnel local : **100 % des 5 lots**, recette Docker comprise. Ce pourcentage mesure les lots demandés, pas l'autorisation d'utiliser des données réelles.

Vers la **mise en service réelle**, l'avancement indicatif est **5 jalons sur 10, soit 50 %** : les cinq lots fonctionnels sont livrés ; restent cinq portes de livraison (textes et validation juridique, formalités et conservation, authentification propriétaire, stockage privé avec sauvegarde chiffrée, hébergement et recette sur appareils). Ce pourcentage est un décompte de jalons, pas une mesure de conformité ou de sécurité. La mise en service réelle reste bloquée tant qu'une seule de ces portes manque.

| Phase | Achevé | Restant | Avancement mesuré | Tests | Travail technique restant | Interventions du propriétaire | Coût prévu | Condition de sortie |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V05 MINI | Cinq lots locaux, Docker, deux logements, PDF et preuves | Essais sur appareils physiques | **5/5 lots = 100 %** pour la démonstration | PASS 7/7 métier et navigateur ; Docker PASS ; FAIL 0 ; physique NON TESTÉ | 0 pour la démonstration | 1 double-clic | 0 DH | Données fictives uniquement |
| V05 SECURE | Audit V04, mode d'authentification local testé, sauvegarde chiffrée et restauration Docker isolée, migration SQL candidate, dépôt de publication neuf sans historique V04 | Compte réel et récupération, stockage privé, fonctions serveur, RLS exécutée/testée, sauvegarde distante complète, moteur PDF distant | **3/9 jalons = 33 %** : audit, contrôle local, sauvegarde locale ; SQL reste candidat | PASS 3/3 tests SECURE locaux et restauration Docker synthétique ; FAIL 0 ; migrations et stockage distants NON TESTÉS | Estimation 6 à 10 jours de développement après accès V05 distincts | Environ 2 séquences groupées : accès aux services, puis recette privée ; nombre à affiner | 0 DH sous limites Free | Tests de sécurité et restauration isolée concluants |
| V05 READY TO USE | Aucune activation réelle | Juridique/CNDP, hébergement HTTPS, données privées, PDF distant, Safari iPhone/Chrome Android, disponibilité et retour arrière | **0/5 portes d'activation franchies** | Réel NON TESTÉ | Après SECURE : 2 à 4 jours de recette technique, hors délais administratifs | Une validation groupée des textes/formalités et une recette finale sur appareils | 0 DH seulement si les plafonds gratuits suffisent | Autorisation explicite de créer puis de publier, contrôles juridiques et sécurité validés |

Ces estimations ne garantissent ni la disponibilité continue ni un lancement à date fixe : [Supabase Free peut être mis en pause après une semaine d'inactivité](https://supabase.com/pricing) et [Netlify Free s'arrête à son plafond mensuel de crédits](https://www.netlify.com/pricing/). Le compte Supabase affiche déjà deux projets sur Free ; la création du projet V05 distinct est donc suspendue avant tout coût ou changement d'un projet existant. Le moteur PDF Chromium Docker ne fonctionne pas directement dans la cible statique/Edge envisagée. Voir [V05 SECURE](V05-SECURE.md).

| Fonction | État |
| --- | --- |
| Deux logements, réservations, calendrier, chevauchements, statuts | Terminé |
| Invitations, code distinct, expiration, révocation, renouvellement, brouillon | Terminé |
| Parcours FR/AR/EN, adultes et enfants, règlement versionné | Terminé |
| Signature simple, confirmation liée au contenu, ancien dossier protégé | Terminé |
| PDF signé, archive autonome et contrôle d'intégrité | Terminé et validé en Docker |
| Collecte réelle de pièces d'identité | Désactivée par décision de sécurité |
| Authentification et stockage réel, disponibilité Mac éteint | Préparation seulement |

## Recette

| Contrôle | État | Justificatif |
| --- | --- | --- |
| Build TypeScript/Vite, tests métier et API | PASS local | `npm run build`, `npm run test:mini` |
| Parcours mobile FR/AR/EN, accompagnateur, reçu, propriétaire ordinateur | PASS local | `npm run test:mini:browser` |
| PDF arabe, archive autonome, altération détectée, ancien reçu inchangé | PASS local | test « lot 5 » |
| PDF et signatures dans le conteneur Docker | PASS | deux signatures et deux PDF synthétiques, vérification des archives et de leurs empreintes |
| Persistance, sauvegarde, restauration isolée, ancien reçu | PASS | recréation du conteneur, restauration dans un volume indépendant, ancien dossier relu sans mutation |
| Invitation expirée, révoquée, renouvelée, réutilisation, signature incomplète et contenu modifié | PASS | tests métier et API |
| Erreur réseau et reprise du parcours | PASS en simulation | navigateur automatisé, saisie conservée après interruption |
| Authentification locale optionnelle, TOTP, expiration, déconnexion, sauvegarde chiffrée | PASS | `node --test mini/secure-tests.mjs` ; données synthétiques |
| Sauvegarde Docker chiffrée, mauvaise phrase, restauration isolée et refus d'écrasement | PASS | `V05_DOCKER_BACKUP_TEST=1 node --test mini/docker-backup-tests.mjs` ; deux volumes fictifs |
| Migration PostgreSQL, RLS et bucket privés en service | NON TESTÉ | aucun projet V05 créé ; deux emplacements Free déjà occupés, candidat SQL non exécuté |
| PDF distant sans Chromium Docker | NON TESTÉ | adaptation de l'architecture nécessaire |
| Échecs de la recette automatisée | 0 FAIL | aucun échec restant |
| Mac Intel, iPhone physique, Android physique, réseau interrompu sur appareil | NON TESTÉ | appareils non disponibles |
| Données personnelles réelles, identité et procédures administratives | NON TESTÉ et non autorisé | voir matrice de conformité |

## Interventions manuelles restantes

Pour **utiliser la démonstration locale** : une intervention, le double-clic du lanceur. Pour la **mise en service réelle**, prévoir au minimum quatre décisions ou actions du propriétaire : validation des textes et formalités avec conseil compétent, choix d'hébergement gratuit compatible avec le budget, création et conservation des accès V05 distincts, recette finale sur ses appareils. Le nombre exact dépendra des exigences retenues ; aucun secret n'est demandé maintenant.

**Délai estimatif :** la démonstration locale est utilisable maintenant. Pour une première mise en service réelle, prévoir provisoirement **8 à 14 jours de développement et recette techniques après** validation des accès, des textes, des formalités et du choix d'hébergement ; ce délai exclut les attentes administratives et n'est pas une date de lancement. Aucun abonnement ni service distant n'est activé.

## Livraison et retour arrière

Conserver V04 et DEMO-2049 séparés. Le code V05 reste sur `codex/v05-echeckin` sans push. Les données Docker restent dans le volume nommé et le fichier local V05 initial n'est pas écrasé. Avant évolution majeure, créer une sauvegarde et vérifier une restauration sur volume isolé. Ne jamais utiliser `docker compose down -v`.
