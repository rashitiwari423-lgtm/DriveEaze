import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CreditCard, FileText, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  StatusBadge,
  Tabs,
  type TabItem,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { formatCurrency, formatDate } from '@/utils/formatters';

const PROFILE_TABS: TabItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'progress', label: 'Progress' },
  { id: 'logbook', label: 'Digital Logbook' },
  { id: 'licence', label: 'Licence' },
  { id: 'payments', label: 'Payments' },
  { id: 'documents', label: 'Documents' },
];

export function LearnerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { learners, bookings, licences, payments, logbookEvents } = useAppData();
  const [activeTab, setActiveTab] = useState('overview');

  const learner = learners.find((l) => l.id === id) ?? learners[0];

  if (!learner) {
    return (
      <EmptyState
        title="Learner not found"
        description="The selected learner record does not exist."
        action={
          <Link to="/learners">
            <Button variant="outline">Back to Learners</Button>
          </Link>
        }
      />
    );
  }

  const learnerBookings = bookings.filter((b) => b.learnerId === learner.id);
  const learnerLicence = licences.find((lc) => lc.learnerId === learner.id);
  const learnerPayments = payments.filter((p) => p.learnerId === learner.id);
  const learnerLogbook = logbookEvents.filter((ev) => ev.learnerId === learner.id);
  const availableCredits = Math.max(
    0,
    learner.purchasedCredits -
      learner.completedLessons -
      learner.reservedCredits -
      learner.forfeitedCredits
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-ink-secondary">
        <Link to="/learners" className="inline-flex items-center gap-1 hover:text-ink-primary">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Learners
        </Link>
        <span>/</span>
        <span>{learner.enrollmentCode}</span>
      </div>

      <PageHeader
        title={learner.name}
        subtitle={`${learner.courseName} • Enrolled ${formatDate(learner.enrollmentDate)} • Instructor: ${learner.assignedInstructorName}`}
        badge={<StatusBadge label={learner.status} />}
        actions={
          <Link to="/bookings?action=new">
            <Button size="sm">Book Lesson</Button>
          </Link>
        }
      />

      <Tabs tabs={PROFILE_TABS} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Learner profile sections" />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Enrollment & Credit Ledger" subtitle="Purchased vs consumed practical credits" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <span className="text-xs text-ink-secondary">Purchased</span>
                <p className="mt-1 font-display text-xl font-bold tabular-nums">{learner.purchasedCredits}</p>
              </div>
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <span className="text-xs text-ink-secondary">Completed</span>
                <p className="mt-1 font-display text-xl font-bold text-status-success tabular-nums">
                  {learner.completedLessons}
                </p>
              </div>
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <span className="text-xs text-ink-secondary">Reserved</span>
                <p className="mt-1 font-display text-xl font-bold text-status-info tabular-nums">
                  {learner.reservedCredits}
                </p>
              </div>
              <div className="rounded-panel border border-line bg-brand-purple-tint p-3.5">
                <span className="text-xs text-brand-purple font-medium">Available</span>
                <p className="mt-1 font-display text-xl font-bold text-brand-purple tabular-nums">
                  {availableCredits}
                </p>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Phone & Email</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{learner.phone}</dd>
                <dd className="text-xs text-ink-secondary">{learner.email}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Pickup Address</dt>
                <dd className="mt-0.5 font-medium">{learner.pickupAddress}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Emergency Contact</dt>
                <dd className="mt-0.5 font-medium">{learner.emergencyContact}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Vehicle Preference</dt>
                <dd className="mt-0.5 font-medium">{learner.preferredVehicleType}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Fee & Licence Snapshot" />
            <div className="space-y-4 text-sm">
              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    Fee Status
                  </span>
                  <StatusBadge label={learner.paymentStatus} />
                </div>
                <p className="mt-2 font-display text-lg font-bold tabular-nums">
                  {formatCurrency(learner.amountPaid)}{' '}
                  <span className="text-xs font-normal text-ink-secondary">
                    / {formatCurrency(learner.totalFee)}
                  </span>
                </p>
              </div>

              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    RTO Stage
                  </span>
                  <StatusBadge label={learner.licenceStatus} />
                </div>
                {learnerLicence && (
                  <p className="mt-2 text-xs text-ink-secondary tabular-nums">
                    {learnerLicence.licenceNumber} • {learnerLicence.rtoCenter}
                  </p>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'lessons' && (
        <Card>
          <CardHeader title="Lesson History & Upcoming Sessions" subtitle={`${learnerBookings.length} sessions recorded`} />
          {learnerBookings.length === 0 ? (
            <EmptyState title="No lessons yet" description="Schedule the first session from Bookings." />
          ) : (
            <div className="divide-y divide-line">
              {learnerBookings.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-ink-primary">
                      Lesson #{b.lessonNumber} • {b.lessonType}
                    </p>
                    <p className="text-xs text-ink-secondary tabular-nums">
                      {formatDate(b.date)} ({b.startTime}–{b.endTime}) • {b.instructorName} • {b.vehicleName}
                    </p>
                    {b.instructorFeedback && (
                      <p className="mt-1 text-xs text-ink-primary">{b.instructorFeedback}</p>
                    )}
                  </div>
                  <StatusBadge label={b.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'progress' && (
        <Card>
          <CardHeader
            title="Skill Competency Matrix"
            subtitle={`Overall completion: ${learner.progressPercent}%`}
            action={<TrendingUp className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {learner.skills.map((s) => (
              <div key={s.skill} className="rounded-panel border border-line bg-brand-cream-soft/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-primary">{s.skill}</span>
                  <StatusBadge label={s.rating} />
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-pill bg-brand-cream overflow-hidden">
                    <div className="h-full rounded-pill bg-brand-purple" style={{ width: `${s.score}%` }} />
                  </div>
                  <span className="text-xs font-bold tabular-nums">{s.score}%</span>
                </div>
                {s.instructorNote && <p className="mt-2 text-xs text-ink-secondary">{s.instructorNote}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeTab === 'logbook' && (
        <Card>
          <CardHeader
            title="Chronological Digital Logbook"
            subtitle="Single verified audit trail across lessons, assessments, payments, and licence milestones"
          />
          {learnerLogbook.length === 0 ? (
            <EmptyState title="No logbook events" description="Completed lessons and updates appear here automatically." />
          ) : (
            <ol className="space-y-4 border-l-2 border-brand-purple/25 pl-4 ml-2">
              {learnerLogbook.map((ev) => (
                <li key={ev.id} className="relative">
                  <span className="absolute -left-[23px] top-1.5 h-3 w-3 rounded-full bg-brand-purple ring-4 ring-brand-surface" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-primary">{ev.title}</p>
                    <span className="text-xs text-ink-secondary tabular-nums">
                      {formatDate(ev.date)} • {ev.time}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{ev.description}</p>
                  <p className="mt-1 text-[11px] font-medium text-brand-purple">
                    By {ev.actor} {ev.meta ? `• ${ev.meta}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {activeTab === 'licence' && (
        <Card>
          <CardHeader title="Licence & RTO Tracking" />
          {learnerLicence ? (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Licence Number</dt>
                <dd className="mt-1 font-semibold tabular-nums">{learnerLicence.licenceNumber}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Stage</dt>
                <dd className="mt-1"><StatusBadge label={learnerLicence.stage} /></dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">RTO Center</dt>
                <dd className="mt-1 font-semibold">{learnerLicence.rtoCenter}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Issue Date</dt>
                <dd className="mt-1 tabular-nums">{formatDate(learnerLicence.issueDate ?? '')}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Expiry Date</dt>
                <dd className="mt-1 tabular-nums">{formatDate(learnerLicence.expiryDate ?? '')}</dd>
              </div>
              <div className="rounded-control border border-line p-3">
                <dt className="text-xs text-ink-secondary">Test Eligibility</dt>
                <dd className="mt-1 tabular-nums">{formatDate(learnerLicence.testEligibilityDate ?? '')}</dd>
              </div>
            </dl>
          ) : (
            <EmptyState title="No active licence case" description="This learner has not initiated RTO licence assistance." />
          )}
        </Card>
      )}

      {activeTab === 'payments' && (
        <Card>
          <CardHeader title="Payment Receipts" subtitle={`Balance due: ${formatCurrency(learner.totalFee - learner.amountPaid)}`} />
          {learnerPayments.length === 0 ? (
            <EmptyState title="No payments recorded" description="Record a fee installment from the Payments page." />
          ) : (
            <div className="divide-y divide-line">
              {learnerPayments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold tabular-nums">{p.invoiceNumber}</p>
                    <p className="text-xs text-ink-secondary tabular-nums">
                      {formatDate(p.date)} • {p.method} ({p.referenceId})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-ink-primary tabular-nums">{formatCurrency(p.paymentAmount)}</p>
                    <StatusBadge label={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'documents' && (
        <Card>
          <CardHeader
            title="Submitted Identity & Licence Documents"
            subtitle="Restricted to authorized office staff and owner"
            action={<ShieldCheck className="h-4 w-4 text-status-success" aria-hidden="true" />}
          />
          {learner.documents.length === 0 ? (
            <EmptyState title="No documents uploaded" description="Collect Aadhaar/ID proof and address proof at onboarding." />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {learner.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-panel border border-line bg-brand-cream-soft/60 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-brand-purple" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-ink-primary">{doc.name}</p>
                      <p className="text-xs text-ink-secondary">
                        {doc.type} • {formatDate(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge label={doc.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
