import React, { useEffect, useState } from 'react';
import { Button, InputField, Modal, TextareaField } from '../../components/common/UI';
import { useApp } from '../../context/AppContext';
import type { RtoOffice, VehicleClassCode } from '../../types';
import { VEHICLE_CLASS_OPTIONS } from '../../utils/domain';

interface RtoOfficeModalProps {
  open: boolean;
  onClose: () => void;
  editingRto?: RtoOffice | null;
}

export const RtoOfficeModal: React.FC<RtoOfficeModalProps> = ({ open, onClose, editingRto }) => {
  const { addRtoOffice, updateRtoOffice } = useApp();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [appointmentHours, setAppointmentHours] = useState('09:30 AM – 04:30 PM (Mon–Sat)');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(30);
  const [supportedClasses, setSupportedClasses] = useState<VehicleClassCode[]>(['MCWOG', 'MCWG', 'LMV-NT']);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingRto) {
      setName(editingRto.name);
      setCode(editingRto.code);
      setLocation(editingRto.location);
      setAddress(editingRto.address);
      setPhone(editingRto.phone);
      setEmail(editingRto.email);
      setAppointmentHours(editingRto.appointmentHours);
      setSlotDurationMinutes(editingRto.slotDurationMinutes);
      setSupportedClasses(editingRto.supportedClasses);
      setNotes(editingRto.notes ?? '');
    } else {
      setName('');
      setCode('');
      setLocation('');
      setAddress('');
      setPhone('');
      setEmail('');
      setAppointmentHours('09:30 AM – 04:30 PM (Mon–Sat)');
      setSlotDurationMinutes(30);
      setSupportedClasses(['MCWOG', 'MCWG', 'LMV-NT']);
      setNotes('');
    }
    setError('');
  }, [open, editingRto]);

  const toggleClass = (cls: VehicleClassCode) => {
    setSupportedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      location: location.trim(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      appointmentHours: appointmentHours.trim(),
      slotDurationMinutes: Number(slotDurationMinutes) || 30,
      supportedClasses,
      notes: notes.trim() || undefined,
    };

    const res = editingRto ? updateRtoOffice(editingRto.id, payload) : addRtoOffice(payload);
    if (!res.ok) {
      setError(res.error ?? 'Could not save RTO office.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingRto ? `Edit RTO Office (${editingRto.code})` : 'Add RTO Office'}
      subtitle="Configure office contact details, appointment hours, and supported vehicle classes."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#F1C3C0] bg-[#FAE2E0] px-3.5 py-2.5 text-xs font-medium text-[#9C3B36]">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <InputField
              label="RTO Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Andheri Regional Transport Office"
              required
            />
          </div>
          <InputField
            label="RTO Code *"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g., MH-02"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="City / Region *"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g., Mumbai West, Maharashtra"
            required
          />
          <InputField
            label="Appointment Hours"
            value={appointmentHours}
            onChange={(e) => setAppointmentHours(e.target.value)}
            placeholder="e.g., 09:30 AM – 04:30 PM (Mon–Sat)"
          />
        </div>

        <InputField
          label="Office Address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Full street address and postal code"
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <InputField
            label="Contact Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 22 ..."
          />
          <InputField
            label="Contact Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="rto@transport.gov.example"
          />
          <InputField
            label="Slot Duration (min)"
            type="number"
            min={15}
            max={120}
            value={slotDurationMinutes}
            onChange={(e) => setSlotDurationMinutes(Number(e.target.value))}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#29242F]">
            Supported Vehicle Classes *
          </span>
          <div className="grid gap-2 sm:grid-cols-2">
            {VEHICLE_CLASS_OPTIONS.map((opt) => {
              const checked = supportedClasses.includes(opt.code);
              return (
                <label
                  key={opt.code}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    checked
                      ? 'border-[#49365F] bg-[#EDE6F5]/60 text-[#29242F]'
                      : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleClass(opt.code)}
                    className="mt-0.5 accent-[#49365F]"
                  />
                  <span>
                    <span className="font-semibold text-[#29242F]">{opt.label}</span>
                    <span className="block text-[11px] text-[#7D7784]">{opt.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <TextareaField
          label="Track & Procedure Notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Automated track info, special slot days, document counter notes..."
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingRto ? 'Save Changes' : 'Add RTO Office'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
