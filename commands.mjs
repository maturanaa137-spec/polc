import { SlashCommandBuilder } from 'discord.js';

export const commands = [
  new SlashCommandBuilder()
    .setName('subir-placa')
    .setDescription('Sube y registra una placa existente en el servidor')
    .addStringOption((o) => o.setName('nombre').setDescription('Nombre de la placa').setRequired(true))
    .addAttachmentOption((o) => o.setName('imagen').setDescription('Imagen de la placa').setRequired(true))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol vinculado a la placa').setRequired(false)),
  new SlashCommandBuilder()
    .setName('crear-placa')
    .setDescription('Crea una placa personalizada en el servidor')
    .addStringOption((o) => o.setName('nombre').setDescription('Nombre de la placa').setRequired(true))
    .addStringOption((o) => o.setName('descripcion').setDescription('Descripción').setRequired(true))
    .addStringOption((o) => o.setName('color').setDescription('Color HEX ej. #4F46E5').setRequired(false))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol vinculado').setRequired(false)),
  new SlashCommandBuilder()
    .setName('otorgar-placa')
    .setDescription('Entrega una placa del catálogo a un miembro')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro').setRequired(true))
    .addStringOption((o) => o.setName('placa').setDescription('Nombre de la placa').setRequired(true)),
  new SlashCommandBuilder()
    .setName('registrar-placa')
    .setDescription('Registra número de placa (ej: P-56) y cambia el apodo a Nombre P-56')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro objetivo').setRequired(true))
    .addStringOption((o) => o.setName('numero_placa').setDescription('Debe iniciar con P (ej. P-56)').setRequired(true))
    .addStringOption((o) => o.setName('nombre_base').setDescription('Nombre personalizado ej. Agustín').setRequired(false))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol a asignar').setRequired(false)),
  new SlashCommandBuilder()
    .setName('aceptar-formulario')
    .setDescription('Aprueba un formulario por nombre de usuario y asigna rol/placa')
    .addStringOption((o) => o.setName('usuario').setDescription('Nombre de usuario del solicitante').setRequired(true))
    .addUserOption((o) => o.setName('miembro').setDescription('Miembro de Discord (opcional)').setRequired(false))
    .addStringOption((o) => o.setName('numero_placa').setDescription('Placa opcional ej. P-56').setRequired(false))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol a otorgar').setRequired(false)),
  new SlashCommandBuilder()
    .setName('rechazar-formulario')
    .setDescription('Rechaza un formulario por nombre de usuario con motivo')
    .addStringOption((o) => o.setName('usuario').setDescription('Nombre de usuario del solicitante').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo de rechazo').setRequired(true)),
  new SlashCommandBuilder()
    .setName('añadir-rol')
    .setDescription('Añade un rol a un miembro y registra auditoría')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro objetivo').setRequired(true))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol a añadir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),
  new SlashCommandBuilder()
    .setName('quitar-rol')
    .setDescription('Retira un rol a un miembro y registra auditoría')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro objetivo').setRequired(true))
    .addRoleOption((o) => o.setName('rol').setDescription('Rol a retirar').setRequired(true)),
  new SlashCommandBuilder()
    .setName('control-bot')
    .setDescription('Muestra quién puede controlar el bot y sus permisos'),
  new SlashCommandBuilder()
    .setName('crear-backup')
    .setDescription('Genera una copia de seguridad inmediata de la configuración'),
  new SlashCommandBuilder()
    .setName('estado-bot')
    .setDescription('Comprueba el estado 24/7 y latencia del bot'),
  new SlashCommandBuilder()
    .setName('enviar-mensaje')
    .setDescription('Envía un mensaje del bot al canal actual o elegido')
    .addStringOption((o) => o.setName('mensaje').setDescription('Texto del mensaje').setRequired(true))
    .addChannelOption((o) => o.setName('canal').setDescription('Canal destino').setRequired(false)),
  new SlashCommandBuilder()
    .setName('anuncio')
    .setDescription('Publica un embed personalizado en el canal')
    .addStringOption((o) => o.setName('titulo').setDescription('Título').setRequired(true))
    .addStringOption((o) => o.setName('mensaje').setDescription('Contenido').setRequired(true))
    .addStringOption((o) => o.setName('color').setDescription('Color HEX (#4F46E5)').setRequired(false)),
  new SlashCommandBuilder()
    .setName('encuesta')
    .setDescription('Crea una encuesta rápida con reacciones')
    .addStringOption((o) => o.setName('pregunta').setDescription('Pregunta').setRequired(true))
    .addStringOption((o) => o.setName('opcion1').setDescription('Opción 1').setRequired(false))
    .addStringOption((o) => o.setName('opcion2').setDescription('Opción 2').setRequired(false)),
  new SlashCommandBuilder()
    .setName('info-servidor')
    .setDescription('Muestra estadísticas de placas, roles y miembros del servidor'),
  new SlashCommandBuilder()
    .setName('limpiar')
    .setDescription('Elimina mensajes recientes del canal (1-50)')
    .addIntegerOption((o) =>
      o.setName('cantidad').setDescription('Número de mensajes').setMinValue(1).setMaxValue(50).setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('advertir')
    .setDescription('Emite una advertencia oficial a un miembro')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro a advertir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo de la advertencia').setRequired(true)),
  new SlashCommandBuilder()
    .setName('silenciar')
    .setDescription('Aísla temporalmente (Timeout) a un miembro o quita el silencio con 0 min')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro a silenciar').setRequired(true))
    .addIntegerOption((o) => o.setName('minutos').setDescription('Duración en minutos (0 a 1440)').setMinValue(0).setMaxValue(1440).setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),
  new SlashCommandBuilder()
    .setName('sorteo')
    .setDescription('Publica un sorteo interactivo con reacción 🎉')
    .addStringOption((o) => o.setName('premio').setDescription('Premio del sorteo').setRequired(true))
    .addStringOption((o) => o.setName('duracion').setDescription('Duración estimada').setRequired(false)),
  new SlashCommandBuilder()
    .setName('sugerencia')
    .setDescription('Envía una sugerencia con votación 👍 / 👎')
    .addStringOption((o) => o.setName('mensaje').setDescription('Tu idea o sugerencia').setRequired(true)),
  new SlashCommandBuilder()
    .setName('canal-lento')
    .setDescription('Configura el modo lento del canal actual en segundos')
    .addIntegerOption((o) => o.setName('segundos').setDescription('Segundos (0 desactiva)').setMinValue(0).setMaxValue(21600).setRequired(true)),
  new SlashCommandBuilder()
    .setName('perfil')
    .setDescription('Muestra placa P-XX, roles y advertencias de un miembro')
    .addUserOption((o) => o.setName('usuario').setDescription('Miembro (opcional)').setRequired(false)),
  new SlashCommandBuilder()
    .setName('servicio')
    .setDescription('Ficha entrada, salida o cambio de unidad en patrulla')
    .addStringOption((o) =>
      o
        .setName('accion')
        .setDescription('Acción de servicio')
        .setRequired(true)
        .addChoices(
          { name: 'Entrar en servicio', value: 'entrar' },
          { name: 'Salir de servicio', value: 'salir' },
          { name: 'Cambiar unidad', value: 'cambiar-unidad' }
        )
    )
    .addStringOption((o) => o.setName('unidad').setDescription('Patrulla Urbana, Tránsito, Unidad K9, Grupo Táctico SEK').setRequired(false)),
  new SlashCommandBuilder()
    .setName('subir-turno')
    .setDescription('Sube tu reporte de turno con horas, minutos, XP, fotito y novedades al canal #subir-turno')
    .addIntegerOption((o) => o.setName('horas').setDescription('Horas en servicio (0-24)').setMinValue(0).setMaxValue(24).setRequired(true))
    .addIntegerOption((o) => o.setName('minutos').setDescription('Minutos en servicio (0-59)').setMinValue(0).setMaxValue(59).setRequired(true))
    .addIntegerOption((o) => o.setName('xp').setDescription('XP obtenida en el turno').setMinValue(0).setMaxValue(100000).setRequired(true))
    .addAttachmentOption((o) => o.setName('foto').setDescription('Fotito o captura de referencia del turno').setRequired(false))
    .addStringOption((o) =>
      o
        .setName('unidad')
        .setDescription('Unidad o división patrullada')
        .setRequired(false)
        .addChoices(
          { name: 'Patrulla Urbana', value: 'Patrulla Urbana' },
          { name: 'Tránsito', value: 'Tránsito' },
          { name: 'Unidad K9', value: 'Unidad K9' },
          { name: 'Grupo Táctico SEK', value: 'Grupo Táctico SEK' },
          { name: 'Aéreo', value: 'Aéreo' },
          { name: 'Civil / Encubierto', value: 'Civil / Encubierto' }
        )
    )
    .addIntegerOption((o) => o.setName('detenciones').setDescription('Detenciones o arrestos realizados').setMinValue(0).setMaxValue(500).setRequired(false))
    .addIntegerOption((o) => o.setName('multas').setDescription('Multas o comparendos emitidos').setMinValue(0).setMaxValue(500).setRequired(false))
    .addStringOption((o) => o.setName('companero').setDescription('Compañero de binomio / patrulla (opcional)').setRequired(false))
    .addStringOption((o) => o.setName('novedades').setDescription('Resumen o incidencias del turno (opcional)').setRequired(false))
    .addStringOption((o) => o.setName('foto_url').setDescription('URL alternativa de la imagen si no adjuntas archivo').setRequired(false)),
  new SlashCommandBuilder()
    .setName('patrullas')
    .setDescription('Muestra los oficiales en servicio activo ahora mismo'),
  new SlashCommandBuilder()
    .setName('denunciar-oficial')
    .setDescription('Envía una denuncia confidencial a Asuntos Internos (Nivel 0 / Sin rango)')
    .addStringOption((o) => o.setName('oficial').setDescription('Nombre o placa del oficial').setRequired(true))
    .addStringOption((o) => o.setName('descripcion').setDescription('Describe los hechos').setRequired(true)),
  new SlashCommandBuilder()
    .setName('strike')
    .setDescription('Aplica un strike disciplinario (3 strikes = suspensión)')
    .addUserOption((o) => o.setName('usuario').setDescription('Oficial a sancionar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(true)),
  new SlashCommandBuilder()
    .setName('asuntos-internos')
    .setDescription('Resume los expedientes abiertos y strikes de Asuntos Internos'),
  new SlashCommandBuilder()
    .setName('operativo')
    .setDescription('Convoca un operativo o redada policial')
    .addStringOption((o) => o.setName('titulo').setDescription('Título del operativo').setRequired(true))
    .addStringOption((o) => o.setName('lugar').setDescription('Ubicación').setRequired(false))
    .addStringOption((o) => o.setName('hora').setDescription('Hora').setRequired(false)),
  new SlashCommandBuilder()
    .setName('apuntarse-operativo')
    .setDescription('Alistarse o darse de baja de un operativo activo')
    .addStringOption((o) => o.setName('rol').setDescription('Rol táctico').setRequired(false))
    .addStringOption((o) => o.setName('accion').setDescription('entrar o salir').setRequired(false)),
  new SlashCommandBuilder()
    .setName('calificar-jefe')
    .setDescription('Abre el panel para calificar a un jefe (velocidad, amabilidad, liderazgo, justicia)')
    .addStringOption((o) =>
      o.setName('jefe').setDescription('Jefe reconocido a calificar (opcional)').setAutocomplete(true).setRequired(false)
    ),
  new SlashCommandBuilder()
    .setName('ranking-jefes')
    .setDescription('Muestra el promedio de calificaciones y criterios de los jefes policiales'),
  new SlashCommandBuilder()
    .setName('ia-analizar-imagen')
    .setDescription('Analiza una imagen con IA y añade reacciones acordes')
    .addAttachmentOption((o) => o.setName('imagen').setDescription('Imagen a analizar').setRequired(false))
    .addStringOption((o) => o.setName('url').setDescription('URL https:// de imagen').setRequired(false))
    .addStringOption((o) => o.setName('pregunta').setDescription('Pregunta o enfoque').setRequired(false)),
  new SlashCommandBuilder()
    .setName('ia-radio')
    .setDescription('Genera un audio de voz real (.wav) de radio policial con IA')
    .addStringOption((o) => o.setName('mensaje').setDescription('Mensaje de despacho').setRequired(true)),
  new SlashCommandBuilder()
    .setName('ia-reporte-policial')
    .setDescription('Redacta un parte policial en Embed con IA (admite imagen de evidencia)')
    .addStringOption((o) => o.setName('hechos').setDescription('Resumen de hechos').setRequired(true))
    .addAttachmentOption((o) => o.setName('evidencia').setDescription('Captura de evidencia').setRequired(false)),
  new SlashCommandBuilder()
    .setName('ia-resumen-chat')
    .setDescription('Resume los últimos mensajes de este canal con IA')
    .addIntegerOption((o) => o.setName('cantidad').setDescription('Mensajes a leer (10-50)').setRequired(false)),
  new SlashCommandBuilder()
    .setName('ia-simulacro')
    .setDescription('Genera o evalúa un simulacro de academia policial con IA')
    .addStringOption((o) => o.setName('tema').setDescription('Tema del caso').setRequired(false))
    .addStringOption((o) => o.setName('respuesta').setDescription('Tu respuesta al caso').setRequired(false)),
  new SlashCommandBuilder()
    .setName('ia-traducir')
    .setDescription('Traduce o mejora la redacción de un mensaje con IA')
    .addStringOption((o) => o.setName('texto').setDescription('Texto original').setRequired(true))
    .addStringOption((o) => o.setName('idioma').setDescription('Idioma o estilo').setRequired(false)),
  new SlashCommandBuilder()
    .setName('enviar-md')
    .setDescription('Envía un mensaje privado (MD) oficial desde el bot a un usuario')
    .addUserOption((o) => o.setName('usuario').setDescription('Destinatario').setRequired(true))
    .addStringOption((o) => o.setName('mensaje').setDescription('Contenido del mensaje privado').setRequired(true))
    .addStringOption((o) => o.setName('titulo').setDescription('Título opcional de la tarjeta').setRequired(false))
    .addBooleanOption((o) => o.setName('embed').setDescription('Enviar como tarjeta Embed').setRequired(false)),
  new SlashCommandBuilder()
    .setName('mi-placa')
    .setDescription('Muestra tu credencial policial, placa P-XX, horas acumuladas y XP'),
  new SlashCommandBuilder()
    .setName('top-turnos')
    .setDescription('Muestra el ranking de agentes por tiempo en servicio y XP acumulada'),
  new SlashCommandBuilder()
    .setName('orden-busqueda')
    .setDescription('Emite una orden de búsqueda y captura policial (BOLO)')
    .addStringOption((o) => o.setName('sospechoso').setDescription('Nombre del sospechoso').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Cargos o delito').setRequired(true))
    .addStringOption((o) => o.setName('ubicacion').setDescription('Última zona avistada').setRequired(false))
    .addStringOption((o) => o.setName('vehiculo').setDescription('Vehículo o matrícula').setRequired(false))
    .addStringOption((o) => o.setName('peligro').setDescription('Bajo, Medio, Alto o Crítico SEK').setRequired(false)),
  new SlashCommandBuilder()
    .setName('anular-busqueda')
    .setDescription('Cierra una orden BOLO activa como Capturado o Anulada')
    .addStringOption((o) => o.setName('id').setDescription('ID BOL-XXXX o nombre del sospechoso').setRequired(true))
    .addStringOption((o) => o.setName('estado').setDescription('Capturado o Anulada').setRequired(false)),
  new SlashCommandBuilder()
    .setName('recordatorio')
    .setDescription('Programa un recordatorio que el bot te enviará por MD o canal')
    .addIntegerOption((o) => o.setName('minutos').setDescription('Minutos hasta el aviso (1-1440)').setMinValue(1).setMaxValue(1440).setRequired(true))
    .addStringOption((o) => o.setName('mensaje').setDescription('Texto del recordatorio').setRequired(true))
    .addBooleanOption((o) => o.setName('privado').setDescription('Enviar por MD privado').setRequired(false)),
].map((c) => c.toJSON());
