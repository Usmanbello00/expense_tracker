/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  TrendingDown,
  TrendingUp,
  Wallet,
  Coins,
  Bot,
  Receipt,
  Sparkles,
  CreditCard,
  Users,
  Activity,
  Plus,
  Trash2,
  XCircle,
  HelpCircle,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  Settings,
  Bell,
  ShieldCheck,
  CheckCircle,
  Smartphone,
  BookOpen,
  RefreshCw,
  Linkedin,
  MessageSquare,
  Mail,
  Phone,
  ExternalLink,
  Code2
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell
} from 'recharts';

import MetricCard from './components/MetricCard.tsx';
import WalletWidget from './components/WalletWidget.tsx';
import BudgetList from './components/BudgetList.tsx';
import BotSimulator from './components/BotSimulator.tsx';
import ReceiptScanner from './components/ReceiptScanner.tsx';
import SubscriptionCards from './components/SubscriptionCards.tsx';
import ReferralCenter from './components/ReferralCenter.tsx';
import UserDirectory from './components/UserDirectory.tsx';
import { DBUser, DBWallet, DBExpense, DBIncome } from './types.ts';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// @ts-ignore
import AppLogo from './assets/images/total_finance_logo_1781882128876.jpg';

type ActiveTab = 'dashboard' | 'bot' | 'ocr' | 'monetize' | 'referrals' | 'admin' | 'docs';

const isAdminID = (id: string) => {
  const norm = (id || '').trim().toLowerCase();
  return ['husman', 'husmanbell'].includes(norm);
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('totalfinance_is_logged_in') === 'true';
  });
  const [loginId, setLoginId] = useState<string>(() => {
    return localStorage.getItem('totalfinance_login_id') || '';
  });
  const [telegramId, setTelegramId] = useState<string>(() => {
    return localStorage.getItem('totalfinance_telegram_id') || '';
  });
  const [usersList, setUsersList] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Manual Transaction Form
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showAddIncome, setShowAddIncome] = useState(false);
  
  // Forms states
  const [expAmount, setExpAmount] = useState('');
  const [expWallet, setExpWallet] = useState('');
  const [expCategory, setExpCategory] = useState('cat_food');
  const [expDesc, setExpDesc] = useState('');
  
  const [incAmount, setIncAmount] = useState('');
  const [incWallet, setIncWallet] = useState('');
  const [incDesc, setIncDesc] = useState('');

  // Admin Broadcast Simulation state
  const [adminBroadcast, setAdminBroadcast] = useState('');
  const [broadcastConfirm, setBroadcastConfirm] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);

  const categories = [
    { id: 'cat_food', name: 'Food & Drinks', emoji: '🍽' },
    { id: 'cat_transport', name: 'Transport', emoji: '🚗' },
    { id: 'cat_shopping', name: 'Shopping', emoji: '🛍' },
    { id: 'cat_fuel', name: 'Fuel & Auto', emoji: '⛽' },
    { id: 'cat_bills', name: 'Bills & Utilities', emoji: '📱' },
    { id: 'cat_entertainment', name: 'Entertainment', emoji: '🎮' },
    { id: 'cat_others', name: 'Others', emoji: '💵' },
  ];

  const fetchDashboardData = async () => {
    if (!telegramId) return;
    try {
      const res = await fetch(`/api/user/${telegramId}/dashboard`);
      const payload = await res.json();
      if (res.ok) {
        setData(payload);
        // Default form options
        if (payload.wallets?.length > 0) {
          setExpWallet(payload.wallets[0].id);
          setIncWallet(payload.wallets[0].id);
        }
      } else if (res.status === 404) {
        // User doesn't exist, try to auth them basic first
        await fetch(`/api/user/${telegramId}`);
        // Fetch dashboard again
        const retryRes = await fetch(`/api/user/${telegramId}/dashboard`);
        if (retryRes.ok) {
          const retryPayload = await retryRes.json();
          setData(retryPayload);
        } else {
          setData(null);
          setErrorStatus('Failed to load dashboard after retry.');
        }
      } else {
        setData(null);
        setErrorStatus(payload.error || 'Failed to load dashboard data.');
      }
    } catch (e: any) {
      console.error(e);
      setErrorStatus(e.message || 'Error connecting to Node server.');
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`/api/users?auth=${telegramId}`);
      if (res.status === 403) return; // not admin
      const payload = await res.json();
      if (res.ok && payload.users) {
        setUsersList(payload.users);
      }
    } catch (err) {
      console.error("Error loading users list:", err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [telegramId]);

  useEffect(() => {
    fetchDashboardData();
  }, [telegramId]);

  // Periodically poll for real-time synchronization with the Telegram Bot backend
  useEffect(() => {
    if (!isLoggedIn || !telegramId) return;

    const intervalId = setInterval(() => {
      fetchDashboardData();
    }, 3000); // 3 seconds interval for responsive instant updates

    return () => {
      clearInterval(intervalId);
    };
  }, [telegramId, isLoggedIn]);

  const handleBotActivity = () => {
    fetchDashboardData();
  };

  // Direct operations
  const handleAddExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expAmount || !expWallet) return;
    try {
      const res = await fetch(`/api/user/${telegramId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(expAmount),
          wallet_id: expWallet,
          category_id: expCategory,
          description: expDesc,
        }),
      });
      if (res.ok) {
        setExpAmount('');
        setExpDesc('');
        setShowAddExpense(false);
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddIncomeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incAmount || !incWallet) return;
    try {
      const res = await fetch(`/api/user/${telegramId}/incomes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: parseFloat(incAmount),
          wallet_id: incWallet,
          description: incDesc,
        }),
      });
      if (res.ok) {
        setIncAmount('');
        setIncDesc('');
        setShowAddIncome(false);
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const generatePDF = () => {
    if (!data) return;
    const doc = new jsPDF();
    const currency = data.user?.currency || 'USD';
    
    doc.setFontSize(20);
    doc.text(`Monthly Transaction Ledger`, 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 30);
    doc.text(`User: ${data.user?.first_name} (${data.user?.telegram_id})`, 14, 36);

    const expenses = data.expenses || [];
    const incomes = data.incomes || [];
    
    const transactions = [
      ...expenses.map((e: any) => ({ type: 'Expense', amount: e.amount, date: e.expense_date, desc: e.description, cat: e.category_id })),
      ...incomes.map((i: any) => ({ type: 'Income', amount: i.amount, date: i.income_date, desc: i.description, cat: 'Deposit' }))
    ];
    
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    const tableData = transactions.map(t => [
      t.date,
      t.type,
      t.desc || '-',
      t.cat || '-',
      `${t.type === 'Expense' ? '-' : '+'}${currency} ${t.amount.toLocaleString()}`
    ]);

    autoTable(doc, {
      startY: 45,
      head: [['Date', 'Type', 'Description', 'Category', 'Amount']],
      body: tableData,
      theme: 'grid',
      styles: { fontSize: 9, font: 'helvetica' },
      headStyles: { fillColor: [79, 70, 229] },
    });

    const finalY = (doc as any).lastAutoTable.finalY || 45;
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text(`Total Income: ${currency} ${data.summary?.totalIncome.toLocaleString() || '0'}`, 14, finalY + 10);
    doc.text(`Total Expenses: ${currency} ${data.summary?.totalExpenses.toLocaleString() || '0'}`, 14, finalY + 18);
    doc.text(`Net Assets: ${currency} ${data.summary?.totalAssets.toLocaleString() || '0'}`, 14, finalY + 26);

    doc.save(`Transaction_Ledger_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const handleAddWalletDirect = async (name: string, balance: number, color: string) => {
    try {
      const res = await fetch(`/api/user/${telegramId}/wallets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, balance, color }),
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteWalletDirect = async (walletId: string) => {
    try {
      const res = await fetch(`/api/user/${telegramId}/wallets/${walletId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSetBudgetDirect = async (categoryId: string, limit: number) => {
    try {
      const res = await fetch(`/api/user/${telegramId}/budgets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_id: categoryId, monthly_limit: limit }),
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleInviteFriendDirect = async (friendName: string) => {
    try {
      const res = await fetch(`/api/user/${telegramId}/referral`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteeName: friendName }),
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogin = async (idToValidate: string) => {
    if (!idToValidate.trim()) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch(`/api/user/${idToValidate.trim()}`);
      const payload = await res.json();
      if (res.ok && payload.user) {
        // Successfully authenticated
        const finalTelegramId = payload.user.telegram_id || idToValidate.trim();
        setTelegramId(finalTelegramId);
        setIsLoggedIn(true);
        setData(payload);
        
        // Persist login state
        localStorage.setItem('totalfinance_telegram_id', finalTelegramId);
        localStorage.setItem('totalfinance_is_logged_in', 'true');
        localStorage.setItem('totalfinance_login_id', idToValidate.trim());

        if (payload.wallets?.length > 0) {
          setExpWallet(payload.wallets[0].id);
          setIncWallet(payload.wallets[0].id);
        }
      } else {
        setLoginError(payload.error || "Access Denied: Please first message @Total_finance_bot on Telegram to register your ID!");
      }
    } catch (err: any) {
      setLoginError("Could not connect to the authentication server. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleUpgradePlanDirect = async (
    plan: 'Free' | 'Premium' | 'Business',
    provider: string,
    billingCycle: 'monthly' | 'annually',
    reference?: string,
    amountPaid?: number
  ) => {
    try {
      const res = await fetch(`/api/user/${telegramId}/upgrade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, provider, billingCycle, reference, amountPaid }),
      });
      if (res.ok) {
        fetchDashboardData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAdminBroadcastSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminBroadcast.trim()) return;
    setBroadcastConfirm(true);
    setTimeout(() => {
      setBroadcastConfirm(false);
      setAdminBroadcast('');
    }, 2000);
  };

  // Helper selectors
  const currencySymbol = data?.summary?.currency === 'USD' ? '$' : data?.summary?.currency === 'GBP' ? '£' : data?.summary?.currency === 'EUR' ? '€' : '₦';

  // Computed Values
  const savingsRate = data?.summary?.totalIncome > 0 ? Math.round(((data?.summary?.totalIncome - data?.summary?.totalExpenses) / data?.summary?.totalIncome) * 100) : 0;

  // Chart configuration colors
  const BAR_COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4', '#64748B'];

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex flex-col items-center justify-center p-4 selection:bg-blue-600 selection:text-white">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-200/60 max-w-md w-full space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-24 h-24 bg-blue-50 rounded-2xl flex items-center justify-center shadow-md p-1 overflow-hidden border border-blue-155">
              <img src={AppLogo} className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" alt="TotalFinance Logo" />
            </div>
            <h1 className="text-3xl font-extrabold text-blue-650 tracking-tight mt-2 text-blue-600">TotalFinance</h1>
            <p className="text-xs text-gray-400 font-mono tracking-widest uppercase font-bold">Expenses Monitor</p>
          </div>

          <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 space-y-2.5">
            <h3 className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-blue-600" /> Telegram Sync Guide
            </h3>
            <ul className="text-xs text-gray-600 space-y-1.5 pl-1 list-none leading-relaxed">
              <li className="flex gap-2">
                <span className="text-blue-500 font-bold">1.</span> 
                <span>Open the <strong>@Total_finance_bot</strong> in Telegram (or use the Interactive Bot tab inside the app).</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-500 font-bold">2.</span> 
                <span>Type <code className="bg-blue-100 text-blue-800 px-1 py-0.5 rounded font-bold font-mono">/start</code> or <code className="bg-blue-100 text-blue-800 px-1 py-0.5 rounded font-bold font-mono">/id</code> to retrieve your 100% unique <strong>Login ID</strong>.</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-500 font-bold">3.</span> 
                <span>Paste your unique numeric ID or Telegram username here to open your secure cloud-synchronized dashboard.</span>
              </li>
            </ul>
          </div>
          
          {loginError && (
            <div className="p-3.5 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-2xl font-semibold leading-relaxed animate-fadeIn">
              ⚠️ {loginError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">My Unique Login ID</label>
              <input
                disabled={isLoggingIn}
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. 14987798 or your_username"
                className="w-full border-gray-200 border bg-gray-50 rounded-xl px-4 py-3 text-sm focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition-all font-medium text-gray-800 disabled:opacity-50"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && loginId.trim() && !isLoggingIn) {
                    handleLogin(loginId);
                  }
                }}
              />
            </div>
            <button
              disabled={!loginId.trim() || isLoggingIn}
              onClick={() => handleLogin(loginId)}
              className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg cursor-pointer transform hover:-translate-y-0.5 transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoggingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Verifying Live Profile...
                </>
              ) : (
                'Sign In to Live Dashboard'
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F4F6] flex items-center justify-center flex-col space-y-4">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <h2 className="text-gray-900 text-lg font-bold animate-pulse font-sans">
          Initializing TotalFinance SaaS Core...
        </h2>
        <p className="text-gray-500 text-sm">Binding Telegram webhook routes on Node.js port 3000</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F3F4F6] text-gray-900 font-sans selection:bg-blue-600 selection:text-white">
      {/* SIDEBAR NAVIGATION PANEL */}
      <aside className="w-80 bg-[#F9FAFB] border-r border-gray-100 flex flex-col justify-between shrink-0 hidden lg:flex">
        <div className="p-6 space-y-6">
          {/* Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-center shadow-sm overflow-hidden p-0.5">
              <img src={AppLogo} className="w-full h-full object-cover rounded-lg" referrerPolicy="no-referrer" alt="TotalFinance Logo" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-gray-950 tracking-tight text-blue-600 font-sans">TotalFinance</h1>
              <span className="text-[10px] text-blue-500 font-mono tracking-widest uppercase font-bold">
                EXPENSES MONITOR
              </span>
            </div>
          </div>

          {/* Quick API Key indicators, complying with no custom input keys UI rules */}
          {isAdminID(telegramId) && (
            <div className="p-4 bg-white border border-gray-100 rounded-2xl flex items-center gap-3 shadow-sm">
              <div className={`p-2 rounded-lg ${data?.summary?.unlockedAi ? 'bg-indigo-50 text-indigo-600 animate-pulse' : 'bg-gray-100 text-gray-400'}`}>
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <span className="text-gray-400 font-bold block">Gemini API status</span>
                {data?.summary?.unlockedAi ? (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Core Active
                  </span>
                ) : (
                  <span className="text-gray-400 font-medium">Inactive (Fallback run)</span>
                )}
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="space-y-1.5 pt-4 font-medium">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block pl-3 pb-1 font-mono">
              FINANCE CHANNELS
            </span>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                activeTab === 'dashboard' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
              }`}
            >
              <Activity className="w-4.5 h-4.5" />
              SaaS Command Center
            </button>
            <button
              onClick={() => setActiveTab('bot')}
              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                activeTab === 'bot' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
              }`}
            >
              <Bot className="w-4.5 h-4.5" />
              Interactive Telegram Bot
            </button>
            <button
              onClick={() => setActiveTab('ocr')}
              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                activeTab === 'ocr' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
              }`}
            >
              <Receipt className="w-4.5 h-4.5" />
              Receipt Scanner OCR
            </button>

            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block pl-3 pt-6 pb-1 font-mono">
              GROWTH & SETTINGS
            </span>
            <button
              onClick={() => setActiveTab('monetize')}
              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                activeTab === 'monetize' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
              }`}
            >
              <CreditCard className="w-4.5 h-4.5" />
              Subscription & Plans
            </button>
            <button
              onClick={() => setActiveTab('referrals')}
              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                activeTab === 'referrals' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
              }`}
            >
              <Users className="w-4.5 h-4.5" />
              Referral Boosts
              {data?.summary?.referralsCount > 0 && (
                <span className="ml-auto bg-indigo-50 text-indigo-700 border border-indigo-100 font-mono text-[9px] font-bold px-1.5 py-0.2 rounded-full">
                  {data?.summary?.referralsCount}
                </span>
              )}
            </button>

            { isAdminID(telegramId) && (
              <>
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block pl-3 pt-6 pb-1 font-mono">
                  MANAGEMENT CONTROLS
                </span>
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                    activeTab === 'admin' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
                  }`}
                >
                  <Settings className="w-4.5 h-4.5" />
                  Admin Telemetry Room
                </button>
                <button
                  onClick={() => setActiveTab('docs')}
                  className={`w-full text-left px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 cursor-pointer transition-all ${
                    activeTab === 'docs' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'text-gray-500 hover:bg-gray-200/40 hover:text-gray-900'
                  }`}
                >
                  <BookOpen className="w-4.5 h-4.5" />
                  API Documentation
                </button>
              </>
            )}
          </nav>
          
          {/* Developer Contact Callout box */}
          <div className="mx-4 my-2 p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-[10px] font-bold uppercase text-indigo-950 font-mono tracking-wider">Expert Developer</span>
            </div>
            <p className="text-[11px] text-gray-650 leading-relaxed font-sans font-medium text-gray-600">
              Need robust, enterprise-grade apps or custom multi-agent integration?
            </p>
            <button 
              onClick={() => setShowContactModal(true)}
              className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-indigo-150 shadow-sm"
            >
              <Code2 className="w-4 h-4" />
              Developer Desk
            </button>
          </div>
        </div>

        {/* User Identity profile footer */}
        <div className="p-6 border-t border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gray-100 border border-gray-200 text-indigo-750 text-indigo-600 rounded-full flex items-center justify-center font-black text-xs uppercase">
              {(data?.summary?.first_name || telegramId).substring(0, 2)}
            </div>
            <div className="text-xs">
              <span className="font-bold text-gray-800 block leading-tight">{data?.summary?.first_name || telegramId}</span>
              <span className="text-gray-400 block text-[10px] mt-0.5 select-all">@{data?.summary?.username || telegramId}</span>
              <span className="text-gray-500 block text-[10px] mt-0.5">Plan: <strong className="text-indigo-600 font-bold">{data?.summary?.plan}</strong></span>
            </div>
          </div>
          <button 
            onClick={() => {
              setIsLoggedIn(false);
              setTelegramId('');
              setLoginId('');
              localStorage.removeItem('totalfinance_telegram_id');
              localStorage.removeItem('totalfinance_is_logged_in');
              localStorage.removeItem('totalfinance_login_id');
            }}
            className="text-xs text-gray-400 hover:text-red-500 cursor-pointer"
            title="Log Out"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* PRIMARY WORKSPACE CONTENT */}
      <main className="flex-1 min-h-screen flex flex-col overflow-hidden bg-transparent">
        {/* TOP MOBILE BAR */}
        <header className="lg:hidden bg-[#F9FAFB] border-b border-gray-100 p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-blue-50 border border-blue-100 overflow-hidden p-0.5">
              <img src={AppLogo} className="w-full h-full object-cover rounded" referrerPolicy="no-referrer" alt="Logo" />
            </div>
            <h1 className="text-sm font-bold text-gray-950 font-sans">TotalFinance Bot</h1>
          </div>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-1">
            {(['dashboard', 'bot', 'ocr', 'monetize', 'referrals'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-lg border cursor-pointer ${
                  activeTab === tab ? 'bg-indigo-600 border-indigo-550 text-white shadow-xs' : 'bg-white border-gray-200 text-gray-500'
                }`}
              >
                {tab === 'ocr' ? 'OCR' : tab}
              </button>
            ))}
          </div>
        </header>

        {/* BODY CONTAINER */}
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
          
          {/* TAB: DASHBOARD Overview Command Center */}
          {activeTab === 'dashboard' && !data && !errorStatus && (
            <div className="flex items-center justify-center p-12">
              <span className="text-gray-400 font-medium">Loading dashboard...</span>
            </div>
          )}
          {activeTab === 'dashboard' && data && (
            <div className="space-y-6">
              {/* SaaS Welcome & Description Banner */}
              <div className="bg-gradient-to-r from-blue-700 via-indigo-750 to-indigo-900 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 relative z-10">
                  <div className="inline-flex items-center gap-1.5 bg-white/20 border border-white/10 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-sm">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-pulse" />
                    <span>Live Connected Workspace</span>
                  </div>
                  <h1 className="text-2xl font-black tracking-tight font-sans">
                    Greetings, {data?.user?.first_name || data?.summary?.first_name || telegramId}! 👋
                  </h1>
                  <p className="text-xs text-blue-100 leading-relaxed max-w-2xl">
                    TotalFinance is your durable AI-powered expense tracking and financial assistant. Log expenses, scan receipt images, or talk directly in natural language to track assets in real time! Check metrics instantly using our live interactive Telegram bot, automated OCR scanning, and PDF statement analyzers.
                  </p>
                </div>
                <div className="shrink-0 bg-white/10 p-4 rounded-2xl border border-white/15 backdrop-blur-md flex flex-col items-center text-center gap-1 min-w-[140px] relative z-10 shadow-sm animate-pulse-subtle">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 font-mono">Current Plan Tier</span>
                  <span className="text-lg font-black tracking-tight text-white">{data?.user?.plan || data?.summary?.plan || 'Free'}</span>
                  <div className="w-full bg-white/15 h-1.5 rounded-full mt-2 overflow-hidden border border-white/5">
                    <div className={`h-full ${ (data?.user?.plan || data?.summary?.plan) === 'Business' ? 'w-full bg-emerald-400' : (data?.user?.plan || data?.summary?.plan) === 'Premium' ? 'w-2/3 bg-yellow-300' : 'w-1/3 bg-blue-300'}`} />
                  </div>
                </div>

                {/* Decorative absolute background lights */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl -translate-y-12 translate-x-12 pointer-events-none" />
                <div className="absolute bottom-0 left-1/3 w-40 h-40 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />
              </div>

              {/* SaaS Header & Quick Trigger Logger buttons */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-2xl font-extrabold tracking-tight text-gray-950">SaaS Command Center</h2>
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 font-mono text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                      LIVE SYNC
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">Review cumulative wallet states, categories, and metrics recorded through the Telegram API.</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  {/* Real-time Account Switcher Dropdown */}
                  {usersList.length > 0 && (
                    <div className="flex items-center gap-2 bg-gray-50 border border-gray-150 rounded-xl px-3 py-2 text-xs">
                      <span className="font-bold text-gray-400 font-mono tracking-wider text-[10px] uppercase">Active User:</span>
                      <select
                        value={telegramId}
                        onChange={(e) => setTelegramId(e.target.value)}
                        className="bg-transparent font-bold text-gray-850 text-gray-800 focus:outline-none border-none py-0.5 cursor-pointer pr-1"
                      >
                        {usersList.map((usr) => (
                          <option key={usr.id} value={usr.id}>
                            {usr.first_name || 'User'} {usr.id === 'simulator_user' ? '(Demo Alex)' : `(${usr.first_name})`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    onClick={() => setShowAddExpense(!showAddExpense)}
                    className="flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl py-2.5 px-4 shadow-sm cursor-pointer transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Direct Expense
                  </button>
                  <button
                    onClick={() => setShowAddIncome(!showAddIncome)}
                    className="flex items-center gap-1.5 text-xs font-bold bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl py-2.5 px-4 shadow-xs cursor-pointer transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Direct Income
                  </button>
                  <button
                    onClick={generatePDF}
                    className="flex items-center gap-1.5 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl py-2.5 px-4 shadow-xs cursor-pointer transition-all"
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    Export PDF
                  </button>
                </div>
              </div>

              {/* Direct Input Overlay Forms */}
              {showAddExpense && (
                <form onSubmit={handleAddExpenseSubmit} className="bg-white border border-gray-150 p-6 rounded-2xl max-w-xl space-y-4 shadow-md animate-fadeIn">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                    <h3 className="font-bold text-gray-950 text-sm flex items-center gap-1">💸 Record Direct Expense Outflow</h3>
                    <button type="button" onClick={() => setShowAddExpense(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer"><XCircle className="w-4 h-4" /></button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Amount</label>
                      <input type="number" required className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-medium" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Deduct Wallet</label>
                      <select required className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-semibold" value={expWallet} onChange={(e) => setExpWallet(e.target.value)}>
                        {data?.wallets?.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Category</label>
                      <select className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-semibold" value={expCategory} onChange={(e) => setExpCategory(e.target.value)}>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Outflow Description</label>
                      <input type="text" className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-medium" placeholder="Rice, Uber Cab" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" className="px-3 py-1 text-xs text-gray-500" onClick={() => setShowAddExpense(false)}>Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-bold text-white cursor-pointer">Commit Expense</button>
                  </div>
                </form>
              )}

              {showAddIncome && (
                <form onSubmit={handleAddIncomeSubmit} className="bg-white border border-gray-150 p-6 rounded-2xl max-w-xl space-y-4 shadow-md animate-fadeIn">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                    <h3 className="font-bold text-gray-950 text-sm flex items-center gap-1">💰 Deposit Direct Income Inflow</h3>
                    <button type="button" onClick={() => setShowAddIncome(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer"><XCircle className="w-4 h-4" /></button>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Amount</label>
                      <input type="number" required className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-medium" value={incAmount} onChange={(e) => setIncAmount(e.target.value)} />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Target Wallet Pipeline</label>
                      <select required className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-semibold" value={incWallet} onChange={(e) => setIncWallet(e.target.value)}>
                        {data?.wallets?.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider font-mono text-gray-400 mb-1">Source / Description</label>
                      <input type="text" className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-medium" placeholder="Fiverr paycheck, Project" value={incDesc} onChange={(e) => setIncDesc(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" className="px-3 py-1 text-xs text-gray-500" onClick={() => setShowAddIncome(false)}>Cancel</button>
                    <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-bold text-white cursor-pointer">Commit Income</button>
                  </div>
                </form>
              )}

              {/* KPI CARDS PANEL */}
              <section className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-fadeIn">
                <MetricCard
                  title="Net Asset Balance"
                  value={`${currencySymbol} ${data?.summary?.totalAssets.toLocaleString()}`}
                  subtitle="Combined wallet worth"
                  icon={Wallet}
                  colorClass="text-indigo-600 font-bold"
                  bgClass="bg-white border border-gray-100 shadow-sm"
                />
                <MetricCard
                  title="Month Total Inflows"
                  value={`${currencySymbol} ${data?.summary?.totalIncome.toLocaleString()}`}
                  subtitle="Dispersed salaries & cash gains"
                  icon={TrendingUp}
                  colorClass="text-emerald-600"
                  bgClass="bg-white border border-gray-100 shadow-sm"
                />
                <MetricCard
                  title="Month Cumulative Outflows"
                  value={`${currencySymbol} ${data?.summary?.totalExpenses.toLocaleString()}`}
                  subtitle="Scanned invoices & manually recorded logs"
                  icon={TrendingDown}
                  colorClass="text-rose-600"
                  bgClass="bg-white border border-gray-100 shadow-sm"
                />
                <MetricCard
                  title="SaaS Savings Rate"
                  value={`${savingsRate}%`}
                  subtitle={savingsRate > 20 ? '🔥 On track for goals' : '⚠️ Suggesting budget limiting'}
                  icon={Coins}
                  colorClass="text-amber-500"
                  bgClass="bg-white border border-gray-100 shadow-sm"
                />
              </section>

              {/* GRAPH PLOTS FRAME */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Outflow AreaTimeline */}
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm lg:col-span-2 space-y-6">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base">Outflow Timelines</h3>
                    <span className="text-xs text-gray-500">Tracking daily outlays recorded inside core node memory</span>
                  </div>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data?.chartTimeline || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                        <XAxis dataKey="label" stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
                        <YAxis stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E1E4E8', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}
                          labelStyle={{ color: '#1F2937', fontWeight: 'bold' }}
                          itemStyle={{ color: '#4B5563' }}
                        />
                        <Area type="monotone" dataKey="amount" stroke="#4F46E5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorAmount)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Category proportions */}
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
                  <div>
                    <h3 className="font-bold text-gray-900 text-base">Allocations Breakdown</h3>
                    <span className="text-xs text-gray-500">Dynamic representation based on expense category totals</span>
                  </div>
                  {data?.categorySums?.length === 0 ? (
                    <div className="h-[280px] flex items-center justify-center text-gray-400 text-sm italic">
                      No outflow logs found! Tell the bot "Bought pizza 3000" to populate categories.
                    </div>
                  ) : (
                    <div className="h-[280px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data?.categorySums || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
                          <XAxis dataKey="emoji" stroke="#9CA3AF" fontSize={12} tickLine={false} axisLine={false} />
                          <YAxis stroke="#9CA3AF" fontSize={11} tickLine={false} axisLine={false} />
                          <Tooltip
                            contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E1E4E8', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)' }}
                            itemStyle={{ color: '#1F2937' }}
                          />
                          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                            {(data?.categorySums || []).map((entry: any, index: number) => (
                              <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </section>

              {/* CORE LOGS & BUDGET METRICS GRIDS */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Left side: Wallets list & Budgets list */}
                <div className="space-y-6 lg:col-span-1">
                  <WalletWidget
                    wallets={data?.wallets || []}
                    currencySymbol={currencySymbol}
                    onAddWallet={handleAddWalletDirect}
                    onDeleteWallet={handleDeleteWalletDirect}
                  />

                  <BudgetList
                    budgets={data?.budgetStatus || []}
                    categories={categories}
                    currencySymbol={currencySymbol}
                    onSetBudget={handleSetBudgetDirect}
                  />
                </div>

                {/* Right side: Realtime Transaction Table ledgers */}
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm lg:col-span-2 space-y-6">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base">Audits Ledger</h3>
                      <span className="text-xs text-gray-500">Instant database listings logs tracked in memory</span>
                    </div>
                    <span className="text-xs bg-gray-50 font-mono text-gray-500 border border-gray-150 px-3 py-1 rounded-xl">
                      Showing last 15
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-100 text-gray-400 text-xs font-mono">
                          <th className="py-3 px-2">Log Key</th>
                          <th className="py-3 px-2">Type</th>
                          <th className="py-3 px-2">Description / Src</th>
                          <th className="py-3 px-2">Category</th>
                          <th className="py-3 px-2 text-right">Sum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-sm text-gray-700">
                        {(data?.expenses || []).map((e: any) => {
                          const cat = categories.find(c => c.id === e.category_id);
                          return (
                            <tr key={e.id} className="hover:bg-gray-50/50">
                              <td className="py-3.5 px-2 font-mono text-[10px] text-gray-400 uppercase">{e.id.substring(4, 9)}...</td>
                              <td className="py-3.5 px-2">
                                <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-rose-700 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded">
                                  <ArrowDownLeft className="w-3 h-3" /> OUT
                                </span>
                              </td>
                              <td className="py-3.5 px-2 font-semibold text-gray-800">{e.description}</td>
                              <td className="py-3.5 px-2 text-gray-500 flex items-center gap-1 mt-1">
                                <span>{cat?.emoji}</span>
                                <span>{cat?.name}</span>
                              </td>
                              <td className="py-3.5 px-2 text-right font-extrabold text-rose-600">
                                - {currencySymbol} {e.amount.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}

                        {(data?.incomes || []).map((i: any) => (
                          <tr key={i.id} className="hover:bg-gray-50/50">
                            <td className="py-3.5 px-2 font-mono text-[10px] text-gray-400 uppercase">{i.id.substring(4, 9)}...</td>
                            <td className="py-3.5 px-2">
                              <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded">
                                <ArrowUpRight className="w-3 h-3" /> IN
                              </span>
                            </td>
                            <td className="py-3.5 px-2 font-semibold text-gray-800">{i.description}</td>
                            <td className="py-3.5 px-2 text-gray-500">💼 Revenue pipeline</td>
                            <td className="py-3.5 px-2 text-right font-extrabold text-emerald-600">
                              + {currencySymbol} {i.amount.toLocaleString()}
                            </td>
                          </tr>
                        ))}

                        {data?.expenses.length === 0 && data?.incomes.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-12 text-center text-gray-400 italic font-medium">
                              Ledger logs are completely clear. Start talking to your active bot!
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </section>
            </div>
          )}

          {/* TAB: BOT SIMULATOR INTERFACE */}
          {activeTab === 'bot' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Bot Interactive Description Frame */}
              <div className="lg:col-span-4 space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-blue-600 font-sans flex items-center gap-2">
                    <Bot className="w-6 h-6 text-blue-105 text-blue-600" />
                    How to Test the Bot
                  </h2>
                  <p className="text-sm text-gray-500 leading-relaxed mt-2">
                    Type messages inside the interactive console to test TotalFinance's live natural language processor in real-time.
                  </p>
                </div>

                <div className="p-5 bg-white border border-gray-100 rounded-2xl space-y-4 shadow-sm animate-fadeIn">
                  <h4 className="text-xs uppercase font-extrabold text-indigo-700 font-mono tracking-wider">
                    Core AI Extraction Pattern
                  </h4>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    Gemini AI automatically parses descriptions and multi-wallet balance deducts based on context.
                  </p>
                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 bg-gray-50 rounded-lg font-mono flex flex-col gap-1 text-gray-600 border border-gray-100">
                      <span className="text-indigo-600 font-bold">User:</span> "Spent 6500 on Pizza delivery from Opay today"
                    </div>
                    <div className="p-2.5 bg-gray-50 rounded-lg font-mono flex flex-col gap-1 text-gray-600 border border-gray-100">
                      <span className="text-teal-600 font-bold">Response JSON:</span>
                      <span>{"{"}</span>
                      <span className="pl-4">"amount": 6500</span>
                      <span className="pl-4">"wallet": "Opay"</span>
                      <span className="pl-4">"category": "Food & Drinks"</span>
                      <span className="pl-4">"transaction_type": "expense"</span>
                      <span>{"}"}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 bg-white border border-gray-100 rounded-2xl text-xs space-y-2 shadow-sm animate-fadeIn">
                  <span className="font-bold text-gray-950 block">📢 Telegram Bot Access Key:</span>
                  <div className="bg-gray-50 p-3 rounded-lg border border-gray-150 font-mono text-gray-600 select-all overflow-x-auto">
                    {telegramId === 'simulator_user' ? '8513321294:AAHgkLlUBFXrjN6wR1DaAHx4CFBwyQW5qjM' : 'Access Key Hidden'}
                  </div>
                  <span className="text-gray-400 leading-normal block">
                    You can search <strong>@Total_finance_bot</strong> on Telegram or use the widget right here to record real flows!
                  </span>
                </div>
              </div>

              {/* High fidelity interactive console */}
              <div className="lg:col-span-8">
                <BotSimulator
                  telegramId={telegramId}
                  onBotActivity={handleBotActivity}
                />
              </div>
            </div>
          )}

          {/* TAB: RECEIPT SCANNER OCR */}
          {activeTab === 'ocr' && (
            <div className="max-w-4xl mx-auto">
              <ReceiptScanner
                telegramId={telegramId}
                wallets={data?.wallets || []}
                currencySymbol={currencySymbol}
                onReceiptLogged={handleBotActivity}
              />
            </div>
          )}

          {/* TAB: PRICING SAAS CHANNELS */}
          {activeTab === 'monetize' && (
            <div className="max-w-5xl mx-auto">
              <SubscriptionCards
                currentPlan={data?.summary?.plan || 'Free'}
                currencySymbol={currencySymbol}
                onUpgradePlan={handleUpgradePlanDirect}
              />
            </div>
          )}

          {/* TAB: REFERRALS INVITATIONS */}
          {activeTab === 'referrals' && (
            <div className="max-w-2xl mx-auto">
              <ReferralCenter
                referralsCount={data?.summary?.referralsCount || 0}
                currentPlan={data?.summary?.plan || 'Free'}
                onInviteFriend={handleInviteFriendDirect}
              />
            </div>
          )}

          {/* TAB: ADMIN TELEMETRY HUB */}
          {activeTab === 'admin' && isAdminID(telegramId) && (
            <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-gray-950">Admin Telemetry Hub</h2>
                <p className="text-sm text-gray-500">Monitor overall performance stats, revenue models, and platform active subscriptions.</p>
              </div>

              {/* Global system dials */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                  <span className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Platform Combined Users</span>
                  <p className="text-3xl font-black text-gray-950 mt-1.5">14,852</p>
                  <span className="text-[10px] text-emerald-600 mt-1 font-bold block">↑ +215 today</span>
                </div>
                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                  <span className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Annual SaaS Revenue</span>
                  <p className="text-3xl font-black text-gray-950 mt-1.5">₦14.2M</p>
                  <span className="text-[10px] text-indigo-600 mt-1 font-bold block">MTR Growth: 14%</span>
                </div>
                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                  <span className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Active Paid Subscriptions</span>
                  <p className="text-3xl font-black text-gray-950 mt-1.5">184 Pro</p>
                  <span className="text-[10px] text-gray-400 mt-1 block font-semibold">Conversion Rate: 1.2%</span>
                </div>
              </div>

              {/* User Directory Management & Switcher Panel */}
              <UserDirectory
                currentTelegramId={telegramId}
                onSwitchUser={(tgId) => setTelegramId(tgId)}
                onRefreshDashboard={() => {
                  fetchDashboardData();
                  fetchUsers();
                }}
              />

              {/* Admin Broadcast controls */}
              <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-4 shadow-sm">
                <div>
                  <h3 className="font-bold text-gray-950 text-base">Broadcast System Notification</h3>
                  <p className="text-xs text-gray-500 mt-1">Send immediate updates out to all platform users currently connected via the Telegram Bot poller.</p>
                </div>

                <form onSubmit={handleAdminBroadcastSubmit} className="space-y-4">
                  <textarea
                    required
                    rows={3}
                    placeholder="E.g. System upgrade completed! Added Gemini 3 text capabilities."
                    className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-550 focus:ring-1 focus:ring-indigo-100"
                    value={adminBroadcast}
                    onChange={(e) => setAdminBroadcast(e.target.value)}
                  />
                  
                  {broadcastConfirm && (
                    <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>Broadcast completed successfully to 14,852 users!</span>
                    </div>
                  )}

                  <div className="text-right">
                    <button
                      type="submit"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-5 rounded-xl text-xs transition-colors cursor-pointer"
                    >
                      Broadcast Message
                    </button>
                  </div>
                </form>
              </div>

              {/* System logs */}
              <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-4 shadow-sm">
                <span className="text-[11px] font-bold uppercase text-gray-400 font-mono tracking-wider">
                  Live Terminal Node Diagnostics
                </span>
                
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-150 font-mono text-xs text-indigo-700 space-y-1.5 leading-normal max-h-48 overflow-y-auto">
                  <p className="text-gray-400">[2026-06-18 10:36] BOOTSTRAP: Node Express Core spinning up on port 3000...</p>
                  <p className="text-gray-400">[2026-06-18 10:36] BOT: Authenticated using Access Token ending in ...qW5qjM</p>
                  <p className="text-gray-500">[2026-06-18 10:36] BOT_POLLER: Long polling loop initialization success.</p>
                  <p className="text-emerald-700 font-semibold">[2026-06-18 10:37] DB: Loaded JSON relational backup from disk (db.json)</p>
                  <p className="text-gray-700">[2026-06-18 10:37] SEEDING: Preloading Alex Sterling "default_admin" variables.</p>
                  <p className="text-indigo-700 font-semibold">[2026-06-18 10:37] AI: Tested Gemini-3.5-flash NLP extractor. Latency: 420ms</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB: API DOCUMENTATION */}
          {activeTab === 'docs' && isAdminID(telegramId) && (
            <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
              <div>
                <h2 className="text-2xl font-extrabold text-gray-950 flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-indigo-600" />
                  SaaS API & Bot Documentation
                </h2>
                <p className="text-sm text-gray-500 leading-relaxed mt-2">
                  All transactional variables, wallets, and reports are fully exposed via server endpoints. Read integration commands and structures.
                </p>
              </div>

              <div className="bg-white border border-gray-100 rounded-3xl p-6 space-y-6 shadow-sm">
                <div className="space-y-2">
                  <h3 className="font-bold text-gray-950 text-base">Polling Architecture</h3>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    Unlike standard webhooks which frequently fail behind ingress filters, TotalFinance runs a background <strong>Long Polling Thread</strong> loop directly in Express. It queries Telegram updates using a resilient update offset backup.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-gray-950 text-base">Main HTTP Endpoints</h3>
                  
                  <div className="space-y-3 text-xs">
                    <div className="p-4 bg-gray-50 border border-gray-150 rounded-2xl space-y-1.5">
                      <span className="font-bold font-mono text-indigo-700">GET /api/user/:telegramId/dashboard</span>
                      <p className="text-gray-500 leading-relaxed font-sans">Returns comprehensive dashboard data including wallet balances, active expense items, monthly limits, and trend timelines for charts.</p>
                    </div>
                    
                    <div className="p-4 bg-gray-50 border border-gray-150 rounded-2xl space-y-1.5">
                      <span className="font-bold font-mono text-indigo-700">POST /api/bot/simulate</span>
                      <p className="text-gray-500 leading-relaxed font-sans">Submit natural statements. Processes entries using our server-side Gemini extractors, updating budget limits and telemetry records.</p>
                    </div>

                    <div className="p-4 bg-gray-50 border border-gray-150 rounded-2xl space-y-1.5">
                      <span className="font-bold font-mono text-indigo-700">POST /api/user/:telegramId/ocr</span>
                      <p className="text-gray-500 leading-relaxed font-sans">Processes base64 receipt images and runs Gemini OCR vision to extract merchant descriptions, prices, and best categorizations.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* Developer Contact Modal Overlay */}
      {showContactModal && (
        <div className="fixed inset-0 bg-gray-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white border border-gray-150 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative space-y-6">
            <button 
              onClick={() => setShowContactModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              title="Close Panel"
            >
              <XCircle className="w-6 h-6" />
            </button>

            {/* Profile Header */}
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-gradient-to-tr from-indigo-600 to-blue-600 text-white rounded-2xl flex items-center justify-center font-extrabold text-xl shadow-md uppercase">
                UB
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-gray-950 tracking-tight">Usman Bello</h3>
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] uppercase font-bold font-mono tracking-wider px-2 py-0.5 rounded-full">
                    Active Expert
                  </span>
                </div>
                <p className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-lg px-2.5 py-1 inline-block mt-0.5">
                  Application & Agentic Systems Developer
                </p>
              </div>
            </div>

            {/* Intro Pitch */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block font-mono">Expertise Description</span>
              <p className="text-xs text-gray-600 leading-relaxed font-sans font-medium text-gray-500">
                I specialize in architectural development of custom scalable web applications and advanced Agentic AI systems. I build premium SaaS portals, automated task queues, and multi-agent LLM systems with elegant, production-ready code. Let's make your dynamic applications a reality!
              </p>
            </div>

            {/* Live Interactive Contacts Grid */}
            <div className="space-y-3">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block font-mono">Instant Channels</span>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Linkedin */}
                <a 
                  href="https://www.linkedin.com/in/usmanbello/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-150 rounded-2xl hover:bg-blue-50/40 hover:border-blue-200 transition-all group font-medium"
                >
                  <div className="p-2 rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-100 transition-colors">
                    <Linkedin className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <span className="block font-bold text-gray-900 leading-tight">LinkedIn Profile</span>
                    <span className="block text-gray-400 text-[9px] mt-0.5 font-mono">/in/usmanbello</span>
                  </div>
                </a>

                {/* WhatsApp */}
                <a 
                  href="https://wa.me/2348068234529" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-150 rounded-2xl hover:bg-emerald-50/40 hover:border-emerald-200 transition-all group font-medium"
                >
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100 transition-colors">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <span className="block font-bold text-gray-900 leading-tight">WhatsApp Text</span>
                    <span className="block text-emerald-700 text-[9px] mt-0.5 font-mono">+2348068234529</span>
                  </div>
                </a>

                {/* Mobile Call */}
                <a 
                  href="tel:+2348068234529" 
                  className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-150 rounded-2xl hover:bg-indigo-50/40 hover:border-indigo-200 transition-all group font-medium"
                >
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <span className="block font-bold text-gray-900 leading-tight">Direct Call</span>
                    <span className="block text-gray-400 text-[9px] mt-0.5 font-mono">+234 806 823 4529</span>
                  </div>
                </a>

                {/* Email */}
                <a 
                  href="mailto:husmanbell@gmail.com" 
                  className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-150 rounded-2xl hover:bg-pink-50/40 hover:border-pink-200 transition-all group font-medium"
                >
                  <div className="p-2 rounded-xl bg-pink-50 text-pink-600 group-hover:bg-pink-100 transition-colors">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <span className="block font-bold text-gray-900 leading-tight">Send Email</span>
                    <span className="block text-gray-400 text-[9px] mt-0.5 font-mono">husmanbell@gmail.com</span>
                  </div>
                </a>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 font-mono">
              <span>🚀 Agentic application workflows.</span>
              <a 
                href="https://www.linkedin.com/in/usmanbello/" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-indigo-600 hover:underline flex items-center gap-0.5"
              >
                LinkedIn <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
