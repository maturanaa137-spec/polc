# GuildGuard Discord Bot 24/7

Paquete independiente exportado para el servidor `1559877704797392946`.

## Inicio fácil sin comandos (recomendado)

- **En Windows:** haz doble clic en `ABRIR_BOT_WINDOWS.bat`.
- **En Mac / Linux:** haz doble clic en `ABRIR_BOT_MAC.command`.

## Despliegue rápido 24/7 en servidor / nube

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Copia `.env.example` a `.env` y coloca tu `DISCORD_BOT_TOKEN` y `DISCORD_CLIENT_ID` (nunca subas el `.env` a repositorios públicos).
3. Registra los comandos slash en tu servidor:
   ```bash
   npm run deploy
   ```
4. Inicia el bot en modo 24/7 con PM2 o Docker:
   ```bash
   npx pm2 start ecosystem.config.cjs
   ```
   O con Docker:
   ```bash
   docker build -t guildguard-bot .
   docker run -d --restart unless-stopped --env-file .env -p 3000:3000 guildguard-bot
   ```

El servidor Express incluido expone `GET /health` para monitores externos de disponibilidad 24/7.
