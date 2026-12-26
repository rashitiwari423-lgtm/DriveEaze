import { useState } from 'react';
import { CalendarOff, Car, Clock, Save } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  DatePicker,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { DayAvailability, VehicleStatus } from '@/types/domain';
import { formatDate } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export function AvailabilityPage() {
  const {
    instructors,
    vehicles,
    updateInstructorAvailability,
    addInstructorLeave,
    updateVehicleStatus,
  } = useAppData();
  const { pushToast } = useToast();

  const [tab, setTab] = useState('instructors');
  const [selectedInstructorId, setSelectedInstructorId] = useState(instructors[0]?.id ?? '');
  const selectedInstructor =
    instructors.find((i) => i.id === selectedInstructorId) ?? instructors[0];

  const [draftWeek, setDraftWeek] = useState<DayAvailability[]>(
    selectedInstructor?.weeklyAvailability ?? []
  );
  const [leaveStart, setLeaveStart] = useState('2026-12-29');
  const [leaveEnd, setLeaveEnd] = useState('2026-12-30');
  const [leaveReason, setLeaveReason] = useState('');

  const handleSelectInstructor = (id: string) => {
    setSelectedInstructorId(id);
    const inst = instructors.find((i) => i.id === id);
    if (inst) setDraftWeek(inst.weeklyAvailability);
  };

  const toggleDay = (day: DayAvailability['day']) => {
    setDraftWeek((prev) =>
      prev.map((d) => (d.day === day ? { ...d, enabled: !d.enabled } : d))
    );
  };

  const updateDayTime = (day: DayAvailability['day'], field: 'startTime' | 'endTime', value: string) => {
    setDraftWeek((prev) =>
      prev.map((d) => (d.day === day ? { ...d, [field]: value } : d))
    );
  };

  const handleSaveAvailability = () => {
    if (!selectedInstructor) return;
    updateInstructorAvailability(selectedInstructor.id, draftWeek);
    pushToast({
      tone: 'success',
      title: 'Working hours saved',
      description: `Updated weekly availability for ${selectedInstructor.name}.`,
    });
  };

  const handleAddLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstructor || !leaveReason.trim()) return;
    addInstructorLeave(selectedInstructor.id, leaveStart, leaveEnd, leaveReason.trim());
    pushToast({
      tone: 'success',
      title: 'Leave block added',
      description: `${selectedInstructor.name} blocked for ${formatDate(leaveStart)}.`,
    });
    setLeaveReason('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Availability Management"
        subtitle="Configure instructor working shifts, break windows, leave dates, and fleet bookability."
      />

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'instructors', label: 'Instructor Weekly Editor' },
          { id: 'vehicles', label: 'Vehicle Availability' },
        ]}
      />

      {tab === 'instructors' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <Card className="xl:col-span-8">
            <CardHeader
              title="Visual Weekly Working Hours"
              subtitle="Toggle active teaching days and shift hours (06:00–20:00 IST)"
              action={
                <Select
                  label="Select instructor"
                  value={selectedInstructorId}
                  onChange={(e) => handleSelectInstructor(e.target.value)}
                  containerClassName="w-52"
                  options={instructors.map((i) => ({ label: i.name, value: i.id }))}
                />
              }
            />

            <div className="space-y-2.5">
              {draftWeek.map((slot) => (
                <div
                  key={slot.day}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-panel border px-4 py-3 transition-colors',
                    slot.enabled ? 'border-line bg-brand-surface' : 'border-line bg-brand-cream/70 opacity-75'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-[120px]">
                    <input
                      id={`day-${slot.day}`}
                      type="checkbox"
                      checked={slot.enabled}
                      onChange={() => toggleDay(slot.day)}
                      className="h-4 w-4 accent-brand-purple"
                    />
                    <label htmlFor={`day-${slot.day}`} className="font-display text-sm font-bold text-ink-primary">
                      {slot.day}
                    </label>
                  </div>

                  {slot.enabled ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                        <input
                          type="time"
                          aria-label={`${slot.day} start time`}
                          value={slot.startTime}
                          onChange={(e) => updateDayTime(slot.day, 'startTime', e.target.value)}
                          className="rounded-control border border-line-strong bg-brand-cream-soft px-2.5 py-1.5 tabular-nums"
                        />
                        <span>to</span>
                        <input
                          type="time"
                          aria-label={`${slot.day} end time`}
                          value={slot.endTime}
                          onChange={(e) => updateDayTime(slot.day, 'endTime', e.target.value)}
                          className="rounded-control border border-line-strong bg-brand-cream-soft px-2.5 py-1.5 tabular-nums"
                        />
                      </div>
                      {slot.breakStart && (
                        <span className="rounded-pill bg-brand-cream px-2.5 py-1 text-[11px] text-ink-secondary tabular-nums">
                          Break {slot.breakStart}–{slot.breakEnd}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-ink-secondary">Weekly Off</span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <Button leftIcon={<Save className="h-4 w-4" aria-hidden="true" />} onClick={handleSaveAvailability}>
                Save Weekly Hours
              </Button>
            </div>
          </Card>

          <Card className="xl:col-span-4">
            <CardHeader
              title="Leave & Blocked Slots"
              subtitle={`Recorded absences for ${selectedInstructor?.name}`}
              action={<CalendarOff className="h-4 w-4 text-brand-purple" aria-hidden="true" />}
            />
            <form onSubmit={handleAddLeave} className="space-y-3">
              <DatePicker label="Leave start" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} required />
              <DatePicker label="Leave end" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} required />
              <Input
                label="Reason / Blocked slot note"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="e.g., Personal leave, RTO duty"
                required
              />
              <Button type="submit" variant="secondary" className="w-full">
                Block Leave Dates
              </Button>
            </form>

            <div className="mt-5 border-t border-line pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">
                Upcoming Leave Dates
              </h3>
              {selectedInstructor?.leaves.length === 0 ? (
                <p className="text-xs text-ink-secondary">No leave dates blocked.</p>
              ) : (
                selectedInstructor?.leaves.map((lv) => (
                  <div key={lv.id} className="rounded-control border border-line bg-brand-cream-soft p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold tabular-nums">
                        {formatDate(lv.startDate)} – {formatDate(lv.endDate)}
                      </span>
                      <StatusBadge label={lv.status} />
                    </div>
                    <p className="mt-1 text-ink-secondary">{lv.reason}</p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((v) => (
            <Card key={v.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-panel bg-brand-purple-tint text-brand-purple">
                    <Car className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-ink-primary">{v.name}</p>
                    <p className="text-xs text-ink-secondary tabular-nums">{v.registrationNumber}</p>
                  </div>
                </div>
                <StatusBadge label={v.status} />
              </div>
              <div className="mt-4">
                <Select
                  label="Availability state"
                  value={v.status}
                  onChange={(e) => {
                    updateVehicleStatus(v.id, e.target.value as VehicleStatus);
                    pushToast({
                      tone: 'info',
                      title: 'Vehicle availability updated',
                      description: `${v.code} set to ${e.target.value}.`,
                    });
                  }}
                  options={[
                    { label: 'Available', value: 'Available' },
                    { label: 'Booked', value: 'Booked' },
                    { label: 'Maintenance', value: 'Maintenance' },
                    { label: 'Breakdown', value: 'Breakdown' },
                    { label: 'Inactive', value: 'Inactive' },
                  ]}
                />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
