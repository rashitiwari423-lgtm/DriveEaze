import { Link, useNavigate } from 'react-router-dom';
import { CalendarPlus, CreditCard, FileCheck2, PhoneCall, UserPlus } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader, StatCard, StatusBadge } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useGsapStagger } from '@/hooks/useGsapReveal';
import { formatCurrency, formatDate } from '@/utils/formatters';

export function StaffDashboardPage() {
  const navigate = useNavigate();
  const { enquiries, learners, bookings } = useAppData();
  const staggerRef = useGsapStagger<HTMLDivElement>({ selector: '[data-animate-card]', deps: [] });

  const openEnquiries = enquiries.filter((e) => e.status !== 'Enrolled' && e.status !== 'Lost');
  const pendingDocs = learners.filter((l) => l.documents.some((d) => d.status !== 'Verified'));
  const pendingPayments = learners.filter((l) => l.totalFee - l.amountPaid > 0);
  const upcomingLessons = bookings.filter((b) => b.status === 'Scheduled').slice(0, 5);

  return (
    <div ref={staggerRef} className="space-y-6">
      <PageHeader
        title="Staff Operations Desk"
        subtitle="Handle new enquiries, learner registrations, bookings, document checks, and fee entries."
        actions={
          <>
            <Button variant="outline" leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => navigate('/learners?action=new')}>
              Register Learner
            </Button>
            <Button variant="secondary" leftIcon={<CreditCard className="h-4 w-4" />} onClick={() => navigate('/payments?action=new')}>
              Record Payment
            </Button>
            <Button leftIcon={<CalendarPlus className="h-4 w-4" />} onClick={() => navigate('/bookings?action=new')}>
              New Booking
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open Enquiries"
          value={openEnquiries.length}
          subtext="Follow-ups & trials"
          icon={<PhoneCall className="h-5 w-5" />}
          accent="purple"
        />
        <StatCard
          label="Upcoming Lessons"
          value={upcomingLessons.length}
          subtext="Scheduled sessions"
          icon={<CalendarPlus className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          label="Pending Documents"
          value={pendingDocs.length}
          subtext="Require verification"
          icon={<FileCheck2 className="h-5 w-5" />}
          accent="gold"
        />
        <StatCard
          label="Fee Follow-ups"
          value={pendingPayments.length}
          subtext="Partial / unpaid accounts"
          icon={<CreditCard className="h-5 w-5" />}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card data-animate-card>
          <CardHeader
            title="Enquiry Follow-Ups"
            subtitle="Call, schedule trials, or convert to learner"
            action={
              <Link to="/enquiries" className="text-xs font-semibold text-brand-purple hover:underline">
                Open pipeline
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {openEnquiries.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">{e.name}</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {e.desiredCourseName} • Follow-up {formatDate(e.nextFollowUp)} • {e.phone}
                  </p>
                </div>
                <StatusBadge label={e.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card data-animate-card>
          <CardHeader
            title="Upcoming Lessons"
            action={
              <Link to="/bookings" className="text-xs font-semibold text-brand-purple hover:underline">
                Schedule
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {upcomingLessons.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">{b.learnerName}</p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {formatDate(b.date)} {b.startTime}–{b.endTime} • {b.instructorName} • {b.vehicleName}
                  </p>
                </div>
                <StatusBadge label={b.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card data-animate-card>
          <CardHeader
            title="Document Verification Queue"
            action={
              <Link to="/learners" className="text-xs font-semibold text-brand-purple hover:underline">
                Learners
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {pendingDocs.map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <Link to={`/learners/${l.id}`} className="font-semibold text-ink-primary hover:text-brand-purple">
                    {l.name}
                  </Link>
                  <p className="text-xs text-ink-secondary">{l.courseName}</p>
                </div>
                <StatusBadge label="Review Docs" tone="warning" />
              </div>
            ))}
          </div>
        </Card>

        <Card data-animate-card>
          <CardHeader
            title="Pending Fee Entry"
            action={
              <Link to="/payments" className="text-xs font-semibold text-brand-purple hover:underline">
                Collect
              </Link>
            }
          />
          <div className="divide-y divide-line">
            {pendingPayments.map((l) => (
              <div key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">{l.name}</p>
                  <p className="text-xs text-ink-secondary">{l.courseName}</p>
                </div>
                <span className="font-bold text-status-danger tabular-nums">
                  {formatCurrency(l.totalFee - l.amountPaid)} due
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
