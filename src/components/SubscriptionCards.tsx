/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CreditCard, Shield, Check, Star, RefreshCw, Sparkles, Building, Percent } from 'lucide-react';

interface SubscriptionCardsProps {
  currentPlan: 'Free' | 'Premium' | 'Business';
  currencySymbol: string;
  onUpgradePlan: (
    plan: 'Free' | 'Premium' | 'Business',
    provider: string,
    billingCycle: 'monthly' | 'annually',
    reference?: string,
    amountPaid?: number
  ) => void;
}

export default function SubscriptionCards({
  currentPlan,
  currencySymbol,
  onUpgradePlan,
}: SubscriptionCardsProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<'Free' | 'Premium' | 'Business' | null>(null);
  const [processing, setProcessing] = useState(false);
  const [paystackEmail, setPaystackEmail] = useState('');
  const [showPaystackForm, setShowPaystackForm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const plans = [
    {
      id: 'Free' as const,
      name: 'Free Starter',
      prices: {
        monthly: { perMonth: 0, totalBill: 0 },
        annually: { perMonth: 0, totalBill: 0 },
      },
      period: 'Forever',
      icon: Shield,
      color: 'from-[#F9FAFB] to-[#F3F4F6] border-gray-200/80 shadow-sm',
      features: [
        '100 Expenses/month ceiling',
        'Up to 2 active wallets',
        'Basic text transaction parser',
        'Daily offline summaries',
      ],
    },
    {
      id: 'Premium' as const,
      name: 'Pro Premium',
      prices: {
        monthly: { perMonth: 1500, totalBill: 1500 },
        annually: { perMonth: 975, totalBill: 11700 }, // exactly 35% discount
      },
      period: 'month',
      icon: Star,
      popular: true,
      color: 'from-blue-50/50 to-blue-50/10 border-blue-200 shadow-sm shadow-blue-100/50',
      features: [
        'Unlimited monthly expenses',
        'Unlimited active wallet channels',
        'Full PDF balance statement generator',
        'Gemini automated receipt OCR scanner',
        'Gemini speech voice notes transcriber',
        'Real-time savings advisor chatbot',
      ],
    },
    {
      id: 'Business' as const,
      name: 'Business Ledger',
      prices: {
        monthly: { perMonth: 35000, totalBill: 35000 },
        annually: { perMonth: 22750, totalBill: 273000 }, // exactly 35% discount
      },
      period: 'month',
      icon: Building,
      color: 'from-[#F9FAFB] to-[#F3F4F6] border-gray-200/80 shadow-sm',
      features: [
        'Shared group wallets support',
        'Multi-user collaborative channel logging',
        'Custom corporate Excel spreadsheets export',
        'Smart corporate budget forecasting',
        'Primary finance coach integrations',
        '24/7 dedicated SaaS technical support',
      ],
    },
  ];

  const handleCheckoutInitiate = (p: typeof plans[0]) => {
    if (p.id === 'Free') return;
    setSelectedPlan(p.id);
    setErrorMessage(null);
    setShowPaystackForm(true);
  };

  const handlePaystackPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    
    const emailToUse = paystackEmail.trim() || 'customer@totalfinance.saas';
    const planConfig = plans.find((p) => p.id === selectedPlan);
    if (!planConfig) return;

    const priceInfo = billingCycle === 'monthly' ? planConfig.prices.monthly : planConfig.prices.annually;
    const finalAmount = priceInfo.totalBill;

    setProcessing(true);
    setErrorMessage(null);

    try {
      // Initialize Paystack Pop
      const PaystackPop = (window as any).PaystackPop;
      if (!PaystackPop) {
        throw new Error('Paystack Payment Gateway remains offline (script unmounted). Please check link.');
      }

      const handler = PaystackPop.setup({
        key: 'pk_live_800faa4f92a07a8ae5ee7696637bb6a963d97798',
        email: emailToUse,
        amount: Math.round(finalAmount * 100), // Paystack amount is in kobo, must be integer
        currency: 'NGN',
        ref: 'tf_pay_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now(),
        callback: (response: any) => {
          setProcessing(false);
          setShowPaystackForm(false);
          setSelectedPlan(null);
          // Trigger successful app upgrade API update
          onUpgradePlan(selectedPlan, 'Paystack', billingCycle, response.reference, finalAmount);
        },
        onClose: () => {
          setProcessing(false);
        },
      });
      handler.openIframe();
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Error occurred initializing Paystack Gateway.');
      setProcessing(false);
    }
  };

  return (
    <div id="saas-pricing-tab" className="space-y-8">
      <div className="text-center max-w-xl mx-auto space-y-3">
        <div className="inline-flex items-center gap-1 bg-blue-50 border border-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-semibold">
          <Percent className="w-3.5 h-3.5" />
          <span>Real-time Secure Payments Powered by Paystack</span>
        </div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center justify-center gap-1.5 font-sans">
          <Sparkles className="w-6 h-6 text-yellow-500 animate-pulse" />
          SaaS Dashboard Monetics
        </h2>
        <p className="text-sm text-gray-500 leading-relaxed">
          Unlock maximum Telegram AI assistant capacities, speech recording transcripts, and premium real-time advisor algorithms instantly.
        </p>

        {/* Billing period switcher toggle with discount badge */}
        <div className="pt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              billingCycle === 'monthly'
                ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                : 'bg-white text-gray-500 hover:text-gray-900 border-gray-200'
            }`}
          >
            Bill Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('annually')}
            className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
              billingCycle === 'annually'
                ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                : 'bg-white text-gray-500 hover:text-gray-900 border-gray-200'
            }`}
          >
            Bill Annually
            <span className="bg-emerald-500 text-white text-[9px] font-black tracking-wide uppercase px-1.5 py-0.5 rounded">
              Save ~35%
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((p) => {
          const Icon = p.icon;
          const isCurrent = currentPlan === p.id;
          const priceInfo = billingCycle === 'monthly' ? p.prices.monthly : p.prices.annually;

          return (
            <div
              key={p.id}
              className={`bg-gradient-to-br ${p.color} border-2 rounded-3xl p-6 relative flex flex-col justify-between transition-all duration-300 hover:scale-[1.01] ${p.popular ? 'border-blue-300' : 'border-gray-200/85'}`}
            >
              {p.popular && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-600 text-white font-extrabold tracking-wider uppercase px-3.5 py-1 rounded-full text-[9px] shadow-sm">
                  Most Popular
                </span>
              )}

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className={`p-2 rounded-xl ${p.popular ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                    <Icon className={`w-5 h-5 ${p.popular ? 'text-blue-600' : 'text-gray-500'}`} />
                  </div>
                  <h3 className="font-extrabold text-gray-900 text-base">{p.name}</h3>
                </div>

                <div className="flex flex-col justify-start align-baseline pt-1">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black text-gray-950">
                      {priceInfo.perMonth === 0 ? 'Free' : `${currencySymbol}${priceInfo.perMonth.toLocaleString()}`}
                    </span>
                    <span className="text-xs text-gray-400">/month</span>
                  </div>
                  {billingCycle === 'annually' && priceInfo.totalBill > 0 && (
                    <span className="text-[10px] text-emerald-600 font-bold mt-1">
                      Billed annually: {currencySymbol}{priceInfo.totalBill.toLocaleString()} / year
                    </span>
                  )}
                </div>

                <ul className="space-y-2.5 pt-3 border-t border-gray-100">
                  {p.features.map((feature, idx) => (
                    <li key={idx} className="flex gap-2 text-xs text-gray-600 leading-relaxed">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                <button
                  disabled={isCurrent || p.id === 'Free'}
                  onClick={() => handleCheckoutInitiate(p)}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    isCurrent
                      ? 'bg-gray-100 text-gray-400 border border-gray-200 cursor-default'
                      : p.id === 'Free'
                      ? 'bg-gray-50 border border-gray-150 text-gray-400 cursor-default'
                      : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-md font-extrabold tracking-tight transform hover:-translate-y-0.2'
                  }`}
                >
                  {isCurrent ? '⚡ Currently Active' : p.id === 'Free' ? 'Default Access' : 'Upgrade via Paystack'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Checkout Modal Overlay with Real Paystack Integration */}
      {selectedPlan && showPaystackForm && (
        <div className="fixed inset-0 bg-gray-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <form
            onSubmit={handlePaystackPayment}
            className="bg-white border border-gray-150 rounded-3xl p-6 max-w-sm w-full shadow-2xl relative space-y-6"
          >
            <h3 className="text-lg font-bold text-gray-950 tracking-tight flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-blue-600" />
              Paystack Live Portal
            </h3>

            <div>
              <p className="text-xs text-gray-500 leading-relaxed">
                Enter your payment email. On confirmation, the secure official Paystack payment gateway window will open to complete this live transaction.
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-xl">
                {errorMessage}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                  Your Billing Email Address
                </label>
                <input
                  required
                  type="email"
                  value={paystackEmail}
                  onChange={(e) => setPaystackEmail(e.target.value)}
                  placeholder="e.g. client@example.com"
                  className="w-full border-gray-200 border bg-gray-50 rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 font-medium text-gray-800"
                />
              </div>

              <div className="p-3.5 bg-gray-50 border border-gray-100 rounded-xl space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-400">Selected Plan:</span>
                  <span className="font-bold text-gray-900">{plans.find((p) => p.id === selectedPlan)?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Billing Cycle:</span>
                  <span className="font-bold capitalize text-gray-900">{billingCycle}</span>
                </div>
                <div className="flex justify-between font-semibold border-t border-gray-200/60 pt-2 mt-2">
                  <span className="text-gray-900">Final Total Price:</span>
                  <span className="text-blue-600 font-bold">
                    {currencySymbol}
                    {(billingCycle === 'monthly'
                      ? plans.find((p) => p.id === selectedPlan)?.prices.monthly.totalBill
                      : plans.find((p) => p.id === selectedPlan)?.prices.annually.totalBill
                    )?.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 text-xs font-semibold pt-1">
              <button
                type="button"
                disabled={processing}
                onClick={() => {
                  setSelectedPlan(null);
                  setShowPaystackForm(false);
                }}
                className="w-1/2 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-center cursor-pointer transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-center flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 font-bold shadow-md"
              >
                {processing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  'Launch Gateway'
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
