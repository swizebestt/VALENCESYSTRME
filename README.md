# Türkçe Discord Moderasyon Botu

Küfür filtresi + Anti-Nuke (sunucu patlatma koruması) + Anti-Raid (toplu katılım koruması) + temel moderasyon komutları içeren, discord.js v14 ile yazılmış bir bot.

## Özellikler

- **Küfür filtresi**: Mesajları anlık tarar, harf oynamalarını (a4, s5, ş→s vb.) ve harf tekrarlarını da yakalar. Küfürlü mesaj silinir, kullanıcı uyarılır; belirlenen uyarı sayısına ulaşınca otomatik susturulur.
- **Anti-Nuke**: Kısa süre içinde art arda kanal/rol silme, toplu ban/kick, webhook oluşturma gibi "sunucu patlatma" belirtileri tespit edilirse, işlemi yapan kişi **otomatik banlanır**. Audit log üzerinden gerçek faili bulur (bot üzerinden yapılsa bile).
- **Anti-Raid**: Kısa sürede çok fazla kişi katılırsa sunucuyu otomatik kilitler (mesaj atma yetkisini kapatır) veya yeni açılmış hesapları atar.
- **Moderasyon komutları**: `/ban`, `/kick`, `/timeout`, `/warn`, `/uyarilar`, `/uyari-temizle`, `/clear`, `/lockdown-kaldir`.
- **Kara liste (blacklist)**: `/blacklist-ekle`, `/blacklist-kaldir`, `/blacklist-liste`. Kara listeye alınan biri sunucuya (tekrar) girmeye çalışırsa otomatik banlanır/atılır — hâlâ sunucudaysa komut çalıştığı an hemen cezalandırılır.
- **Rol yönetimi**: `/rol-ver`, `/rol-al`.
- **Kapsamlı loglama**: Ban/yasak kaldırma, kick, timeout (susturma/kaldırma), ses kanalı giriş-çıkış-geçiş ve sunucu susturma/sağırlaştırma — hem bot komutlarıyla hem de Discord'un kendi arayüzünden manuel yapılan işlemler için otomatik olarak log kanalına düşer.
- **Loglama**: Tüm otomatik ve manuel moderasyon işlemleri belirlediğin log kanalına düşer.

## Kurulum

1. **Node.js 18+ kurulu olmalı.**

2. Bağımlılıkları yükle:
   ```bash
   npm install
   ```

3. Discord Developer Portal'dan (https://discord.com/developers/applications) bir uygulama/bot oluştur:
   - **Bot** sekmesinden token al.
   - **Privileged Gateway Intents** kısmından şunları aç: `SERVER MEMBERS INTENT` ve `MESSAGE CONTENT INTENT`.
   - **OAuth2 > URL Generator**'dan `bot` ve `applications.commands` scope'larını seç, izin olarak en azından şunları ver: Ban Members, Kick Members, Moderate Members, Manage Messages, Manage Roles, Manage Channels, Manage Webhooks, View Audit Log.
   - Oluşan linkle botu sunucuna ekle.

4. `.env.example` dosyasını `.env` olarak kopyala ve doldur:
   ```bash
   cp .env.example .env
   ```
   - `DISCORD_TOKEN`: Bot token'ın
   - `CLIENT_ID`: Uygulamanın Application ID'si
   - `GUILD_ID`: (opsiyonel, test için) komutların anında yüklenmesini istediğin sunucunun ID'si

5. `config.js` dosyasında `logChannelId` alanını kendi log kanalının ID'siyle değiştir. İstersen `whitelistRoleIds` / `whitelistUserIds` alanlarına dokunulmasını istemediğin yetkilileri ekle.

6. Slash komutlarını yükle:
   ```bash
   npm run deploy
   ```

7. Botu başlat:
   ```bash
   npm start
   ```

## Botun rolü sıralaması

Anti-nuke ve moderasyon komutlarının çalışabilmesi için **botun rolü, ban/kick/timeout atmak istediğin herkesin rolünden yukarıda** olmalı (sunucu ayarları > roller kısmından sürükleyerek en üstlere yakın bir yere taşı).

## Küfür listesini güncelleme

`utils/badwords.js` dosyasını açıp listeye kelime ekleyip çıkarman yeterli, kod tarafında değişiklik yapmana gerek yok. Değişiklikten sonra botu yeniden başlat.

## Ayarları değiştirme

Tüm hassas ayarlar `config.js` içinde:
- `antiNuke`: kaç saniyede kaç işlem tetiklenirse ban atılacağı
- `antiRaid`: kaç saniyede kaç kişi katılırsa raid alarmı verileceği
- `profanityFilter`: kaç uyarıdan sonra otomatik susturma yapılacağı
- `blacklist`: kara listeye alınan biri katılırsa banlanacak mı atılacak mı (`action: "ban" | "kick"`)
- `logs`: `bans`, `kicks`, `timeouts`, `voice` — her birini ayrı ayrı açıp kapatabilirsin

## Sorun Giderme

Bot artık başlarken `.env` dosyanı ve ayarlarını kontrol edip, bir şey eksik/yanlışsa tam olarak ne yapman gerektiğini konsola yazıyor (discord.js'in anlaşılması zor hataları yerine). Yine de en sık karşılaşılan durumlar:

- **"TokenInvalid" / "invalid token" hatası**: Genelde token'ın yanlış olmasından değil, `.env` dosyasının `index.js` ile **aynı klasörde olmamasından** kaynaklanır (örn. zip'i açınca `discord-mod-bot\discord-mod-bot` gibi iç içe klasör oluşmuşsa). Bu sürüm `.env`'i her zaman `index.js`'in bulunduğu klasöre göre okuyacak şekilde düzeltildi, yine de `.env` dosyasının doğru klasörde olduğunu kontrol et.
- **Zip'i açtıktan sonra iç içe klasör oluşması**: Windows'ta zip'e sağ tıklayıp "Tümünü Ayıkla" dediğinde bazen `..\discord-mod-bot\discord-mod-bot\` şeklinde bir klasör oluşur. `cmd`de `dir` yazarak `index.js`, `package.json` ve `.env` dosyalarının **hepsinin aynı ekranda** göründüğü klasörde olduğundan emin ol.
- **`.env` yerine `.env.txt` oluşması**: Windows dosya uzantılarını gizler. Dosya Gezgini > Görünüm > "Dosya adı uzantıları" kutusunu işaretleyip kontrol et.
- **`npm start` sonrası hiçbir şey olmuyor**: `node_modules` klasörü var mı kontrol et (`dir node_modules`), yoksa `npm install` çalıştır.
- **Slash komutları Discord'da görünmüyor**: `npm run deploy` çalıştırdıktan sonra Discord'u tamamen kapatıp aç (Ctrl+R yeterli olmayabilir), guild bazlı yüklemede birkaç saniye, global yüklemede ise yayılması ~1 saat sürebilir.

## Notlar / Sınırlamalar

- Anti-nuke, Discord'un **audit log** kayıtlarına dayanır; bu nedenle işlemler saniyeler içinde algılanır (anlık değil, çok kısa bir gecikme olabilir).
- Uyarılar `warnings.json` dosyasında saklanır, bot yeniden başlasa da kaybolmaz.
- Bot, kendisinden **daha yüksek yetkili/role sahip** birini banlayamaz/atamaz — bu Discord'un kendi kısıtlamasıdır.
- Bu bot tek bir sunucu için düşünülerek yazıldı; birden fazla sunucuda farklı ayarlarla kullanmak istersen `config.js`'i sunucu ID'sine göre okuyacak şekilde genişletmek gerekir (istersen bunu da ekleyebilirim).
