const { EmbedBuilder } = require("discord.js");
const config = require("../config");

async function logAction(guild, message, color = 0xff3b3b) {
  try {
    if (!config.logChannelId || config.logChannelId === "KANAL_ID_BURAYA") return;
    const channel = await guild.channels.fetch(config.logChannelId).catch(() => null);
    if (!channel) return;

    const embed = new EmbedBuilder()
      .setColor(color)
      .setDescription(message)
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (err) {
    console.error("Log gönderilemedi:", err);
  }
}

module.exports = { logAction };
