const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const {
  Client,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits,
  EmbedBuilder,
} = require("discord.js");

const config = require("./config");
const { containsProfanity } = require("./utils/profanityFilter");
const { trackAction, trackJoin } = require("./utils/antiNuke");
const { logAction } = require("./utils/logger");
const { addWarning, getWarnings, clearWarnings } = require("./utils/warnings");
const {
  addToBlacklist,
  removeFromBlacklist,
  isBlacklisted,
  getBlacklistEntry,
  listBlacklist,
} = require("./utils/blacklist");

// ---------------------------------------------------------------------------
// BAŞLANGIÇ KONTROLLERİ
// Amaç: bir şey eksik/yanlışsa discord.js'in anlaşılması zor hatası yerine
// tam olarak ne yapman gerektiğini söyleyen bir mesaj görmen.
// ---------------------------------------------------------------------------
function startupCheck() {
  const envPath = path.join(__dirname, ".env");
  const fs = require("fs");
  const problems = [];

  if (!fs.existsSync(envPath)) {
    problems.push(
      `".env" dosyası bulunamadı: ${envPath}\n` +
        `   -> ".env.example" dosyasını kopyalayıp adını ".env" yap, aynı klasöre koy.`
    );
  } else {
    const token = process.env.DISCORD_TOKEN;
    if (!token || token.trim() === "" || token.includes("botunun_tokeni_buraya")) {
      problems.push(
        `DISCORD_TOKEN boş görünüyor ya da örnek metin değiştirilmemiş.\n` +
          `   -> .env dosyasını aç, DISCORD_TOKEN= kısmına gerçek bot token'ını yapıştır (tırnak/boşluk olmadan).`
      );
    } else if (token.split(".").length !== 3) {
      problems.push(
        `DISCORD_TOKEN eksik/yanlış kopyalanmış görünüyor (normal bir bot token'ı 3 parçadan oluşur, noktayla ayrılır).\n` +
          `   -> Developer Portal > Bot sekmesinden token'ı "Reset Token" ile yeniden alıp eksiksiz kopyala.`
      );
    }

    const clientId = process.env.CLIENT_ID;
    if (!clientId || clientId.includes("application_id_buraya")) {
      problems.push(
        `CLIENT_ID .env dosyasında ayarlanmamış.\n` +
          `   -> Developer Portal > General Information sekmesindeki "Application ID"yi CLIENT_ID= alanına yapıştır.`
      );
    }
  }

  if (
    !config.logChannelId ||
    config.logChannelId === "KANAL_ID_BURAYA"
  ) {
    console.warn(
      "⚠️  Uyarı: config.js içinde logChannelId ayarlanmamış, moderasyon logları hiçbir yere gönderilmeyecek (bot yine de çalışır)."
    );
  }

  if (problems.length > 0) {
    console.error("\n❌ Bot başlatılamadı, aşağıdaki sorunları düzelt:\n");
    problems.forEach((p, i) => console.error(`${i + 1}. ${p}\n`));
    process.exit(1);
  }
}

startupCheck();

// Beklenmeyen hatalarda botun sessizce çökmesi yerine hatayı görünür şekilde yazdır
process.on("unhandledRejection", (err) => {
  console.error("Yakalanmamış hata (unhandledRejection):", err);
});
process.on("uncaughtException", (err) => {
  console.error("Yakalanmamış hata (uncaughtException):", err);
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration, // ban events
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildVoiceStates, // ses kanalı logları için
  ],
  partials: [Partials.Message, Partials.Channel],
});

client.once("ready", () => {
  console.log(`✅ Giriş yapıldı: ${client.user.tag}`);
});

// ---------------------------------------------------------------------------
// KÜFÜR FİLTRESİ
// ---------------------------------------------------------------------------
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;
  if (!config.profanityFilter.enabled) return;

  const member = message.member;
  if (member && member.permissions.has(PermissionFlagsBits.Administrator)) return;
  if (config.whitelistUserIds.includes(message.author.id)) return;
  if (member && member.roles.cache.some((r) => config.whitelistRoleIds.includes(r.id))) return;

  if (containsProfanity(message.content)) {
    await message.delete().catch(() => {});

    const warnCount = addWarning(message.guild.id, message.author.id, "Küfür/uygunsuz dil kullanımı");

    const warnEmbed = new EmbedBuilder()
      .setColor(0xffcc00)
      .setDescription(
        `⚠️ ${message.author}, mesajın uygunsuz dil içerdiği için silindi.\n` +
          `Uyarı sayın: **${warnCount}/${config.profanityFilter.maxWarnings}**`
      );

    const warnMsg = await message.channel.send({ embeds: [warnEmbed] }).catch(() => null);
    if (warnMsg) setTimeout(() => warnMsg.delete().catch(() => {}), 8000);

    await logAction(
      message.guild,
      `🧹 **Küfür filtresi:** <@${message.author.id}> kullanıcısının mesajı silindi.\n` +
        `**Kanal:** <#${message.channel.id}>\n**İçerik:** ||${message.content.slice(0, 300)}||`
    );

    if (warnCount >= config.profanityFilter.maxWarnings && member) {
      await member
        .timeout(config.profanityFilter.warningTimeoutMinutes * 60 * 1000, "Tekrarlanan küfür/uygunsuz dil kullanımı")
        .catch(() => {});
      clearWarnings(message.guild.id, message.author.id);
      await logAction(
        message.guild,
        `⛔ <@${message.author.id}> maksimum uyarı sınırına ulaştığı için ${config.profanityFilter.warningTimeoutMinutes} dakika susturuldu.`
      );
    }
  }
});

// ---------------------------------------------------------------------------
// ANTI-RAID: toplu katılım takibi
// ---------------------------------------------------------------------------
client.on("guildMemberAdd", async (member) => {
  // ---- KARA LİSTE KONTROLÜ ----
  if (config.blacklist.enabled && isBlacklisted(member.guild.id, member.id)) {
    const entry = getBlacklistEntry(member.guild.id, member.id);
    const reason = `Kara listede (sebep: ${entry?.reason || "belirtilmedi"})`;
    try {
      if (config.blacklist.action === "ban") {
        await member.guild.members.ban(member.id, { reason });
      } else {
        await member.kick(reason);
      }
      await logAction(
        member.guild,
        `⛔ **Kara liste:** <@${member.id}> kara listede olduğu için sunucuya girer girmez ${
          config.blacklist.action === "ban" ? "banlandı" : "atıldı"
        }. Sebep: ${entry?.reason || "belirtilmedi"}`
      );
    } catch (err) {
      console.error("Kara listedeki kullanıcı cezalandırılamadı:", err);
    }
    return; // kara listedeki biri için anti-raid sayacını işletmeye gerek yok
  }

  await trackJoin(member, logAction);
});

// ---------------------------------------------------------------------------
// ANTI-NUKE: kanal / rol / ban / kick / webhook izleme (audit log üzerinden)
// ---------------------------------------------------------------------------
client.on("channelDelete", async (channel) => {
  if (!channel.guild) return;
  const log = await channel.guild.fetchAuditLogs({ type: 12, limit: 1 }).catch(() => null); // CHANNEL_DELETE
  const entry = log?.entries.first();
  if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
  await trackAction({ guild: channel.guild, executor: entry.executor, type: "channelDeletes", client, logAction });
});

client.on("channelCreate", async (channel) => {
  if (!channel.guild) return;
  const log = await channel.guild.fetchAuditLogs({ type: 10, limit: 1 }).catch(() => null); // CHANNEL_CREATE
  const entry = log?.entries.first();
  if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
  await trackAction({ guild: channel.guild, executor: entry.executor, type: "channelCreates", client, logAction });
});

client.on("roleDelete", async (role) => {
  const log = await role.guild.fetchAuditLogs({ type: 32, limit: 1 }).catch(() => null); // ROLE_DELETE
  const entry = log?.entries.first();
  if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
  await trackAction({ guild: role.guild, executor: entry.executor, type: "roleDeletes", client, logAction });
});

client.on("guildBanAdd", async (ban) => {
  const log = await ban.guild.fetchAuditLogs({ type: 22, limit: 1 }).catch(() => null); // MEMBER_BAN_ADD
  const entry = log?.entries.first();
  const recent = !!(entry && entry.target?.id === ban.user.id && Date.now() - entry.createdTimestamp <= 5000);

  if (recent) {
    await trackAction({ guild: ban.guild, executor: entry.executor, type: "bans", client, logAction });
  }

  // Bot üzerinden (komut, kara liste, anti-nuke) yapılan banlar kendi yerinde
  // zaten farklı bir mesajla loglanıyor; burada sadece MANUEL/başka kaynaklı
  // banları loglayarak tekrar (duplicate) log oluşmasını önlüyoruz.
  const doneByBot = recent && entry.executor?.id === client.user.id;
  if (config.logs.bans && !doneByBot) {
    await logAction(
      ban.guild,
      `🔨 <@${ban.user.id}> yasaklandı.${recent ? ` Yetkili: <@${entry.executor.id}>` : ""}${
        recent && entry.reason ? `\nSebep: ${entry.reason}` : ""
      }`,
      0xff3b3b
    );
  }
});

client.on("guildBanRemove", async (ban) => {
  if (!config.logs.bans) return;
  const log = await ban.guild.fetchAuditLogs({ type: 23, limit: 1 }).catch(() => null); // MEMBER_BAN_REMOVE
  const entry = log?.entries.first();
  const recent = !!(entry && entry.target?.id === ban.user.id && Date.now() - entry.createdTimestamp <= 5000);

  await logAction(
    ban.guild,
    `✅ <@${ban.user.id}> kullanıcısının yasağı kaldırıldı.${recent ? ` Yetkili: <@${entry.executor.id}>` : ""}`,
    0x57f287
  );
});

client.on("guildMemberRemove", async (member) => {
  // kick olup olmadığını audit logdan anlıyoruz
  const log = await member.guild.fetchAuditLogs({ type: 20, limit: 1 }).catch(() => null); // MEMBER_KICK
  const entry = log?.entries.first();
  if (!entry) return;
  if (entry.target?.id !== member.id) return;
  if (Date.now() - entry.createdTimestamp > 5000) return;

  await trackAction({ guild: member.guild, executor: entry.executor, type: "kicks", client, logAction });

  // /kick komutu ve anti-nuke zaten kendi loglarını atıyor; burada sadece
  // botun dışında (manuel) yapılan atmaları loglayıp tekrarı önlüyoruz.
  const doneByBot = entry.executor?.id === client.user.id;
  if (config.logs.kicks && !doneByBot) {
    await logAction(
      member.guild,
      `👢 <@${member.id}> sunucudan atıldı. Yetkili: <@${entry.executor.id}>${entry.reason ? `\nSebep: ${entry.reason}` : ""}`,
      0xffa500
    );
  }
});

client.on("webhookUpdate", async (channel) => {
  const log = await channel.guild.fetchAuditLogs({ type: 50, limit: 1 }).catch(() => null); // WEBHOOK_CREATE
  const entry = log?.entries.first();
  if (!entry || Date.now() - entry.createdTimestamp > 5000) return;
  await trackAction({ guild: channel.guild, executor: entry.executor, type: "webhookCreates", client, logAction });
});

// ---------------------------------------------------------------------------
// TIMEOUT (SUSTURMA) LOGU — hem /timeout komutu hem de Discord'un kendi
// arayüzünden yapılan manuel susturmalar için
// ---------------------------------------------------------------------------
client.on("guildMemberUpdate", async (oldMember, newMember) => {
  if (!config.logs.timeouts) return;

  const oldUntil = oldMember.communicationDisabledUntilTimestamp;
  const newUntil = newMember.communicationDisabledUntilTimestamp;
  if (oldUntil === newUntil) return;

  const log = await newMember.guild.fetchAuditLogs({ type: 24, limit: 1 }).catch(() => null); // MEMBER_UPDATE
  const entry = log?.entries.first();
  const recent = !!(entry && entry.target?.id === newMember.id && Date.now() - entry.createdTimestamp <= 5000);

  // /timeout komutu zaten kendi logunu atıyor, tekrarını burada atlıyoruz
  const doneByBot = recent && entry.executor?.id === client.user.id;
  if (doneByBot) return;

  const executorMention = recent ? `<@${entry.executor.id}>` : "bilinmiyor";
  const now = Date.now();

  if (newUntil && newUntil > now && (!oldUntil || oldUntil <= now)) {
    const minutes = Math.round((newUntil - now) / 60000);
    await logAction(
      newMember.guild,
      `🔇 <@${newMember.id}> susturuldu (~${minutes} dakika). Yetkili: ${executorMention}`,
      0xffcc00
    );
  } else if ((!newUntil || newUntil <= now) && oldUntil && oldUntil > now) {
    await logAction(
      newMember.guild,
      `🔊 <@${newMember.id}> kullanıcısının susturması kaldırıldı. Yetkili: ${executorMention}`,
      0xffcc00
    );
  }
});

// ---------------------------------------------------------------------------
// SES (VOICE) LOGLARI — kanala girme/çıkma/geçme, sunucu susturma/sağırlaştırma
// ---------------------------------------------------------------------------
client.on("voiceStateUpdate", async (oldState, newState) => {
  if (!config.logs.voice) return;
  const member = newState.member || oldState.member;
  const guild = newState.guild || oldState.guild;
  if (!member || !guild) return;

  if (!oldState.channelId && newState.channelId) {
    await logAction(guild, `🔊 <@${member.id}> **${newState.channel?.name}** sesli kanalına katıldı.`, 0x5865f2);
  } else if (oldState.channelId && !newState.channelId) {
    await logAction(guild, `🔈 <@${member.id}> **${oldState.channel?.name}** sesli kanalından ayrıldı.`, 0x99aab5);
  } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
    await logAction(
      guild,
      `🔀 <@${member.id}> **${oldState.channel?.name}** kanalından **${newState.channel?.name}** kanalına geçti.`,
      0x5865f2
    );
  }

  if (oldState.serverMute !== newState.serverMute) {
    await logAction(
      guild,
      `${newState.serverMute ? "🔇" : "🔊"} <@${member.id}> sunucu tarafından ${
        newState.serverMute ? "susturuldu" : "susturması kaldırıldı"
      } (ses kanalı).`,
      0xffcc00
    );
  }

  if (oldState.serverDeaf !== newState.serverDeaf) {
    await logAction(
      guild,
      `${newState.serverDeaf ? "🔕" : "🔔"} <@${member.id}> sunucu tarafından ${
        newState.serverDeaf ? "sağırlaştırıldı" : "sağırlaştırması kaldırıldı"
      } (ses kanalı).`,
      0xffcc00
    );
  }
});

// ---------------------------------------------------------------------------
// SLASH KOMUTLARI
// ---------------------------------------------------------------------------
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const { commandName, guild } = interaction;

  try {
    if (commandName === "ban") {
      const user = interaction.options.getUser("kullanici");
      const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
      await guild.members.ban(user.id, { reason });
      await interaction.reply(`🔨 ${user.tag} yasaklandı. Sebep: ${reason}`);
      await logAction(guild, `🔨 <@${user.id}> yetkili <@${interaction.user.id}> tarafından yasaklandı. Sebep: ${reason}`);
    }

    else if (commandName === "kick") {
      const user = interaction.options.getUser("kullanici");
      const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
      const member = await guild.members.fetch(user.id);
      await member.kick(reason);
      await interaction.reply(`👢 ${user.tag} sunucudan atıldı. Sebep: ${reason}`);
      await logAction(guild, `👢 <@${user.id}> yetkili <@${interaction.user.id}> tarafından atıldı. Sebep: ${reason}`);
    }

    else if (commandName === "timeout") {
      const user = interaction.options.getUser("kullanici");
      const minutes = interaction.options.getInteger("dakika");
      const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
      const member = await guild.members.fetch(user.id);
      await member.timeout(minutes * 60 * 1000, reason);
      await interaction.reply(`🔇 ${user.tag} ${minutes} dakika susturuldu. Sebep: ${reason}`);
      await logAction(guild, `🔇 <@${user.id}> ${minutes} dakika susturuldu. Yetkili: <@${interaction.user.id}>`);
    }

    else if (commandName === "warn") {
      const user = interaction.options.getUser("kullanici");
      const reason = interaction.options.getString("sebep");
      const count = addWarning(guild.id, user.id, reason);
      await interaction.reply(`⚠️ ${user.tag} uyarıldı. (${count}. uyarı) Sebep: ${reason}`);
      await logAction(guild, `⚠️ <@${user.id}> yetkili <@${interaction.user.id}> tarafından uyarıldı. Sebep: ${reason}`);
    }

    else if (commandName === "uyarilar") {
      const user = interaction.options.getUser("kullanici");
      const warnings = getWarnings(guild.id, user.id);
      if (warnings.length === 0) {
        await interaction.reply(`${user.tag} kullanıcısının hiç uyarısı yok.`);
      } else {
        const list = warnings.map((w, i) => `**${i + 1}.** ${w.reason} — <t:${Math.floor(new Date(w.date).getTime() / 1000)}:R>`).join("\n");
        await interaction.reply(`${user.tag} kullanıcısının uyarıları:\n${list}`);
      }
    }

    else if (commandName === "uyari-temizle") {
      const user = interaction.options.getUser("kullanici");
      clearWarnings(guild.id, user.id);
      await interaction.reply(`✅ ${user.tag} kullanıcısının tüm uyarıları temizlendi.`);
    }

    else if (commandName === "clear") {
      const amount = interaction.options.getInteger("adet");
      if (amount < 1 || amount > 100) {
        return interaction.reply({ content: "Lütfen 1 ile 100 arasında bir sayı gir.", ephemeral: true });
      }
      await interaction.channel.bulkDelete(amount, true);
      await interaction.reply({ content: `🧹 ${amount} mesaj silindi.`, ephemeral: true });
    }

    else if (commandName === "lockdown-kaldir") {
      const everyone = guild.roles.everyone;
      await everyone.setPermissions(everyone.permissions.add(["SendMessages"]), "Manuel lockdown kaldırma");
      await interaction.reply("🔓 Lockdown kaldırıldı, kanallar normale döndü.");
    }

    else if (commandName === "blacklist-ekle") {
      const user = interaction.options.getUser("kullanici");
      const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
      addToBlacklist(guild.id, user.id, reason, interaction.user.id);

      // kullanıcı hâlihazırda sunucudaysa hemen at/banla
      const existingMember = await guild.members.fetch(user.id).catch(() => null);
      if (existingMember) {
        const action = config.blacklist.action === "ban" ? "ban" : "kick";
        if (action === "ban") {
          await guild.members.ban(user.id, { reason: `Kara liste: ${reason}` }).catch(() => {});
        } else {
          await existingMember.kick(`Kara liste: ${reason}`).catch(() => {});
        }
      }

      await interaction.reply(
        `⛔ ${user.tag} kara listeye eklendi. Sebep: ${reason}${
          existingMember ? " (sunucuda olduğu için hemen cezalandırıldı)" : ""
        }`
      );
      await logAction(guild, `⛔ <@${user.id}> yetkili <@${interaction.user.id}> tarafından kara listeye eklendi. Sebep: ${reason}`);
    }

    else if (commandName === "blacklist-kaldir") {
      const user = interaction.options.getUser("kullanici");
      const existed = removeFromBlacklist(guild.id, user.id);
      await interaction.reply(
        existed
          ? `✅ ${user.tag} kara listeden çıkarıldı.`
          : `${user.tag} zaten kara listede değildi.`
      );
      if (existed) {
        await logAction(guild, `✅ <@${user.id}> yetkili <@${interaction.user.id}> tarafından kara listeden çıkarıldı.`);
      }
    }

    else if (commandName === "blacklist-liste") {
      const entries = listBlacklist(guild.id);
      if (entries.length === 0) {
        await interaction.reply("Kara liste şu an boş.");
      } else {
        const list = entries
          .map((e, i) => `**${i + 1}.** <@${e.userId}> — ${e.reason}`)
          .join("\n")
          .slice(0, 3800); // Discord mesaj limiti için güvenli kesme
        await interaction.reply(`**Kara Liste (${entries.length} kişi):**\n${list}`);
      }
    }

    else if (commandName === "rol-ver") {
      const user = interaction.options.getUser("kullanici");
      const role = interaction.options.getRole("rol");
      const member = await guild.members.fetch(user.id);

      if (role.position >= guild.members.me.roles.highest.position) {
        return interaction.reply({
          content: "Bu rolü veremem çünkü botun rolünden daha üstte. Sunucu ayarlarından botun rolünü yukarı taşı.",
          ephemeral: true,
        });
      }

      await member.roles.add(role);
      await interaction.reply(`✅ ${user.tag} kullanıcısına **${role.name}** rolü verildi.`);
      await logAction(guild, `➕ <@${user.id}> kullanıcısına <@&${role.id}> rolü, yetkili <@${interaction.user.id}> tarafından verildi.`);
    }

    else if (commandName === "rol-al") {
      const user = interaction.options.getUser("kullanici");
      const role = interaction.options.getRole("rol");
      const member = await guild.members.fetch(user.id);

      if (role.position >= guild.members.me.roles.highest.position) {
        return interaction.reply({
          content: "Bu rolü alamam çünkü botun rolünden daha üstte. Sunucu ayarlarından botun rolünü yukarı taşı.",
          ephemeral: true,
        });
      }

      await member.roles.remove(role);
      await interaction.reply(`✅ ${user.tag} kullanıcısından **${role.name}** rolü alındı.`);
      await logAction(guild, `➖ <@${user.id}> kullanıcısından <@&${role.id}> rolü, yetkili <@${interaction.user.id}> tarafından alındı.`);
    }

    else if (commandName === "kelime-ekle") {
      const word = interaction.options.getString("kelime");
      await interaction.reply(
        `Not: Bu komut sadece bilgilendirme amaçlıdır. Kalıcı olarak eklemek için ` +
          `\`utils/badwords.js\` dosyasına **"${word}"** kelimesini ekleyip botu yeniden başlatman gerekiyor.`
      );
    }
  } catch (err) {
    console.error(err);
    const msg = "Bir hata oluştu. Botun gerekli izinlere sahip olduğundan emin ol.";
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: msg, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: msg, ephemeral: true }).catch(() => {});
    }
  }
});

client.login(process.env.DISCORD_TOKEN).catch((err) => {
  console.error("\n❌ Bota giriş yapılamadı:", err.message);
  console.error(
    "   -> Token'ın doğru ve tam kopyalandığından, botun Developer Portal'da silinmediğinden emin ol.\n" +
      "   -> Sorun devam ederse Developer Portal > Bot sekmesinden 'Reset Token' yapıp .env dosyasını güncelle."
  );
  process.exit(1);
});
