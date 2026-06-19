/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Users, UserPlus, Gift, Sparkles, CheckCircle } from 'lucide-react';

interface ReferralCenterProps {
  referralsCount: number;
  currentPlan: 'Free' | 'Premium' | 'Business';
  onInviteFriend: (name: string) => void;
}

export default function ReferralCenter({
  referralsCount,
  currentPlan,
  onInviteFriend,
}: ReferralCenterProps) {
  const [friendName, setFriendName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim()) return;
    setLoading(true);
    
    setTimeout(() => {
      onInviteFriend(friendName.trim());
      setFriendName('');
      setLoading(false);
    }, 1000); // referral network look-up delay
  };

  const target = 3;
  const progressPercent = Math.min((referralsCount / target) * 100, 100);

  return (
    <div id="referrals-card" className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-bold tracking-tight text-gray-900">Referrals Network</h2>
        </div>
        <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 rounded-full font-mono font-bold">
          Monetization Boost
        </span>
      </div>

      <div className="space-y-4">
        <p className="text-sm text-gray-500 leading-relaxed">
          Invite friends to use TotalFinance! When <strong className="text-gray-900">3 successful friends</strong> join your circle, we automatically kickstart <strong className="text-gray-900">1 Month of Free Premium Pro access</strong>.
        </p>

        {/* Invite Form */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            required
            disabled={loading}
            className="flex-1 bg-white border border-gray-200 text-sm text-gray-950 placeholder-gray-400 rounded-xl px-4 py-2.5 focus:outline-none focus:border-indigo-500 font-medium"
            placeholder="Type friend's first name, e.g. Tunde"
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading || !friendName.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white disabled:bg-gray-100 disabled:text-gray-400 px-5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Invite Friend
          </button>
        </form>

        {/* Progress gauge */}
        <div className="p-5 bg-[#F9FAFB] rounded-2xl border border-gray-100 space-y-4">
          <div className="flex justify-between items-center text-sm">
            <span className="font-semibold text-gray-800">Referred Friends Circle</span>
            <span className="font-mono text-indigo-600 font-bold text-xs">
              {referralsCount} / {target} Joined
            </span>
          </div>

          <div className="w-full bg-gray-150 bg-gray-250 bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-start gap-2.5 text-xs text-gray-500 leading-normal">
            <Gift className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              {referralsCount >= target ? (
                <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  Unlocked! You have been upgraded to Premium access!
                </span>
              ) : (
                <span>
                  Simulate inviting <strong className="text-gray-800 font-bold">{target - referralsCount} more friend(s)</strong> to dynamically trigger a free plan boost!
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
