#!/bin/sh
# Copie le site sur le serveur web.
# Usage : DEPLOY_HOST=utilisateur@serveur [DEPLOY_DIR=/var/www/amway] sh deploy/deploy.sh
set -e
: "${DEPLOY_HOST:?Définir DEPLOY_HOST (ex. utilisateur@serveur)}"
DEPLOY_DIR="${DEPLOY_DIR:-/var/www/amway}"
cd "$(dirname "$0")/.."
py scripts/check_data.py 2>/dev/null || python3 scripts/check_data.py
tar cf - index.html css js data | ssh "$DEPLOY_HOST" "sudo mkdir -p '$DEPLOY_DIR' && sudo tar xf - -C '$DEPLOY_DIR' --no-same-owner && sudo find '$DEPLOY_DIR' -type d -exec chmod 755 {} + && sudo find '$DEPLOY_DIR' -type f -exec chmod 644 {} +"
echo "Déployé dans $DEPLOY_DIR sur $DEPLOY_HOST"
