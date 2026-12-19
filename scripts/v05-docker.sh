#!/bin/bash
set -euo pipefail
set +x
cd "$(dirname "$0")/.."
umask 077
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
action="${1:-}"
branch="$(git branch --show-current)"
if [[ "$branch" != "codex/v05-echeckin" && "$branch" != "main" ]] || [[ ! -f mini/owner-auth.mjs || ! -f docker/chromium-seccomp.json ]]; then echo "Dossier ou branche V05 incorrects."; exit 1; fi
if ! command -v docker >/dev/null; then echo "Docker Desktop est absent. Installez la version gratuite depuis docker.com/products/docker-desktop/."; exit 1; fi
if [[ "$action" == start || "$action" == restart || "$action" == backup || "$action" == verify || "$action" == restore-test ]]; then
  if ! docker info >/dev/null 2>&1; then
    if [[ -d /Applications/Docker.app ]]; then open -a Docker; else echo "Docker Desktop est absent."; exit 1; fi
    echo "Attente de Docker Desktop…"
    for ((i=0;i<90;i++)); do docker info >/dev/null 2>&1 && break; sleep 2; done
    docker info >/dev/null 2>&1 || { echo "Docker Desktop ne répond pas après 3 minutes. Vérifiez son état."; exit 1; }
  fi
fi
port="${V05_MINI_PORT:-4305}"
if [[ -f .env ]]; then
  configured="$(sed -nE 's/^V05_MINI_PORT=([0-9]+)$/\1/p' .env | tail -1)"
  [[ -z "$configured" ]] || port="$configured"
fi
[[ "$port" =~ ^[0-9]+$ ]] && ((port >= 1024 && port <= 65535)) || { echo "Port local invalide."; exit 1; }
url="http://127.0.0.1:$port/mini.html"
explain_backup_secret() {
  echo "Titre exact dans le gestionnaire : RYAD — V05 — Coffre des sauvegardes"
  echo "Utilité : chiffrer et déchiffrer les sauvegardes V05, y compris PDF et preuves."
  echo "Valeur : nouvelle lors de la première sauvegarde, existante pour les suivantes."
  echo "Saisie : uniquement ici, dans ce Terminal local, sans affichage des caractères."
  echo "Validité : jusqu'à rotation volontaire ; conserver l'ancienne phrase tant que ses archives existent."
  echo "Conservation : gestionnaire privé et copie de récupération séparée ; révocation par rotation et réchiffrement des archives conservées."
}
ask_phrase() {
  explain_backup_secret
  IFS= read -r -s -p "Phrase du coffre : " phrase
  echo
  [[ ${#phrase} -ge 20 ]] || { unset phrase; echo "Phrase trop courte. Aucune opération effectuée."; exit 1; }
}
folder="$PWD/.ryad-local/v05-mini-backups"
case "$action" in
  start|restart)
    if [[ "$action" == restart ]]; then docker compose stop mini; fi
    container="$(docker compose ps -q mini 2>/dev/null || true)"
    if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 && [[ -z "$container" ]]; then
      echo "Le port $port est occupé. Libérez-le ou indiquez V05_MINI_PORT dans .env."; exit 1
    fi
    docker compose build mini
    if [[ -f .ryad-local/v05-mini/data.json ]]; then
      docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges -i -v ryad-v05-mini_mini_data:/data ryad-v05-mini:local node mini/docker-data.mjs migrate-stdin < .ryad-local/v05-mini/data.json
    fi
    docker compose up -d --no-build --wait mini
    for ((i=0;i<40;i++)); do curl --noproxy '*' -fsS "http://127.0.0.1:$port/api/mini/health" >/dev/null 2>&1 && break; sleep 1; done
    curl --noproxy '*' -fsS "http://127.0.0.1:$port/api/mini/health" >/dev/null || { echo "Le serveur ne répond pas. Vérifiez : docker compose logs mini"; exit 1; }
    if [[ -d /Applications/Google\ Chrome.app ]]; then open -a 'Google Chrome' "$url"; else echo "Chrome absent : $url"; fi
    echo "V05 MINI prêt : $url"
    ;;
  stop)
    docker compose stop mini
    echo "V05 MINI arrêté. Volume conservé."
    ;;
  backup)
    mkdir -p "$folder"
    chmod 700 "$folder"
    ask_phrase
    explain_backup_secret
    IFS= read -r -s -p "Confirmer la même phrase : " confirm
    echo
    [[ ${#phrase} -ge 20 && "$phrase" == "$confirm" ]] || { unset phrase confirm; echo "Phrase trop courte ou confirmation différente. Aucune sauvegarde créée."; exit 1; }
    unset confirm
    name="v05-secure-$(date -u +%Y%m%dT%H%M%SZ)-${RANDOM}.v05enc"
    temp="$folder/.$name.tmp"
    trap 'unset phrase; rm -f "$temp"' EXIT
    [[ ! -e "$folder/$name" ]] || { echo "Nom de sauvegarde déjà présent."; exit 1; }
    printf '%s' "$phrase" | docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges -i -v ryad-v05-mini_mini_data:/data:ro ryad-v05-mini:local node mini/docker-data.mjs backup-encrypted > "$temp"
    [[ -s "$temp" ]] || { echo "Sauvegarde vide : échec."; exit 1; }
    printf '%s' "$phrase" | docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges -i -v "$temp:/backup/$name:ro" ryad-v05-mini:local node mini/docker-data.mjs verify-encrypted "$name"
    unset phrase
    mv "$temp" "$folder/$name"
    chmod 600 "$folder/$name"
    echo "Sauvegarde chiffrée créée et vérifiée : $folder/$name"
    ;;
  verify|restore-test)
    [[ -d "$folder" ]] || { echo "Aucune sauvegarde V05."; exit 1; }
    name="$(find "$folder" -maxdepth 1 -type f -name 'v05-secure-*.v05enc' -print | sort | tail -1)"
    [[ -n "$name" ]] || { echo "Aucune sauvegarde chiffrée V05."; exit 1; }
    archive="$(basename "$name")"
    echo "Archive sélectionnée : $archive"
    ask_phrase
    trap 'unset phrase' EXIT
    if [[ "$action" == verify ]]; then
      printf '%s' "$phrase" | docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges -i -v "$name:/backup/$archive:ro" ryad-v05-mini:local node mini/docker-data.mjs verify-encrypted "$archive"
    else
      volume="ryad-v05-restore-test-$(date -u +%Y%m%dT%H%M%SZ)-${RANDOM}"
      docker volume create "$volume" >/dev/null
      printf '%s' "$phrase" | docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges -i -v "$name:/backup/$archive:ro" -v "$volume:/data" ryad-v05-mini:local node mini/docker-data.mjs restore-encrypted "$archive"
      echo "Volume de test conservé : $volume"
    fi
    unset phrase
    ;;
  *) echo "Action inconnue."; exit 1;;
esac
