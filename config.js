module.exports = {
  // ---- GENEL AYARLAR ----
  prefix: "!", // slash komutlar önerilir ama mesaj tabanlı komutlar için prefix

  // Logların gönderileceği kanal ID'si (sunucunda bir #mod-log kanalı oluşturup ID'sini buraya yaz)
  logChannelId: "1528927549751562290",

  // Hangi olayların log kanalına düşeceğini aç/kapat edebilirsin.
  // Bunlar hem komutlarla (/ban, /kick, /timeout) hem de Discord'un kendi
  // arayüzünden yapılan MANUEL işlemleri de kapsar (audit log üzerinden).
  logs: {
    bans: true, // yasaklama ve yasak kaldırma
    kicks: true, // sunucudan atma
    timeouts: true, // susturma / susturma kaldırma
    voice: true, // ses kanalına girme/çıkma/geçme, sunucu susturma-sağırlaştırma
  },

  // Botun hiç dokunmayacağı roller (örn: kurucu, admin rolü ID'leri)
  // Bu rollerdeki kişiler anti-nuke ve küfür filtresinden muaf tutulur.
  whitelistRoleIds: [
    // "123456789012345678"
  ],

  whitelistUserIds: [
    // "123456789012345678" // sunucu sahibinin ID'si buraya eklenebilir (owner zaten otomatik muaf)
  ],

  // ---- KÜFÜR / UYGUNSUZ KELİME FİLTRESİ ----
  profanityFilter: {
    enabled: true,
    action: "delete_warn", // "delete_warn" | "delete_mute" | "delete_only"
    muteMinutes: 10, // action "delete_mute" ise kaç dakika susturulacak
    maxWarnings: 3, // bu sayıya ulaşan kişi otomatik timeout yer
    warningTimeoutMinutes: 60,
    // Kelime listesi ayrı dosyada: utils/badwords.js (kolay güncellenebilsin diye)
  },

  // ---- KARA LİSTE (BLACKLIST) ----
  blacklist: {
    enabled: true,
    // Kara listedeki biri sunucuya katılmaya çalışırsa yapılacak işlem
    action: "ban", // "ban" | "kick"
  },

  // ---- ANTI-NUKE (SUNUCU PATLATMA KORUMASI) ----
  antiNuke: {
    enabled: true,
    // Belirli sürede X işlem yapılırsa o kişi "nuke" girişiminde bulunuyor sayılır
    timeframeMs: 10000, // 10 saniye
    maxChannelDeletes: 3,
    maxChannelCreates: 5,
    maxRoleDeletes: 3,
    maxBans: 5,
    maxKicks: 5,
    maxWebhookCreates: 3,
    // Tetiklenince yapılacak işlem
    punishment: "ban", // "ban" | "kick" | "strip_roles"
    // Yetkiyi kötüye kullanan botları da kapsar (bot tokenlarının çalınması durumu)
    monitorBots: true,
  },

  // ---- ANTI-RAID (TOPLU KATILIM SALDIRISI KORUMASI) ----
  antiRaid: {
    enabled: true,
    timeframeMs: 10000, // 10 saniye içinde
    maxJoins: 8, // 8 kişiden fazla katılırsa raid alarmı
    action: "lockdown", // "lockdown" (sunucuyu kilitler) | "kick_new" (şüphelileri atar)
    minAccountAgeMs: 1000 * 60 * 60 * 24 * 3, // 3 günden yeni hesapları raid sırasında at
  },
};
