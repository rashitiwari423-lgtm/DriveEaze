import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { findConflictingBookingsForLeave, formatShortDate, formatTime12h } from '../../utils/domain';
import { Button, InputField, Modal, SelectField, TextareaField } from '../../components/common/UI';

const leaveSchema = z
  .object({
    instructorId: z.string().min(1, 'Select an instructor.'),
    startDate: z.string().min(1, 'Start date is required.'),
    endDate: z.string().min(1, 'End date is required.'),
    reason: z.string().trim().min(5, 'Provide a brief leave reason (min 5 characters).'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date cannot be earlier than start date.',
    path: ['endDate'],
  });

type LeaveFormValues = z.infer<typeof leaveSchema>;

interface ApplyLeaveModalProps {
  open: boolean;
  onClose: () => void;
  defaultInstructorId?: string;
}

export const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({
  open,
  onClose,
  defaultInstructorId,
}) => {
  const { instructors, bookings, learners, addLeaveRequest } = useApp();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<LeaveFormValues>({
    resolver: zodResolver(leaveSchema),
    defaultValues: {
      instructorId: defaultInstructorId ?? instructors[0]?.id ?? '',
      startDate: '2027-01-10',
      endDate: '2027-01-12',
      reason: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    reset({
      instructorId: defaultInstructorId ?? instructors[0]?.id ?? '',
      startDate: '2027-01-10',
      endDate: '2027-01-12',
      reason: '',
    });
  }, [open, defaultInstructorId, instructors, reset]);

  const watchInst = watch('instructorId');
  const watchStart = watch('startDate');
  const watchEnd = watch('endDate');

  const overlappingBookings = useMemo(() => {
    if (!watchInst || !watchStart || !watchEnd || watchEnd < watchStart) return [];
    return findConflictingBookingsForLeave(bookings, watchInst, watchStart, watchEnd);
  }, [bookings, watchInst, watchStart, watchEnd]);

  const onSubmit = (values: LeaveFormValues) => {
    setSubmitError(null);
    const res = addLeaveRequest(values);
    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not submit leave request.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Apply for Leave"
      subtitle="Submit a leave request with automatic check for overlapping lesson bookings."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {submitError && (
          <div className="rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs text-[#8C2F2A]" role="alert">
            {submitError}
          </div>
        )}

        <SelectField
          label="Instructor"
          error={errors.instructorId?.message}
          disabled={Boolean(defaultInstructorId)}
          options={instructors.map((i) => ({
            label: `${i.name} (${i.instructorCode ?? i.licenseId})`,
            value: i.id,
          }))}
          {...register('instructorId')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            label="Start Date"
            type="date"
            error={errors.startDate?.message}
            {...register('startDate')}
          />
          <InputField
            label="End Date"
            type="date"
            error={errors.endDate?.message}
            {...register('endDate')}
          />
        </div>

        {overlappingBookings.length > 0 && (
          <div className="rounded-xl border border-[#E8B94F]/60 bg-[#FCECD2]/70 p-3 text-xs text-[#6B450B] space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {overlappingBookings.length} scheduled booking(s) overlap these dates
            </div>
            <p className="text-[11px] opacity-90">
              You can submit this request, but an admin must reassign or cancel these bookings before approval:
            </p>
            <ul className="space-y-1 pt-0.5 text-[11px]">
              {overlappingBookings.slice(0, 4).map((b) => {
                const l = learners.find((x) => x.id === b.learnerId);
                return (
                  <li key={b.id} className="tabular-nums">
                    • {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} — {l?.name ?? 'Learner'} ({b.status})
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <TextareaField
          label="Leave Reason"
          placeholder="State reason for leave (e.g. family commitment, medical appointment, certification exam)"
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Submit Leave Request
          </Button>
        </div>
      </form>
    </Modal>
  );
};
