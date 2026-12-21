#!/bin/zsh
set -u
cd "${0:A:h}"
if command -v node >/dev/null 2>&1; then
  node mini/neon-restore-command.mjs
elif [[ -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  /Applications/ChatGPT.app/Contents/Resources/node mini/neon-restore-command.mjs
else
  print 'FAIL : Node.js est indisponible sur ce Mac.'
fi
print 'Appuyez sur Entrée pour fermer cette fenêtre.'
read -r
