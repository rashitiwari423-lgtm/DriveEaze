import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Card, CardHeader } from '@/components';
import { MONTHLY_REVENUE_SERIES, WEEKLY_REVENUE_SERIES } from '@/services/api/mockData';
import { formatCurrency } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export function RevenueOverviewCard() {
  const [granularity, setGranularity] = useState<'monthly' | 'weekly'>('monthly');

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Revenue Overview"
        subtitle="Collected fees vs operating costs (INR)"
        action={
          <div className="inline-flex rounded-control border border-line-strong bg-brand-cream-soft p-0.5">
            <button
              type="button"
              onClick={() => setGranularity('monthly')}
              className={cn(
                'rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors',
                granularity === 'monthly'
                  ? 'bg-brand-purple text-white'
                  : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              6 Months
            </button>
            <button
              type="button"
              onClick={() => setGranularity('weekly')}
              className={cn(
                'rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors',
                granularity === 'weekly'
                  ? 'bg-brand-purple text-white'
                  : 'text-ink-secondary hover:text-ink-primary'
              )}
            >
              This Week
            </button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 rounded-panel border border-line bg-brand-cream-soft/75 p-3.5 sm:grid-cols-3">
        <div>
          <span className="block text-[11px] font-medium text-ink-secondary">December Revenue</span>
          <span className="mt-0.5 block font-display text-lg font-bold text-ink-primary tabular-nums">
            {formatCurrency(294500)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-ink-secondary">Previous Month</span>
          <span className="mt-0.5 block font-display text-lg font-bold text-ink-primary tabular-nums">
            {formatCurrency(268000)}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-1 flex items-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-status-success-bg px-2.5 py-1 text-xs font-semibold text-[#246850] tabular-nums">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            +9.9% vs Nov
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {granularity === 'monthly' ? (
            <AreaChart data={MONTHLY_REVENUE_SERIES} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="fgRevGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#49365F" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#49365F" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#77717B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                tick={{ fill: '#77717B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <RechartsTooltip
                formatter={(value: number, name: string) => [
                  formatCurrency(value),
                  name === 'revenue' ? 'Revenue' : 'Operating Expenses',
                ]}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EAE5DC',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#49365F"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#fgRevGrad)"
              />
              <Area
                type="monotone"
                dataKey="expenses"
                stroke="#E8B94F"
                strokeWidth={2}
                fillOpacity={0}
              />
            </AreaChart>
          ) : (
            <BarChart data={WEEKLY_REVENUE_SERIES} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#77717B', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                tick={{ fill: '#77717B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <RechartsTooltip
                formatter={(value: number) => [formatCurrency(value), 'Daily Collections']}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#EAE5DC',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="revenue" fill="#49365F" radius={[8, 8, 0, 0]} maxBarSize={36} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
