# Inventaire utile V05 MINI

| Chemin | Rôle |
| --- | --- |
| `mini/server.mjs` | Serveur local, API, validation, exports PDF et preuves |
| `mini/domain.mjs`, `guest.mjs`, `agreement.mjs` | Réservations, invitations, voyageur, signature et versions |
| `mini/evidence.mjs` | PDF, contrôle des reçus, archive autonome |
| `mini/verify-export.mjs` | Vérificateur Node indépendant inclus dans l'archive |
| `mini/check-pdf.swift` | Contrôle local du texte arabe extrait du PDF par PDFKit macOS |
| `mini/owner-auth.mjs`, `mini/secure-tests.mjs` | Mode SECURE local optionnel et recette avec facteurs synthétiques |
| `mini/secure-backup.mjs`, `mini/docker-backup-tests.mjs` | Sauvegarde chiffrée portable et recette Docker de restauration isolée |
| `supabase/migrations/202612190001_v05_secure.sql`, `202612190002_v05_booking_overlap.sql` | Migrations candidates V05 : accès propriétaire restreint et refus des chevauchements ; non exécutées sur un service distant |
| `mini/migration-tests.mjs`, `mini/postgres-tests.mjs` | Tests SQL locaux PGlite ; contrôle PostgreSQL réel facultatif en conteneur isolé |
| `neon/migrations/202612190001_v05_closed.sql` | Schéma PostgreSQL V05 autonome fermé par défaut ; appliqué au projet Neon Free de test `ryad-al-bahr-v05`, sans droit applicatif ouvert |
| `docs/V05-DECISION-HEBERGEMENT.md` | Comparaison des options gratuites et ordre de préparation distante, sans activation |
| `mini/tests.mjs`, `mini/browser-tests.mjs` | Recette API, PDF, intégrité, Chrome mobile et ordinateur |
| `src/mini/` et `mini.html` | Interfaces propriétaire et voyageur |
| `Dockerfile`, `compose.yaml`, `.dockerignore`, `.env.example` | Image et service Docker local isolé |
| `*-V05-Docker.command`, `Verifier-Sauvegarde-V05.command`, `Restaurer-Test-V05.command`, `scripts/v05-docker.sh` | Démarrer, arrêter, redémarrer, sauvegarder chiffré, vérifier et restaurer dans un volume de test par double-clic |
| `Ouvrir-V05-MINI.command` | Lanceur de secours conservé |
| `DOCKER-V05-MINI.md`, `docs/V05-*.md` | Guides, lot 5, conformité et plan de livraison |
| `docs/V05-SECURE.md` | Audit V04, cible distante, quotas et missions futures |
| `docs/V05-MISSIONS-CHATGPT-WORK.md`, `docs/V05-RAPPORT-SECURITE-PRE-PUSH.md` | Missions groupées des services de test et audit avant premier push |
| `docker/chromium-seccomp.json` | Profil officiel Playwright adapté au bac à sable Chromium |
| `.ryad-local/v05-mini/data.json` | Anciennes données V05 locales, non suivies par Git |
| Volume Docker `ryad-v05-mini_mini_data` | Données de l'application Docker, persistantes |
| `.ryad-local/v05-mini-backups/` | Sauvegardes locales, non suivies par Git |

Les fichiers V04, DEMO-2049, les secrets et les documents réels ne font pas partie de l'image V05 MINI.
