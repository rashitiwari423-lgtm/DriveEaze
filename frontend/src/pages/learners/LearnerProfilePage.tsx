import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  BookOpen,
  CreditCard,
  FileText,
  Plus,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  useToast,
  type TabItem,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import type { LearnerDocument, PaymentMethod } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

const PROFILE_TABS: TabItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'enrollment', label: 'Enrollment' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'progress', label: 'Progress' },
  { id: 'documents', label: 'Documents' },
  { id: 'payments', label: 'Payments' },
];

export function LearnerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const {
    learners,
    courses,
    bookings,
    licences,
    payments,
    addLearnerDocument,
    updateLearnerDocumentStatus,
    recordPayment,
  } = useAppData();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<LearnerDocument['type']>('ID Proof');

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payRef, setPayRef] = useState('');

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

  const course = courses.find((c) => c.id === learner.courseId);
  const learnerBookings = bookings.filter((b) => b.learnerId === learner.id);
  const learnerLicence = licences.find((lc) => lc.learnerId === learner.id);
  const learnerPayments = payments.filter((p) => p.learnerId === learner.id);
  const availableCredits = Math.max(
    0,
    learner.purchasedCredits -
      learner.completedLessons -
      learner.reservedCredits -
      learner.forfeitedCredits
  );
  const remainingBalance = Math.max(0, learner.totalFee - learner.amountPaid);

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    addLearnerDocument(learner.id, {
      name: docName.trim(),
      type: docType,
      status: 'Pending Review',
    });
    pushToast({ tone: 'success', title: 'Document added', description: `${docName} queued for review.` });
    setDocName('');
    setDocModalOpen(false);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordPayment(
      learner.id,
      Number(payAmount) || 0,
      payMethod,
      payRef.trim(),
      user?.name ?? 'Office Desk'
    );
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Payment error', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Payment posted',
      description: `Receipt ${res.data?.invoiceNumber} generated.`,
    });
    setPayModalOpen(false);
    setPayRef('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-ink-secondary">
        <Link to="/learners" className="inline-flex items-center gap-1 hover:text-ink-primary">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Learners
        </Link>
        <span>/</span>
        <span className="font-mono font-semibold text-brand-purple">{learner.enrollmentCode}</span>
      </div>

      <PageHeader
        title={learner.name}
        subtitle={`${learner.courseName} • Enrolled ${formatDate(learner.enrollmentDate)} • Instructor: ${learner.assignedInstructorName}`}
        badge={<StatusBadge label={learner.status} />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/logbook">
              <Button variant="outline" size="sm">
                Digital Logbook
              </Button>
            </Link>
            <Link to="/bookings?action=new">
              <Button size="sm">Book Lesson</Button>
            </Link>
          </div>
        }
      />

      <Tabs
        tabs={PROFILE_TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Learner profile sections"
      />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Personal & Contact Information" subtitle={`Learner ID: ${learner.enrollmentCode}`} />
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Full Name</dt>
                <dd className="mt-1 font-semibold text-ink-primary">{learner.name}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Date of Birth</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatDate(learner.dateOfBirth)}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Phone & Email</dt>
                <dd className="mt-1 font-semibold tabular-nums">{learner.phone}</dd>
                <dd className="text-xs text-ink-secondary">{learner.email}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Emergency Contact</dt>
                <dd className="mt-1 font-medium">{learner.emergencyContact}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5 sm:col-span-2">
                <dt className="text-xs text-ink-secondary">Residential Address</dt>
                <dd className="mt-1 font-medium">{learner.address}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Pickup Location</dt>
                <dd className="mt-1 font-medium">{learner.pickupAddress}</dd>
              </div>
              <div className="rounded-control border border-line p-3.5">
                <dt className="text-xs text-ink-secondary">Vehicle Preference</dt>
                <dd className="mt-1 font-medium">{learner.preferredVehicleType}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Account & Licence Snapshot" />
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
                    RTO Licence Stage
                  </span>
                  <StatusBadge label={learnerLicence?.stage ?? learner.licenceStatus} />
                </div>
                {learnerLicence && (
                  <p className="mt-2 text-xs text-ink-secondary tabular-nums">
                    {learnerLicence.licenceNumber} • {learnerLicence.rtoCenter}
                  </p>
                )}
              </div>

              <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                <span className="text-xs font-medium text-ink-secondary">Overall Syllabus Progress</span>
                <p className="mt-1 font-display text-lg font-bold text-brand-purple tabular-nums">
                  {learner.progressPercent}% ({learner.completedLessons}/{learner.totalLessons} lessons)
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'enrollment' && (
        <Card>
          <CardHeader
            title="Enrollment & Credit Ledger"
            subtitle={`Enrollment ${learner.enrollmentCode} • Snapshot preserved at registration`}
            action={<BookOpen className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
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
            <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
              <span className="text-xs text-ink-secondary">Forfeited</span>
              <p className="mt-1 font-display text-xl font-bold text-status-danger tabular-nums">
                {learner.forfeitedCredits}
              </p>
            </div>
            <div className="rounded-panel border border-line bg-brand-purple-tint p-3.5">
              <span className="text-xs text-brand-purple font-medium">Available</span>
              <p className="mt-1 font-display text-xl font-bold text-brand-purple tabular-nums">
                {availableCredits}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
            <div className="rounded-control border border-line p-3.5">
              <dt className="text-xs text-ink-secondary">Course Package</dt>
              <dd className="mt-1 font-semibold">{learner.courseName}</dd>
              <dd className="text-xs text-ink-secondary">{course?.durationLabel ?? 'Standard'}</dd>
            </div>
            <div className="rounded-control border border-line p-3.5">
              <dt className="text-xs text-ink-secondary">Assigned Instructor</dt>
              <dd className="mt-1 font-semibold">{learner.assignedInstructorName}</dd>
              <dd className="text-xs text-ink-secondary">{learner.preferredVehicleType}</dd>
            </div>
            <div className="rounded-control border border-line p-3.5">
              <dt className="text-xs text-ink-secondary">Enrollment Status</dt>
              <dd className="mt-1"><StatusBadge label={learner.status} /></dd>
              <dd className="mt-1 text-xs">
                <Link to="/course-freeze" className="font-semibold text-brand-purple hover:underline">
                  Manage Freeze / Resume →
                </Link>
              </dd>
            </div>
          </dl>
        </Card>
      )}

      {activeTab === 'lessons' && (
        <Card>
          <CardHeader
            title="Lesson History & Upcoming Sessions"
            subtitle={`${learnerBookings.length} session(s) linked to this enrollment`}
          />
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
        <div className="space-y-6">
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

          <Card>
            <CardHeader
              title="Practice Test Results"
              action={<Award className="h-4 w-4 text-brand-gold" aria-hidden="true" />}
            />
            {learner.practiceTests.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-secondary">No practice tests recorded yet.</p>
            ) : (
              <div className="divide-y divide-line">
                {learner.practiceTests.map((pt) => (
                  <div key={pt.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-ink-primary">{pt.title}</p>
                      <p className="text-xs text-ink-secondary tabular-nums">{formatDate(pt.date)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold tabular-nums">
                        {pt.score}/{pt.totalQuestions}
                      </span>
                      <StatusBadge label={pt.passed ? 'Passed' : 'Needs Review'} tone={pt.passed ? 'success' : 'warning'} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'documents' && (
        <Card>
          <CardHeader
            title="Submitted Identity & Licence Documents"
            subtitle="Restricted to authorized office staff and owner"
            action={
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setDocModalOpen(true)}
              >
                Add Document
              </Button>
            }
          />
          {learner.documents.length === 0 ? (
            <EmptyState
              title="No documents uploaded"
              description="Collect Aadhaar/ID proof, address proof, and photograph."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {learner.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-brand-cream-soft/60 p-3.5"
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
                  <div className="flex items-center gap-2">
                    <StatusBadge label={doc.status} />
                    {doc.status !== 'Verified' && (
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<ShieldCheck className="h-3.5 w-3.5 text-status-success" aria-hidden="true" />}
                        onClick={() => {
                          updateLearnerDocumentStatus(learner.id, doc.id, 'Verified');
                          pushToast({ tone: 'success', title: 'Document verified' });
                        }}
                      >
                        Verify
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'payments' && (
        <Card>
          <CardHeader
            title="Payment Receipts & Fee Balance"
            subtitle={`Paid ${formatCurrency(learner.amountPaid)} of ${formatCurrency(learner.totalFee)} • Remaining: ${formatCurrency(remainingBalance)}`}
            action={
              remainingBalance > 0 && user?.role !== 'LEARNER' ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setPayAmount(String(remainingBalance));
                    setPayModalOpen(true);
                  }}
                >
                  Collect Payment
                </Button>
              ) : undefined
            }
          />
          {learnerPayments.length === 0 ? (
            <EmptyState title="No payments recorded" description="Record a fee installment to generate an invoice receipt." />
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

      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Add Learner Document"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDocModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-doc-form">
              Save Document
            </Button>
          </>
        }
      >
        <form id="add-doc-form" onSubmit={handleAddDoc} className="space-y-4">
          <Select
            label="Document type"
            value={docType}
            onChange={(e) => setDocType(e.target.value as LearnerDocument['type'])}
            options={[
              { label: 'ID Proof', value: 'ID Proof' },
              { label: 'Address Proof', value: 'Address Proof' },
              { label: 'Medical Certificate', value: 'Medical Certificate' },
              { label: 'Photo', value: 'Photo' },
              { label: 'Learner Licence', value: 'Learner Licence' },
            ]}
          />
          <Input
            label="File name / Reference"
            required
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            placeholder="e.g., Aadhaar_Verified.pdf"
          />
        </form>
      </Modal>

      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title={`Collect Fee — ${learner.name}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="profile-pay-form">
              Post Payment
            </Button>
          </>
        }
      >
        <form id="profile-pay-form" onSubmit={handleRecordPayment} className="space-y-4">
          <Input
            label="Amount (₹)"
            type="number"
            min={100}
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Select
            label="Payment method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            options={[
              { label: 'UPI', value: 'UPI' },
              { label: 'Card', value: 'Card' },
              { label: 'Cash', value: 'Cash' },
            ]}
          />
          <Input
            label="Reference ID"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            placeholder="e.g., UPI-63649012"
          />
        </form>
      </Modal>
    </div>
  );
}
