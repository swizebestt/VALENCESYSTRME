const { Collection } = require("discord.js");
const config = require("../config");

// executorId -> { channelDeletes: [], channelCreates: [], roleDeletes: [], bans: [], kicks: [], webhookCreates: [] }
const actionLog = new Collection();

// Panik/nuke tetiklendiğinde tekrar tekrar aynı kişiyi cezalandırmamak için
const punished = new Set();

function record(executorId, type) {
  const now = Date.now();
  if (!actionLog.has(executorId)) {
    actionLog.set(executorId, {
      channelDeletes: [],
      channelCreates: [],
      roleDeletes: [],
      bans: [],
      kicks: [],
      webhookCreates: [],
    });
  }
  const entry = actionLog.get(executorId);
  entry[type].push(now);

  // eski kayıtları temizle
  const tf = config.antiNuke.timeframeMs;
  entry[type] = entry[type].filter((t) => now - t <= tf);

  return entry[type].length;
}

function isWhitelisted(member, guild) {
  if (!member) return false;
  if (member.id === guild.ownerId) return true;
  if (config.whitelistUserIds.includes(member.id)) return true;
  if (member.roles && member.roles.cache.some((r) => config.whitelistRoleIds.includes(r.id))) {
    return true;
  }
  return false;
}

/**
 * type: "channelDeletes" | "channelCreates" | "roleDeletes" | "bans" | "kicks" | "webhookCreates"
 */
async function trackAction({ guild, executor, type, client, logAction }) {
  if (!config.antiNuke.enabled) return;
  if (!executor) return;
  if (executor.id === client.user.id) return; // botun kendi işlemleri
  if (punished.has(executor.id)) return;

  const member = await guild.members.fetch(executor.id).catch(() => null);
  if (isWhitelisted(member, guild)) return;

  const limits = {
    channelDeletes: config.antiNuke.maxChannelDeletes,
    channelCreates: config.antiNuke.maxChannelCreates,
    roleDeletes: config.antiNuke.maxRoleDeletes,
    bans: config.antiNuke.maxBans,
    kicks: config.antiNuke.maxKicks,
    webhookCreates: config.antiNuke.maxWebhookCreates,
  };

  const count = record(executor.id, type);
  const limit = limits[type];

  if (count >= limit) {
    punished.add(executor.id);
    await punishExecutor({ guild, executor, client, reason: `Anti-Nuke: kısa sürede ${count}x ${type} tespit edildi`, logAction });
  }
}

async function punishExecutor({ guild, executor, client, reason, logAction }) {
  try {
    const punishment = config.antiNuke.punishment;
    const member = await guild.members.fetch(executor.id).catch(() => null);

    if (punishment === "ban") {
      await guild.members.ban(executor.id, { reason });
    } else if (punishment === "kick" && member) {
      await member.kick(reason);
    } else if (punishment === "strip_roles" && member) {
      await member.roles.set([], reason);
    }

    if (logAction) {
      await logAction(
        guild,
        `🚨 **ANTI-NUKE TETİKLENDİ**\n**Kullanıcı:** <@${executor.id}> (${executor.id})\n**Sebep:** ${reason}\n**Uygulanan işlem:** ${punishment}`
      );
    }
  } catch (err) {
    console.error("Anti-nuke ceza uygulanırken hata:", err);
  }
}

// ---- ANTI-RAID ----
let recentJoins = [];

async function trackJoin(member, logAction) {
  if (!config.antiRaid.enabled) return;
  const now = Date.now();
  recentJoins.push({ id: member.id, time: now, createdAt: member.user.createdTimestamp });
  recentJoins = recentJoins.filter((j) => now - j.time <= config.antiRaid.timeframeMs);

  if (recentJoins.length >= config.antiRaid.maxJoins) {
    await handleRaid(member.guild, logAction);
  }

  // yeni açılmış hesap kontrolü (raid sırasında ekstra tedbir, tek başına ban ATMAZ,
  // sadece raid tetiklendiyse devreye girer)
}

let raidActive = false;
async function handleRaid(guild, logAction) {
  if (raidActive) return;
  raidActive = true;

  if (logAction) {
    await logAction(
      guild,
      `🚨 **ANTI-RAID TETİKLENDİ**\nKısa sürede ${recentJoins.length} kişi katıldı. Aksiyon: ${config.antiRaid.action}`
    );
  }

  if (config.antiRaid.action === "lockdown") {
    // @everyone rolünden mesaj gönderme ve kanala katılma yetkilerini kısıtla
    try {
      const everyone = guild.roles.everyone;
      await everyone.setPermissions(
        everyone.permissions.remove(["SendMessages"]),
        "Anti-Raid: otomatik lockdown"
      );
    } catch (err) {
      console.error("Lockdown uygulanamadı:", err);
    }
  } else if (config.antiRaid.action === "kick_new") {
    const now = Date.now();
    for (const j of recentJoins) {
      if (now - j.createdAt < config.antiRaid.minAccountAgeMs) {
        const m = await guild.members.fetch(j.id).catch(() => null);
        if (m) await m.kick("Anti-Raid: yeni hesap, toplu katılım sırasında").catch(() => {});
      }
    }
  }

  // 60 saniye sonra raid modunu sıfırla (manuel olarak /lockdown-kaldir ile de açılabilir)
  setTimeout(() => {
    raidActive = false;
    recentJoins = [];
  }, 60000);
}

module.exports = { trackAction, trackJoin, isWhitelisted };
