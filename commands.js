const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Bir kullanıcıyı sunucudan yasaklar")
    .addUserOption((o) => o.setName("kullanici").setDescription("Yasaklanacak kullanıcı").setRequired(true))
    .addStringOption((o) => o.setName("sebep").setDescription("Yasaklama sebebi").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Bir kullanıcıyı sunucudan atar")
    .addUserOption((o) => o.setName("kullanici").setDescription("Atılacak kullanıcı").setRequired(true))
    .addStringOption((o) => o.setName("sebep").setDescription("Atma sebebi").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Bir kullanıcıyı belirli süre susturur")
    .addUserOption((o) => o.setName("kullanici").setDescription("Susturulacak kullanıcı").setRequired(true))
    .addIntegerOption((o) => o.setName("dakika").setDescription("Süre (dakika)").setRequired(true))
    .addStringOption((o) => o.setName("sebep").setDescription("Sebep").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Bir kullanıcıya uyarı verir")
    .addUserOption((o) => o.setName("kullanici").setDescription("Uyarılacak kullanıcı").setRequired(true))
    .addStringOption((o) => o.setName("sebep").setDescription("Uyarı sebebi").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("uyarilar")
    .setDescription("Bir kullanıcının uyarılarını gösterir")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kullanıcı").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("uyari-temizle")
    .setDescription("Bir kullanıcının tüm uyarılarını temizler")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kullanıcı").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Kanaldan toplu mesaj siler")
    .addIntegerOption((o) =>
      o.setName("adet").setDescription("Silinecek mesaj sayısı (1-100)").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("lockdown-kaldir")
    .setDescription("Anti-raid lockdown durumunu manuel olarak kaldırır")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName("blacklist-ekle")
    .setDescription("Bir kullanıcıyı kara listeye alır (katılırsa otomatik atılır/banlanır)")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kara listeye alınacak kullanıcı").setRequired(true))
    .addStringOption((o) => o.setName("sebep").setDescription("Sebep").setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("blacklist-kaldir")
    .setDescription("Bir kullanıcıyı kara listeden çıkarır")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kara listeden çıkarılacak kullanıcı").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("blacklist-liste")
    .setDescription("Kara listedeki tüm kullanıcıları gösterir")
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("rol-ver")
    .setDescription("Bir kullanıcıya rol verir")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kullanıcı").setRequired(true))
    .addRoleOption((o) => o.setName("rol").setDescription("Verilecek rol").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("rol-al")
    .setDescription("Bir kullanıcıdan rol alır")
    .addUserOption((o) => o.setName("kullanici").setDescription("Kullanıcı").setRequired(true))
    .addRoleOption((o) => o.setName("rol").setDescription("Alınacak rol").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  new SlashCommandBuilder()
    .setName("kelime-ekle")
    .setDescription("Küfür filtresine yeni bir kelime ekler (kalıcı değil, restart sonrası badwords.js'e eklenmeli)")
    .addStringOption((o) => o.setName("kelime").setDescription("Eklenecek kelime").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
].map((c) => c.toJSON());

module.exports = commands;
