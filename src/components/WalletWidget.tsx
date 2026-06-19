/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Wallet, Plus, Trash2, Coins } from 'lucide-react';
import { DBWallet } from '../types.js';

interface WalletWidgetProps {
  wallets: DBWallet[];
  currencySymbol: string;
  onAddWallet: (name: string, balance: number, color: string) => void;
  onDeleteWallet: (walletId: string) => void;
}

export default function WalletWidget({
  wallets,
  currencySymbol,
  onAddWallet,
  onDeleteWallet,
}: WalletWidgetProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [color, setColor] = useState('#3B82F6');

  const presetColors = [
    '#10B981', // emerald
    '#3B82F6', // blue
    '#F59E0B', // amber
    '#EC4899', // rose
    '#8B5CF6', // purple
    '#06B6D4', // cyan
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddWallet(name, parseFloat(balance) || 0, color);
    setName('');
    setBalance('');
    setShowForm(false);
  };

  return (
    <div id="wallet-widget-card" className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-bold tracking-tight text-gray-900">Active Pipelines</h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Wallet
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="p-4 bg-[#F9FAFB] rounded-xl border border-gray-100 space-y-4 animate-fadeIn">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Pipeline Name</label>
            <input
              type="text"
              required
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              placeholder="e.g. Opay, PalmPay"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Initial Balance</label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-sm text-gray-400">{currencySymbol}</span>
              <input
                type="number"
                className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                placeholder="0.00"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Color Accent</label>
            <div className="flex gap-2">
              {presetColors.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full border-2 transition-all cursor-pointer ${
                    color === c ? 'border-gray-900 hover:border-gray-950 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end text-xs font-medium pt-1">
            <button
              type="button"
              className="px-3 py-1.5 text-gray-500 hover:text-gray-900 cursor-pointer"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {wallets.length === 0 ? (
          <div className="py-6 text-center text-gray-450 text-sm flex flex-col items-center gap-2">
            <Coins className="w-8 h-8 text-gray-300" />
            <p className="text-xs text-gray-500">No active wallets. Add one above or via the bot commands!</p>
          </div>
        ) : (
          wallets.map((wallet) => (
            <div
              key={wallet.id}
              className="flex items-center justify-between p-3 bg-[#F9FAFB] border border-gray-50 rounded-xl hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: wallet.color }} />
                <div>
                  <h4 className="text-sm font-semibold text-gray-800">{wallet.name}</h4>
                  <span className="text-[10px] uppercase tracking-wider text-gray-400 font-mono font-bold">
                    PIPELINE
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-gray-900">
                  {currencySymbol} {wallet.balance.toLocaleString()}
                </span>
                <button
                  onClick={() => onDeleteWallet(wallet.id)}
                  className="text-gray-400 hover:text-rose-500 transition-colors cursor-pointer p-1"
                  title="Remove Wallet"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
