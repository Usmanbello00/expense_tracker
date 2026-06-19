import fs from 'fs';

function fixFile(filePath: string) {
  let content = fs.readFileSync(filePath, 'utf-8');
  
  content = content.replace(/db\.getUsers/g, 'await db.getUsers');
  content = content.replace(/db\.getUser/g, 'await db.getUser');
  content = content.replace(/db\.createUser/g, 'await db.createUser');
  content = content.replace(/db\.updateUser/g, 'await db.updateUser');
  content = content.replace(/db\.deleteUser/g, 'await db.deleteUser');

  content = content.replace(/db\.getWallets/g, 'await db.getWallets');
  content = content.replace(/db\.createWallet/g, 'await db.createWallet');
  content = content.replace(/db\.updateWalletBalance/g, 'await db.updateWalletBalance');
  content = content.replace(/db\.deleteWallet/g, 'await db.deleteWallet');

  content = content.replace(/db\.getExpenses/g, 'await db.getExpenses');
  content = content.replace(/db\.createExpense/g, 'await db.createExpense');

  content = content.replace(/db\.getIncomes/g, 'await db.getIncomes');
  content = content.replace(/db\.createIncome/g, 'await db.createIncome');

  content = content.replace(/db\.getBudgets/g, 'await db.getBudgets');
  content = content.replace(/db\.createOrUpdateBudget/g, 'await db.createOrUpdateBudget');

  content = content.replace(/db\.getSubscription/g, 'await db.getSubscription');
  content = content.replace(/db\.createOrUpdateSubscription/g, 'await db.createOrUpdateSubscription');

  content = content.replace(/db\.getReceipts/g, 'await db.getReceipts');
  content = content.replace(/db\.createReceipt/g, 'await db.createReceipt');
  content = content.replace(/db\.updateReceiptStatus/g, 'await db.updateReceiptStatus');

  content = content.replace(/db\.getReferralsCount/g, 'await db.getReferralsCount');
  content = content.replace(/db\.createReferral/g, 'await db.createReferral');
  
  content = content.replace(/db\.createPayment/g, 'await db.createPayment');

  // Fix where `await await db` might have happened
  content = content.replace(/await await/g, 'await');
  
  // Also we need to make getOrCreateBotUser async.
  content = content.replace(/export function getOrCreateBotUser/g, 'export async function getOrCreateBotUser');
  content = content.replace(/let user = await db\.getUser/g, 'let user = await db.getUser');
  
  // also fix caller of getOrCreateBotUser
  content = content.replace(/const user = getOrCreateBotUser/g, 'const user = await getOrCreateBotUser');
  content = content.replace(/getOrCreateBotUser\(/g, 'await getOrCreateBotUser(');
  content = content.replace(/await await getOrCreateBotUser/g, 'await getOrCreateBotUser');

  fs.writeFileSync(filePath, content, 'utf-8');
}

fixFile('server/bot.ts');
fixFile('server.ts');
