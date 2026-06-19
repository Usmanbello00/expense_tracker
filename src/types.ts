/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DBUser {
  id: string; // Internal unique state, e.g. "user_123"
  telegram_id: string; // The user's actual Telegram ID or simulator ID
  username: string;
  first_name: string;
  plan: 'Free' | 'Premium' | 'Business';
  currency: 'NGN' | 'USD' | 'GBP' | 'EUR';
  timezone: string;
  created_at: string;
}

export interface DBWallet {
  id: string;
  user_id: string;
  name: string;
  balance: number;
  color: string;
  created_at: string;
}

export interface DBCategory {
  id: string;
  name: string;
  emoji: string;
}

export interface DBExpense {
  id: string;
  user_id: string;
  wallet_id: string;
  category_id: string;
  description: string;
  amount: number;
  expense_date: string; // ISO date or YYYY-MM-DD
  created_at: string;
}

export interface DBIncome {
  id: string;
  user_id: string;
  wallet_id: string;
  description: string;
  amount: number;
  income_date: string; // ISO date or YYYY-MM-DD
  created_at: string;
}

export interface DBBudget {
  id: string;
  user_id: string;
  category_id: string;
  monthly_limit: number;
  created_at: string;
}

export interface DBSubscription {
  id: string;
  user_id: string;
  plan: 'Free' | 'Premium' | 'Business';
  status: 'active' | 'expired' | 'canceled';
  start_date: string;
  end_date: string;
}

export interface DBPayment {
  id: string;
  user_id: string;
  provider: 'Paystack' | 'Flutterwave' | 'Stripe' | 'Telegram Stars';
  reference: string;
  amount: number;
  status: 'pending' | 'success' | 'failed';
  created_at: string;
}

export interface DBOCRReceipt {
  id: string;
  user_id: string;
  merchant: string;
  items: Array<{ name: string; amount: number }>;
  total: number;
  category: string;
  status: 'pending' | 'saved' | 'canceled';
  created_at: string;
}

export interface DBReferral {
  id: string;
  referrer_id: string; // user who referred
  referee_id: string;  // user who got referred
  created_at: string;
}

export interface DBSchema {
  users: DBUser[];
  wallets: DBWallet[];
  categories: DBCategory[];
  expenses: DBExpense[];
  incomes: DBIncome[];
  budgets: DBBudget[];
  subscriptions: DBSubscription[];
  payments: DBPayment[];
  receipts: DBOCRReceipt[];
  referrals: DBReferral[];
}
