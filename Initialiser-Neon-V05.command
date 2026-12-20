#!/bin/zsh
set -eu
cd "${0:A:h}"
if command -v node >/dev/null 2>&1; then
  node scripts/neon-bootstrap-role.mjs || print 'Initialisation non terminée.'
elif [[ -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  /Applications/ChatGPT.app/Contents/Resources/node scripts/neon-bootstrap-role.mjs || print 'Initialisation non terminée.'
else
  print 'Node.js est indisponible sur ce Mac.'
fi
print 'Appuyez sur Entrée pour fermer cette fenêtre.'
read -r
