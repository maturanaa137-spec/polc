import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  ActionRowBuilder,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  REST,
  Routes,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { commands } from './commands.mjs';

const configPath = path.resolve(process.cwd(), 'bot-config.json');
let botConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

function saveConfig() {
  fs.writeFileSync(configPath, JSON.stringify(botConfig, null, 2));
}

function canControl(userId, permKey) {
  const ctrl = (botConfig.controllers || []).find((c) => c.userId === userId);
  if (!ctrl) return false;
  if (ctrl.roleLevel === 'Propietario' || ctrl.roleLevel === 'Comisario General') return true;
  return Boolean(ctrl.permissions?.[permKey]);
}

async function sendAudit(client, title, description, color = 0x4f46e5) {
  if (!botConfig.notifications?.enabled) return;
  const channelId = botConfig.notifications.auditChannelId;
  if (!channelId) return;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (channel && channel.isTextBased()) {
    await channel.send({ embeds: [new EmbedBuilder().setTitle(title).setDescription(description).setColor(color).setTimestamp()] });
  }
}

const dmMentionCooldowns = new Map();

async function sendDmSafe(user, payload) {
  if (!user || user.bot) return { sent: false, reason: 'bot' };
  try {
    await user.send(payload);
    return { sent: true };
  } catch {
    return { sent: false, reason: 'dms_closed' };
  }
}

function summarizeNeedLocal(content, authorName, channelName) {
  const clean = String(content || '').replace(/<@!?d+>/g, '').replace(/@(?:everyone|here)/gi, '').replace(/\s+/g, ' ').trim();
  if (!clean) return `${authorName} te mencionó en #${channelName} (sin texto adicional).`;
  return `Te necesita por: "${clean.slice(0, 180)}"`;
}

const app = express();
app.get('/health', (_req, res) => {
  res.json({ ok: true, guildId: botConfig.guildId, uptime: process.uptime() });
});
app.listen(Number(process.env.PORT || 3000), () => {
  console.log('Keep-alive 24/7 activo en puerto', process.env.PORT || 3000);
});

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

client.once('ready', async () => {
  console.log(`Bot conectado 24/7 como ${client.user.tag}`);
  const clientId = process.env.DISCORD_CLIENT_ID || client.user.id;
  const guildId = process.env.DISCORD_GUILD_ID || botConfig.guildId;
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_BOT_TOKEN);
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
    console.log(`${commands.length} comandos slash sincronizados en servidor ${guildId} (Client ID ${clientId})`);
  } catch (err) {
    console.error('Aviso sincronizando comandos:', err.message);
  }
});

function buildChiefRatingModal(chief) {
  const modal = new ModalBuilder()
    .setCustomId(`rate_chief_modal:${chief.userId}`)
    .setTitle(`Calificar a ${chief.username}`.slice(0, 45));
  const fields = [
    { id: 'velocidad', label: 'Velocidad de respuesta (1 a 5)', placeholder: 'Ej. 5', required: true },
    { id: 'amabilidad', label: 'Amabilidad y trato (1 a 5)', placeholder: 'Ej. 5', required: true },
    { id: 'liderazgo', label: 'Liderazgo y orden en patrulla (1 a 5)', placeholder: 'Ej. 4', required: true },
    { id: 'justicia', label: 'Justicia e imparcialidad (1 a 5)', placeholder: 'Ej. 5', required: true },
    { id: 'comentario', label: 'Comentario u observación (opcional)', placeholder: 'Escribe tu opinión...', required: false },
  ];
  for (const f of fields) {
    const input = new TextInputBuilder()
      .setCustomId(f.id)
      .setLabel(f.label)
      .setPlaceholder(f.placeholder)
      .setStyle(f.id === 'comentario' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(f.required)
      .setMaxLength(f.id === 'comentario' ? 400 : 2);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }
  return modal;
}

client.on('interactionCreate', async (interaction) => {
  const respond = async (payload) => {
    if (interaction.deferred || interaction.replied) {
      const { ephemeral: _e, ...rest } = payload;
      return await interaction.editReply(rest).catch(() => null);
    }
    return await interaction.reply({ ...payload, fetchReply: true }).catch(() => null);
  };

  try {
    if (interaction.isAutocomplete() && interaction.commandName === 'calificar-jefe') {
      const focused = String(interaction.options.getFocused() || '').toLowerCase();
      const list = (botConfig.controllers || [])
        .filter((c) => c.username.toLowerCase().includes(focused) || c.roleLevel.toLowerCase().includes(focused))
        .slice(0, 25)
        .map((c) => ({ name: `${c.username} — ${c.roleLevel}`.slice(0, 100), value: c.userId }));
      await interaction.respond(list).catch(() => null);
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'select_chief_to_rate') {
      const chiefId = interaction.values[0];
      const chief = (botConfig.controllers || []).find((c) => c.userId === chiefId || c.id === chiefId);
      if (!chief) {
        await respond({ content: 'No se encontró ese jefe en la lista de mandos.', ephemeral: true });
        return;
      }
      try {
        await interaction.showModal(buildChiefRatingModal(chief));
      } catch {
        await respond({ content: 'No se pudo abrir el formulario de calificación.', ephemeral: true });
      }
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('rate_chief_modal:')) {
      await interaction.deferReply().catch(() => null);
      const chiefId = interaction.customId.slice('rate_chief_modal:'.length);
      const chief = (botConfig.controllers || []).find((c) => c.userId === chiefId || c.id === chiefId);
      if (!chief) {
        await respond({ content: 'Jefe no encontrado.', ephemeral: true });
        return;
      }
      const parseScore = (k) => {
        const n = Number(interaction.fields.getTextInputValue(k).trim());
        return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
      };
      const velocidad = parseScore('velocidad');
      const amabilidad = parseScore('amabilidad');
      const liderazgo = parseScore('liderazgo');
      const justicia = parseScore('justicia');
      if (velocidad === null || amabilidad === null || liderazgo === null || justicia === null) {
        await respond({ content: 'Cada criterio debe ser un número entero entre 1 y 5.', ephemeral: true });
        return;
      }
      const comentario = interaction.fields.getTextInputValue('comentario').trim();
      const averageScore = Number(((velocidad + amabilidad + liderazgo + justicia) / 4).toFixed(2));
      botConfig.chiefRatings = botConfig.chiefRatings || [];
      botConfig.chiefRatings.unshift({
        id: 'RAT-' + Date.now().toString(36).toUpperCase(),
        chiefId: chief.userId,
        chiefUsername: chief.username,
        chiefRoleLevel: chief.roleLevel,
        evaluatorId: interaction.user.id,
        evaluatorName: interaction.user.tag,
        criteria: { velocidad, amabilidad, liderazgo, justicia },
        averageScore,
        comment: comentario,
        origin: 'Discord',
        createdAt: new Date().toISOString(),
      });
      saveConfig();
      const embed = new EmbedBuilder()
        .setTitle(`⭐ Evaluación a ${chief.username}`)
        .setDescription(`Promedio general: **${averageScore}/5 ★**\n• Velocidad de respuesta: **${velocidad}/5**\n• Amabilidad y trato: **${amabilidad}/5**\n• Liderazgo y orden: **${liderazgo}/5**\n• Justicia e imparcialidad: **${justicia}/5**${comentario ? `\n\n📝 "${comentario}"` : ''}`)
        .setColor(0xd97706)
        .setFooter({ text: `Evaluado por ${interaction.user.tag} · ${chief.roleLevel}` })
        .setTimestamp();
      await respond({ embeds: [embed] });
      await sendAudit(client, `Evaluación de jefe: ${chief.username}`, `Promedio ${averageScore}/5 por ${interaction.user.tag}`, 0xd97706).catch(() => null);
      return;
    }

    if (!interaction.isChatInputCommand()) return;
    const userId = interaction.user.id;

    if (interaction.commandName === 'calificar-jefe') {
      const chiefs = botConfig.controllers || [];
      if (chiefs.length === 0) {
        await respond({ content: 'No hay jefes configurados en la lista de controladores.', ephemeral: true });
        return;
      }
      const q = (interaction.options.getString('jefe') || '').trim().toLowerCase();
      if (q) {
        const matched = chiefs.find((c) => c.userId.toLowerCase() === q || c.username.toLowerCase() === q || c.username.toLowerCase().includes(q));
        if (!matched) {
          const list = chiefs.map((c) => `• **${c.username}** (${c.roleLevel})`).join('\n');
          await respond({ content: `No encontré a ese jefe. Jefes reconocidos:\n${list}`, ephemeral: true });
          return;
        }
        try {
          await interaction.showModal(buildChiefRatingModal(matched));
        } catch {
          await respond({ content: 'No se pudo abrir el panel de calificación.', ephemeral: true });
        }
        return;
      }
      const select = new StringSelectMenuBuilder()
        .setCustomId('select_chief_to_rate')
        .setPlaceholder('Selecciona el jefe que deseas calificar...')
        .addOptions(
          chiefs.slice(0, 25).map((c) => ({
            label: (c.username || 'Jefe').slice(0, 100),
            description: `Rango: ${c.roleLevel}`.slice(0, 100),
            value: c.userId,
          }))
        );
      await respond({
        content: 'Elige al jefe reconocido para abrir su panel de evaluación (velocidad, amabilidad, liderazgo y justicia):',
        components: [new ActionRowBuilder().addComponents(select)],
        ephemeral: true,
      });
      return;
    }

    const ephemeralSet = new Set(['control-bot', 'estado-bot', 'enviar-mensaje', 'limpiar', 'crear-backup', 'denunciar-oficial']);
    let isEphemeral = ephemeralSet.has(interaction.commandName);
    if (interaction.commandName === 'subir-turno' && interaction.guild) {
      const cfgCh = botConfig.notifications?.shiftsChannelId;
      const cachedCh =
        (cfgCh && interaction.guild.channels.cache.get(cfgCh)) ||
        interaction.guild.channels.cache.find((c) => c && c.isTextBased() && /(?:^|[^\p{L}\p{N}])subir[-_ ]?turnos?(?:$|[^\p{L}\p{N}])/iu.test(c.name));
      if (cachedCh && cachedCh.id !== interaction.channelId) {
        isEphemeral = true;
      }
    }
    await interaction.deferReply({ ephemeral: isEphemeral }).catch(() => null);

    if (interaction.commandName === 'control-bot') {
      const summary = botConfig.controllers
        .map((c) => `• **${c.username}** (${c.userId}) — ${c.roleLevel}`)
        .join('\n');
      await respond({ content: `**Controladores autorizados:**\n${summary}`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'estado-bot') {
      await respond({
        content: `Bot operativo 24/7 · Latencia: ${client.ws.ping}ms · Placas: ${botConfig.badges.length}`,
        ephemeral: true,
      });
      return;
    }

    if (interaction.commandName === 'info-servidor') {
      const embed = new EmbedBuilder()
        .setTitle(interaction.guild?.name || botConfig.guildName)
        .addFields(
          { name: 'ID Servidor', value: String(botConfig.guildId), inline: true },
          { name: 'Miembros', value: String(interaction.guild?.memberCount ?? 'N/D'), inline: true },
          { name: 'Placas', value: String(botConfig.badges.length), inline: true },
          { name: 'Roles gestionados', value: String(botConfig.roles.length), inline: true }
        )
        .setColor(0x4f46e5)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'enviar-mensaje') {
      if (!canControl(userId, 'manageNotifications')) {
        await respond({ content: 'No tienes permiso para enviar mensajes desde el bot.', ephemeral: true });
        return;
      }
      const text = interaction.options.getString('mensaje', true);
      const channel = interaction.options.getChannel('canal') || interaction.channel;
      if (channel && 'send' in channel) {
        await channel.send({ content: text });
        await respond({ content: `Mensaje enviado a <#${channel.id}>.`, ephemeral: true });
      } else {
        await respond({ content: 'No encontré un canal válido donde enviar el mensaje.', ephemeral: true });
      }
      return;
    }

    if (interaction.commandName === 'anuncio') {
      if (!canControl(userId, 'manageNotifications')) {
        await respond({ content: 'No tienes permiso para publicar anuncios.', ephemeral: true });
        return;
      }
      const titulo = interaction.options.getString('titulo', true);
      const mensaje = interaction.options.getString('mensaje', true);
      const colorRaw = interaction.options.getString('color') || '#4F46E5';
      const color = /^#[0-9A-Fa-f]{6}$/.test(colorRaw) ? parseInt(colorRaw.slice(1), 16) : 0x4f46e5;
      const embed = new EmbedBuilder().setTitle(titulo).setDescription(mensaje).setColor(color).setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'encuesta') {
      const pregunta = interaction.options.getString('pregunta', true);
      const opt1 = interaction.options.getString('opcion1') || 'A favor';
      const opt2 = interaction.options.getString('opcion2') || 'En contra';
      const embed = new EmbedBuilder()
        .setTitle(`Encuesta: ${pregunta}`)
        .setDescription(`1️⃣ ${opt1}\n2️⃣ ${opt2}`)
        .setColor(0x4f46e5)
        .setTimestamp();
      const replyMsg = await respond({ embeds: [embed] });
      if (replyMsg && 'react' in replyMsg) {
        await replyMsg.react('1️⃣').catch(() => null);
        await replyMsg.react('2️⃣').catch(() => null);
      }
      return;
    }

    if (interaction.commandName === 'limpiar') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para limpiar mensajes.', ephemeral: true });
        return;
      }
      const qty = Math.min(50, Math.max(1, interaction.options.getInteger('cantidad', true)));
      if (interaction.channel && 'bulkDelete' in interaction.channel) {
        try {
          const deleted = await interaction.channel.bulkDelete(qty, true);
          await respond({ content: `Se eliminaron ${deleted.size} mensajes recientes.`, ephemeral: true });
        } catch {
          await respond({ content: 'No tengo permiso "Gestionar mensajes" (Manage Messages) para borrar aquí.', ephemeral: true });
        }
      } else {
        await respond({ content: 'Este canal no permite borrado masivo de mensajes.', ephemeral: true });
      }
      return;
    }

    if (interaction.commandName === 'advertir') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para advertir miembros.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const motivo = interaction.options.getString('motivo', true);
      const warnEmbed = new EmbedBuilder()
        .setTitle('⚠️ Advertencia Oficial')
        .setDescription(`Se registró una advertencia para ${targetUser}.\n**Motivo:** ${motivo}`)
        .setColor(0xdc2626)
        .setFooter({ text: `Moderador: ${interaction.user.tag}` })
        .setTimestamp();
      await respond({ embeds: [warnEmbed] });
      await sendAudit(client, 'Advertencia oficial', `**${targetUser.tag}** fue advertido por ${interaction.user.tag}: ${motivo}`, 0xdc2626).catch(() => null);
      return;
    }

    if (interaction.commandName === 'silenciar') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para silenciar miembros.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const mins = Math.min(1440, Math.max(0, interaction.options.getInteger('minutos', true)));
      const motivo = interaction.options.getString('motivo') || 'Moderación';
      const member = interaction.options.getMember('usuario') || (interaction.guild ? await interaction.guild.members.fetch(targetUser.id).catch(() => null) : null);
      if (!member) {
        await respond({ content: 'No encontré a ese miembro en el servidor.', ephemeral: true });
        return;
      }
      try {
        await member.timeout(mins === 0 ? null : mins * 60_000, motivo);
        await respond({ content: mins === 0 ? `Silencio retirado a **${targetUser.tag}**.` : `**${targetUser.tag}** silenciado durante **${mins} minutos** (${motivo}).` });
      } catch {
        await respond({ content: 'No pude silenciar a este miembro (revisa permiso Moderate Members y jerarquía de roles).', ephemeral: true });
      }
      return;
    }

    if (interaction.commandName === 'sorteo') {
      if (!canControl(userId, 'manageNotifications')) {
        await respond({ content: 'No tienes permiso para publicar sorteos.', ephemeral: true });
        return;
      }
      const premio = interaction.options.getString('premio', true);
      const duracion = interaction.options.getString('duracion') || '24 horas';
      const embed = new EmbedBuilder()
        .setTitle(`🎉 Sorteo: ${premio}`)
        .setDescription(`Reacciona con 🎉 para participar.\nDuración estimada: **${duracion}**\nOrganizado por: ${interaction.user}`)
        .setColor(0xd97706)
        .setTimestamp();
      const msg = await respond({ embeds: [embed] });
      if (msg && 'react' in msg) await msg.react('🎉').catch(() => null);
      return;
    }

    if (interaction.commandName === 'sugerencia') {
      const mensaje = interaction.options.getString('mensaje', true);
      const embed = new EmbedBuilder()
        .setTitle('💡 Nueva Sugerencia')
        .setDescription(mensaje.slice(0, 4000))
        .setColor(0x0284c7)
        .setFooter({ text: `Propuesta por ${interaction.user.tag}` })
        .setTimestamp();
      const msg = await respond({ embeds: [embed] });
      if (msg && 'react' in msg) {
        await msg.react('👍').catch(() => null);
        await msg.react('👎').catch(() => null);
      }
      return;
    }

    if (interaction.commandName === 'canal-lento') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para ajustar el modo lento.', ephemeral: true });
        return;
      }
      const secs = Math.min(21600, Math.max(0, interaction.options.getInteger('segundos', true)));
      if (interaction.channel && 'setRateLimitPerUser' in interaction.channel) {
        try {
          await interaction.channel.setRateLimitPerUser(secs, `Por ${interaction.user.tag}`);
          await respond({ content: secs === 0 ? 'Modo lento desactivado en este canal.' : `Modo lento configurado en **${secs} segundos**.` });
        } catch {
          await respond({ content: 'No tengo permiso "Gestionar canales" para cambiar el modo lento.', ephemeral: true });
        }
      } else {
        await respond({ content: 'Este canal no admite modo lento.', ephemeral: true });
      }
      return;
    }

    if (interaction.commandName === 'perfil') {
      const target = interaction.options.getUser('usuario') || interaction.user;
      const member = interaction.guild ? await interaction.guild.members.fetch(target.id).catch(() => null) : null;
      const rolesText = member ? member.roles.cache.filter((r) => r.name !== '@everyone').map((r) => r.name).slice(0, 6).join(', ') || 'Sin roles' : 'Estándar';
      const embed = new EmbedBuilder()
        .setTitle(`Perfil de ${member?.displayName || target.username}`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: 'Usuario', value: target.tag, inline: true },
          { name: 'Roles', value: rolesText.slice(0, 1000), inline: false }
        )
        .setColor(0x4f46e5)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'crear-placa' || interaction.commandName === 'subir-placa') {
      if (!canControl(userId, 'manageBadges')) {
        await respond({ content: 'No tienes permiso para gestionar placas.', ephemeral: true });
        return;
      }
      const nombre = interaction.options.getString('nombre', true);
      const descripcion = interaction.options.getString('descripcion') || 'Placa oficial del servidor';
      const rol = interaction.options.getRole('rol');
      const adjunto = interaction.options.getAttachment('imagen');
      botConfig.badges.unshift({
        id: 'plk-' + Date.now(),
        name: nombre,
        description: descripcion,
        imageUrl: adjunto?.url || '',
        linkedRoleId: rol?.id || '',
        linkedRoleName: rol?.name || 'Sin rol',
        createdAt: new Date().toISOString(),
      });
      saveConfig();
      await respond({ content: `Placa **${nombre}** registrada correctamente.` });
      await sendAudit(client, 'Placa registrada', `${interaction.user.tag} registró la placa **${nombre}**.`).catch(() => null);
      return;
    }

    if (interaction.commandName === 'otorgar-placa') {
      if (!canControl(userId, 'manageBadges')) {
        await respond({ content: 'No tienes permiso para otorgar placas.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const placa = interaction.options.getString('placa', true).trim();
      const found = (botConfig.badges || []).find((b) => b.name.toLowerCase() === placa.toLowerCase() || b.name.toLowerCase().includes(placa.toLowerCase()));
      if (!found) {
        await respond({ content: `No se encontró la placa "${placa}" en el catálogo.`, ephemeral: true });
        return;
      }
      if (found.linkedRoleId && interaction.guild) {
        const m = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        if (m) await m.roles.add(found.linkedRoleId).catch(() => null);
      }
      if (botConfig.dmConfig?.notifyOnPlateAssigned !== false) {
        const dmEmb = new EmbedBuilder()
          .setTitle(`🏅 Nueva Placa Recibida: ${found.name}`)
          .setDescription(`¡Felicidades **${targetUser.username}**! **${interaction.user.tag}** te otorgó la placa **${found.name}** en **${interaction.guild?.name || botConfig.guildName}**.`)
          .setColor(0x4f46e5)
          .setTimestamp();
        await sendDmSafe(targetUser, { embeds: [dmEmb] });
      }
      await respond({ content: `Placa **${found.name}** otorgada a **${targetUser.tag}**.` });
      await sendAudit(client, 'Placa otorgada', `${interaction.user.tag} otorgó **${found.name}** a ${targetUser.tag}.`).catch(() => null);
      return;
    }

    if (interaction.commandName === 'añadir-rol' || interaction.commandName === 'quitar-rol') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para gestionar roles.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const member = interaction.options.getMember('usuario') || (interaction.guild ? await interaction.guild.members.fetch(targetUser.id).catch(() => null) : null);
      const role = interaction.options.getRole('rol', true);
      if (!member) {
        await respond({ content: 'Miembro no encontrado en el servidor.', ephemeral: true });
        return;
      }
      try {
        if (interaction.commandName === 'añadir-rol') {
          await member.roles.add(role.id);
        } else {
          await member.roles.remove(role.id);
        }
      } catch {
        await respond({ content: 'No pude modificar ese rol (revisa el permiso Manage Roles y la jerarquía del bot).', ephemeral: true });
        return;
      }
      await respond({ content: `Operación /${interaction.commandName} completada para ${member.user.tag}.` });
      await sendAudit(client, 'Cambio de rol', `${interaction.user.tag} ejecutó /${interaction.commandName} (${role.name}) en ${member.user.tag}.`, 0xd97706).catch(() => null);
      return;
    }

    if (interaction.commandName === 'registrar-placa') {
      if (!canControl(userId, 'manageBadges')) {
        await respond({ content: 'No tienes permiso para registrar placas.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const member = interaction.options.getMember('usuario') || (interaction.guild ? await interaction.guild.members.fetch(targetUser.id).catch(() => null) : null);
      const rawPlate = interaction.options.getString('numero_placa', true).trim();
      const match = /^p[-_\s]?([a-z0-9]{1,8})$/i.exec(rawPlate);
      if (!match) {
        await respond({ content: 'La placa debe iniciar con la letra P (ejemplo: P-56).', ephemeral: true });
        return;
      }
      const plateNumber = `P-${match[1].toUpperCase()}`;
      const baseName = (interaction.options.getString('nombre_base') || member?.displayName || targetUser.username || 'Miembro')
        .replace(/\s+p-[a-z0-9]{1,8}$/i, '')
        .trim();
      const newNick = `${baseName.slice(0, 32 - 1 - plateNumber.length)} ${plateNumber}`;
      const rol = interaction.options.getRole('rol');
      if (member) {
        await member.setNickname(newNick, `Registro de placa ${plateNumber}`).catch(() => null);
        if (rol) await member.roles.add(rol.id).catch(() => null);
      }
      let dmNote = '';
      if (botConfig.dmConfig?.notifyOnPlateAssigned !== false) {
        const dmEmb = new EmbedBuilder()
          .setTitle(`🪪 Placa Policial Asignada (${plateNumber})`)
          .setDescription(`¡Hola **${targetUser.username}**! Se te asignó la placa **${plateNumber}** en **${interaction.guild?.name || botConfig.guildName}**. Apodo actualizado a **${newNick}**.`)
          .addFields(
            { name: '🪪 Placa', value: plateNumber, inline: true },
            { name: '🏷️ Apodo', value: newNick, inline: true },
            { name: '🎖️ Rol', value: rol?.name || 'Estándar', inline: true }
          )
          .setColor(0x16a34a)
          .setTimestamp();
        const dmRes = await sendDmSafe(targetUser, { embeds: [dmEmb] });
        dmNote = dmRes.sent ? '\n✉️ Se envió notificación por MD privado.' : '\n⚠️ El usuario tiene los MD cerrados.';
      }
      await respond({ content: `Placa **${plateNumber}** registrada. Nombre actualizado a **${newNick}**.${dmNote}` });
      await sendAudit(client, 'Placa registrada', `${interaction.user.tag} asignó ${plateNumber} -> **${newNick}**.`).catch(() => null);
      return;
    }

    if (interaction.commandName === 'aceptar-formulario' || interaction.commandName === 'rechazar-formulario') {
      if (!canControl(userId, 'manageForms')) {
        await respond({ content: 'No tienes permiso para gestionar formularios.', ephemeral: true });
        return;
      }
      const usuario = interaction.options.getString('usuario', true);
      if (interaction.commandName === 'rechazar-formulario') {
        const motivo = interaction.options.getString('motivo', true);
        await respond({ content: `Formulario de **${usuario}** rechazado. Motivo: ${motivo}` });
        await sendAudit(client, 'Formulario rechazado', `**${usuario}** rechazado por ${interaction.user.tag}: ${motivo}`, 0xdc2626).catch(() => null);
        return;
      }
      const targetUser = interaction.options.getUser('miembro');
      const member = interaction.options.getMember('miembro') || (targetUser && interaction.guild ? await interaction.guild.members.fetch(targetUser.id).catch(() => null) : null);
      const rawPlate = interaction.options.getString('numero_placa');
      const rol = interaction.options.getRole('rol');
      if (member && rol) {
        await member.roles.add(rol.id).catch(() => null);
      }
      let assignedPlate = '';
      if (member && rawPlate) {
        const m = /^p[-_\s]?([a-z0-9]{1,8})$/i.exec(rawPlate.trim());
        if (m) {
          const p = `P-${m[1].toUpperCase()}`;
          assignedPlate = p;
          const cleanBase = member.displayName.replace(/\s+p-[a-z0-9]{1,8}$/i, '').trim();
          await member.setNickname(`${cleanBase.slice(0, 32 - 1 - p.length)} ${p}`).catch(() => null);
        }
      }
      if (targetUser && botConfig.dmConfig?.notifyOnPlateAssigned !== false && (assignedPlate || rol)) {
        const dmEmb = new EmbedBuilder()
          .setTitle(`✅ Postulación Aprobada en ${interaction.guild?.name || botConfig.guildName}`)
          .setDescription(`¡Enhorabuena **${targetUser.username}**! Tu formulario fue aprobado por **${interaction.user.tag}**.${assignedPlate ? ` Placa asignada: **${assignedPlate}**.` : ''}`)
          .setColor(0x16a34a)
          .setTimestamp();
        await sendDmSafe(targetUser, { embeds: [dmEmb] });
      }
      await respond({ content: `Formulario de **${usuario}** aprobado y registrado en auditoría.` });
      await sendAudit(client, 'Formulario aprobado', `${interaction.user.tag} aprobó el formulario de **${usuario}**.`, 0x16a34a).catch(() => null);
      return;
    }

    if (interaction.commandName === 'crear-backup') {
      if (!canControl(userId, 'manageBackups')) {
        await respond({ content: 'No tienes permiso para crear backups.', ephemeral: true });
        return;
      }
      const backupFile = `backup-${Date.now()}.json`;
      fs.writeFileSync(path.resolve(process.cwd(), backupFile), JSON.stringify(botConfig, null, 2));
      await respond({ content: `Copia de seguridad creada: ${backupFile}`, ephemeral: true });
      await sendAudit(client, 'Backup generado', `${interaction.user.tag} creó el respaldo ${backupFile}.`).catch(() => null);
      return;
    }

    if (interaction.commandName === 'servicio') {
      const accion = interaction.options.getString('accion', true);
      const unidad = interaction.options.getString('unidad') || 'Patrulla Urbana';
      botConfig.dutyShifts = botConfig.dutyShifts || [];
      const active = botConfig.dutyShifts.find((s) => s.officerId === userId && s.status === 'En servicio');
      if (accion === 'salir') {
        if (!active) {
          await respond({ content: 'No tienes un turno en servicio activo.', ephemeral: true });
          return;
        }
        active.status = 'Finalizado';
        active.endedAt = new Date().toISOString();
        saveConfig();
        await respond({ content: `Turno finalizado (${active.unit}).` });
        return;
      }
      if (accion === 'cambiar-unidad' && active) {
        active.unit = unidad;
        saveConfig();
        await respond({ content: `Unidad actualizada a **${unidad}**.` });
        return;
      }
      if (!active) {
        botConfig.dutyShifts.unshift({
          id: 'SHF-' + Date.now(),
          officerId: userId,
          officerTag: interaction.user.tag,
          unit: unidad,
          status: 'En servicio',
          startedAt: new Date().toISOString(),
        });
        saveConfig();
      }
      await respond({ content: `En servicio activo como **${unidad}**.` });
      return;
    }

    if (interaction.commandName === 'subir-turno') {
      const horas = interaction.options.getInteger('horas', true);
      const minutos = interaction.options.getInteger('minutos', true);
      const xp = interaction.options.getInteger('xp', true);
      const totalMinutes = horas * 60 + minutos;
      if (totalMinutes <= 0) {
        await respond({ content: 'El tiempo en servicio debe ser mayor a 0 minutos.', ephemeral: true });
        return;
      }
      const unidad = interaction.options.getString('unidad') || 'Patrulla Urbana';
      const detenciones = interaction.options.getInteger('detenciones') ?? 0;
      const multas = interaction.options.getInteger('multas') ?? 0;
      const companero = (interaction.options.getString('companero') || '').trim();
      const novedades = (interaction.options.getString('novedades') || '').trim();
      const fotoAttachment = interaction.options.getAttachment('foto');
      const fotoUrl = fotoAttachment?.url || (interaction.options.getString('foto_url') || '').trim();

      const record = {
        id: 'TRN-' + Date.now().toString(36).toUpperCase(),
        officerId: userId,
        officerTag: interaction.user.tag,
        hours: horas,
        minutes: minutos,
        totalMinutes,
        xpGained: xp,
        unit: unidad,
        arrestsCount: detenciones,
        ticketsCount: multas,
        partnerTag: companero || undefined,
        notes: novedades || undefined,
        evidenceImageUrl: fotoUrl || undefined,
        origin: 'Discord',
        createdAt: new Date().toISOString(),
      };
      botConfig.shiftReports = botConfig.shiftReports || [];
      botConfig.shiftReports.unshift(record);
      saveConfig();

      const durationText = horas > 0 ? `${horas}h ${minutos}m` : `${minutos}m`;
      const embed = new EmbedBuilder()
        .setTitle(`🚓 Turno Registrado — ${interaction.member?.displayName || interaction.user.username}`)
        .setColor(0x16a34a)
        .addFields(
          { name: '⏱️ Tiempo en servicio', value: durationText, inline: true },
          { name: '⭐ XP Obtenida', value: `+${xp} XP`, inline: true },
          { name: '🚔 Unidad', value: unidad, inline: true },
          { name: '⚖️ Detenciones / Multas', value: `${detenciones} arrestos · ${multas} multas`, inline: true }
        )
        .setFooter({ text: `Oficial ${interaction.user.tag} · ID ${record.id}` })
        .setTimestamp();
      if (companero) embed.addFields({ name: '🤝 Compañero', value: companero, inline: true });
      if (novedades) embed.addFields({ name: '📝 Novedades', value: novedades.slice(0, 1000), inline: false });
      if (fotoUrl && /^https?:\/\//i.test(fotoUrl)) embed.setImage(fotoUrl);

      let targetChannel = null;
      const cfgChannelId = botConfig.notifications?.shiftsChannelId;
      if (cfgChannelId) {
        targetChannel = await client.channels.fetch(cfgChannelId).catch(() => null);
      }
      if (!targetChannel && interaction.guild) {
        const chs = await interaction.guild.channels.fetch().catch(() => null);
        if (chs) {
          targetChannel = chs.find((c) => c && c.isTextBased() && /(?:^|[^\p{L}\p{N}])subir[-_ ]?turnos?(?:$|[^\p{L}\p{N}])/iu.test(c.name)) || null;
        }
      }
      if (targetChannel && 'send' in targetChannel && targetChannel.id !== interaction.channelId) {
        const sentOk = await targetChannel.send({ embeds: [embed] }).then(() => true).catch(() => false);
        if (sentOk) {
          await respond({ content: `✅ Turno **${record.id}** (${durationText} · +${xp} XP) publicado en <#${targetChannel.id}>.`, ephemeral: true });
        } else {
          await respond({ content: '⚠️ No tengo permiso para enviar en #subir-turno, así que lo publico aquí:', embeds: [embed] });
        }
      } else {
        await respond({ embeds: [embed] });
      }
      return;
    }

    if (interaction.commandName === 'patrullas') {
      const active = (botConfig.dutyShifts || []).filter((s) => s.status === 'En servicio');
      const summary = active.length
        ? active.map((s) => `• **${s.officerTag}** — ${s.unit}`).join('\n')
        : 'No hay unidades en servicio en este momento.';
      await respond({ content: `**Unidades en servicio (${active.length}):**\n${summary}` });
      return;
    }

    if (interaction.commandName === 'denunciar-oficial') {
      const oficial = interaction.options.getString('oficial', true);
      const descripcion = interaction.options.getString('descripcion', true);
      botConfig.internalCases = botConfig.internalCases || [];
      const id = 'AI-' + Date.now().toString(36).toUpperCase();
      botConfig.internalCases.unshift({ id, accusedTag: oficial, description: descripcion, status: 'Abierta', createdAt: new Date().toISOString() });
      saveConfig();
      await respond({ content: `Denuncia confidencial **${id}** registrada contra **${oficial}**.`, ephemeral: true });
      await sendAudit(client, `Expediente Asuntos Internos ${id}`, `Oficial denunciado: **${oficial}**\n${descripcion}`, 0xd97706).catch(() => null);
      return;
    }

    if (interaction.commandName === 'asuntos-internos') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para consultar Asuntos Internos.', ephemeral: true });
        return;
      }
      const openCases = (botConfig.internalCases || []).filter((c) => c.status === 'Abierta');
      const lines = openCases.slice(0, 8).map((c) => `• **${c.id}** — ${c.accusedTag}: ${c.description.slice(0, 80)}`).join('\n') || 'No hay expedientes abiertos.';
      await respond({ content: `**Expedientes Asuntos Internos (${openCases.length}):**\n${lines}`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'strike') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para aplicar strikes.', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const motivo = interaction.options.getString('motivo', true);
      botConfig.officerStrikes = botConfig.officerStrikes || [];
      const count = botConfig.officerStrikes.filter((s) => s.officerId === targetUser.id).length + 1;
      botConfig.officerStrikes.unshift({ id: 'STR-' + Date.now(), officerId: targetUser.id, officerTag: targetUser.tag, reason: motivo, strikeNumber: count, createdAt: new Date().toISOString() });
      saveConfig();
      await respond({ content: `Strike #${count}/3 aplicado a **${targetUser.tag}**: ${motivo}` });
      await sendAudit(client, `Strike ${count}/3`, `**${targetUser.tag}** recibió Strike ${count}/3: ${motivo}`, 0xdc2626).catch(() => null);
      return;
    }

    if (interaction.commandName === 'operativo') {
      if (!canControl(userId, 'manageNotifications')) {
        await respond({ content: 'No tienes permiso para convocar operativos.', ephemeral: true });
        return;
      }
      const titulo = interaction.options.getString('titulo', true);
      const lugar = interaction.options.getString('lugar') || 'Por confirmar';
      const hora = interaction.options.getString('hora') || 'Inmediato';
      botConfig.operations = botConfig.operations || [];
      botConfig.operations.unshift({ id: 'OP-' + Date.now().toString(36).toUpperCase(), title: titulo, location: lugar, scheduledTime: hora, status: 'Abierto', participants: [] });
      saveConfig();
      const embed = new EmbedBuilder()
        .setTitle(`Operativo: ${titulo}`)
        .setDescription(`Sector: **${lugar}** · Horario: **${hora}**\nConvocado por ${interaction.user.tag}`)
        .setColor(0x1d4ed8)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'apuntarse-operativo') {
      const rol = interaction.options.getString('rol') || 'Patrulla';
      const accion = interaction.options.getString('accion') || 'entrar';
      const op = (botConfig.operations || []).find((o) => o.status === 'Abierto');
      if (!op) {
        await respond({ content: 'No hay operativos abiertos en este momento.', ephemeral: true });
        return;
      }
      op.participants = op.participants || [];
      if (accion === 'salir') {
        op.participants = op.participants.filter((p) => p.userId !== userId);
        saveConfig();
        await respond({ content: `Te diste de baja de **${op.title}**.`, ephemeral: true });
        return;
      }
      if (!op.participants.some((p) => p.userId === userId)) {
        op.participants.push({ userId, username: interaction.user.username, role: rol });
        saveConfig();
      }
      await respond({ content: `Alistado en **${op.title}** como **${rol}**.`, ephemeral: true });
      return;
    }

    if (interaction.commandName === 'ranking-jefes') {
      const chiefs = botConfig.controllers || [];
      const ratings = botConfig.chiefRatings || [];
      const lines = chiefs.map((c, idx) => {
        const list = ratings.filter((r) => r.chiefId === c.userId || r.chiefUsername.toLowerCase() === c.username.toLowerCase());
        if (list.length === 0) return `${idx + 1}. **${c.username}** (${c.roleLevel}) — Sin evaluaciones aún`;
        const avg = (list.reduce((a, r) => a + r.averageScore, 0) / list.length).toFixed(2);
        return `${idx + 1}. **${c.username}** (${c.roleLevel}) — **${avg}/5 ★** (${list.length} eval.)`;
      });
      const embed = new EmbedBuilder()
        .setTitle('⭐ Ranking y Desempeño de Jefes')
        .setDescription(lines.join('\n') || 'Sin jefes registrados.')
        .setColor(0xd97706)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'enviar-md') {
      if (!canControl(userId, 'manageNotifications')) {
        await respond({ content: 'No tienes permiso para enviar mensajes privados (MD).', ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('usuario', true);
      const mensaje = interaction.options.getString('mensaje', true);
      const titulo = interaction.options.getString('titulo') || `Mensaje de ${interaction.guild?.name || botConfig.guildName}`;
      const asEmbed = interaction.options.getBoolean('embed') ?? true;
      const dmPayload = asEmbed
        ? { embeds: [new EmbedBuilder().setTitle(titulo).setDescription(mensaje.slice(0, 3900)).setColor(0x4f46e5).setFooter({ text: `Enviado por ${interaction.user.tag}` }).setTimestamp()] }
        : { content: mensaje.slice(0, 1950) };
      const res = await sendDmSafe(targetUser, dmPayload);
      await respond({
        content: res.sent ? `✉️ Mensaje privado enviado a **${targetUser.tag}**.` : `⚠️ No pude enviar MD a **${targetUser.tag}** (tiene los mensajes privados cerrados).`,
        ephemeral: true,
      });
      return;
    }

    if (interaction.commandName === 'mi-placa') {
      const reps = (botConfig.shiftReports || []).filter((r) => r.officerId === userId || r.officerTag === interaction.user.tag);
      const mins = reps.reduce((a, r) => a + (r.totalMinutes || 0), 0);
      const xp = reps.reduce((a, r) => a + (r.xpGained || 0), 0);
      const embed = new EmbedBuilder()
        .setTitle(`🪪 Credencial de ${interaction.member?.displayName || interaction.user.username}`)
        .addFields(
          { name: '⏱️ Horas acumuladas', value: `${Math.floor(mins / 60)}h ${mins % 60}m`, inline: true },
          { name: '⭐ XP Total', value: `${xp} XP`, inline: true },
          { name: '📋 Turnos subidos', value: String(reps.length), inline: true }
        )
        .setColor(0x1d4ed8)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'top-turnos') {
      const map = new Map();
      for (const r of botConfig.shiftReports || []) {
        const k = (r.officerTag || 'Oficial').toLowerCase();
        const cur = map.get(k) || { tag: r.officerTag, mins: 0, xp: 0, count: 0 };
        cur.mins += r.totalMinutes || 0;
        cur.xp += r.xpGained || 0;
        cur.count += 1;
        map.set(k, cur);
      }
      const list = Array.from(map.values()).sort((a, b) => b.mins - a.mins || b.xp - a.xp).slice(0, 10);
      const desc = list.map((e, i) => `**${i + 1}.** ${e.tag} — **${Math.floor(e.mins / 60)}h ${e.mins % 60}m** · ${e.xp} XP (${e.count} turnos)`).join('\n') || 'Aún no hay turnos registrados.';
      await respond({ embeds: [new EmbedBuilder().setTitle('🏆 Ranking de Turnos').setDescription(desc).setColor(0x16a34a).setTimestamp()] });
      return;
    }

    if (interaction.commandName === 'orden-busqueda') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para emitir órdenes de búsqueda.', ephemeral: true });
        return;
      }
      const sospechoso = interaction.options.getString('sospechoso', true);
      const motivo = interaction.options.getString('motivo', true);
      const ubicacion = interaction.options.getString('ubicacion') || 'Por confirmar';
      const vehiculo = interaction.options.getString('vehiculo') || 'No especificado';
      const peligro = interaction.options.getString('peligro') || 'Alto';
      const id = 'BOL-' + Date.now().toString(36).toUpperCase();
      botConfig.wantedNotices = botConfig.wantedNotices || [];
      botConfig.wantedNotices.unshift({ id, suspectName: sospechoso, reason: motivo, lastLocation: ubicacion, vehicleInfo: vehiculo, dangerLevel: peligro, status: 'Activa', issuedBy: interaction.user.tag, createdAt: new Date().toISOString() });
      saveConfig();
      const embed = new EmbedBuilder()
        .setTitle(`🚨 BOLO ACTIVO (${id}): ${sospechoso}`)
        .setDescription(`**Motivo:** ${motivo}`)
        .addFields(
          { name: '📍 Última zona', value: ubicacion, inline: true },
          { name: '🚗 Vehículo', value: vehiculo, inline: true },
          { name: '⚠️ Peligro', value: peligro, inline: true }
        )
        .setColor(0xdc2626)
        .setTimestamp();
      await respond({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'anular-busqueda') {
      if (!canControl(userId, 'manageRoles')) {
        await respond({ content: 'No tienes permiso para cerrar órdenes de búsqueda.', ephemeral: true });
        return;
      }
      const q = interaction.options.getString('id', true).trim().toLowerCase();
      const estado = interaction.options.getString('estado') === 'Anulada' ? 'Anulada' : 'Capturado';
      const target = (botConfig.wantedNotices || []).find((w) => w.status === 'Activa' && (w.id.toLowerCase() === q || w.suspectName.toLowerCase().includes(q)));
      if (!target) {
        await respond({ content: 'No encontré ninguna orden activa con ese ID o nombre.', ephemeral: true });
        return;
      }
      target.status = estado;
      target.closedBy = interaction.user.tag;
      target.closedAt = new Date().toISOString();
      saveConfig();
      await respond({ content: `✅ Orden **${target.id}** (${target.suspectName}) marcada como **${estado}**.` });
      return;
    }

    if (interaction.commandName === 'recordatorio') {
      const minutos = interaction.options.getInteger('minutos', true);
      const mensaje = interaction.options.getString('mensaje', true);
      const privado = interaction.options.getBoolean('privado') ?? true;
      const id = 'REM-' + Date.now().toString(36).toUpperCase();
      botConfig.reminders = botConfig.reminders || [];
      botConfig.reminders.unshift({ id, userId, username: interaction.user.tag, channelId: interaction.channelId, message: mensaje, deliverViaDm: privado, dueAt: new Date(Date.now() + minutos * 60_000).toISOString(), delivered: false, createdAt: new Date().toISOString() });
      saveConfig();
      await respond({ content: `⏰ Recordatorio **${id}** programado para dentro de **${minutos} minutos** (${privado ? 'por MD' : 'en este canal'}).`, ephemeral: true });
      return;
    }

    if (
      ['ia-analizar-imagen', 'ia-radio', 'ia-reporte-policial', 'ia-resumen-chat', 'ia-simulacro', 'ia-traducir'].includes(
        interaction.commandName
      )
    ) {
      await respond({
        content: `El comando /${interaction.commandName} requiere ejecutar el bot desde el servidor GuildGuard Studio con GEMINI_API_KEY configurada.`,
        ephemeral: true,
      });
      return;
    }

    await respond({ content: `Comando /${interaction.commandName} procesado correctamente.`, ephemeral: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error interno procesando el comando.';
    if (interaction.isRepliable()) {
      await respond({ content: `⚠️ ${msg.slice(0, 1800)}`, ephemeral: true });
    }
  }
});

setInterval(async () => {
  if (!client.isReady() || !Array.isArray(botConfig.reminders)) return;
  const nowMs = Date.now();
  let changed = false;
  for (const r of botConfig.reminders) {
    if (!r.delivered && nowMs >= new Date(r.dueAt).getTime()) {
      r.delivered = true;
      changed = true;
      const txt = `⏰ **Recordatorio (${r.id}):** ${r.message}`;
      if (r.deliverViaDm) {
        const u = await client.users.fetch(r.userId).catch(() => null);
        if (u) await sendDmSafe(u, { content: txt });
      } else if (r.channelId) {
        const ch = await client.channels.fetch(r.channelId).catch(() => null);
        if (ch && ch.isTextBased()) await ch.send({ content: `<@${r.userId}> ${txt}` }).catch(() => null);
      }
    }
  }
  if (changed) saveConfig();
}, 15000);

client.on('messageCreate', async (message) => {
  if (message.author.bot || !client.user) return;
  if (message.guild && !message.mentions.everyone && botConfig.dmConfig?.notifyOnMention !== false) {
    const chName = message.channel && 'name' in message.channel ? message.channel.name : 'general';
    const authorName = message.member?.displayName || message.author.username;
    const cooldownMs = Math.max(10, Number(botConfig.dmConfig?.mentionCooldownSeconds || 45)) * 1000;
    for (const [, user] of message.mentions.users) {
      if (user.bot || user.id === client.user.id || user.id === message.author.id) continue;
      const key = `${message.guild.id}:${user.id}`;
      if (Date.now() - (dmMentionCooldowns.get(key) || 0) < cooldownMs) continue;
      dmMentionCooldowns.set(key, Date.now());
      const needSummary = summarizeNeedLocal(message.content, authorName, chName);
      const dmEmb = new EmbedBuilder()
        .setTitle(`📩 Te mencionaron en ${message.guild.name}`)
        .setDescription(`**${authorName}** te mencionó en <#${message.channelId}>.`)
        .addFields(
          { name: '📌 Para qué te necesitan', value: needSummary.slice(0, 1000) },
          { name: '🔗 Ir al mensaje', value: message.url }
        )
        .setColor(0x4f46e5)
        .setTimestamp();
      await sendDmSafe(user, { embeds: [dmEmb] });
    }
  }

  if (!message.mentions.users.has(client.user.id)) return;
  const clean = message.content.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim().toLowerCase();
  const name = message.member?.displayName || message.author.username;
  if (!clean || /^(hola|buenas|hey|buenos d[ií]as|buenas tardes|buenas noches|qu[eé] tal|como est[aá]s|c[oó]mo andas)\b/i.test(clean)) {
    await message.reply(`¡Hola ${name}! ¿Todo bien por aquí? Dime en qué te puedo ayudar hoy.`).catch(() => null);
    return;
  }
  await message.reply(`Aquí estoy, ${name}. ¿En qué te echo una mano?`).catch(() => null);
});

client.login(process.env.DISCORD_BOT_TOKEN);
