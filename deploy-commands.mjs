import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commands } from './commands.mjs';

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);

await rest.put(
  Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.DISCORD_GUILD_ID),
  { body: commands }
);
console.log('Comandos slash registrados correctamente en el servidor', process.env.DISCORD_GUILD_ID);
