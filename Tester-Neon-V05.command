#!/bin/zsh
set -u
cd "${0:A:h}"
if command -v node >/dev/null 2>&1; then
  node mini/neon-live-smoke.mjs || print 'Test distant V05 non terminé.'
elif [[ -x /Applications/ChatGPT.app/Contents/Resources/node ]]; then
  /Applications/ChatGPT.app/Contents/Resources/node mini/neon-live-smoke.mjs || print 'Test distant V05 non terminé.'
else
  print 'Node.js est indisponible sur ce Mac.'
fi
print 'Appuyez sur Entrée pour fermer cette fenêtre.'
read -r
