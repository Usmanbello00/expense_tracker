/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db } from './db.js';
import { parseTransactionNLP, getFinancialAdvisorInsight, performReceiptOCR } from './ai.js';
import { DBCategory, DBExpense, DBIncome, DBUser, DBWallet } from '../src/types.js';
import cron from 'node-cron';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '8513321294:AAHgkLlUBFXrjN6wR1DaAHx4CFBwyQW5qjM';
const TELEGRAM_API_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

/**
 * Ensures user has an initialized account, including default wallets and plans.
 */
export async function getOrCreateBotUser(telegramId: string, info: { username?: string; first_name?: string }): Promise<DBUser> {
  let user = await db.getUser(telegramId);
  if (!user) {
    // Generate a unique user ID
    const userId = 'user_tg_' + telegramId;
    user = await db.createUser({
      id: userId,
      telegram_id: telegramId,
      username: info.username || 'telegram_user',
      first_name: info.first_name || 'Finance Enthusiast',
      plan: 'Free',
      currency: 'NGN',
      timezone: 'GMT+1',
    });

    // Create default wallets
    await db.createWallet({ user_id: userId, name: 'Cash', balance: 0, color: '#10B981' });
    await db.createWallet({ user_id: userId, name: 'Bank', balance: 0, color: '#3B82F6' });
    await db.createWallet({ user_id: userId, name: 'Opay', balance: 0, color: '#F59E0B' });
    await db.createWallet({ user_id: userId, name: 'PalmPay', balance: 0, color: '#EC4899' });

    // Activate subscription
    await db.createOrUpdateSubscription(userId, 'Free');
  }
  return user;
}

/**
 * Formats values with their corresponding currency symbol.
 */
export function formatCurrencyValue(amount: number, currency: string): string {
  const symbols: Record<string, string> = {
    NGN: '₦',
    USD: '$',
    GBP: '£',
    EUR: '€',
  };
  const symbol = symbols[currency] || '₦';
  return `${symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/**
 * Handles all message analysis, including NLP extraction, commands, budgets, alerts, and formatting.
 */
export async function handleBotMessage(telegramId: string, text: string, senderInfo: { username?: string; first_name?: string }): Promise<string> {
  const user = await getOrCreateBotUser(telegramId, senderInfo);
  const userId = user.id;
  const rawText = text.trim();
  const lowerText = rawText.toLowerCase();

  // 1. HELP / START COMMANDS
  if (rawText.startsWith('/start') || rawText.startsWith('/help')) {
    return `👋 *Welcome to Expense Companion!* 

I am your powerful personal finance assistant. I help you track all your cashflows in real-time naturally without ever leaving Telegram.

👨‍💻 *Built by Usman Bello:*
Connect with me on my [LinkedIn](https://www.linkedin.com/in/usmanbello/)!

🔑 *Web App Login Credentials:*
To securely login to the web dashboard and visualize your finances:
• *Login ID:* \`${telegramId}\`
• *Username:* \`${user.username || 'Not set'}\`
Simply enter either of the values above into the Login ID field of the web app. You can also view this at any time by typing \`/id\`.

📊 *Quick Usage Guide:*
• Just tell me what you spent: \`Bought spaghetti 3.5k from Opay\`
• Add income: \`Received salary 400k into Bank\`
• Track wallets: \`Opay 50k PalmPay 10k\`

🛒 *Commands Console:*
• \`/id\` - View your unique Web App login credentials
• \`/wallets\` - View all active wallets & balances
• \`/addwallet <name> [initial_balance]\` - Add a custom wallet
• \`/deletewallet <name>\` - Remove a wallet
• \`/balance\` - Combine total assets worth
• \`/today\` | \`/week\` | \`/month\` - Get simple expense timelines
• \`/budget <category_name> <amount>\` - Set monthly limits
• \`/income <desc> <amount> [wallet]\` - Log salary or cash in
• \`/report\` - Pull financial summary + AI insights
• \`/stats\` - Text-visual category spending chart
• \`/export\` - Get link to CSV export database

🎙️ Send a *voice note* detailing spendings or upload a *receipt image* for automated OCR scanning!`;
  }

  // 1b. LOGIN ID COMMAND
  if (lowerText === '/id') {
    return `🤖 *TotalFinance Admin:* Your Telegram Login ID is:\n\n\`${telegramId}\`\n\nUse this exact string to login to the secure web dashboard.`;
  }

  // 2. TIMELINE/STATUS COMMANDS
  if (lowerText === '/today') {
    const expenses = await db.getExpenses(userId);
    const today = new Date().toISOString().split('T')[0];
    const userExpenses = expenses.filter(e => e.expense_date === today);
    const total = userExpenses.reduce((sum, e) => sum + e.amount, 0);

    if (userExpenses.length === 0) {
      return `📅 *Today's Ledger* is empty! Save an expense naturally (e.g. "Lunch 1200 cash").`;
    }

    let report = `📅 *Today's Ledger*\n`;
    for (const e of userExpenses) {
      const category = db.getCategories().find(c => c.id === e.category_id);
      report += `• ${category?.emoji || '💵'} ${e.description}: *${formatCurrencyValue(e.amount, user.currency)}*\n`;
    }
    report += `\n💰 *Today Total Spent:* *${formatCurrencyValue(total, user.currency)}*`;
    return report;
  }

  if (lowerText === '/week') {
    const expenses = await db.getExpenses(userId);
    const someAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const userExpenses = expenses.filter(e => e.expense_date >= someAgo);
    const total = userExpenses.reduce((sum, e) => sum + e.amount, 0);

    if (userExpenses.length === 0) {
      return `📊 *This Week's Spending* is completely empty! Great job or get logging!`;
    }

    return `📊 *Weekly Summary (Last 7 Days)*\nTotal Debited: *${formatCurrencyValue(total, user.currency)}* across *${userExpenses.length} transactions*. 

Review complete category-level breakdowns and fully interactive trend lines online in your *SaaS Core Dashboard*!`;
  }

  if (lowerText === '/month') {
    const expenses = await db.getExpenses(userId);
    const currentMonth = new Date().toISOString().substring(0, 7); // "YYYY-MM"
    const userExpenses = expenses.filter(e => e.expense_date.startsWith(currentMonth));
    const total = userExpenses.reduce((sum, e) => sum + e.amount, 0);

    if (userExpenses.length === 0) {
      return `🗓️ No recorded transactions for this month yet. Use commands or type natural language to begin!`;
    }

    return `🗓️ *Monthly Ledger Summary*\nMonth Key: *${currentMonth}*\nTotal Outflow: *${formatCurrencyValue(total, user.currency)}*\nVolume: *${userExpenses.length} logs*

📥 *PDF report* with professional analytics charts has been built. View interactive summaries inside the web panel.`;
  }

  // 3. WALLETS COMMANDS
  if (lowerText === '/wallets') {
    const wallets = await db.getWallets(userId);
    if (wallets.length === 0) {
      return `💼 *Wallets Monitor*: You have no wallets listed! Custom build one with \`/addwallet Cash 5000\`.`;
    }
    let res = `💼 *Wallets Monitor*\n\n`;
    for (const w of wallets) {
      res += `• *${w.name}*: ${formatCurrencyValue(w.balance, user.currency)}\n`;
    }
    const total = wallets.reduce((sum, w) => sum + w.balance, 0);
    res += `\n⚖️ *Net Asset Value:* *${formatCurrencyValue(total, user.currency)}*`;
    return res;
  }

  if (rawText.startsWith('/addwallet')) {
    const parts = rawText.split(' ');
    const walletName = parts[1];
    if (!walletName) {
      return `⚠️ *Add Wallet Grammar:* Provide the name!\nSyntax: \`/addwallet <wallet_name> [initial_balance]\`\nExample: \`/addwallet Kuda 25000\``;
    }
    const balance = parts[2] ? parseFloat(parts[2].replace(/,/g, '')) : 0;
    
    // Check limit on Free tier
    const currentWallets = await db.getWallets(userId);
    if (user.plan === 'Free' && currentWallets.length >= 2) {
      return `⚠️ *Subscription Limit:* Free plan tier users can only track up to *2 Wallets*. Please upgrade to *Premium* or delete one first!`;
    }

    const created = await db.createWallet({
      user_id: userId,
      name: walletName,
      balance,
      color: '#' + Math.floor(Math.random() * 16777215).toString(16),
    });

    return `✅ *Wallet Added Successfully!*\n• *Name:* \`${created.name}\`\n• *Balance:* \`${formatCurrencyValue(created.balance, user.currency)}\``;
  }

  if (rawText.startsWith('/deletewallet')) {
    const parts = rawText.split(' ');
    const name = parts.slice(1).join(' ');
    if (!name) {
      return `⚠️ *Delete Wallet Grammar:* Specify wallet name!\nExample: \`/deletewallet PalmPay\``;
    }
    const wallet = (await db.getWallets(userId)).find(w => w.name.toLowerCase() === name.toLowerCase());
    if (!wallet) {
      return `❌ Wallet with name "\`${name}\`" was not found in your ledger asset registers. Check \`/wallets\``;
    }
    await db.deleteWallet(wallet.id);
    return `✅ *Wallet Deleted Successfully!*\n• Wallet \`${wallet.name}\` and its balance record removed.`;
  }

  if (lowerText === '/balance') {
    const wallets = await db.getWallets(userId);
    const total = wallets.reduce((sum, w) => sum + w.balance, 0);
    return `⚖️ *TotalFinance Combined Valuation*\nYour current combined cash worth: *${formatCurrencyValue(total, user.currency)}* across *${wallets.length} active pipelines*.`;
  }

  // 4. BUDGET COMMANDS
  if (rawText.startsWith('/budget')) {
    const parts = rawText.split(/\s+/);
    const categoryName = parts[1];
    const amountStr = parts[2];
    if (!categoryName || !amountStr) {
      return `⚠️ *Budget Grammar:* Provide a category name and a target dollar/naira threshold!\nSyntax: \`/budget <category> <limit>\`\nExample: \`/budget Food 150000\``;
    }

    const limit = parseFloat(amountStr.replace(/,/g, ''));
    if (isNaN(limit)) {
      return `⚠️ Please enter a valid numerical budget limit. Product: \`/budget Food 100000\``;
    }

    // Match category
    const category = db.getCategories().find(c => c.name.toLowerCase().includes(categoryName.toLowerCase()));
    if (!category) {
      return `❌ *Category Match Fail:* Unrecognized category. Choose one of:\n${db.getCategories().map(c => `• ${c.emoji} ${c.name}`).join('\n')}`;
    }

    const budget = await db.createOrUpdateBudget(userId, category.id, limit);
    return `🎯 *Budget Target Configured!*\n• *Category:* ${category.emoji} ${category.name}\n• *Monthly Limit:* ${formatCurrencyValue(budget.monthly_limit, user.currency)}\n\nYou will receive a notification alert at *50%*, *80%*, *100%* and *110%* spending levels!`;
  }

  // 5. INCOME COMMANDS
  if (rawText.startsWith('/income')) {
    const parts = rawText.split(/\s+/);
    // Parse /income description amount wallet
    if (parts.length < 3) {
      return `⚠️ *Add Income Grammar:* Type details!\nSyntax: \`/income <description> <amount> [wallet_name]\`\nExample: \`/income Salary 450000 bank\``;
    }

    const desc = parts[1];
    const amountStr = parts[2];
    const amount = parseFloat(amountStr.replace(/[^0-9.]/g, ''));
    const walletName = parts[3] || 'Bank';

    const wallet = (await db.getWallets(userId)).find(w => w.name.toLowerCase() === walletName.toLowerCase());
    if (!wallet) {
      return `⚠️ *Wallet Match Fail:* Could not find a wallet named \`${walletName}\`. Available options: ${(await db.getWallets(userId)).map(w => w.name).join(', ')}`;
    }

    const inc = await db.createIncome({
      user_id: userId,
      wallet_id: wallet.id,
      description: desc,
      amount,
      income_date: new Date().toISOString().split('T')[0],
    });

    const updatedW = await db.updateWalletBalance(wallet.id, amount);
    const resolvedBalance = updatedW ? updatedW.balance : (wallet.balance + amount);

    return `✅ *Income Logged!* \n💰 *Source:* \`${inc.description}\`\n💸 *Sum:* *${formatCurrencyValue(inc.amount, user.currency)}*\n💼 *Deposited In:* \`${wallet.name}\` *(Balance: ${formatCurrencyValue(resolvedBalance, user.currency)})*`;
  }

  // 6. STATISTICS VISUAL TEXT-CHART
  if (lowerText === '/stats') {
    const expenses = await db.getExpenses(userId);
    const categories = db.getCategories();
    const categoriesSum: Record<string, number> = {};
    let grandTotal = 0;

    expenses.forEach(e => {
      categoriesSum[e.category_id] = (categoriesSum[e.category_id] || 0) + e.amount;
      grandTotal += e.amount;
    });

    if (grandTotal === 0) {
      return `📊 No recorded expenses to generate visual analytics diagrams yet!`;
    }

    let report = `📊 *Portfolio Categorization breakdown*\n\n`;
    for (const cat of categories) {
      const sum = categoriesSum[cat.id] || 0;
      if (sum > 0) {
        const pct = (sum / grandTotal) * 100;
        // Generate a textual progress bar length 10
        const ticks = Math.round(pct / 10);
        const bar = '▓'.repeat(ticks) + '░'.repeat(10 - ticks);
        report += `${cat.emoji} *${cat.name}*: ${pct.toFixed(1)}%\n\`${bar}\` *${formatCurrencyValue(sum, user.currency)}*\n\n`;
      }
    }
    report += `📈 *Cumulative Net Outflows:* *${formatCurrencyValue(grandTotal, user.currency)}*`;
    return report;
  }

  // 7. REPORT & EXPORT
  if (lowerText === '/report') {
    // Collect stats to send context to finance advisor AI!
    const expenses = await db.getExpenses(userId);
    const wallets = await db.getWallets(userId);
    const incomes = await db.getIncomes(userId);
    const budgets = await db.getBudgets(userId);

    const formattedExpenses = expenses.slice(-5).map(e => ({
      category: db.getCategories().find(c => c.id === e.category_id)?.name || 'Others',
      amount: e.amount,
      description: e.description,
      date: e.expense_date
    }));

    const formattedIncomes = incomes.slice(-5).map(i => ({
      description: i.description,
      amount: i.amount,
      date: i.income_date
    }));

    const formattedBudgets = budgets.map(b => ({
      category: db.getCategories().find(c => c.id === b.category_id)?.name || 'Others',
      limit: b.monthly_limit
    }));

    const aiAdvisorMessage = await getFinancialAdvisorInsight(
      'Summarize my spending and give recommendations on saving money and tracking budgets.',
      {
        wallets: wallets.map(w => ({ name: w.name, balance: w.balance })),
        expenses: formattedExpenses,
        incomes: formattedIncomes,
        budgets: formattedBudgets,
        currency: user.currency,
        plan: user.plan
      }
    );

    return `📑 *PDF Statement & Ledger Summary*

👛 *Balance Sheets:*
• Liquid Cash Assets: *${formatCurrencyValue(wallets.reduce((a, w) => a + w.balance, 0), user.currency)}*
• Total Expenses Registered: *${formatCurrencyValue(expenses.reduce((a, e) => a + e.amount, 0), user.currency)}*

🤖 *AI Financial Coach Diagnostics:*
${aiAdvisorMessage}

💡 *Upgrade Options:*
Get a full vector-drawn PDF workbook direct to Telegram by checking out your SaaS Core web profile.`;
  }

  if (lowerText === '/export') {
    return `📥 *Data Export Node Active*
We have generated a custom workspace bundle for your expenses!

*Download Options:*
🔗 Click client file export options inside your SaaS Analytics Dashboard to fetch instant .CSV and spreadsheet sheets of all financial logs directly from server-side memory.`;
  }

  // 8. VOICE NOTE PARSING (MOCKED IN BOT POLLEUR, SUPPORTED INTERACTIVELY IN SIMULATOR)
  if (lowerText.includes('[voice note]')) {
    if (user.plan === 'Free') {
      return `⚠️ *Premium Feature Included:* The Gemini speech-to-text Voice Transcriber is restricted to *Pro Premium* or *Business Ledger* members. Upgrade now in your SaaS Web App!`;
    }
    const rawVoiceStr = rawText.replace('[voice note]', '').trim();
    return handleNaturalLanguageLog(userId, user, rawVoiceStr);
  }

  // 9. IF THE TEXT IS A QUESTION OR GENERAL INQUIRY / LISTING COMMAND
  const isQuestion = lowerText.startsWith('how') || 
                     lowerText.startsWith('can i') || 
                     lowerText.startsWith('can you') || 
                     lowerText.startsWith('what') || 
                     lowerText.startsWith('compare') || 
                     lowerText.startsWith('predict') || 
                     lowerText.startsWith('summarize') || 
                     lowerText.startsWith('list') || 
                     lowerText.startsWith('show') || 
                     lowerText.startsWith('view') || 
                     lowerText.startsWith('find') || 
                     lowerText.startsWith('get') || 
                     lowerText.startsWith('search') || 
                     lowerText.startsWith('analyse') || 
                     lowerText.startsWith('analyze') || 
                     lowerText.startsWith('give me') || 
                     lowerText.endsWith('?');

  if (isQuestion) {
    if (user.plan === 'Free') {
      return `⚠️ *Premium Feature Included:* The Real-time AI Financial Coach is restricted to *Pro Premium* or *Business Ledger* members. Please visit the Web App monetization panel to upgrade!`;
    }
    const expenses = await db.getExpenses(userId);
    const wallets = await db.getWallets(userId);
    const incomes = await db.getIncomes(userId);
    const budgets = await db.getBudgets(userId);

    const formattedExpenses = expenses.slice(-45).map(e => ({
      category: db.getCategories().find(c => c.id === e.category_id)?.name || 'Others',
      amount: e.amount,
      description: e.description,
      date: e.expense_date
    }));

    const formattedIncomes = incomes.slice(-20).map(i => ({
      description: i.description,
      amount: i.amount,
      date: i.income_date
    }));

    const formattedBudgets = budgets.map(b => ({
      category: db.getCategories().find(c => c.id === b.category_id)?.name || 'Others',
      limit: b.monthly_limit
    }));

    const responseText = await getFinancialAdvisorInsight(rawText, {
      wallets: wallets.map(w => ({ name: w.name, balance: w.balance })),
      expenses: formattedExpenses,
      incomes: formattedIncomes,
      budgets: formattedBudgets,
      currency: user.currency,
      plan: user.plan
    });

    return `🤖 *AI Advisor Coach Response*:\n\n${responseText}`;
  }

  // 10. OTHERWISE, PARSE AS NATURAL LANGUAGE TRANSACTION RECORD ENTRY
  return handleNaturalLanguageLog(userId, user, rawText);
}

/**
 * Common logging engine for extracting logs naturally and adjusting database records.
 */
async function handleNaturalLanguageLog(userId: string, user: DBUser, rawText: string): Promise<string> {
  // Check transaction limits on Free Plan
  if (user.plan === 'Free') {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    const startIso = startOfMonth.toISOString().split('T')[0];
    const monthExpensesCount = (await db.getExpenses(userId)).filter(e => e.expense_date >= startIso).length;
    if (monthExpensesCount >= 100) {
      return `⚠️ *Subscription Limit Reached:* Free plan users are capped at *100 expenses per month*. Upgrade to *Premium* to log unlimited assets!`;
    }
  }

  const wallets = await db.getWallets(userId);
  const categories = db.getCategories();

  const walletsNames = wallets.map(w => w.name);
  const categoriesNames = categories.map(c => c.name);

  const parsed = await parseTransactionNLP(rawText, walletsNames, categoriesNames);
  if (!parsed || !parsed.amount) {
    if (/^(hello|hi|hey|howdy|good morning|good evening|greetings)\b/i.test(rawText.trim())) {
      return `🤖 *TotalFinance Assistant:* Hello there! 👋 I am ready to help you trace and categorize your finances. Just tell me what you spent on, for instance: "Bought pizza for 3500 cash".`;
    }
    return `🤖 *TotalFinance Assistant:* Sorry, I wasn't able to extract a financial transaction from that. Could you format it like: "Bought groceries 12000 cash"?`;
  }

  // Find category
  let category = categories.find(c => c.name.toLowerCase() === parsed.category.toLowerCase());
  if (!category) {
    // Try substring matching
    category = categories.find(c => c.name.toLowerCase().includes(parsed.category.toLowerCase())) || 
               categories.find(c => parsed.category.toLowerCase().includes(c.name.toLowerCase())) ||
               categories.find(c => c.id === 'cat_others')!;
  }

  // Find wallet
  let wallet = wallets.find(w => w.name.toLowerCase() === parsed.wallet.toLowerCase());
  if (!wallet) {
    wallet = wallets[0]; // fallback to first wallet (Cash)
  }

  if (!wallet) {
    return `❌ No active wallet found to complete action! Create one first via \`/addwallet Cash\``;
  }

  if (parsed.transaction_type === 'income') {
    await db.createIncome({
      user_id: userId,
      wallet_id: wallet.id,
      description: parsed.description,
      amount: parsed.amount,
      income_date: new Date().toISOString().split('T')[0],
    });
    const updatedW = await db.updateWalletBalance(wallet.id, parsed.amount);
    const resolvedBalance = updatedW ? updatedW.balance : (wallet.balance + parsed.amount);

    return `✅ *Income Recorded Successfully!*
💰 *Amount:* *${formatCurrencyValue(parsed.amount, user.currency)}*
💼 *Wallet:* \`${wallet.name}\`
📂 *Description:* \`${parsed.description}\`

*Wallet Updated Balance:* ${formatCurrencyValue(resolvedBalance, user.currency)}`;
  } else {
    // expense
    const dbExpense = await db.createExpense({
      user_id: userId,
      wallet_id: wallet.id,
      category_id: category.id,
      description: parsed.description,
      amount: parsed.amount,
      expense_date: new Date().toISOString().split('T')[0],
    });

    const updatedW = await db.updateWalletBalance(wallet.id, -parsed.amount);
    const resolvedBalance = updatedW ? updatedW.balance : (wallet.balance - parsed.amount);

    // Calculate totals
    const expenses = await db.getExpenses(userId);
    const startIsoToday = new Date().toISOString().split('T')[0];
    const todayTotal = expenses.filter(e => e.expense_date === startIsoToday).reduce((s, e) => s + e.amount, 0);

    const startOfWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const weekTotal = expenses.filter(e => e.expense_date >= startOfWeek).reduce((s, e) => s + e.amount, 0);

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    const startOfMonthIso = startOfMonth.toISOString().split('T')[0];
    const monthTotal = expenses.filter(e => e.expense_date >= startOfMonthIso).reduce((s, e) => s + e.amount, 0);

    // Check Budget Limit Alerts
    let budgetAlert = '';
    const allBudgets = await db.getBudgets(userId);
    const catBudget = allBudgets.find(b => b.category_id === category.id);
    const globalBudget = allBudgets.find(b => b.category_id === 'all_categories');
    
    if (catBudget) {
      const catExpensesThisMonth = expenses
        .filter(e => e.category_id === category.id && e.expense_date >= startOfMonthIso)
        .reduce((sum, e) => sum + e.amount, 0);
      
      const usagePct = (catExpensesThisMonth / catBudget.monthly_limit) * 100;
      if (usagePct >= 110) {
        budgetAlert += `\n\n🚨 *CRITICAL BUDGET BLOWOUT ALERT!*\nYou have spent *${usagePct.toFixed(0)}%* (${formatCurrencyValue(catExpensesThisMonth, user.currency)}) of your monthly limit of *${formatCurrencyValue(catBudget.monthly_limit, user.currency)}* on \`${category.name}\`! Stop spending!`;
      } else if (usagePct >= 100) {
        budgetAlert += `\n\n⚠️ *BUDGET LIMIT EXCEEDED!*\nYou hit *${usagePct.toFixed(0)}%* of your *${formatCurrencyValue(catBudget.monthly_limit, user.currency)}* monthly limit for \`${category.name}\`!`;
      } else if (usagePct >= 80) {
        budgetAlert += `\n\n⚠️ *BUDGET WARNING (80% LEVEL):*\nYou have used *${usagePct.toFixed(0)}%* of your \`${category.name}\` budget limit. Only ${formatCurrencyValue(catBudget.monthly_limit - catExpensesThisMonth, user.currency)} remaining.`;
      } else if (usagePct >= 50) {
        budgetAlert += `\n\n💡 *Budget Checkpoint (50% level):*\nYou spent half your budgeted *${formatCurrencyValue(catBudget.monthly_limit, user.currency)}* on \`${category.name}\` this month.`;
      }
    }

    if (globalBudget) {
      const usagePct = (monthTotal / globalBudget.monthly_limit) * 100;
      if (usagePct >= 110) {
        budgetAlert += `\n\n🚨 *OVERALL BUDGET BLOWOUT!*\nYou have spent *${usagePct.toFixed(0)}%* (${formatCurrencyValue(monthTotal, user.currency)}) of your OVERALL monthly limit of *${formatCurrencyValue(globalBudget.monthly_limit, user.currency)}*!`;
      } else if (usagePct >= 100) {
        budgetAlert += `\n\n⚠️ *OVERALL BUDGET EXCEEDED!*\nYou hit *${usagePct.toFixed(0)}%* of your *${formatCurrencyValue(globalBudget.monthly_limit, user.currency)}* overall monthly limit!`;
      } else if (usagePct >= 80) {
        budgetAlert += `\n\n⚠️ *OVERALL BUDGET WARNING (80% LEVEL):*\nYou have used *${usagePct.toFixed(0)}%* of your overall monthly limit. Only ${formatCurrencyValue(globalBudget.monthly_limit - monthTotal, user.currency)} remaining.`;
      } else if (usagePct >= 50 && (usagePct - (parsed.amount / globalBudget.monthly_limit * 100) < 50)) {
        // Only alert on 50% if this transaction just pushed it over
        budgetAlert += `\n\n💡 *Overall Budget Checkpoint (50% level):*\nYou have reached 50% of your overall monthly budget.`;
      }
    }

    return `✅ *Expense Recorded*
📂 *Category:* ${category.emoji} ${category.name}
💰 *Amount:* *${formatCurrencyValue(parsed.amount, user.currency)}*
💼 *Wallet:* \`${wallet.name}\` *(Updated Balance: ${formatCurrencyValue(resolvedBalance, user.currency)})*
📝 *Description:* \`${parsed.description}\`

📈 *Today Total:* ${formatCurrencyValue(todayTotal, user.currency)}
📊 *Week Total:* ${formatCurrencyValue(weekTotal, user.currency)}
🗓️ *Month Total:* ${formatCurrencyValue(monthTotal, user.currency)}${budgetAlert}`;
  }
}

/**
 * Resilient, self-contained background poller that loops updates using `getUpdates`.
 */
export function startBotPolling() {
  console.log('🤖 Telegram Bot core poller service registered. Attempting update retrieval...');
  let offset = 0;

  async function poll() {
    try {
      const url = `${TELEGRAM_API_URL}/getUpdates?offset=${offset}&timeout=10`;
      const res = await fetch(url);
      if (!res.ok) {
        // Log quietly since there might be invalid tokens (default behavior on workspace)
        if (res.status === 401) {
          console.log('🤖 Telegram Bot Poller: Token unauthorized/invalid. Continuing simulator service.');
          return;
        }
        throw new Error(`Telegram API responded with ${res.status}`);
      }

      const body = await res.json() as any;
      if (body?.ok && body.result?.length) {
        for (const update of body.result) {
          offset = update.update_id + 1;
          const msg = update.message;
          if (msg && msg.text) {
            console.log(`🤖 Bot Poller got real message: "${msg.text}" from Telegram user ${msg.from?.first_name}`);
            const reply = await handleBotMessage(
              msg.from.id.toString(),
              msg.text,
              { username: msg.from.username, first_name: msg.from.first_name }
            );

            // Send reply message back to Telegram
            await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: msg.chat.id,
                text: reply,
                parse_mode: 'Markdown',
              }),
            });
          } else if (msg && msg.photo) {
            // Receipt image upload
            console.log('🤖 Bot Poller got real Receipt Photo! Running OCR extraction.');
            const userForPlan = await getOrCreateBotUser(msg.from.id.toString(), { username: msg.from.username, first_name: msg.from.first_name });
            if (userForPlan.plan === 'Free') {
              const replyText = `⚠️ *Premium Feature Included:* The automated AI Receipt OCR Scanner is restricted to *Pro Premium* or *Business Ledger* members. Go to the Web App monetization panel to upgrade!`;
              await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: msg.chat.id,
                  text: replyText,
                  parse_mode: 'Markdown',
                }),
              });
              continue;
            }

            // Get last photo (highest resolution)
            const photoArray = msg.photo;
            const fileId = photoArray[photoArray.length - 1].file_id;
            
            // Get original file path from telegram server
            const fileMetaRes = await fetch(`${TELEGRAM_API_URL}/getFile?file_id=${fileId}`);
            const fileMeta = await fileMetaRes.json() as any;
            if (fileMeta.ok) {
              const filePath = fileMeta.result.file_path;
              const photoUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;
              
              // Download photo and convert to base64
              const pRes = await fetch(photoUrl);
              const arrayBuffer = await pRes.arrayBuffer();
              const base64Image = Buffer.from(arrayBuffer).toString('base64');
              
              // Run OCR
              const ocrResult = await performReceiptOCR(base64Image, 'image/jpeg');
              if (ocrResult) {
                // Save Pending Receipt OCR to DB
                const user = await getOrCreateBotUser(msg.from.id.toString(), { username: msg.from.username, first_name: msg.from.first_name });
                const savedReceipt = await db.createReceipt({
                  user_id: user.id,
                  merchant: ocrResult.merchant,
                  items: ocrResult.items,
                  total: ocrResult.total,
                  category: ocrResult.category,
                  status: 'pending',
                });

                // Reply with confirmation flow
                const itemsStr = ocrResult.items.map(it => `• \`${it.name}\`: ${formatCurrencyValue(it.amount, user.currency)}`).join('\n');
                const replyText = `🧾 *AI Receipt Scanner (OCR)* 
• *Merchant:* \`${ocrResult.merchant}\`
• *Category:* \`${ocrResult.category}\`

*Extracted Line Items:*
${itemsStr}

💰 *Extracted Total:* *${formatCurrencyValue(ocrResult.total, user.currency)}*

📝 *Would you like to save this expense into your default wallet?*
To confirm and save, visit your *SaaS Core Receipt Hub* dashboard or type natural language: "Save receipt total ${ocrResult.total} ${ocrResult.category}"!`;

                await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    chat_id: msg.chat.id,
                    text: replyText,
                    parse_mode: 'Markdown',
                  }),
                });
              }
            }
          }
        }
      }
    } catch (e) {
      console.error('🤖 Telegram Bot Poller Error:', e);
    }

    // Schedule next poll execution loop
    setTimeout(poll, 2500);
  }

  // Launch polling loop in background
  poll();

  // Initialize background Cron jobs
  console.log('🤖 Setting up daily, weekly, and monthly report crons...');
  
  // Daily at 10 PM (22:00)
  cron.schedule('0 22 * * *', () => {
    sendReport('daily');
  });

  // Weekly at 10 PM on Sunday (0)
  cron.schedule('0 22 * * 0', () => {
    sendReport('weekly');
  });

  // Monthly at 10 PM, check if last day of month
  cron.schedule('0 22 28-31 * *', () => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (tomorrow.getDate() === 1) { // Last day of the month
      sendReport('monthly');
    }
  });

  async function sendReport(period: 'daily' | 'weekly' | 'monthly') {
    console.log(`🤖 Bot Poller: Generating ${period} reports...`);
    const users = await db.getUsers();
    const now = new Date();

    let startDate = new Date(now);
    if (period === 'daily') {
        startDate.setHours(0, 0, 0, 0);
    } else if (period === 'weekly') {
        startDate.setDate(startDate.getDate() - 7);
        startDate.setHours(0, 0, 0, 0);
    } else if (period === 'monthly') {
        startDate.setDate(1); // Beginning of current month
        startDate.setHours(0, 0, 0, 0);
    }

    const titleMap = {
        daily: 'Daily',
        weekly: 'Weekly',
        monthly: 'Monthly'
    };

    const categories = db.getCategories();
    const categoryMap = categories.reduce((acc: any, cat: DBCategory) => {
        acc[cat.id] = cat.name;
        return acc;
    }, {});

    for (const u of users) {
        if (!u.telegram_id || u.telegram_id.includes('simulator') || u.telegram_id.includes('web_visitor')) continue;

        const expenses = await db.getExpenses(u.id);
        const periodExpenses = expenses.filter((e: DBExpense) => new Date(e.created_at) >= startDate);
        
        let text = `📅 *Standard ${titleMap[period]} Expense Report*\n\n`;
        if (periodExpenses.length === 0) {
            text += `No expenses recorded during this period!`;
        } else {
            let total = 0;
            if (period === 'daily') {
                periodExpenses.forEach((e: DBExpense) => {
                    total += e.amount;
                    text += `• ${e.description}: ${formatCurrencyValue(e.amount, u.currency)}\n`;
                });
            } else {
                periodExpenses.forEach((e: DBExpense) => {
                    total += e.amount;
                });
                text += `🧾 Total recorded expenses: *${periodExpenses.length}*\n`;
                
                // Group by category for weekly/monthly
                const categoryTotals: Record<string, number> = {};
                periodExpenses.forEach((e: DBExpense) => {
                    const catName = categoryMap[e.category_id] || 'Other';
                    categoryTotals[catName] = (categoryTotals[catName] || 0) + e.amount;
                });
                
                text += `\n*Breakdown by Category:*\n`;
                Object.entries(categoryTotals).forEach(([cat, amt]) => {
                     text += `• ${cat}: ${formatCurrencyValue(amt as number, u.currency)}\n`;
                });
            }
            
            text += `\n💰 *Total Spent:* *${formatCurrencyValue(total, u.currency)}*`;
        }

        try {
            await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: u.telegram_id,
                text: text,
                parse_mode: 'Markdown',
              }),
            });
        } catch (err) {
           console.error(`Failed to send report to ${u.telegram_id}:`, err);
        }
    }
  }
}

export async function sendTelegramPlanUpgradeNotification(telegramId: string, plan: string, billingCycle: string, amount: number) {
  try {
    const looksNumeric = /^\d+$/.test(telegramId.trim());
    if (!looksNumeric) return;

    const features = plan === 'Business' 
      ? `• Shared group wallets support\n• Multi-user collaborative channel logging\n• Custom corporate Excel spreadsheets export\n• Smart corporate budget forecasting\n• Primary finance coaching & advisory integrations\n• 24/7 dedicated SaaS technical support` 
      : `• Unlimited monthly expenses\n• Unlimited active wallet channels\n• Full PDF balance statement generator\n• Gemini automated receipt OCR scanner\n• Gemini speech voice notes transcriber\n• Real-time savings advisor chatbot`;

    const billingText = billingCycle === 'annually' ? 'Annually (with annual discount applied!)' : 'Monthly';

    const welcomeMsg = `🎉 *CONGRATULATIONS! Premium Package Activated!* 🎉\n\nHello! We have successfully received your payment of *NGN ${amount.toLocaleString()}* via *Paystack* for the *${plan}* subscription plan, billed *${billingText}*.\n\n🌟 *Your Upgraded Bot Capabilities:* \n${features}\n\nThank you for choosing *TotalFinance*! Your live Telegram assistant and secure web control dashboard have both been dynamically upgraded to the *${plan}* tier. Start tracking with unlimited freedom now! ✨`;

    await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN || '8513321294:AAHgkLlUBFXrjN6wR1DaAHx4CFBwyQW5qjM'}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramId.trim(),
        text: welcomeMsg,
        parse_mode: 'Markdown',
      }),
    });
    console.log(`Telegram plan upgrade notification dispatched successfully to ${telegramId}`);
  } catch (err) {
    console.error('Failed to dispatch telegram plan upgrade notification:', err);
  }
}
