import { useState } from 'react';
import { BookOpen, Car, PauseCircle, ShieldAlert } from 'lucide-react';
import { Card, PageHeader, SearchBar } from '@/components';

const GUIDES = [
  {
    title: 'Handling a Vehicle Breakdown Mid-Lesson',
    category: 'Operations',
    icon: Car,
    body: 'Ensure safety first, mark the vehicle Breakdown in Vehicles or Instructor Workspace, then open Vehicle Replacement to assign a compatible dual-control car without deducting a second lesson credit.',
  },
  {
    title: 'Course Freeze & Resume Rules',
    category: 'Enrollments',
    icon: PauseCircle,
    body: 'Freezing pauses future reservations and preserves all remaining practical credits and paid fee amounts. Once resumed, learners can immediately schedule open slots.',
  },
  {
    title: '30-Day Learner Licence & RTO Eligibility',
    category: 'Compliance',
    icon: BookOpen,
    body: 'Earliest permanent DL test eligibility is 30 calendar days after Learner Licence issuance. The Licence Desk flags cases expiring within 30 days, 7 days, or already expired.',
  },
  {
    title: 'Reviewing Anomaly & Fraud Alerts',
    category: 'Audit',
    icon: ShieldAlert,
    body: 'Rule-based alerts highlight unusual daily lesson volume, short lesson durations, or duplicate references for human verification—they never auto-penalize staff or learners.',
  },
];

export function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const filtered = GUIDES.filter(
    (g) =>
      g.title.toLowerCase().includes(query.toLowerCase()) ||
      g.body.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help Center"
        subtitle="Operational guides, policies, and FirstGear platform documentation."
      />
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder="Search playbooks and policies..."
        className="max-w-md"
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((guide) => {
          const Icon = guide.icon;
          return (
            <Card key={guide.title}>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-panel bg-brand-purple-tint text-brand-purple">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-purple">
                    {guide.category}
                  </span>
                  <h2 className="mt-0.5 font-display text-base font-bold text-ink-primary">
                    {guide.title}
                  </h2>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">{guide.body}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
