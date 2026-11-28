#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "======================================================"
echo "  BOT POLICIA EMERGENCY HAMBURG - INICIO RAPIDO"
echo "======================================================"
if ! command -v node >/dev/null 2>&1; then
  echo "[!] Necesitas instalar Node.js (https://nodejs.org/es) primero."
  exit 1
fi
if [ ! -f ".env" ]; then
  read -r -p "Pega tu DISCORD_BOT_TOKEN: " DISCORD_BOT_TOKEN
  read -r -p "Pega tu DISCORD_CLIENT_ID: " DISCORD_CLIENT_ID
  {
    echo "DISCORD_BOT_TOKEN=$DISCORD_BOT_TOKEN"
    echo "DISCORD_CLIENT_ID=$DISCORD_CLIENT_ID"
    echo "DISCORD_GUILD_ID=1559877704797392946"
    echo "PORT=3000"
  } > .env
fi
if [ ! -d "node_modules" ]; then
  npm install --omit=dev
fi
node deploy-commands.mjs
node bot.mjs