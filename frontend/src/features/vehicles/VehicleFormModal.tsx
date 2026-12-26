import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Car, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VEHICLE_IMAGE_PRESETS, TODAY_ISO } from '../../services/mockData';
import type {
  TransmissionType,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
  VehicleType,
} from '../../types';
import { Button, InputField, Modal, SelectField } from '../../components/common/UI';

const vehicleFormSchema = z.object({
  registrationNumber: z.string().trim().min(3, 'Enter registration number'),
  make: z.string().trim().min(2, 'Enter brand / make'),
  model: z.string().trim().min(1, 'Enter vehicle model'),
  name: z.string().trim().optional(),
  year: z
    .string()
    .trim()
    .refine((v) => /^\d{4}$/.test(v) && Number(v) >= 2000 && Number(v) <= 2030, {
      message: 'Enter a year between 2000 and 2030',
    }),
  vehicleType: z.enum(['Sedan', 'Hatchback', 'SUV', 'EV Crossover', 'Scooter', 'Motorcycle']),
  transmission: z.enum(['Automatic', 'Manual', 'Dual-Control EV']),
  fuelType: z.enum(['Petrol', 'Hybrid', 'Electric', 'Diesel']),
  vehicleCategory: z.enum(['Car', 'Two-Wheeler', 'Training Dual-Control']),
  mileageKm: z
    .string()
    .trim()
    .refine((v) => v !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0, {
      message: 'Enter valid odometer km',
    }),
  purchaseDate: z.string().min(1, 'Select purchase date'),
  insuranceNumber: z.string().trim().min(3, 'Enter insurance policy number'),
  insuranceExpiry: z.string().min(1, 'Select insurance expiry'),
  fitnessCertificateExpiry: z.string().min(1, 'Select fitness certificate expiry'),
  lastServiceDate: z.string().min(1, 'Select last service date'),
  nextServiceDue: z.string().min(1, 'Select next service date'),
  status: z.enum(['Available', 'Booked', 'Maintenance', 'Breakdown', 'Inactive']),
  dualControls: z.boolean(),
});

type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export const VehicleFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingVehicle?: Vehicle | null;
}> = ({ open, onClose, editingVehicle }) => {
  const { addVehicle, updateVehicle } = useApp();
  const [imageUrl, setImageUrl] = useState<string>(VEHICLE_IMAGE_PRESETS[0].url);
  const [imageUrlInput, setImageUrlInput] = useState<string>('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: {
      registrationNumber: '',
      make: '',
      model: '',
      name: '',
      year: '2025',
      vehicleType: 'Sedan',
      transmission: 'Automatic',
      fuelType: 'Petrol',
      vehicleCategory: 'Training Dual-Control',
      mileageKm: '0',
      purchaseDate: TODAY_ISO,
      insuranceNumber: '',
      insuranceExpiry: '2027-12-31',
      fitnessCertificateExpiry: '2028-12-31',
      lastServiceDate: TODAY_ISO,
      nextServiceDue: '2027-06-01',
      status: 'Available',
      dualControls: true,
    },
  });

  const watchedCategory = watch('vehicleCategory');

  useEffect(() => {
    if (!open) return;
    if (editingVehicle) {
      reset({
        registrationNumber: editingVehicle.registrationNumber,
        make: editingVehicle.make,
        model: editingVehicle.model,
        name: editingVehicle.name,
        year: String(editingVehicle.year),
        vehicleType: (editingVehicle.vehicleType ?? 'Sedan') as VehicleType,
        transmission: editingVehicle.transmission,
        fuelType: editingVehicle.fuelType,
        vehicleCategory: (editingVehicle.vehicleCategory ?? 'Car') as VehicleCategory,
        mileageKm: String(editingVehicle.mileageKm),
        purchaseDate: editingVehicle.purchaseDate ?? TODAY_ISO,
        insuranceNumber: editingVehicle.insuranceNumber ?? '',
        insuranceExpiry: editingVehicle.insuranceExpiry,
        fitnessCertificateExpiry: editingVehicle.fitnessCertificateExpiry ?? '2028-01-01',
        lastServiceDate: editingVehicle.lastServiceDate ?? TODAY_ISO,
        nextServiceDue: editingVehicle.nextServiceDue,
        status: editingVehicle.status,
        dualControls: editingVehicle.dualControls,
      });
      setImageUrl(editingVehicle.imageUrl ?? VEHICLE_IMAGE_PRESETS[0].url);
      setImageUrlInput(
        editingVehicle.imageUrl && editingVehicle.imageUrl.startsWith('http')
          ? editingVehicle.imageUrl
          : '',
      );
    } else {
      reset({
        registrationNumber: '',
        make: '',
        model: '',
        name: '',
        year: '2025',
        vehicleType: 'Sedan',
        transmission: 'Automatic',
        fuelType: 'Petrol',
        vehicleCategory: 'Training Dual-Control',
        mileageKm: '1200',
        purchaseDate: TODAY_ISO,
        insuranceNumber: '',
        insuranceExpiry: '2027-12-31',
        fitnessCertificateExpiry: '2028-12-31',
        lastServiceDate: TODAY_ISO,
        nextServiceDue: '2027-06-01',
        status: 'Available',
        dualControls: true,
      });
      setImageUrl(VEHICLE_IMAGE_PRESETS[0].url);
      setImageUrlInput('');
    }
  }, [open, editingVehicle, reset]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setImageUrlInput('');
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = (values: VehicleFormValues) => {
    const displayName = values.name?.trim() || `${values.make.trim()} ${values.model.trim()}`;
    const payload = {
      name: displayName,
      make: values.make.trim(),
      model: values.model.trim(),
      year: Number(values.year),
      registrationNumber: values.registrationNumber.trim().toUpperCase(),
      vehicleType: values.vehicleType as VehicleType,
      vehicleCategory: values.vehicleCategory as VehicleCategory,
      transmission: values.transmission as TransmissionType,
      fuelType: values.fuelType,
      mileageKm: Number(values.mileageKm),
      purchaseDate: values.purchaseDate,
      insuranceNumber: values.insuranceNumber.trim().toUpperCase(),
      insuranceExpiry: values.insuranceExpiry,
      fitnessCertificateExpiry: values.fitnessCertificateExpiry,
      lastServiceDate: values.lastServiceDate,
      nextServiceDue: values.nextServiceDue,
      lastServiceKm: editingVehicle ? editingVehicle.lastServiceKm : Number(values.mileageKm),
      status: values.status as VehicleStatus,
      dualControls: values.vehicleCategory === 'Two-Wheeler' ? false : values.dualControls,
      imageUrl: imageUrlInput.trim() || imageUrl,
    };

    if (editingVehicle) {
      updateVehicle(editingVehicle.id, payload);
    } else {
      addVehicle(payload);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingVehicle ? `Edit ${editingVehicle.name}` : 'Add Fleet Vehicle'}
      subtitle={
        editingVehicle
          ? `${editingVehicle.vehicleCode ?? ''} · Update vehicle specifications, compliance dates, and availability status.`
          : 'Register a new car or two-wheeler trainer with insurance, fitness, and service tracking.'
      }
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Image Picker & Preview */}
        <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-24 w-36 shrink-0 overflow-hidden rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] flex items-center justify-center">
              {imageUrlInput.trim() || imageUrl ? (
                <img
                  src={imageUrlInput.trim() || imageUrl}
                  alt="Vehicle preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Car className="h-8 w-8 text-[#77717B]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#29242F]">Vehicle Image</span>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#EDE6F5] cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Upload Photo
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {VEHICLE_IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setImageUrl(preset.url);
                      setImageUrlInput('');
                    }}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      !imageUrlInput && imageUrl === preset.url
                        ? 'border-[#49365F] bg-[#EDE6F5] text-[#49365F]'
                        : 'border-[#EAE5DC] bg-white text-[#6E6774] hover:border-[#CFC7B8]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste custom image URL (https://...)"
                className="h-8 w-full rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 text-xs text-[#29242F] placeholder:text-[#A39CA8] focus:border-[#49365F] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Identity & Classification */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#77717B]">
            Vehicle Identity & Classification
          </h3>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <InputField
              label="Registration Number"
              placeholder="e.g. KA 01 FG 2045"
              error={errors.registrationNumber?.message}
              {...register('registrationNumber')}
            />
            <InputField
              label="Brand / Make"
              placeholder="e.g. Suzuki"
              error={errors.make?.message}
              {...register('make')}
            />
            <InputField
              label="Vehicle Model"
              placeholder="e.g. Swift Dzire"
              error={errors.model?.message}
              {...register('model')}
            />
            <InputField
              label="Display Name (Optional)"
              placeholder="Auto-filled from brand + model"
              {...register('name')}
            />
            <InputField
              label="Manufacturing Year"
              type="number"
              error={errors.year?.message}
              {...register('year')}
            />
            <InputField
              label="Current Odometer (km)"
              type="number"
              error={errors.mileageKm?.message}
              {...register('mileageKm')}
            />
            <SelectField
              label="Vehicle Category"
              error={errors.vehicleCategory?.message}
              options={[
                { label: 'Training Dual-Control', value: 'Training Dual-Control' },
                { label: 'Car', value: 'Car' },
                { label: 'Two-Wheeler', value: 'Two-Wheeler' },
              ]}
              {...register('vehicleCategory', {
                onChange: (e) => {
                  if (e.target.value === 'Two-Wheeler') {
                    setValue('dualControls', false);
                  }
                },
              })}
            />
            <SelectField
              label="Vehicle Type"
              error={errors.vehicleType?.message}
              options={[
                { label: 'Sedan', value: 'Sedan' },
                { label: 'Hatchback', value: 'Hatchback' },
                { label: 'SUV', value: 'SUV' },
                { label: 'EV Crossover', value: 'EV Crossover' },
                { label: 'Scooter', value: 'Scooter' },
                { label: 'Motorcycle', value: 'Motorcycle' },
              ]}
              {...register('vehicleType')}
            />
            <SelectField
              label="Transmission Type"
              error={errors.transmission?.message}
              options={[
                { label: 'Automatic', value: 'Automatic' },
                { label: 'Manual', value: 'Manual' },
                { label: 'Dual-Control EV', value: 'Dual-Control EV' },
              ]}
              {...register('transmission')}
            />
            <SelectField
              label="Fuel Type"
              error={errors.fuelType?.message}
              options={[
                { label: 'Petrol', value: 'Petrol' },
                { label: 'Hybrid', value: 'Hybrid' },
                { label: 'Electric', value: 'Electric' },
                { label: 'Diesel', value: 'Diesel' },
              ]}
              {...register('fuelType')}
            />
            <SelectField
              label="Current Status"
              error={errors.status?.message}
              options={[
                { label: 'Available', value: 'Available' },
                { label: 'Booked', value: 'Booked' },
                { label: 'Maintenance', value: 'Maintenance' },
                { label: 'Breakdown', value: 'Breakdown' },
                { label: 'Inactive', value: 'Inactive' },
              ]}
              {...register('status')}
            />
            <div className="flex items-end pb-2">
              <label
                className={`inline-flex items-center gap-2 text-xs font-semibold ${
                  watchedCategory === 'Two-Wheeler' ? 'text-[#A39CA8]' : 'text-[#29242F] cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={watchedCategory === 'Two-Wheeler'}
                  className="h-4 w-4 rounded border-[#CFC7B8] accent-[#49365F]"
                  {...register('dualControls')}
                />
                Dual-control trainer fitted
              </label>
            </div>
          </div>
        </div>

        {/* Compliance & Service Dates */}
        <div className="space-y-3 border-t border-[#EAE5DC] pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#77717B]">
            Purchase, Compliance & Service Dates
          </h3>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <InputField
              label="Purchase Date"
              type="date"
              error={errors.purchaseDate?.message}
              {...register('purchaseDate')}
            />
            <InputField
              label="Insurance Policy Number"
              placeholder="e.g. INS-SWF-10922"
              error={errors.insuranceNumber?.message}
              {...register('insuranceNumber')}
            />
            <InputField
              label="Insurance Expiry"
              type="date"
              error={errors.insuranceExpiry?.message}
              {...register('insuranceExpiry')}
            />
            <InputField
              label="Fitness Certificate Expiry"
              type="date"
              error={errors.fitnessCertificateExpiry?.message}
              {...register('fitnessCertificateExpiry')}
            />
            <InputField
              label="Last Service Date"
              type="date"
              error={errors.lastServiceDate?.message}
              {...register('lastServiceDate')}
            />
            <InputField
              label="Next Service Date"
              type="date"
              error={errors.nextServiceDue?.message}
              {...register('nextServiceDue')}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#EAE5DC] pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {editingVehicle ? 'Save Changes' : 'Add Vehicle'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
