module.exports = {
  apps: [
    {
      name: 'guildguard-bot-24-7',
      script: 'bot.mjs',
      restart_delay: 3000,
      max_restarts: 20,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
