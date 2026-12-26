import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calendar, Clock, Plus, Star, Users } from 'lucide-react';
import {
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Instructor } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

const instructorSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  phone: z.string().min(10, 'Phone is required'),
  email: z.string().email('Valid email required'),
  experienceYears: z.coerce.number().min(1),
  workingHours: z.string().min(4),
  hourlyRate: z.coerce.number().min(150),
  status: z.enum(['Active', 'On Leave', 'Inactive']),
});

type InstructorFormValues = z.infer<typeof instructorSchema>;

export function InstructorsPage() {
  const { instructors, bookings, addInstructor, addInstructorLeave } = useAppData();
  const { pushToast } = useToast();

  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Instructor | null>(null);
  const [tab, setTab] = useState('profile');
  const [leaveStart, setLeaveStart] = useState('2026-12-29');
  const [leaveEnd, setLeaveEnd] = useState('2026-12-30');
  const [leaveReason, setLeaveReason] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InstructorFormValues>({
    resolver: zodResolver(instructorSchema),
    defaultValues: {
      experienceYears: 4,
      workingHours: '07:00 – 19:00 (Mon–Sat)',
      hourlyRate: 350,
      status: 'Active',
    },
  });

  const onCreate = (values: InstructorFormValues) => {
    addInstructor({
      ...values,
      vehicleSkills: ['Car (Manual)', 'Car (Automatic)'],
      languages: ['English', 'Marathi', 'Hindi'],
      weeklyAvailability: instructors[0].weeklyAvailability,
    });
    pushToast({ tone: 'success', title: 'Instructor added', description: `${values.name} onboarded.` });
    reset();
    setAddOpen(false);
  };

  const handleAddLeave = () => {
    if (!selected || !leaveReason.trim()) return;
    addInstructorLeave(selected.id, leaveStart, leaveEnd, leaveReason.trim());
    pushToast({ tone: 'success', title: 'Leave recorded', description: `${selected.name} marked unavailable for selected dates.` });
    setLeaveReason('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Instructors"
        subtitle="Manage driving instructors, vehicle certifications, working shifts, and leave schedules."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            Add Instructor
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {instructors.map((inst) => (
          <Card key={inst.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-primary">{inst.name}</h2>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {inst.experienceYears} yrs experience • {inst.phone}
                  </p>
                </div>
                <StatusBadge label={inst.status} />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {inst.vehicleSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-pill border border-line bg-brand-cream-soft px-2.5 py-0.5 text-[11px] font-medium text-ink-primary"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              <div className="mt-4 space-y-2 text-xs text-ink-secondary">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {inst.workingHours}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {inst.assignedLearnersCount} assigned learners
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-ink-primary tabular-nums">
                    <Star className="h-3.5 w-3.5 text-brand-gold fill-brand-gold" aria-hidden="true" />
                    {inst.rating}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5">
              <span className="text-xs font-semibold text-ink-primary tabular-nums">
                {inst.utilizationPercent}% utilization • {formatCurrency(inst.hourlyRate)}/hr
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(inst);
                  setTab('profile');
                }}
              >
                Profile & Leave
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Instructor Profile Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? selected.name : ''}
        subtitle={selected ? `${selected.experienceYears} years • ${selected.workingHours}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <Tabs
              activeTab={tab}
              onChange={setTab}
              tabs={[
                { id: 'profile', label: 'Availability' },
                { id: 'schedule', label: 'Schedule' },
                { id: 'leaves', label: 'Leave Management' },
              ]}
            />

            {tab === 'profile' && (
              <div className="space-y-2">
                {selected.weeklyAvailability.map((day) => (
                  <div
                    key={day.day}
                    className="flex items-center justify-between rounded-control border border-line bg-brand-cream-soft/60 px-3.5 py-2 text-xs"
                  >
                    <span className="font-semibold w-12">{day.day}</span>
                    <span className="tabular-nums text-ink-secondary">
                      {day.enabled ? `${day.startTime} – ${day.endTime}` : 'Off duty'}
                    </span>
                    <StatusBadge label={day.enabled ? 'Available' : 'Off'} tone={day.enabled ? 'success' : 'neutral'} />
                  </div>
                ))}
              </div>
            )}

            {tab === 'schedule' && (
              <div className="divide-y divide-line">
                {bookings
                  .filter((b) => b.instructorId === selected.id)
                  .map((b) => (
                    <div key={b.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-ink-primary">{b.learnerName}</p>
                        <p className="text-ink-secondary tabular-nums">
                          {formatDate(b.date)} • {b.startTime}–{b.endTime} • {b.vehicleName}
                        </p>
                      </div>
                      <StatusBadge label={b.status} />
                    </div>
                  ))}
              </div>
            )}

            {tab === 'leaves' && (
              <div className="space-y-4">
                <div className="rounded-panel border border-line bg-brand-cream-soft/70 p-4 space-y-3">
                  <h4 className="font-display text-sm font-bold flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                    Record Leave Dates
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <DatePicker label="Start date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} />
                    <DatePicker label="End date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} />
                  </div>
                  <Input
                    label="Reason"
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Personal or medical leave..."
                  />
                  <Button size="sm" onClick={handleAddLeave}>
                    Save Leave
                  </Button>
                </div>

                {selected.leaves.length > 0 && (
                  <ul className="space-y-2 text-xs">
                    {selected.leaves.map((lv) => (
                      <li key={lv.id} className="flex items-center justify-between rounded-control border border-line p-3">
                        <div>
                          <p className="font-semibold tabular-nums">
                            {formatDate(lv.startDate)} – {formatDate(lv.endDate)}
                          </p>
                          <p className="text-ink-secondary">{lv.reason}</p>
                        </div>
                        <StatusBadge label={lv.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Instructor"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="instructor-form">
              Create Instructor
            </Button>
          </>
        }
      >
        <form id="instructor-form" onSubmit={handleSubmit(onCreate)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="Full name" required error={errors.name?.message} {...register('name')} />
          <Input label="Phone number" required error={errors.phone?.message} {...register('phone')} />
          <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
          <Input label="Experience (years)" type="number" required error={errors.experienceYears?.message} {...register('experienceYears')} />
          <Input label="Working hours" required error={errors.workingHours?.message} {...register('workingHours')} />
          <Input label="Hourly rate (₹)" type="number" required error={errors.hourlyRate?.message} {...register('hourlyRate')} />
          <Select
            label="Status"
            options={[
              { label: 'Active', value: 'Active' },
              { label: 'On Leave', value: 'On Leave' },
              { label: 'Inactive', value: 'Inactive' },
            ]}
            {...register('status')}
          />
        </form>
      </Modal>
    </div>
  );
}
