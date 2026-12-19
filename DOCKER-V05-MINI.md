# V05 MINI avec Docker Desktop

Cette configuration démarre uniquement V05 MINI sur `http://127.0.0.1:4305/mini.html`. Elle n'utilise ni Supabase, ni service payant, ni secret V04. Docker Desktop doit être installé et lancé sur Mac Intel ou Apple Silicon. L'usage personnel de Docker Desktop est gratuit selon les conditions de licence Docker ; vérifier ces conditions si l'usage change.

Le lot 5 ajoute Chromium et une police Noto pour produire les PDF FR/AR/EN dans le conteneur. Le navigateur tourne sous l'utilisateur non root, avec son bac à sable. Le profil `docker/chromium-seccomp.json` provient du [profil officiel Playwright](https://playwright.dev/docs/docker) : il conserve les règles seccomp Docker et autorise la création d'espaces utilisateur nécessaires au bac à sable Chromium. Le service garde son système de fichiers en lecture seule et un port limité à la boucle locale. Toutes les capacités Linux sont retirées, puis seule `SYS_CHROOT` est accordée pour que le bac à sable du navigateur fonctionne ; `SYS_ADMIN` et le socket Docker restent absents.

## Utilisation quotidienne

Double-cliquer sur `Demarrer-V05-Docker.command`. Le lanceur démarre Docker Desktop si nécessaire, attend le moteur, construit l'image, importe les données V05 locales au premier démarrage, attend le contrôle de santé puis ouvre Chrome. Les trois autres lanceurs arrêtent, redémarrent et sauvegardent. Le lanceur `Ouvrir-V05-MINI.command` reste disponible comme secours sans Docker. Si macOS refuse un fichier `.command`, ouvrir Finder, clic droit, « Ouvrir ».

Le port 4305 doit être libre. En cas de conflit, créer un fichier `.env` contenant uniquement `V05_MINI_PORT=4310` (ou un autre port libre). Sur ce Mac, le serveur de secours occupe actuellement 4305 et son rechargement utilise 4306 ; un `.env` local avec 4310 a donc été créé. Le port reste lié à `127.0.0.1`. Aucun fichier `.env` n'entre dans l'image.

## Données et migration

Le volume Docker `ryad-v05-mini_mini_data` conserve `data.json` après arrêt et recréation du conteneur. Au premier démarrage, le lanceur copie `.ryad-local/v05-mini/data.json` vers ce volume **seulement si le volume n'a pas déjà de données**. L'original reste intact. Les démarrages suivants ne remplacent jamais le volume. Les données Docker et celles du lanceur de secours évoluent ensuite séparément.

`Sauvegarder-V05-Docker.command` demande la phrase **RYAD — V05 — Coffre des sauvegardes** dans le Terminal local et écrit une archive `.v05enc` chiffrée et vérifiée dans `.ryad-local/v05-mini-backups/`. Elle contient l'instantané complet, dont les PDF et preuves déjà intégrés dans les dossiers signés. `Verifier-Sauvegarde-V05.command` vérifie la dernière archive ; `Restaurer-Test-V05.command` la restaure dans un **nouveau volume de test** sans écraser le volume quotidien. La phrase doit rester disponible pour toutes les anciennes archives qui l'utilisent. La sauvegarde ne supprime ni ne modifie le volume. Les anciennes copies `.json` non chiffrées sont conservées ; ne pas les transférer. Ne jamais utiliser `docker compose down -v` : cela supprimerait les données.

Pour les **anciennes sauvegardes JSON** uniquement, la procédure historique de restauration isolée reste :

```sh
docker volume create ryad-v05-mini-restore-test
docker run --rm --network none -i -v ryad-v05-mini-restore-test:/data ryad-v05-mini:local node mini/docker-data.mjs restore-stdin < .ryad-local/v05-mini-backups/v05-mini-AAAAmmjjTHHMMSSZ.json
docker run --rm -v ryad-v05-mini-restore-test:/data ryad-v05-mini:local node mini/docker-data.mjs digest
```

Remplacer le nom par celui de l'ancienne sauvegarde. Pour les nouvelles archives chiffrées, utiliser `Restaurer-Test-V05.command` par double-clic. La restauration refuse un volume non vide et utilise le même utilisateur non root que le service. Le digest SHA-256 permet de comparer source et destination. Ne pas supprimer ce volume sans vérifier qu'il est bien le volume de test.

## Diagnostic

```sh
docker compose ps
docker compose logs --tail=80 mini
docker compose config
```

Si Docker Desktop manque, installer la version officielle gratuite correspondant au Mac depuis [Docker Desktop pour Mac](https://docs.docker.com/desktop/setup/install/mac-install/), puis relancer le fichier de démarrage. Aucune offre payante n'est nécessaire pour l'usage personnel prévu. Si le moteur ne répond pas après trois minutes, ouvrir Docker Desktop et lire son message d'erreur. Les fichiers V04 et DEMO-2049 ne sont pas montés dans le conteneur.
