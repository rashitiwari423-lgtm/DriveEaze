import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Users } from 'lucide-react';
import { Card, CardHeader, EmptyState, Select, StatusBadge } from '@/components';
import type { Learner } from '@/types/domain';

interface LearnerProgressCardProps {
  learners: Learner[];
}

export function LearnerProgressCard({ learners }: LearnerProgressCardProps) {
  const [attentionFilter, setAttentionFilter] = useState<'ALL' | 'FROZEN' | 'SKILLS' | 'UNPAID'>('ALL');

  const activeLearners = useMemo(
    () => learners.filter((l) => l.status === 'Active'),
    [learners]
  );

  const avgProgress = useMemo(() => {
    if (!learners.length) return 0;
    return Math.round(learners.reduce((sum, l) => sum + l.progressPercent, 0) / learners.length);
  }, [learners]);

  const skillAverages = useMemo(() => {
    const targetSkills = [
      'Steering',
      'Braking',
      'Clutch',
      'Reverse parking',
      'Hill start',
      'Traffic awareness',
    ] as const;

    return targetSkills.map((skillName) => {
      const scores = learners
        .map((l) => l.skills.find((s) => s.skill === skillName)?.score ?? 0)
        .filter((s) => s > 0);
      const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
      return {
        skill: skillName.replace('Traffic awareness', 'Traffic'),
        fullSkill: skillName,
        avg,
      };
    });
  }, [learners]);

  const attentionLearners = useMemo(() => {
    return learners.filter((l) => {
      const isFrozen = l.status === 'Frozen';
      const isUnpaid = l.paymentStatus === 'Unpaid' || l.status === 'Awaiting Activation';
      const needsSkill = l.skills.some((s) => s.rating === 'Needs Practice');

      if (attentionFilter === 'FROZEN') return isFrozen;
      if (attentionFilter === 'UNPAID') return isUnpaid;
      if (attentionFilter === 'SKILLS') return needsSkill;
      return isFrozen || isUnpaid || needsSkill;
    });
  }, [attentionFilter, learners]);

  return (
    <Card padding="md" data-animate-card>
      <CardHeader
        title="Learner Progress"
        subtitle={`${activeLearners.length} active • ${avgProgress}% average syllabus completion`}
        action={
          <Link to="/progress" className="text-xs font-semibold text-brand-purple hover:underline">
            Full tracker
          </Link>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3 rounded-panel border border-line bg-brand-cream-soft/75 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs text-ink-secondary">
          <Users className="h-4 w-4 text-brand-purple" aria-hidden="true" />
          <span>Cohort Average Mastery</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-2 w-24 overflow-hidden rounded-pill bg-brand-cream">
            <div className="h-full rounded-pill bg-brand-purple" style={{ width: `${avgProgress}%` }} />
          </div>
          <span className="font-display text-sm font-bold text-ink-primary tabular-nums">
            {avgProgress}%
          </span>
        </div>
      </div>

      {/* Recharts Skill Distribution */}
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={skillAverages} layout="vertical" margin={{ top: 2, right: 14, left: 6, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fill: '#77717B', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="skill"
              width={96}
              tick={{ fill: '#29242F', fontSize: 11, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <RechartsTooltip
              formatter={(value: number, _name, item) => [
                `${value}% avg`,
                (item?.payload as { fullSkill?: string })?.fullSkill ?? 'Skill',
              ]}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#EAE5DC',
                borderRadius: '10px',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="avg" radius={[0, 6, 6, 0]} barSize={14}>
              {skillAverages.map((entry, idx) => (
                <Cell key={idx} fill={entry.avg >= 65 ? '#49365F' : '#E8B94F'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Learners Requiring Attention */}
      <div className="mt-4 border-t border-line pt-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            <AlertCircle className="h-3.5 w-3.5 text-status-warning" aria-hidden="true" />
            Requiring Attention ({attentionLearners.length})
          </h3>
          <Select
            label="Filter attention learners"
            value={attentionFilter}
            onChange={(e) => setAttentionFilter(e.target.value as typeof attentionFilter)}
            containerClassName="w-36"
            className="min-h-[32px] py-1 text-xs"
            options={[
              { label: 'All Flags', value: 'ALL' },
              { label: 'Skill Practice', value: 'SKILLS' },
              { label: 'Frozen', value: 'FROZEN' },
              { label: 'Payment Due', value: 'UNPAID' },
            ]}
          />
        </div>

        {attentionLearners.length === 0 ? (
          <EmptyState
            title="All clear"
            description="No learners match this attention filter."
            className="py-6"
          />
        ) : (
          <ul className="space-y-2">
            {attentionLearners.slice(0, 3).map((l) => (
              <li
                key={l.id}
                className="flex items-center justify-between gap-2 rounded-control border border-line bg-brand-cream-soft/70 px-3 py-2 hover:border-line-strong transition-colors"
              >
                <div className="min-w-0">
                  <Link
                    to={`/learners/${l.id}`}
                    className="block truncate text-xs font-semibold text-ink-primary hover:text-brand-purple"
                  >
                    {l.name}
                  </Link>
                  <span className="block truncate text-[11px] text-ink-secondary">
                    {l.status === 'Frozen'
                      ? 'Course frozen — resume pending'
                      : l.paymentStatus === 'Unpaid'
                        ? 'Activation deposit pending'
                        : 'Needs practice: Hill start / Reverse parking'}
                  </span>
                </div>
                <StatusBadge label={l.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
