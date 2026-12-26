import { Link } from 'react-router-dom';
import { Eye, FileText, Pencil } from 'lucide-react';
import { Button, Modal, StatusBadge } from '@/components';
import type { Learner } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

interface LearnerDetailsModalProps {
  learner: Learner | null;
  onClose: () => void;
  onEdit: (learner: Learner) => void;
}

export function LearnerDetailsModal({ learner, onClose, onEdit }: LearnerDetailsModalProps) {
  if (!learner) return null;

  const available = Math.max(
    0,
    learner.purchasedCredits -
      learner.completedLessons -
      learner.reservedCredits -
      learner.forfeitedCredits
  );

  return (
    <Modal
      open={Boolean(learner)}
      onClose={onClose}
      title={learner.name}
      subtitle={`${learner.enrollmentCode} • Enrolled ${formatDate(learner.enrollmentDate)}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="outline"
            leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              onClose();
              onEdit(learner);
            }}
          >
            Edit Learner
          </Button>
          <Link to={`/learners/${learner.id}`} onClick={onClose}>
            <Button leftIcon={<Eye className="h-4 w-4" aria-hidden="true" />}>
              Open Full Profile
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-line bg-brand-cream-soft p-3.5">
          <div>
            <p className="text-sm font-semibold text-ink-primary">{learner.courseName}</p>
            <p className="text-xs text-ink-secondary">
              Instructor: {learner.assignedInstructorName} • Vehicle: {learner.preferredVehicleType}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge label={learner.paymentStatus} />
            <StatusBadge label={learner.status} />
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-control border border-line p-3">
            <dt className="text-ink-secondary">Date of Birth</dt>
            <dd className="mt-1 font-semibold tabular-nums">{formatDate(learner.dateOfBirth)}</dd>
          </div>
          <div className="rounded-control border border-line p-3">
            <dt className="text-ink-secondary">Phone & Email</dt>
            <dd className="mt-1 font-semibold tabular-nums">{learner.phone}</dd>
            <dd className="text-ink-secondary">{learner.email}</dd>
          </div>
          <div className="rounded-control border border-line p-3">
            <dt className="text-ink-secondary">Address</dt>
            <dd className="mt-1 font-medium">{learner.address}</dd>
          </div>
          <div className="rounded-control border border-line p-3">
            <dt className="text-ink-secondary">Pickup Location & Emergency</dt>
            <dd className="mt-1 font-medium">{learner.pickupAddress}</dd>
            <dd className="text-ink-secondary">{learner.emergencyContact}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
            <span className="text-ink-secondary">Progress</span>
            <p className="mt-1 font-display text-lg font-bold tabular-nums">
              {learner.completedLessons}/{learner.totalLessons} ({learner.progressPercent}%)
            </p>
          </div>
          <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
            <span className="text-ink-secondary">Available Credits</span>
            <p className="mt-1 font-display text-lg font-bold text-brand-purple tabular-nums">
              {available}
            </p>
          </div>
          <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
            <span className="text-ink-secondary">Fee Paid</span>
            <p className="mt-1 font-display text-lg font-bold text-status-success tabular-nums">
              {formatCurrency(learner.amountPaid)}
            </p>
          </div>
          <div className="rounded-panel border border-line bg-brand-cream-soft p-3">
            <span className="text-ink-secondary">Documents</span>
            <p className="mt-1 inline-flex items-center gap-1 font-display text-lg font-bold tabular-nums">
              <FileText className="h-4 w-4 text-brand-purple" aria-hidden="true" />
              {learner.documents.length}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
