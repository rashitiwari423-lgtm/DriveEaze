import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Card, CardHeader, EmptyState } from '@/components';
import { MONTHLY_REVENUE_SERIES, WEEKLY_REVENUE_SERIES } from '@/services/api/mockData';
import { formatCurrency } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export function RevenueOverviewCard() {
  const [granularity, setGranularity] = useState<'monthly' | 'weekly'>('monthly');
  const [compareMode, setCompareMode] = useState<'expenses' | 'prevYear'>('expenses');

  const dec = MONTHLY_REVENUE_SERIES[MONTHLY_REVENUE_SERIES.length - 1];
  const nov = MONTHLY_REVENUE_SERIES[MONTHLY_REVENUE_SERIES.length - 2];
  const momPct = (((dec.revenue - nov.revenue) / nov.revenue) * 100).toFixed(1);
  const netMargin = dec.revenue - dec.expenses;
  const weeklyTotal = WEEKLY_REVENUE_SERIES.reduce((sum, d) => sum + d.revenue, 0);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Revenue Overview"
        subtitle={
          granularity === 'monthly'
            ? '6-month revenue vs expenses & previous-year baseline (INR)'
            : 'Daily collections across the current week (Mon–Sun)'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {granularity === 'monthly' && (
              <div className="inline-flex rounded-control border border-line-strong bg-brand-cream-soft p-0.5">
                <button
                  type="button"
                  onClick={() => setCompareMode('expenses')}
                  className={cn(
                    'rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors',
                    compareMode === 'expenses'
                      ? 'bg-brand-gold text-ink-primary font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  )}
                >
                  vs Expenses
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('prevYear')}
                  className={cn(
                    'rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors',
                    compareMode === 'prevYear'
                      ? 'bg-brand-gold text-ink-primary font-semibold'
                      : 'text-ink-secondary hover:text-ink-primary'
                  )}
                >
                  vs Last Year
                </button>
              </div>
            )}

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
                Monthly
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
                Weekly
              </button>
            </div>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 rounded-panel border border-line bg-brand-cream-soft/75 p-3.5 sm:grid-cols-4">
        <div>
          <span className="block text-[11px] font-medium text-ink-secondary">
            {granularity === 'monthly' ? 'December Revenue' : 'Week Collections'}
          </span>
          <span className="mt-0.5 block font-display text-lg font-bold text-ink-primary tabular-nums">
            {formatCurrency(granularity === 'monthly' ? dec.revenue : weeklyTotal)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-ink-secondary">Previous Month</span>
          <span className="mt-0.5 block font-display text-lg font-bold text-ink-primary tabular-nums">
            {formatCurrency(nov.revenue)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium text-ink-secondary">Est. Net Margin</span>
          <span className="mt-0.5 block font-display text-lg font-bold text-status-success tabular-nums">
            {formatCurrency(netMargin)}
          </span>
        </div>
        <div className="flex items-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-status-success-bg px-2.5 py-1 text-xs font-semibold text-[#246850] tabular-nums">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />+{momPct}% vs Nov
          </span>
        </div>
      </div>

      {MONTHLY_REVENUE_SERIES.length === 0 ? (
        <EmptyState title="No revenue data" description="Posted receipts will chart here once recorded." />
      ) : (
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
                    name === 'revenue'
                      ? 'Revenue'
                      : name === 'expenses'
                        ? 'Operating Expenses'
                        : 'Last Year Revenue',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#EAE5DC',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  name="Revenue"
                  dataKey="revenue"
                  stroke="#49365F"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#fgRevGrad)"
                />
                <Area
                  type="monotone"
                  name={compareMode === 'expenses' ? 'Operating Expenses' : 'Previous Year'}
                  dataKey={compareMode}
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
                <Bar dataKey="revenue" name="Daily Collections" fill="#49365F" radius={[8, 8, 0, 0]} maxBarSize={36} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
