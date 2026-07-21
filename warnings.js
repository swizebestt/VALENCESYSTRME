const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "..", "warnings.json");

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

function addWarning(guildId, userId, reason) {
  const data = loadData();
  if (!data[guildId]) data[guildId] = {};
  if (!data[guildId][userId]) data[guildId][userId] = [];
  data[guildId][userId].push({ reason, date: new Date().toISOString() });
  saveData(data);
  return data[guildId][userId].length;
}

function getWarnings(guildId, userId) {
  const data = loadData();
  return (data[guildId] && data[guildId][userId]) || [];
}

function clearWarnings(guildId, userId) {
  const data = loadData();
  if (data[guildId]) delete data[guildId][userId];
  saveData(data);
}

module.exports = { addWarning, getWarnings, clearWarnings };
