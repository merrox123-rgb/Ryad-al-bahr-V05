#!/bin/bash
cd "$(dirname "$0")" || exit 1
./scripts/v05-docker.sh restore-test
result=$?
if ((result != 0)); then echo "Appuyez sur Entrée pour fermer."; read -r; fi
exit "$result"
