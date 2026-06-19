/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db.ts';
import { startBotPolling, handleBotMessage, formatCurrencyValue, sendTelegramPlanUpgradeNotification } from './server/bot.ts';
import { performReceiptOCR, isAiConfigured } from './server/ai.ts';
import { DBExpense, DBUser, DBWallet, DBIncome, DBBudget, DBOCRReceipt, DBSubscription } from './src/types.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to support large base64 receipt uploads
  app.use(express.json({ limit: '10mb' }));

  // Initialize background Telegram Bot Polling
  try {
    startBotPolling();
  } catch (err) {
    console.error('Failed to boot background Telegram Bot Poller:', err);
  }

  // --- API ROUTING CORE ---

  // Bot Text Simulator endpoint
  app.post('/api/bot/simulate', async (req, res) => {
    const { text, telegram_id, first_name } = req.body;
    if (!telegram_id) {
      return res.status(400).json({ error: 'telegram_id is missing' });
    }
    try {
      const reply = await handleBotMessage(telegram_id, text || '', { first_name: first_name || 'Simulator User' });
      res.json({ reply });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET all users records with calculated metrics
  app.get('/api/users', async (req, res) => {
    try {
      const auth = (req.query.auth as string || '').trim().toLowerCase();
      if (!['husman', 'husmanbell'].includes(auth)) {
        return res.status(403).json({ error: 'Unauthorized: Admin only' });
      }
      const users = await db.getUsers();
      const usersWithStats = await Promise.all(users.map(async user => {
        const wallets = await db.getWallets(user.id);
        const totalAssets = wallets.reduce((sum, w) => sum + w.balance, 0);
        const expensesCount = (await db.getExpenses(user.id)).length;
        const incomesCount = (await db.getIncomes(user.id)).length;
        const sub = await db.getSubscription(user.id);
        return {
          ...user,
          totalAssets,
          totalWallets: wallets.length,
          transactionsCount: expensesCount + incomesCount,
          subscription: sub ? { plan: sub.plan, status: sub.status, end_date: sub.end_date } : null
        };
      }));
      res.json({ users: usersWithStats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // POST manually register a user
  app.post('/api/users/register', async (req, res) => {
    const { telegram_id, first_name, username, plan, currency, timezone, initial_cash, initial_bank } = req.body;
    
    if (!telegram_id) {
      return res.status(400).json({ error: 'Telegram ID is required' });
    }
    
    const existing = await db.getUser(telegram_id);
    if (existing) {
      return res.status(400).json({ error: `User with Telegram ID "${telegram_id}" already exists.` });
    }
    
    try {
      const user = await db.createUser({
        id: 'user_tg_' + telegram_id,
        telegram_id,
        username: username || 'web_custom',
        first_name: first_name || 'Enthusiast ' + telegram_id.substring(0, 5),
        plan: plan || 'Free',
        currency: currency || 'NGN',
        timezone: timezone || 'GMT+1',
      });
      
      const cashVal = parseFloat(initial_cash) || 0;
      const bankVal = parseFloat(initial_bank) || 0;
      
      // Create default wallets
      await db.createWallet({ user_id: user.id, name: 'Cash', balance: cashVal, color: '#10B981' });
      await db.createWallet({ user_id: user.id, name: 'Bank', balance: bankVal, color: '#3B82F6' });
      await db.createWallet({ user_id: user.id, name: 'Opay', balance: 0, color: '#F59E0B' });
      await db.createWallet({ user_id: user.id, name: 'PalmPay', balance: 0, color: '#EC4899' });
      
      await db.createOrUpdateSubscription(user.id, plan || 'Free');
      
      res.json({ status: 'ok', user });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // POST update/modify user records separately
  app.post('/api/user/:telegramId/modify', async (req, res) => {
    const { telegramId } = req.params;
    const { first_name, username, plan, currency, timezone } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    await db.updateUser(user.id, { first_name, username, currency, timezone, plan });
    if (plan) {
      await db.createOrUpdateSubscription(user.id, plan);
    }
    res.json({ status: 'ok', user: await db.getUser(user.id) });
  });

  // DELETE a user and cleanup database lists
  app.delete('/api/user/:telegramId', async (req, res) => {
    const { telegramId } = req.params;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const success = await db.deleteUser(user.id);
    if (success) {
      res.json({ status: 'ok' });
    } else {
      res.status(500).json({ error: 'Failed to delete user' });
    }
  });

  // Get user profile & setup
  app.get('/api/user/:telegramId', async (req, res) => {
    try {
      const { telegramId } = req.params;
      let user;
      try {
        user = await db.getUser(telegramId);
      } catch (e) {
        return res.status(500).json({ error: 'Database verification failed. Please try again.' });
      }
      
      if (!user) {
        return res.status(404).json({ error: "Access Denied: Your unique ID or Telegram username is not registered. Please message @Total_finance_bot on Telegram to create an account first!" });
      }
      
      let wallets: DBWallet[] = [];
      let sub: DBSubscription | undefined = undefined;
      try {
        wallets = await db.getWallets(user.id);
        sub = await db.getSubscription(user.id);
      } catch (err) {}
      res.json({ user, wallets, subscription: sub });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Update user preferences / settings
  app.post('/api/user/:telegramId/settings', async (req, res) => {
    const { telegramId } = req.params;
    const { first_name, currency, timezone, plan } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    await db.updateUser(user.id, { first_name, currency, timezone, plan });
    if (plan) {
      await db.createOrUpdateSubscription(user.id, plan);
    }
    res.json({ status: 'ok', user: await db.getUser(user.id) });
  });

  // Get User Core Dashboard analytics
  app.get('/api/user/:telegramId/dashboard', async (req, res) => {
    try {
      const { telegramId } = req.params;
      let user;
      try {
        user = await db.getUser(telegramId);
      } catch(e) {
        // Fallback user if DB fails
        user = { id: 'user_tg_' + telegramId, telegram_id: telegramId, first_name: 'User', currency: 'USD', plan: 'Free' } as DBUser;
      }
      
      if (!user) return res.status(404).json({ error: 'User not found' });

      const userId = user.id;
      let wallets: DBWallet[] = [];
      let expenses: DBExpense[] = [];
      let incomes: DBIncome[] = [];
      let budgets: DBBudget[] = [];
      let categories = db.getCategories();
      let receipts: DBOCRReceipt[] = [];
      let sub: DBSubscription | undefined = undefined;
      let referralsCount = 0;

      try {
        wallets = await db.getWallets(userId);
        expenses = await db.getExpenses(userId);
        incomes = await db.getIncomes(userId);
        budgets = await db.getBudgets(userId);
        receipts = await db.getReceipts(userId);
        sub = await db.getSubscription(userId);
        referralsCount = await db.getReferralsCount(userId);
      } catch (dbErr) {
        console.warn("Continuing with empty data due to DB error:", dbErr);
      }

      // Compute Metrics
      const totalAssets = wallets.reduce((sum, w) => sum + w.balance, 0);
      const totalIncome = incomes.reduce((sum, i) => sum + i.amount, 0);
      const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

      // Category Breakdown Calculation
      const categorySums = categories.map(cat => {
        const sum = expenses.filter(e => e.category_id === cat.id).reduce((s, e) => s + e.amount, 0);
        return {
          id: cat.id,
          name: cat.name,
          emoji: cat.emoji,
          value: sum,
        };
      }).filter(c => c.value > 0);

      // Timeline Charts Calculation: Last 7 Days daily spending
      const dailySpend: Record<string, number> = {};
      const days = 7;
      const today = new Date();
      for (let i = days - 1; i >= 0; i--) {
        const targetDate = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
        const key = targetDate.toISOString().split('T')[0];
        dailySpend[key] = 0;
      }

      expenses.forEach(e => {
        if (dailySpend[e.expense_date] !== undefined) {
          dailySpend[e.expense_date] += e.amount;
        }
      });

      const chartTimeline = Object.entries(dailySpend).map(([date, amount]) => {
        // transform date format for cleaner display, e.g. "2026-06-18" -> "Jun 18"
        const dateParts = date.split('-');
      const formattedLabel = dateParts.length === 3 ? `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(dateParts[1]) - 1]} ${dateParts[2]}` : date;
      return {
        date,
        label: formattedLabel,
        amount,
      };
    });

    // Budget Limits compilation with actual spending tracking
    const budgetStatus = budgets.map(b => {
      let isGlobal = b.category_id === 'all_categories';
      const cat = categories.find(c => c.id === b.category_id);
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      const startIso = startOfMonth.toISOString().split('T')[0];

      const spentThisMonth = expenses
        .filter(e => isGlobal ? e.expense_date >= startIso : (e.category_id === b.category_id && e.expense_date >= startIso))
        .reduce((sum, e) => sum + e.amount, 0);

      const usagePct = b.monthly_limit > 0 ? (spentThisMonth / b.monthly_limit) * 100 : 0;

      return {
        id: b.id,
        category: isGlobal ? 'All Categories (Overall)' : (cat?.name || 'Others'),
        emoji: isGlobal ? '🌐' : (cat?.emoji || '💵'),
        limit: b.monthly_limit,
        spent: spentThisMonth,
        percentage: Math.min(Math.round(usagePct), 120), // capped at 120 so visualization doesn't pop
      };
    });

    res.json({
      summary: {
        totalAssets,
        totalIncome,
        totalExpenses,
        currency: user.currency,
        plan: user.plan,
        unlockedAi: isAiConfigured(),
        referralsCount,
        first_name: user.first_name,
        username: user.username,
        telegram_id: user.telegram_id,
      },
      categorySums,
      chartTimeline,
      budgetStatus,
      wallets,
      expenses: expenses.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 15), // last 15
      incomes: incomes.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10),
      receipts: receipts.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
      subscription: sub,
    });
    } catch (e: any) {
      console.error("Dashboard error:", e);
      res.status(500).json({ error: e.message, stack: e.stack });
    }
  });

  // Direct manual financial logging
  app.post('/api/user/:telegramId/expenses', async (req, res) => {
    const { telegramId } = req.params;
    const { amount, wallet_id, category_id, description, date } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Validate wallet
    const wallet = (await db.getWallets(user.id)).find(w => w.id === wallet_id);
    if (!wallet) return res.status(400).json({ error: 'Invalid wallet selection' });

    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount) || cleanAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be positive' });
    }

    const exp = await db.createExpense({
      user_id: user.id,
      wallet_id,
      category_id: category_id || 'cat_others',
      description: description || 'Direct Outflow',
      amount: cleanAmount,
      expense_date: date || new Date().toISOString().split('T')[0],
    });

    // Update wallet balance
    await db.updateWalletBalance(wallet.id, -cleanAmount);

    res.json({ status: 'ok', expense: exp });
  });

  app.post('/api/user/:telegramId/incomes', async (req, res) => {
    const { telegramId } = req.params;
    const { amount, wallet_id, description, date } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const wallet = (await db.getWallets(user.id)).find(w => w.id === wallet_id);
    if (!wallet) return res.status(400).json({ error: 'Invalid wallet' });

    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount) || cleanAmount <= 0) return res.status(400).json({ error: 'Invalid amount' });

    const inc = await db.createIncome({
      user_id: user.id,
      wallet_id,
      description: description || 'Regular Income',
      amount: cleanAmount,
      income_date: date || new Date().toISOString().split('T')[0],
    });

    await db.updateWalletBalance(wallet.id, cleanAmount);
    res.json({ status: 'ok', income: inc });
  });

  // Create Wallet API
  app.post('/api/user/:telegramId/wallets', async (req, res) => {
    const { telegramId } = req.params;
    const { name, balance, color } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const newWallet = await db.createWallet({
      user_id: user.id,
      name,
      balance: parseFloat(balance) || 0,
      color: color || '#10B981',
    });
    res.json({ wallet: newWallet });
  });

  // Manage budgets manually
  app.post('/api/user/:telegramId/budgets', async (req, res) => {
    const { telegramId } = req.params;
    const { category_id, monthly_limit } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const budget = await db.createOrUpdateBudget(user.id, category_id, parseFloat(monthly_limit) || 0);
    res.json({ status: 'ok', budget });
  });

  // OCR scanning receipt endpoint
  app.post('/api/user/:telegramId/ocr', async (req, res) => {
    const { telegramId } = req.params;
    const { image, mimeType } = req.body; // base64
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!image) return res.status(400).json({ error: 'Image data missing' });

    try {
      const ocrResult = await performReceiptOCR(image, mimeType || 'image/jpeg');
      if (!ocrResult) {
        return res.status(500).json({ error: 'Could not perform document read. Please configure fine credentials.' });
      }

      // Record a pending receipt
      const tempReceipt = await db.createReceipt({
        user_id: user.id,
        merchant: ocrResult.merchant,
        items: ocrResult.items,
        total: ocrResult.total,
        category: ocrResult.category,
        status: 'pending',
      });

      res.json({ status: 'ok', receipt: tempReceipt });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Confirm receipt and save transaction
  app.post('/api/user/:telegramId/ocr/save', async (req, res) => {
    const { telegramId } = req.params;
    const { receipt_id, wallet_id } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const receipt = (await db.getReceipts(user.id)).find(r => r.id === receipt_id);
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });

    const wallet = (await db.getWallets(user.id)).find(w => w.id === wallet_id);
    if (!wallet) return res.status(400).json({ error: 'Invalid wallet selection' });

    // Mark saved
    await db.updateReceiptStatus(receipt_id, 'saved');

    // Create real expense
    // Map extracted category name back to ID
    const cat = db.getCategories().find(c => c.name.toLowerCase() === receipt.category.toLowerCase() || c.name.toLowerCase().includes(receipt.category.toLowerCase())) || db.getCategories().find(c => c.id === 'cat_others')!;

    await db.createExpense({
      user_id: user.id,
      wallet_id: wallet.id,
      category_id: cat.id,
      description: `Receipt from ${receipt.merchant}`,
      amount: receipt.total,
      expense_date: new Date().toISOString().split('T')[0],
    });

    await db.updateWalletBalance(wallet.id, -receipt.total);

    res.json({ status: 'ok', balance: wallet.balance });
  });

  // Referrals invite simulator
  app.post('/api/user/:telegramId/referral', async (req, res) => {
    const { telegramId } = req.params;
    const { inviteeName } = req.body;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!inviteeName) return res.status(400).json({ error: 'Invitee name missing' });

    // Seed referee user
    const refereeFakeId = 'fake_ref_tg_' + Math.random().toString(36).substring(7);
    await db.createUser({
      id: 'user_tg_' + refereeFakeId,
      telegram_id: refereeFakeId,
      username: inviteeName.toLowerCase() + '_friend',
      first_name: inviteeName,
      plan: 'Free',
      currency: user.currency,
      timezone: 'GMT+1',
    });

    // Create referral link record
    await db.createReferral(user.id, 'user_tg_' + refereeFakeId);

    // If they hit 3 referrals, upgrade plans automatically
    const count = await db.getReferralsCount(user.id);
    if (count >= 3 && user.plan === 'Free') {
      await db.updateUser(user.id, { plan: 'Premium' });
      await db.createOrUpdateSubscription(user.id, 'Premium');
    }

    res.json({ status: 'ok', count, plan: (await db.getUser(user.id))?.plan });
  });

  // Upgrade via Paystack or Payment Providers
  app.post('/api/user/:telegramId/upgrade', async (req, res) => {
    const { telegramId } = req.params;
    const { plan, provider, billingCycle, reference, amountPaid } = req.body; // 'Premium' | 'Business'
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Calculate actual price with annual discounts if amountPaid is not provided
    let amount = amountPaid;
    if (!amount) {
      if (plan === 'Business') {
        amount = billingCycle === 'annually' ? 273000 : 35000;
      } else {
        amount = billingCycle === 'annually' ? 11700 : 1500;
      }
    }

    await db.createPayment({
      user_id: user.id,
      provider: provider || 'Paystack',
      reference: reference || 'TXN_' + Math.random().toString(36).substring(2, 9).toUpperCase(),
      amount,
      status: 'success',
    });

    await db.updateUser(user.id, { plan });
    await db.createOrUpdateSubscription(user.id, plan);

    // Automatically send telegram verification/welcome with plan details to user
    try {
      await sendTelegramPlanUpgradeNotification(telegramId, plan, billingCycle || 'monthly', amount);
    } catch (e) {
      console.error('Failed to dispatch telegram upgrade notification:', e);
    }

    res.json({ status: 'ok', plan: (await db.getUser(user.id))?.plan });
  });

  // Delete Wallet endpoint
  app.delete('/api/user/:telegramId/wallets/:walletId', async (req, res) => {
    const { telegramId, walletId } = req.params;
    const user = await db.getUser(telegramId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const wallet = (await db.getWallets(user.id)).find(w => w.id === walletId);
    if (!wallet) return res.status(404).json({ error: 'Wallet not found' });

    await db.deleteWallet(walletId);
    res.json({ status: 'ok' });
  });

  // --- VITE MIDDLEWARE CONFIGURATION ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', async (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // PORT bindings requirement for Cloud Run container
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 TotalFinance fullstack dashboard and API running on http://localhost:${PORT}`);
  });
}

startServer();
