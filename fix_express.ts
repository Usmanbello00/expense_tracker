import fs from 'fs';

function fixServer() {
  let content = fs.readFileSync('server.ts', 'utf-8');
  
  // Make express handlers async
  content = content.replace(/app\.([a-z]+)\((['"`][^'"`]+['"`]),\s*(\([^\)]+\)\s*=>)/g, 'app.$1($2, async $3');
  // It might be `(req, res)`
  content = content.replace(/=>\s*\{/g, '=> {'); // normalize

  // Fix .find() and .map() and .filter() on awaited promises
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.find/g, '(await $1).find');
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.filter/g, '(await $1).filter');
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.map/g, '(await $1).map');

  // Fix plan resolution
  content = content.replace(/await db\.getUser\(([^)]+)\)\?\.plan/g, '(await db.getUser($1))?.plan');

  fs.writeFileSync('server.ts', content, 'utf-8');
}

function fixBot() {
  let content = fs.readFileSync('server/bot.ts', 'utf-8');

  // Fix .find() and .map() and .filter() on awaited promises
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.find/g, '(await $1).find');
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.filter/g, '(await $1).filter');
  content = content.replace(/await\s+([a-zA-Z0-9_\.]+\((.*?)\))\.map/g, '(await $1).map');

  // ensure async functions
  content = content.replace(/export function generateFinancialReport/g, 'export async function generateFinancialReport');
  
  // Actually handleCommand might need to be async but bot is largely async
  content = content.replace(/export function processTelegramMessage/g, 'export async function processTelegramMessage');
  content = content.replace(/export async function processTelegramMessage/g, 'export async function processTelegramMessage'); // dedupe

  fs.writeFileSync('server/bot.ts', content, 'utf-8');
}

fixServer();
fixBot();

console.log("Fixed Awaits on chained arrays and Express router")
