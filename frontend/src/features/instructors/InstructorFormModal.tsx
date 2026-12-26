import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Instructor, InstructorSkill, WeeklyWorkingHours } from '../../types';
import { isValidPhone } from '../../utils/domain';
import { AVATAR_LIAM, AVATAR_SARAH, TODAY_ISO } from '../../services/mockData';
import {
  Avatar,
  Button,
  InputField,
  Modal,
  SelectField,
  TextareaField,
} from '../../components/common/UI';

const ALL_SKILLS: { value: InstructorSkill; label: string; group: 'Car' | 'Two-Wheeler' }[] = [
  { value: 'Automatic', label: 'Car — Automatic', group: 'Car' },
  { value: 'Manual', label: 'Car — Manual', group: 'Car' },
  { value: 'Dual-Control EV', label: 'Car — Dual-Control EV', group: 'Car' },
  { value: 'Two-Wheeler', label: 'Two-Wheeler (MCWG)', group: 'Two-Wheeler' },
];

const WEEKDAYS: WeeklyWorkingHours['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const instructorSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (min 2 characters).'),
  email: z.string().trim().email('Enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .refine((v) => isValidPhone(v), 'Enter a valid phone number (7–15 digits).'),
  address: z.string().trim().min(4, 'Residential address is required.'),
  dateOfBirth: z.string().min(1, 'Date of birth is required.'),
  experienceYears: z
    .string()
    .trim()
    .min(1, 'Experience is required.')
    .refine(
      (v) => !Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 50,
      'Enter experience between 0 and 50 years.',
    ),
  licenseId: z.string().trim().min(3, 'Instructor licence ID is required.'),
  qualificationTitle: z.string().trim().optional(),
  qualificationAuthority: z.string().trim().optional(),
  assignedVehicleId: z.string().min(1, 'Select a primary assigned vehicle.'),
  status: z.enum(['Active', 'On Leave', 'Inactive']),
  joiningDate: z.string().min(1, 'Joining date is required.'),
  shiftStart: z.string().min(1, 'Shift start time is required.'),
  shiftEnd: z.string().min(1, 'Shift end time is required.'),
  shiftLabel: z.string().trim().min(2, 'Shift label is required.'),
  avatarUrl: z.string().trim().optional(),
  emergencyName: z.string().trim().min(2, 'Emergency contact name is required.'),
  emergencyRelation: z.string().trim().min(2, 'Relationship is required.'),
  emergencyPhone: z
    .string()
    .trim()
    .refine((v) => isValidPhone(v), 'Enter a valid emergency phone number.'),
  bio: z.string().trim().min(8, 'Provide a brief professional bio (min 8 characters).'),
});

type InstructorFormValues = z.infer<typeof instructorSchema>;

interface InstructorFormModalProps {
  open: boolean;
  onClose: () => void;
  instructor?: Instructor | null;
  onSaved?: (saved: Instructor) => void;
}

export const InstructorFormModal: React.FC<InstructorFormModalProps> = ({
  open,
  onClose,
  instructor,
  onSaved,
}) => {
  const { vehicles, addInstructor, updateInstructor } = useApp();
  const isEditing = Boolean(instructor);

  const [selectedSkills, setSelectedSkills] = useState<InstructorSkill[]>(['Automatic']);
  const [selectedDays, setSelectedDays] = useState<WeeklyWorkingHours['day'][]>([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ]);
  const [customError, setCustomError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InstructorFormValues>({
    resolver: zodResolver(instructorSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      address: '',
      dateOfBirth: '1990-05-15',
      experienceYears: '5',
      licenseId: '',
      qualificationTitle: 'Certified Motor Driving Instructor',
      qualificationAuthority: 'State Transport Authority (RTO)',
      assignedVehicleId: vehicles[0]?.id ?? '',
      status: 'Active',
      joiningDate: TODAY_ISO,
      shiftStart: '08:00',
      shiftEnd: '18:00',
      shiftLabel: 'Full Day',
      avatarUrl: '',
      emergencyName: '',
      emergencyRelation: 'Spouse',
      emergencyPhone: '',
      bio: '',
    },
  });

  const avatarPreview = watch('avatarUrl');
  const namePreview = watch('name');

  useEffect(() => {
    if (!open) return;
    setCustomError(null);
    if (instructor) {
      const enabledDays = instructor.workingHours.filter((w) => w.enabled);
      setSelectedSkills(instructor.vehicleSkills);
      setSelectedDays(enabledDays.map((d) => d.day));
      reset({
        name: instructor.name,
        email: instructor.email,
        phone: instructor.phone,
        address: instructor.address ?? '',
        dateOfBirth: instructor.dateOfBirth ?? '1990-05-15',
        experienceYears: String(instructor.experienceYears),
        licenseId: instructor.licenseId,
        qualificationTitle: instructor.qualifications?.[0]?.title ?? '',
        qualificationAuthority: instructor.qualifications?.[0]?.authority ?? '',
        assignedVehicleId: instructor.assignedVehicleId,
        status: instructor.status,
        joiningDate: instructor.joiningDate ?? TODAY_ISO,
        shiftStart: enabledDays[0]?.start ?? '08:00',
        shiftEnd: enabledDays[0]?.end ?? '18:00',
        shiftLabel: instructor.shiftLabel ?? 'Full Day',
        avatarUrl: instructor.avatarUrl ?? '',
        emergencyName: instructor.emergencyContact?.name ?? '',
        emergencyRelation: instructor.emergencyContact?.relationship ?? 'Spouse',
        emergencyPhone: instructor.emergencyContact?.phone ?? '',
        bio: instructor.bio,
      });
    } else {
      setSelectedSkills(['Automatic']);
      setSelectedDays(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
      reset({
        name: '',
        email: '',
        phone: '',
        address: '',
        dateOfBirth: '1990-05-15',
        experienceYears: '5',
        licenseId: `INS-${Math.floor(10000 + Math.random() * 89999)}`,
        qualificationTitle: 'Certified Motor Driving Instructor',
        qualificationAuthority: 'State Transport Authority (RTO)',
        assignedVehicleId: vehicles[0]?.id ?? '',
        status: 'Active',
        joiningDate: TODAY_ISO,
        shiftStart: '08:00',
        shiftEnd: '18:00',
        shiftLabel: 'Full Day',
        avatarUrl: '',
        emergencyName: '',
        emergencyRelation: 'Spouse',
        emergencyPhone: '',
        bio: '',
      });
    }
  }, [open, instructor, reset, vehicles]);

  const toggleSkill = (skill: InstructorSkill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
  };

  const toggleDay = (day: WeeklyWorkingHours['day']) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setCustomError('Profile photo must be under 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setValue('avatarUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = (values: InstructorFormValues) => {
    setCustomError(null);
    if (selectedSkills.length === 0) {
      setCustomError('Select at least one vehicle skill (Car or Two-Wheeler).');
      return;
    }
    if (selectedDays.length === 0) {
      setCustomError('Select at least one working day.');
      return;
    }
    if (values.shiftEnd <= values.shiftStart) {
      setCustomError('Working hours end time must be after start time.');
      return;
    }

    const workingHours: WeeklyWorkingHours[] = WEEKDAYS.map((day) => {
      const enabled = selectedDays.includes(day);
      const existingDay = instructor?.workingHours.find((w) => w.day === day);
      if (isEditing && existingDay && existingDay.enabled && enabled && existingDay.slots && existingDay.slots.length > 1) {
        return { ...existingDay, enabled: true };
      }
      return {
        day,
        enabled,
        start: values.shiftStart,
        end: values.shiftEnd,
        slots: enabled
          ? [{ id: `slot-${day}-${Date.now()}`, start: values.shiftStart, end: values.shiftEnd }]
          : [],
      };
    });

    const basePayload = {
      name: values.name,
      email: values.email,
      phone: values.phone,
      address: values.address,
      dateOfBirth: values.dateOfBirth,
      joiningDate: values.joiningDate,
      shiftLabel: values.shiftLabel,
      experienceYears: Number(values.experienceYears),
      licenseId: values.licenseId,
      vehicleSkills: selectedSkills,
      assignedVehicleId: values.assignedVehicleId,
      status: values.status,
      avatarUrl: values.avatarUrl?.trim() || undefined,
      emergencyContact: {
        name: values.emergencyName,
        relationship: values.emergencyRelation,
        phone: values.emergencyPhone,
      },
      bio: values.bio,
      workingHours,
    };

    if (isEditing && instructor) {
      updateInstructor(instructor.id, basePayload);
      onSaved?.({ ...instructor, ...basePayload });
    } else {
      const qualifications = values.qualificationTitle?.trim()
        ? [
            {
              id: `q-${Date.now()}`,
              title: values.qualificationTitle.trim(),
              authority: values.qualificationAuthority?.trim() || 'State Transport Authority',
              credentialId: values.licenseId,
              issuedDate: values.joiningDate,
              status: 'Verified' as const,
            },
          ]
        : [];
      const created = addInstructor({
        ...basePayload,
        rating: 4.8,
        qualifications,
      });
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? `Edit Instructor — ${instructor?.name}` : 'Add New Instructor'}
      subtitle={
        isEditing
          ? 'Update profile details, driving qualifications, vehicle skills, and employment status.'
          : 'Register a qualified driving coach with working schedule, emergency contact, and vehicle skills.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {customError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs text-[#8C2F2A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{customError}</span>
          </div>
        )}

        {/* Photo row */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#EAE5DC] bg-white p-3.5">
          <Avatar src={avatarPreview || undefined} name={namePreview || 'New Instructor'} size="lg" />
          <div className="flex-1 min-w-[200px] space-y-2">
            <InputField
              label="Profile Photo URL (Optional)"
              placeholder="https://... or upload below"
              {...register('avatarUrl')}
            />
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1.5 font-semibold text-[#49365F] hover:bg-[#F2EEF7] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
              <button
                type="button"
                className="rounded-lg bg-[#FAF7ED] px-2.5 py-1.5 text-[#5B5560] hover:bg-[#EAE5DC] cursor-pointer"
                onClick={() => setValue('avatarUrl', AVATAR_SARAH)}
              >
                Sample 1
              </button>
              <button
                type="button"
                className="rounded-lg bg-[#FAF7ED] px-2.5 py-1.5 text-[#5B5560] hover:bg-[#EAE5DC] cursor-pointer"
                onClick={() => setValue('avatarUrl', AVATAR_LIAM)}
              >
                Sample 2
              </button>
            </div>
          </div>
        </div>

        {/* Basic Identity */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <InputField
            label="Full Name"
            placeholder="e.g. Priya Sharma"
            error={errors.name?.message}
            {...register('name')}
          />
          <InputField
            label="Email"
            type="email"
            placeholder="name@firstgear.edu"
            error={errors.email?.message}
            {...register('email')}
          />
          <InputField
            label="Phone"
            placeholder="+91 98765 43210"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <InputField
            label="Date of Birth"
            type="date"
            error={errors.dateOfBirth?.message}
            {...register('dateOfBirth')}
          />
        </div>

        <InputField
          label="Address"
          placeholder="Street, area, city"
          error={errors.address?.message}
          {...register('address')}
        />

        {/* Experience, Status, Joining */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <InputField
            label="Experience (Years)"
            type="number"
            min="0"
            max="50"
            error={errors.experienceYears?.message}
            {...register('experienceYears')}
          />
          <InputField
            label="Joining Date"
            type="date"
            error={errors.joiningDate?.message}
            {...register('joiningDate')}
          />
          <SelectField
            label="Employment Status"
            error={errors.status?.message}
            options={[
              { label: 'Active', value: 'Active' },
              { label: 'On Leave', value: 'On Leave' },
              { label: 'Inactive', value: 'Inactive' },
            ]}
            {...register('status')}
          />
        </div>

        {/* Qualifications & Primary Vehicle */}
        <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 space-y-3">
          <div className="text-xs font-bold text-[#29242F]">Driving Qualifications & Vehicle Assignment</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Instructor Licence ID"
              placeholder="e.g. INS-44821"
              error={errors.licenseId?.message}
              {...register('licenseId')}
            />
            <SelectField
              label="Primary Vehicle"
              error={errors.assignedVehicleId?.message}
              options={vehicles.map((v) => ({
                label: `${v.name} · ${v.transmission}`,
                value: v.id,
              }))}
              {...register('assignedVehicleId')}
            />
            {!isEditing && (
              <>
                <InputField
                  label="Primary Certification"
                  placeholder="e.g. Certified Motor Driving Instructor"
                  {...register('qualificationTitle')}
                />
                <InputField
                  label="Issuing Authority"
                  placeholder="e.g. Karnataka RTO"
                  {...register('qualificationAuthority')}
                />
              </>
            )}
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#5B5560]">
              Vehicle Skills (Car / Two-Wheeler) *
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ALL_SKILLS.map((sk) => {
                const active = selectedSkills.includes(sk.value);
                return (
                  <button
                    key={sk.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSkill(sk.value)}
                    className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#49365F] bg-[#F2EEF7] text-[#49365F]'
                        : 'border-[#EAE5DC] bg-[#FAF7ED] text-[#5B5560] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    <div>{sk.group}</div>
                    <div className="text-[10px] font-normal opacity-80">{sk.value}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Working Days & Hours */}
        <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 space-y-3">
          <div className="text-xs font-bold text-[#29242F]">Working Days & Shift Hours</div>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((day) => {
              const active = selectedDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#49365F] text-white'
                      : 'bg-[#FAF7ED] text-[#5B5560] hover:bg-[#EAE5DC]'
                  }`}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <InputField
              label="Shift Label"
              placeholder="e.g. Morning Shift"
              error={errors.shiftLabel?.message}
              {...register('shiftLabel')}
            />
            <InputField
              label="Start Time"
              type="time"
              error={errors.shiftStart?.message}
              {...register('shiftStart')}
            />
            <InputField
              label="End Time"
              type="time"
              error={errors.shiftEnd?.message}
              {...register('shiftEnd')}
            />
          </div>
        </div>

        {/* Emergency Contact */}
        <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 space-y-3">
          <div className="text-xs font-bold text-[#29242F]">Emergency Contact</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <InputField
              label="Contact Name"
              placeholder="Full name"
              error={errors.emergencyName?.message}
              {...register('emergencyName')}
            />
            <InputField
              label="Relationship"
              placeholder="e.g. Spouse, Parent"
              error={errors.emergencyRelation?.message}
              {...register('emergencyRelation')}
            />
            <InputField
              label="Contact Phone"
              placeholder="+91 ..."
              error={errors.emergencyPhone?.message}
              {...register('emergencyPhone')}
            />
          </div>
        </div>

        <TextareaField
          label="Instructor Bio & Specialties"
          placeholder="Summarize teaching style, road test pass rates, or languages spoken..."
          error={errors.bio?.message}
          {...register('bio')}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {isEditing ? 'Save Changes' : 'Register Instructor'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
