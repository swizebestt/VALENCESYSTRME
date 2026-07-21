const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const fs = require("fs");
const { REST, Routes } = require("discord.js");
const commands = require("./commands");

const envPath = path.join(__dirname, ".env");
if (!fs.existsSync(envPath)) {
  console.error(`❌ ".env" dosyası bulunamadı: ${envPath}`);
  console.error('   -> ".env.example" dosyasını kopyalayıp adını ".env" yap.');
  process.exit(1);
}

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;

if (!token || token.includes("botunun_tokeni_buraya")) {
  console.error("❌ DISCORD_TOKEN .env dosyasında ayarlanmamış.");
  process.exit(1);
}
if (!clientId || clientId.includes("application_id_buraya")) {
  console.error("❌ CLIENT_ID .env dosyasında ayarlanmamış (Developer Portal > General Information).");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);

(async () => {
  try {
    console.log("Slash komutları yükleniyor...");

    if (process.env.GUILD_ID && !process.env.GUILD_ID.includes("test_sunucu")) {
      // Tek sunucuya anında yükleme (test için önerilir, anında güncellenir)
      await rest.put(
        Routes.applicationGuildCommands(clientId, process.env.GUILD_ID),
        { body: commands }
      );
      console.log("✅ Komutlar sunucuya (guild) yüklendi. Discord'u yeniden başlatman gerekebilir (Ctrl+R).");
    } else {
      // Global yükleme (tüm sunucularda, yayılması ~1 saat sürebilir)
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log("✅ Komutlar global olarak yüklendi (yayılması biraz zaman alabilir).");
    }
  } catch (err) {
    console.error("❌ Komutlar yüklenirken hata oluştu:", err.message);
    if (err.code === 50035 || err.rawError) {
      console.error("   -> CLIENT_ID'nin doğru olduğundan ve token'ın bu uygulamaya ait olduğundan emin ol.");
    }
    process.exit(1);
  }
})();
