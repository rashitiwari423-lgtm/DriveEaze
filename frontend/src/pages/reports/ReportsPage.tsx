import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, StatCard, Tabs, useToast } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { MONTHLY_REVENUE_SERIES } from '@/services/api/mockData';
import { exportToCsv, formatCurrency } from '@/utils/formatters';

const PIE_COLORS = ['#49365F', '#E8B94F', '#3D9877', '#5D91B7'];

export function ReportsPage() {
  const { courses, learners, instructors, vehicles, enquiries, licences, expenses } = useAppData();
  const { pushToast } = useToast();
  const [tab, setTab] = useState('financials');

  const courseRevenue = useMemo(
    () =>
      courses.map((c) => {
        const enrolled = learners.filter((l) => l.courseId === c.id);
        return {
          name: c.name,
          revenue: enrolled.reduce((s, l) => s + l.totalFee, 0) + c.enrolledCount * c.fee * 0.25,
          learners: c.enrolledCount,
        };
      }),
    [courses, learners]
  );

  const conversionRate = useMemo(() => {
    const enrolled = enquiries.filter((e) => e.status === 'Enrolled').length;
    return Math.round((enrolled / Math.max(1, enquiries.length)) * 100);
  }, [enquiries]);

  const passRate = useMemo(() => {
    const attempted = licences.filter((l) => l.testResult === 'Passed' || l.testResult === 'Failed');
    const passed = attempted.filter((l) => l.testResult === 'Passed').length;
    return Math.round((passed / Math.max(1, attempted.length)) * 100);
  }, [licences]);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  const handleExport = () => {
    exportToCsv(
      'firstgear-reports-dec-2026.csv',
      ['Month', 'Revenue (INR)', 'Expenses (INR)', 'Prev Year (INR)'],
      MONTHLY_REVENUE_SERIES.map((m) => [m.month, m.revenue, m.expenses, m.prevYear])
    );
    pushToast({ tone: 'success', title: 'CSV exported', description: 'Monthly financial summary downloaded.' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Reconciled financial performance, enquiry conversion, RTO pass rates, and resource utilization."
        actions={
          <Button
            variant="outline"
            leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Dec Revenue"
          value={formatCurrency(294500)}
          delta="+9.9% MoM"
          icon={<span className="font-bold text-sm">₹</span>}
          accent="purple"
        />
        <StatCard
          label="Posted Expenses"
          value={formatCurrency(totalExpenses)}
          delta={`${expenses.length} vouchers`}
          deltaTone="neutral"
          icon={<span className="font-bold text-sm">₹</span>}
          accent="gold"
        />
        <StatCard
          label="Enquiry Conversion"
          value={`${conversionRate}%`}
          delta={`${enquiries.length} leads`}
          icon={<span className="font-bold text-xs">%</span>}
          accent="info"
        />
        <StatCard
          label="RTO First-Attempt Pass"
          value={`${passRate}%`}
          delta="Sangamwadi & MH-14"
          icon={<span className="font-bold text-xs">RTO</span>}
          accent="success"
        />
      </div>

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'financials', label: 'Revenue & Expenses' },
          { id: 'courses', label: 'Course & Conversion' },
          { id: 'utilization', label: 'Instructor & Fleet Utilization' },
        ]}
      />

      {tab === 'financials' && (
        <Card>
          <CardHeader title="6-Month Revenue vs Expenses" subtitle="Monthly totals in INR" />
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_REVENUE_SERIES}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#77717B', fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`} tick={{ fill: '#77717B', fontSize: 12 }} />
                <RechartsTooltip formatter={(v: number) => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#49365F" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#E8B94F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {tab === 'courses' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Course-wise Revenue Share" />
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={courseRevenue} dataKey="revenue" nameKey="name" outerRadius={96} label>
                    {courseRevenue.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <CardHeader title="Enquiry Pipeline Breakdown" />
            <div className="space-y-3">
              {['New', 'Contacted', 'Trial Scheduled', 'Trial Completed', 'Enrolled', 'Lost'].map((st) => {
                const count = enquiries.filter((e) => e.status === st).length;
                const pct = Math.round((count / Math.max(1, enquiries.length)) * 100);
                return (
                  <div key={st}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium">{st}</span>
                      <span className="tabular-nums text-ink-secondary">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-pill bg-brand-cream overflow-hidden">
                      <div className="h-full rounded-pill bg-brand-purple" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {tab === 'utilization' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Instructor Utilization (%)" subtitle="Approved taught minutes / available shift" />
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={instructors}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#77717B', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: '#77717B', fontSize: 12 }} />
                  <RechartsTooltip formatter={(v: number) => `${v}%`} />
                  <Bar dataKey="utilizationPercent" name="Utilization" fill="#3D9877" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <CardHeader title="Vehicle Utilization & Breakdowns" />
            <div className="space-y-3">
              {vehicles.map((v) => (
                <div key={v.id} className="rounded-panel border border-line bg-brand-cream-soft/60 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink-primary">{v.name}</span>
                    <span className="tabular-nums font-bold text-brand-purple">
                      {v.utilizationPercent}% used • {v.breakdownHistory.length} breakdown(s)
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-pill bg-brand-cream overflow-hidden">
                    <div className="h-full rounded-pill bg-brand-gold" style={{ width: `${v.utilizationPercent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
