import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Car, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  StatusBadge,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Vehicle } from '@/types/domain';
import { formatDate, hasTimeOverlap } from '@/utils/formatters';

export function VehicleReplacementPage() {
  const { vehicles, bookings, replaceBookingVehicle } = useAppData();
  const { pushToast } = useToast();

  const [selectedReplacement, setSelectedReplacement] = useState<Vehicle | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const brokenVehicles = useMemo(() => vehicles.filter((v) => v.status === 'Breakdown'), [vehicles]);
  const interruptedBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'Breakdown Interrupted' ||
          brokenVehicles.some((bv) => bv.id === b.vehicleId && b.status === 'Scheduled')
      ),
    [bookings, brokenVehicles]
  );

  const activeAffected = interruptedBookings[0];
  const originalVehicle = vehicles.find((v) => v.id === activeAffected?.vehicleId) ?? brokenVehicles[0];

  const compatibleVehicles = useMemo(() => {
    if (!originalVehicle || !activeAffected) return [];
    return vehicles.filter((v) => {
      if (v.id === originalVehicle.id) return false;
      if (v.status !== 'Available') return false;
      if (v.category !== originalVehicle.category) return false;
      if (originalVehicle.dualControl && !v.dualControl) return false;
      const busy = bookings.some(
        (b) =>
          b.vehicleId === v.id &&
          b.date === activeAffected.date &&
          b.status !== 'Cancelled' &&
          hasTimeOverlap(b.startTime, b.endTime, activeAffected.startTime, activeAffected.endTime)
      );
      return !busy;
    });
  }, [activeAffected, bookings, originalVehicle, vehicles]);

  const recentReplacements = useMemo(
    () => bookings.filter((b) => Boolean(b.replacedFromVehicleName)),
    [bookings]
  );

  const handleConfirmReplacement = () => {
    if (!activeAffected || !selectedReplacement) return;
    const res = replaceBookingVehicle(
      activeAffected.id,
      selectedReplacement.id,
      originalVehicle?.breakdownHistory[0]?.issue ?? 'Mechanical breakdown during lesson'
    );
    setConfirmOpen(false);
    if (!res.ok) {
      pushToast({ tone: 'error', title: 'Replacement failed', description: res.error });
      return;
    }
    pushToast({
      tone: 'success',
      title: 'Replacement vehicle assigned',
      description: `${selectedReplacement.name} assigned to ${activeAffected.learnerName} without extra credit deduction.`,
    });
    setSelectedReplacement(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicle Replacement Workflow"
        subtitle="Safely reassign interrupted or affected bookings to compatible roadworthy vehicles without double-charging credits."
      />

      {activeAffected && originalVehicle ? (
        <>
          {/* Breakdown Notification Banner */}
          <div
            role="alert"
            className="flex flex-wrap items-start justify-between gap-4 rounded-card border border-status-danger/40 bg-status-danger-bg p-5"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-panel bg-status-danger text-white">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-ink-primary">
                  Active Breakdown: {originalVehicle.name} ({originalVehicle.registrationNumber})
                </h2>
                <p className="mt-1 text-sm text-ink-primary">
                  {originalVehicle.breakdownHistory[0]?.issue ??
                    'Vehicle reported unsafe for instruction.'}
                </p>
                <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                  Affected Lesson #{activeAffected.lessonNumber} • {activeAffected.learnerName} with{' '}
                  {activeAffected.instructorName} ({activeAffected.startTime}–{activeAffected.endTime},{' '}
                  {activeAffected.deliveredMinutes ?? 0} min delivered)
                </p>
              </div>
            </div>
            <StatusBadge label="Replacement Required" tone="danger" />
          </div>

          {/* Original vs Available Replacements */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader title="Original Vehicle & Lesson" />
              <div className="space-y-3 text-sm">
                <div className="rounded-panel border border-line bg-brand-cream-soft p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{originalVehicle.name}</span>
                    <StatusBadge label={originalVehicle.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                    {originalVehicle.registrationNumber} • {originalVehicle.category} •{' '}
                    {originalVehicle.dualControl ? 'Dual-Control Verified' : 'Standard'}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-control border border-line p-3">
                    <dt className="text-ink-secondary">Learner</dt>
                    <dd className="mt-0.5 font-semibold">{activeAffected.learnerName}</dd>
                  </div>
                  <div className="rounded-control border border-line p-3">
                    <dt className="text-ink-secondary">Instructor</dt>
                    <dd className="mt-0.5 font-semibold">{activeAffected.instructorName}</dd>
                  </div>
                  <div className="rounded-control border border-line p-3">
                    <dt className="text-ink-secondary">Delivered / Remaining</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">
                      {activeAffected.deliveredMinutes ?? 0}m / {45 - (activeAffected.deliveredMinutes ?? 0)}m
                    </dd>
                  </div>
                  <div className="rounded-control border border-line p-3">
                    <dt className="text-ink-secondary">Credit Rule</dt>
                    <dd className="mt-0.5 font-semibold text-status-success">No extra credit charged</dd>
                  </div>
                </dl>
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader
                title="Compatible Available Replacements"
                subtitle={`Matching ${originalVehicle.category}${originalVehicle.dualControl ? ' + Dual-Control' : ''} free during ${activeAffected.startTime}–${activeAffected.endTime}`}
              />
              {compatibleVehicles.length === 0 ? (
                <EmptyState
                  title="No compatible replacement free"
                  description="Reschedule this continuation slot without penalty from Bookings."
                />
              ) : (
                <div className="space-y-3">
                  {compatibleVehicles.map((candidate) => (
                    <div
                      key={candidate.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-brand-cream-soft/65 p-4 hover:border-brand-purple transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-panel bg-brand-purple-tint text-brand-purple">
                          <Car className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-ink-primary">{candidate.name}</p>
                            <StatusBadge label="Compatible & Free" tone="success" />
                          </div>
                          <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                            {candidate.registrationNumber} • {candidate.category} •{' '}
                            {candidate.dualControl ? 'Dual-Control' : 'Standard'} • Insurance valid until{' '}
                            {formatDate(candidate.insuranceExpiry)}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => {
                          setSelectedReplacement(candidate);
                          setConfirmOpen(true);
                        }}
                      >
                        Assign Replacement
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : (
        <Card>
          <div className="flex items-center gap-3 text-status-success">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">
                All breakdowns resolved
              </h2>
              <p className="text-sm text-ink-secondary">
                No scheduled lessons are currently interrupted by a vehicle breakdown.
              </p>
            </div>
          </div>
        </Card>
      )}

      {recentReplacements.length > 0 && (
        <Card>
          <CardHeader
            title="Replacement Audit Log"
            subtitle="Preserves original and replacement vehicle history for compliance"
            action={<ShieldAlert className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
          />
          <div className="divide-y divide-line">
            {recentReplacements.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink-primary">
                    {item.learnerName} — Lesson #{item.lessonNumber}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Replaced <strong>{item.replacedFromVehicleName}</strong> →{' '}
                    <strong className="text-brand-purple">{item.vehicleName}</strong> ({item.replacementReason})
                  </p>
                </div>
                <StatusBadge label={item.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmReplacement}
        title="Confirm Vehicle Replacement"
        description={
          selectedReplacement && activeAffected
            ? `Reassign ${activeAffected.learnerName}'s Lesson #${activeAffected.lessonNumber} from ${originalVehicle?.name} to ${selectedReplacement.name} (${selectedReplacement.registrationNumber})? The learner's original lesson credit will be preserved.`
            : ''
        }
        confirmLabel="Confirm & Notify"
      />
    </div>
  );
}
