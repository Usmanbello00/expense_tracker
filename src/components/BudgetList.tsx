/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Target, Sliders, AlertCircle } from 'lucide-react';

interface BudgetStatus {
  id: string;
  category: string;
  emoji: string;
  limit: number;
  spent: number;
  percentage: number;
}

interface BudgetListProps {
  budgets: BudgetStatus[];
  categories: Array<{ id: string; name: string; emoji: string }>;
  currencySymbol: string;
  onSetBudget: (categoryId: string, limit: number) => void;
}

export default function BudgetList({
  budgets,
  categories,
  currencySymbol,
  onSetBudget,
}: BudgetListProps) {
  const [showConfig, setShowConfig] = useState(false);
  const [selectedCat, setSelectedCat] = useState(categories[0]?.id || '');
  const [limit, setLimit] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCat || !limit) return;
    onSetBudget(selectedCat, parseFloat(limit) || 0);
    setLimit('');
    setShowConfig(false);
  };

  return (
    <div id="budget-list-card" className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-bold tracking-tight text-gray-900">Monthly Budgets</h2>
        </div>
        <button
          onClick={() => setShowConfig(!showConfig)}
          className="flex items-center gap-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
        >
          <Sliders className="w-3.5 h-3.5" />
          Manage Targets
        </button>
      </div>

      {showConfig && (
        <form onSubmit={handleSave} className="p-4 bg-[#F9FAFB] rounded-xl border border-gray-100 space-y-4 animate-fadeIn">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Target Category</label>
            <select
              className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
            >
              <option value="all_categories">🌐 All Categories (Overall Budget)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Monthly Spending Limit</label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-sm text-gray-400">{currencySymbol}</span>
              <input
                type="number"
                required
                className="w-full bg-white border border-gray-200 text-gray-900 rounded-lg pl-8 pr-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                placeholder="Limit amount"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end text-xs font-medium pt-1">
            <button
              type="button"
              className="px-3 py-1.5 text-gray-500 hover:text-gray-900 cursor-pointer"
              onClick={() => setShowConfig(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-md cursor-pointer"
            >
              Set Budget
            </button>
          </div>
        </form>
      )}

      <div className="space-y-5">
        {budgets.length === 0 ? (
          <div className="py-8 text-center text-gray-400 text-sm flex flex-col items-center gap-1.5">
            <AlertCircle className="w-7 h-7 text-gray-300" />
            <p className="text-xs text-gray-500">No active spend buffers configured.</p>
            <span className="text-[11px] text-gray-450 max-w-[220px]">
              Type `/budget food 120000` to setup limits, or configure using the button above!
            </span>
          </div>
        ) : (
          budgets.map((b) => {
            // progress bar color
            let pColor = 'bg-indigo-600';
            if (b.percentage >= 100) pColor = 'bg-rose-500';
            else if (b.percentage >= 80) pColor = 'bg-orange-500';
            else if (b.percentage >= 50) pColor = 'bg-amber-555 bg-amber-500';

            return (
              <div key={b.id} className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                    <span className="text-base">{b.emoji}</span>
                    {b.category}
                  </span>
                  <span className="text-gray-500 font-mono text-xs">
                    {currencySymbol} {b.spent.toLocaleString()} / {currencySymbol} {b.limit.toLocaleString()}
                  </span>
                </div>
                
                <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full ${pColor} transition-all duration-500`}
                    style={{ width: `${Math.min(b.percentage, 100)}%` }}
                  />
                </div>

                <div className="flex justify-between text-[11px] p-0.5 font-mono text-gray-400">
                  <span>Usage Level</span>
                  <span className={b.percentage >= 100 ? 'text-rose-600 font-bold' : b.percentage >= 80 ? 'text-orange-600 font-bold' : 'text-gray-500 font-bold'}>
                    {b.percentage}%
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
