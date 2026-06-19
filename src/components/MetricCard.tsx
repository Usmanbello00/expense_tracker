/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  colorClass: string;
  bgClass: string;
}

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  colorClass,
  bgClass,
}: MetricCardProps) {
  // Map parameters to clean light minimalism equivalents
  let lightBgClass = 'bg-[#F3F4F6]';
  let lightColorClass = 'text-gray-600';
  let statusTextColor = 'text-gray-500';

  const titleLower = title.toLowerCase();
  if (titleLower.includes('inflow') || titleLower.includes('income')) {
    lightBgClass = 'bg-green-50';
    lightColorClass = 'text-green-600';
    statusTextColor = 'text-green-600';
  } else if (titleLower.includes('outflow') || titleLower.includes('expense')) {
    lightBgClass = 'bg-rose-50';
    lightColorClass = 'text-rose-600';
    statusTextColor = 'text-rose-600';
  } else if (titleLower.includes('savings') || titleLower.includes('rate')) {
    lightBgClass = 'bg-amber-50';
    lightColorClass = 'text-amber-600';
    statusTextColor = 'text-amber-600';
  } else if (titleLower.includes('balance') || titleLower.includes('asset')) {
    lightBgClass = 'bg-indigo-50';
    lightColorClass = 'text-indigo-600';
    statusTextColor = 'text-indigo-600';
  }

  return (
    <div id={`metric-${title.toLowerCase().replace(/\s+/g, '-')}`} className="bg-[#F9FAFB] border border-gray-100 rounded-2xl p-6 hover:shadow-sm hover:border-gray-200 transition-all flex items-start justify-between">
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">{title}</span>
        <h3 className="text-2xl font-bold text-gray-900 tracking-tight">{value}</h3>
        <p className={`text-xs font-medium flex items-center gap-1 ${statusTextColor}`}>
          {subtitle}
        </p>
      </div>
      <div className={`p-3 rounded-xl ${lightBgClass} flex items-center justify-center shrink-0`}>
        <Icon className={`w-5 h-5 ${lightColorClass}`} />
      </div>
    </div>
  );
}
