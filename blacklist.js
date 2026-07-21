const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "..", "blacklist.json");

function loadData() {
  if (!fs.existsSync(filePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
}

function saveData(data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function addToBlacklist(guildId, userId, reason, addedBy) {
  const data = loadData();
  if (!data[guildId]) data[guildId] = {};
  data[guildId][userId] = {
    reason: reason || "Sebep belirtilmedi",
    addedBy,
    date: new Date().toISOString(),
  };
  saveData(data);
}

function removeFromBlacklist(guildId, userId) {
  const data = loadData();
  const existed = !!(data[guildId] && data[guildId][userId]);
  if (data[guildId]) delete data[guildId][userId];
  saveData(data);
  return existed;
}

function isBlacklisted(guildId, userId) {
  const data = loadData();
  return !!(data[guildId] && data[guildId][userId]);
}

function getBlacklistEntry(guildId, userId) {
  const data = loadData();
  return (data[guildId] && data[guildId][userId]) || null;
}

function listBlacklist(guildId) {
  const data = loadData();
  const entries = data[guildId] || {};
  return Object.entries(entries).map(([userId, info]) => ({ userId, ...info }));
}

module.exports = {
  addToBlacklist,
  removeFromBlacklist,
  isBlacklisted,
  getBlacklistEntry,
  listBlacklist,
};
