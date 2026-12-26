import React, { useState } from 'react';
import { HelpCircle, RotateCcw, Save, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button, Card, InputField, PageHeader, Tabs } from '../../components/common/UI';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings, currentUser, resetDemoData } = useApp();
  const [tab, setTab] = useState('school');
  const [draft, setDraft] = useState(settings);

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Configure school details, scheduling rules, notifications, and workspace security."
        actions={
          <Button variant="primary" onClick={() => updateSettings(draft)}>
            <Save className="h-4 w-4" /> Save Changes
          </Button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'school', label: 'School Details' },
          { id: 'profile', label: 'Profile' },
          { id: 'notifications', label: 'Notifications' },
          { id: 'security', label: 'Security & Data' },
        ]}
      />

      {tab === 'school' && (
        <Card className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label="School Name" value={draft.schoolName} onChange={(e) => setDraft({ ...draft, schoolName: e.target.value })} />
          <InputField label="Tagline" value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
          <InputField label="Phone" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
          <InputField label="Email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
          <div className="sm:col-span-2">
            <InputField label="Branch Address" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </div>
          <InputField label="Default Lesson Duration (mins)" type="number" value={draft.defaultLessonMinutes} onChange={(e) => setDraft({ ...draft, defaultLessonMinutes: Number(e.target.value) })} />
          <InputField label="Cancellation Window (hours)" type="number" value={draft.cancellationWindowHours} onChange={(e) => setDraft({ ...draft, cancellationWindowHours: Number(e.target.value) })} />
        </Card>
      )}

      {tab === 'profile' && (
        <Card className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField label="Display Name" value={currentUser.name} readOnly />
          <InputField label="Role" value={currentUser.roleLabel} readOnly />
          <InputField label="Email" value={currentUser.email} readOnly />
          <InputField label="Phone" value={currentUser.phone ?? ''} readOnly />
        </Card>
      )}

      {tab === 'notifications' && (
        <Card className="divide-y divide-[#F1ECE2]">
          {([
            ['lessonReminders', 'Lesson Reminders', 'Send reminders 24h and 2h prior to each lesson.'],
            ['vehicleBreakdown', 'Vehicle Breakdowns', 'Instant dispatch alert when a car is marked offline.'],
            ['paymentReminders', 'Payment Reminders', 'Notify front desk on invoices approaching due date.'],
            ['licenceExpiry', 'Licence Expiry', 'Highlight learner permits expiring within 30 and 7 days.'],
            ['newBooking', 'New Bookings', 'Notify instructors when new lessons are assigned.'],
            ['fraudAlerts', 'Fraud Review Alerts', 'Notify owner on rule-based anomaly detections.'],
          ] as const).map(([key, title, desc]) => (
            <label key={key} className="flex items-center justify-between gap-4 py-3.5 cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#29242F]">{title}</div>
                <div className="text-xs text-[#77717B]">{desc}</div>
              </div>
              <input
                type="checkbox"
                checked={draft.notifications[key]}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notifications: { ...draft.notifications, [key]: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-[#49365F]"
              />
            </label>
          ))}
        </Card>
      )}

      {tab === 'security' && (
        <Card className="space-y-4">
          <div className="text-xs text-[#5B5560]">
            Backend endpoint configured via <span className="font-mono text-[#49365F]">VITE_API_BASE_URL</span> (Spring Boot + MySQL REST ready). Local changes are saved in your browser while using demo mode.
          </div>
          <Button variant="secondary" onClick={resetDemoData}>
            <RotateCcw className="h-4 w-4" /> Reset Demo Data to Default
          </Button>
        </Card>
      )}
    </div>
  );
};

/* ---------- Help Center Page ---------- */
const FAQS = [
  {
    q: 'How do I prevent overlapping instructor or vehicle bookings?',
    a: 'Every booking created through the New Booking modal runs live time-overlap checks against both the selected instructor and vehicle, blocking conflicting slots automatically.',
  },
  {
    q: 'How does the Vehicle Replacement Workflow work during a breakdown?',
    a: 'Open Vehicle Swap from the sidebar, choose the affected vehicle and lesson, pick an exact-match or compatible dual-control replacement, and confirm. The original car is marked Breakdown and the lesson reassigns immediately.',
  },
  {
    q: 'Do Fraud Alerts prove someone committed fraud?',
    a: 'No. Alerts are rule-based operational checks (like identical odometer readings or sudden large skill jumps) designed for calm manual review.',
  },
  {
    q: 'What is visible on a Progress Share link?',
    a: 'Only the learner’s first name, course name, lesson completion progress, and skill milestones. Contact info, home address, and billing history are never shared.',
  },
];

export const HelpCenterPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const filtered = FAQS.filter(
    (f) => f.q.toLowerCase().includes(query.toLowerCase()) || f.a.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="Help Center" subtitle="Quick operational guides for owners, front-desk staff, and instructors." />
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77717B]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help articles..."
          className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white pl-9 pr-3 text-sm focus:border-[#49365F] focus:outline-none"
        />
      </div>
      <div className="space-y-3">
        {filtered.map((item) => (
          <Card key={item.q} className="space-y-1.5">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#29242F]">
              <HelpCircle className="h-4 w-4 text-[#49365F] shrink-0" />
              {item.q}
            </div>
            <p className="text-xs leading-relaxed text-[#5B5560] pl-6">{item.a}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
