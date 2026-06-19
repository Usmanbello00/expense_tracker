/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Trash2,
  Edit2,
  Check,
  Search,
  ArrowRight,
  Eye,
  RefreshCw,
  Coins,
  ShieldAlert,
  Loader2,
  Lock,
  Globe,
  Settings,
  XCircle,
  TrendingUp
} from 'lucide-react';
import { DBUser } from '../types.ts';

interface UserWithStats extends DBUser {
  totalAssets: number;
  totalWallets: number;
  transactionsCount: number;
  subscription: {
    plan: 'Free' | 'Premium' | 'Business';
    status: string;
    end_date: string;
  } | null;
}

interface UserDirectoryProps {
  currentTelegramId: string;
  onSwitchUser: (tgId: string) => void;
  onRefreshDashboard: () => void;
}

export default function UserDirectory({ currentTelegramId, onSwitchUser, onRefreshDashboard }: UserDirectoryProps) {
  const [users, setUsers] = useState<UserWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Registration Form State
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [newTgId, setNewTgId] = useState('');
  const [newFirstName, setNewFirstName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPlan, setNewPlan] = useState<'Free' | 'Premium' | 'Business'>('Free');
  const [newCurrency, setNewCurrency] = useState<'NGN' | 'USD' | 'GBP' | 'EUR'>('NGN');
  const [newTimezone, setNewTimezone] = useState('GMT+1');
  const [initialCash, setInitialCash] = useState('10000');
  const [initialBank, setInitialBank] = useState('50000');
  const [submittingReg, setSubmittingReg] = useState(false);
  const [regSuccess, setRegSuccess] = useState(false);

  // Edit User Form State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPlan, setEditPlan] = useState<'Free' | 'Premium' | 'Business'>('Free');
  const [editCurrency, setEditCurrency] = useState<'NGN' | 'USD' | 'GBP' | 'EUR'>('NGN');
  const [editTimezone, setEditTimezone] = useState('GMT+1');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Fetch Users from API
  const fetchUsersList = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch(`/api/users?auth=${currentTelegramId}`);
      const payload = await res.json();
      if (res.ok) {
        setUsers(payload.users || []);
      } else {
        setErrorMsg(payload.error || 'Failed to retrieve registered users.');
      }
    } catch (e) {
      console.error(e);
      setErrorMsg('Error communicating with core administration backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersList();
  }, [currentTelegramId]);

  // Handle Registration
  const handleRegisterUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTgId.trim()) return;

    try {
      setSubmittingReg(true);
      setErrorMsg(null);
      const res = await fetch('/api/users/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telegram_id: newTgId.trim(),
          first_name: newFirstName.trim(),
          username: newUsername.trim(),
          plan: newPlan,
          currency: newCurrency,
          timezone: newTimezone,
          initial_cash: parseFloat(initialCash) || 0,
          initial_bank: parseFloat(initialBank) || 0
        }),
      });

      const payload = await res.json();
      if (res.ok) {
        setRegSuccess(true);
        // Reset states
        setNewTgId('');
        setNewFirstName('');
        setNewUsername('');
        setNewPlan('Free');
        setNewCurrency('NGN');
        // Reload list, and flash success
        await fetchUsersList();
        setTimeout(() => setRegSuccess(false), 3000);
        setShowRegisterForm(false);
      } else {
        setErrorMsg(payload.error || 'Registration failed.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Connection error during registration.');
    } finally {
      setSubmittingReg(false);
    }
  };

  // Handle Edit Submission
  const handleUpdateUser = async (telegramId: string) => {
    try {
      setSubmittingEdit(true);
      setErrorMsg(null);
      const res = await fetch(`/api/user/${telegramId}/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: editFirstName,
          username: editUsername,
          plan: editPlan,
          currency: editCurrency,
          timezone: editTimezone
        }),
      });

      const payload = await res.json();
      if (res.ok) {
        setEditingUserId(null);
        await fetchUsersList();
        // If updating currently active user, refresh entire app state
        if (telegramId === currentTelegramId) {
          onRefreshDashboard();
        }
      } else {
        setErrorMsg(payload.error || 'Failed to modify database record.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Connection error during database modification.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Handle Delete
  const handleDeleteUser = async (telegramId: string) => {
    if (!window.confirm(`Are you absolutely sure you want to delete and fully clear user "${telegramId}" and all their budgets, wallets, transactions, and scan entries from database indexes? This action is permanent.`)) {
      return;
    }

    try {
      setErrorMsg(null);
      const res = await fetch(`/api/user/${telegramId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        // If we deleted the active user, switch to fallback
        if (telegramId === currentTelegramId) {
          onSwitchUser('simulator_user');
        } else {
          await fetchUsersList();
        }
      } else {
        const payload = await res.json();
        setErrorMsg(payload.error || 'Failed to deregister user.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Connection error during server deletion loop.');
    }
  };

  // Format Currencies
  const getCurrencySymbol = (cur: string) => {
    const syms: Record<string, string> = { NGN: '₦', USD: '$', GBP: '£', EUR: '€' };
    return syms[cur] || '₦';
  };

  const getPlanBadgeStyle = (plan: 'Free' | 'Premium' | 'Business') => {
    if (plan === 'Business') return 'bg-purple-50 text-purple-700 border border-purple-200';
    if (plan === 'Premium') return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
    return 'bg-gray-100 text-gray-750 text-gray-600 border border-gray-250 border-gray-200';
  };

  // Filter list
  const filteredUsers = users.filter(u => {
    const term = searchQuery.toLowerCase();
    return (
      (u.first_name || '').toLowerCase().includes(term) ||
      (u.username || '').toLowerCase().includes(term) ||
      (u.telegram_id || '').toLowerCase().includes(term)
    );
  });

  return (
    <div id="user-directory-container" className="bg-white border border-gray-100 rounded-3xl p-6 shadow-xs space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-extrabold text-gray-950 text-lg flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            Registered SaaS Bot Users Directory
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Identify, register, and monitor database accounts. Switch dashboard view contexts to modify records separately.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRegisterForm(!showRegisterForm)}
            className="bg-indigo-650 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            {showRegisterForm ? 'Collapse Form' : 'Register User'}
          </button>
          <button
            onClick={fetchUsersList}
            className="p-2.5 text-gray-400 hover:text-gray-950 hover:bg-gray-100 rounded-xl transition-all cursor-pointer"
            title="Refresh Directory"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ERROR / SUCCESS ALERTS */}
      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {regSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 animate-bounce" />
          <span>User account registered successfully with Cash and Bank pipelines!</span>
        </div>
      )}

      {/* REGISTRATION FORM PANEL */}
      {showRegisterForm && (
        <form onSubmit={handleRegisterUser} className="bg-gray-50 p-5 rounded-2xl border border-gray-150 space-y-4 animate-fadeIn">
          <h4 className="font-bold text-gray-950 text-sm flex items-center gap-1.5 border-b border-gray-200 pb-2">
            <UserPlus className="w-4.5 h-4.5 text-indigo-600" />
            Provision New Core Ledger Account
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">Telegram ID / Chat ID (Required)</label>
              <input
                type="text"
                required
                placeholder="E.g. 59283726"
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={newTgId}
                onChange={(e) => setNewTgId(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">First & Last Name</label>
              <input
                type="text"
                required
                placeholder="E.g. Damilola Cole"
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={newFirstName}
                onChange={(e) => setNewFirstName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">Username (without @)</label>
              <input
                type="text"
                required
                placeholder="E.g. dami_cole"
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">SaaS Subscription Plan</label>
              <select
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value as any)}
              >
                <option value="Free">Free Tier</option>
                <option value="Premium">Premium Pro</option>
                <option value="Business">Business VIP</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">Ledger Base Currency</label>
              <select
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value as any)}
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">Initial Cash Wallet balance</label>
              <input
                type="number"
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={initialCash}
                onChange={(e) => setInitialCash(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500 block">Initial Bank Wallet balance</label>
              <input
                type="number"
                className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 focus:outline-none focus:border-indigo-500"
                value={initialBank}
                onChange={(e) => setInitialBank(e.target.value)}
              />
            </div>
          </div>

          <div className="text-right pt-2">
            <button
              type="submit"
              disabled={submittingReg}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-5 rounded-xl text-xs flex items-center gap-1.5 ml-auto transition-all cursor-pointer"
            >
              {submittingReg ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating Pipelines...
                </>
              ) : (
                'Confirm Registrar Enrollment'
              )}
            </button>
          </div>
        </form>
      )}

      {/* SEARCH AND DIRECTORY TABLE */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
          <input
            type="text"
            className="w-full bg-[#FAFAFA] text-xs text-gray-900 placeholder-gray-400 rounded-xl pl-10 pr-4 py-3 border border-gray-200 focus:outline-none focus:border-indigo-500 font-medium"
            placeholder="Search accounts by First Name, username handles, or Telegram chat ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
            <p className="text-xs text-gray-500">Retrieving ledger index registers...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-gray-400 border border-dashed border-gray-200 rounded-2xl">
            <p className="text-sm">No registered пользователей match your search filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-gray-100 rounded-2xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-[10px] font-bold text-gray-400 uppercase tracking-wider font-mono">
                  <th className="p-4">Indent / Handle</th>
                  <th className="p-4">Telegram ID</th>
                  <th className="p-4">Base Config</th>
                  <th className="p-4 text-right">Combined Asset Value</th>
                  <th className="p-4 text-center">Txns Volume</th>
                  <th className="p-4 text-right">Context Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                {filteredUsers.map((u) => {
                  const isEditing = editingUserId === u.id;
                  const isActive = currentTelegramId === u.telegram_id || currentTelegramId === u.id;

                  return (
                    <tr
                      key={u.id}
                      className={`hover:bg-gray-50/50 transition-colors ${
                        isActive ? 'bg-indigo-50/20' : ''
                      }`}
                    >
                      {/* Name / Handle */}
                      <td className="p-4">
                        {isEditing ? (
                          <div className="space-y-1.5 max-w-[170px]">
                            <input
                              type="text"
                              className="w-full bg-white border border-gray-200 p-1 rounded text-xs focus:outline-none"
                              value={editFirstName}
                              onChange={(e) => setEditFirstName(e.target.value)}
                              placeholder="Name"
                            />
                            <input
                              type="text"
                              className="w-full bg-white border border-gray-200 p-1 rounded text-xs focus:outline-none"
                              value={editUsername}
                              onChange={(e) => setEditUsername(e.target.value)}
                              placeholder="Username"
                            />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center font-bold text-[10px]">
                              {(u.first_name || 'U').substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-bold text-gray-950 flex items-center gap-1">
                                {u.first_name}
                                {isActive && (
                                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-mono px-1.5 py-0.2 rounded-full font-bold">
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-gray-450 text-gray-450 text-gray-450 block text-gray-400">@{u.username}</span>
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Telegram ID */}
                      <td className="p-4 font-mono font-bold text-gray-500">
                        {u.telegram_id}
                      </td>

                      {/* Base Config: Plan & Currency */}
                      <td className="p-4">
                        {isEditing ? (
                          <div className="space-y-1.5 max-w-[110px]">
                            <select
                              className="w-full bg-white border border-gray-200 p-1 rounded text-xs focus:outline-none"
                              value={editPlan}
                              onChange={(e) => setEditPlan(e.target.value as any)}
                            >
                              <option value="Free">Free</option>
                              <option value="Premium">Premium</option>
                              <option value="Business">Business</option>
                            </select>
                            <select
                              className="w-full bg-white border border-gray-200 p-1 rounded text-xs focus:outline-none"
                              value={editCurrency}
                              onChange={(e) => setEditCurrency(e.target.value as any)}
                            >
                              <option value="NGN">NGN</option>
                              <option value="USD">USD</option>
                              <option value="GBP">GBP</option>
                              <option value="EUR">EUR</option>
                            </select>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${getPlanBadgeStyle(u.plan)}`}>
                              {u.plan}
                            </span>
                            <span className="text-[10px] text-gray-400 block font-bold font-mono">
                              ({u.currency})
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Combined Asset Value */}
                      <td className="p-4 text-right font-bold text-gray-950 font-mono">
                        {getCurrencySymbol(u.currency)}
                        {u.totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        <span className="text-[10px] text-gray-400 block font-normal mt-0.5">
                          Across {u.totalWallets} Wallets
                        </span>
                      </td>

                      {/* Transaction Count */}
                      <td className="p-4 text-center">
                        <span className="bg-gray-100 text-gray-700 font-mono font-bold px-2.5 py-1 rounded-full text-xs">
                          {u.transactionsCount}
                        </span>
                      </td>

                      {/* Context Control Actions */}
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => handleUpdateUser(u.telegram_id)}
                                disabled={submittingEdit}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                                title="Save changes"
                              >
                                {submittingEdit ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Check className="w-4.5 h-4.5" />
                                )}
                              </button>
                              <button
                                onClick={() => setEditingUserId(null)}
                                className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"
                                title="Cancel"
                              >
                                <XCircle className="w-4.5 h-4.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              {!isActive && (
                                <button
                                  onClick={() => {
                                    onSwitchUser(u.telegram_id);
                                  }}
                                  className="text-[10px] font-bold bg-white hover:bg-indigo-50 text-indigo-600 border border-indigo-200 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                  title="Switch to this user dashboard profile"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Switch Profile
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setEditingUserId(u.id);
                                  setEditFirstName(u.first_name || '');
                                  setEditUsername(u.username || '');
                                  setEditPlan(u.plan || 'Free');
                                  setEditCurrency(u.currency || 'NGN');
                                  setEditTimezone(u.timezone || 'GMT+1');
                                }}
                                className="p-2 text-gray-400 hover:text-gray-950 hover:bg-gray-150 border border-transparent hover:border-gray-100 rounded-lg transition-all"
                                title="Edit user properties separately"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u.telegram_id)}
                                disabled={u.id === 'simulator_user'}
                                className={`p-2 rounded-lg transition-all ${
                                  u.id === 'simulator_user'
                                    ? 'text-gray-200 cursor-not-allowed'
                                    : 'text-gray-400 hover:text-rose-600 hover:bg-rose-50'
                                }`}
                                title={u.id === 'simulator_user' ? "Cannot delete default demo user" : "Deregister and purge user database records"}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
