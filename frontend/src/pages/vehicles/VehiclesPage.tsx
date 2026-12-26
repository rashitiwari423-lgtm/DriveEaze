import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Car, Plus, ShieldCheck, Wrench } from 'lucide-react';
import {
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  PageHeader,
  SearchBar,
  Select,
  StatusBadge,
  Tabs,
  useToast,
} from '@/components';
import { useAppData } from '@/context/AppDataContext';
import type { Vehicle, VehicleStatus } from '@/types/domain';
import { formatCurrency, formatDate } from '@/utils/formatters';

const vehicleSchema = z.object({
  code: z.string().min(2, 'Vehicle code required'),
  name: z.string().min(2, 'Vehicle model required'),
  registrationNumber: z.string().min(4, 'Registration required'),
  category: z.enum(['Car (Manual)', 'Car (Automatic)', 'Scooter', 'Simulator']),
  odometerKm: z.coerce.number().min(0),
  insuranceExpiry: z.string().min(4),
  pucExpiry: z.string().min(4),
  fitnessExpiry: z.string().min(4),
  nextServiceDue: z.string().min(4),
});

type VehicleFormValues = z.infer<typeof vehicleSchema>;

export function VehiclesPage() {
  const navigate = useNavigate();
  const { vehicles, addVehicle, updateVehicleStatus } = useAppData();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [detailTab, setDetailTab] = useState('documents');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      category: 'Car (Manual)',
      odometerKm: 1000,
      insuranceExpiry: '2027-12-01',
      pucExpiry: '2027-06-01',
      fitnessExpiry: '2028-12-01',
      nextServiceDue: '2027-03-01',
    },
  });

  const onCreate = (values: VehicleFormValues) => {
    addVehicle({
      ...values,
      dualControl: values.category !== 'Scooter',
      status: 'Available',
    });
    pushToast({ tone: 'success', title: 'Vehicle added', description: `${values.name} registered to fleet.` });
    reset();
    setAddOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vehicles.filter((v) => {
      const matchesQ =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.registrationNumber.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [vehicles, query, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fleet & Vehicles"
        subtitle="Track dual-control cars, scooters, maintenance history, compliance documents, and breakdowns."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setAddOpen(true)}>
            Add Vehicle
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search model, code, or registration..."
          className="w-full sm:w-80"
        />
        <Select
          label="Status filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          containerClassName="w-48"
          options={[
            { label: 'All Vehicles', value: 'ALL' },
            { label: 'Available', value: 'Available' },
            { label: 'Booked', value: 'Booked' },
            { label: 'Maintenance', value: 'Maintenance' },
            { label: 'Breakdown', value: 'Breakdown' },
            { label: 'Inactive', value: 'Inactive' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((v) => (
          <Card key={v.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-brand-purple tabular-nums">{v.code}</span>
                  <h2 className="mt-0.5 font-display text-lg font-bold text-ink-primary">{v.name}</h2>
                  <p className="text-xs text-ink-secondary tabular-nums">{v.registrationNumber}</p>
                </div>
                <StatusBadge label={v.status} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Category</span>
                  <p className="mt-0.5 font-semibold text-ink-primary">{v.category}</p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Odometer</span>
                  <p className="mt-0.5 font-semibold tabular-nums">{v.odometerKm.toLocaleString('en-IN')} km</p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Insurance Exp.</span>
                  <p className="mt-0.5 font-semibold tabular-nums">{formatDate(v.insuranceExpiry)}</p>
                </div>
                <div className="rounded-control border border-line bg-brand-cream-soft p-2.5">
                  <span className="text-ink-secondary">Monthly Cost</span>
                  <p className="mt-0.5 font-semibold tabular-nums">{formatCurrency(v.monthlyExpense)}</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
              <div className="flex items-center gap-2">
                {v.status === 'Breakdown' && (
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => navigate('/vehicle-replacement')}
                  >
                    Replace
                  </Button>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelected(v);
                  setDetailTab('documents');
                }}
              >
                Details & History
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Vehicle Details Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name} (${selected.code})` : ''}
        subtitle={selected ? `${selected.registrationNumber} • ${selected.category}` : undefined}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-brand-cream-soft p-3">
              <div className="flex items-center gap-2">
                <Car className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                <span className="text-xs font-semibold">Operational Status</span>
              </div>
              <div className="flex items-center gap-2">
                <Select
                  label="Update status"
                  value={selected.status}
                  onChange={(e) => {
                    const next = e.target.value as VehicleStatus;
                    updateVehicleStatus(selected.id, next);
                    setSelected({ ...selected, status: next });
                    pushToast({ tone: 'info', title: 'Status updated', description: `${selected.code} marked ${next}.` });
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
            </div>

            <Tabs
              activeTab={detailTab}
              onChange={setDetailTab}
              tabs={[
                { id: 'documents', label: 'Documents' },
                { id: 'maintenance', label: 'Maintenance' },
                { id: 'breakdowns', label: 'Breakdown History' },
              ]}
            />

            {detailTab === 'documents' && (
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-control border border-line p-3 flex items-center justify-between">
                  <div>
                    <dt className="text-ink-secondary">Insurance Policy</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(selected.insuranceExpiry)}</dd>
                  </div>
                  <ShieldCheck className="h-4 w-4 text-status-success" aria-hidden="true" />
                </div>
                <div className="rounded-control border border-line p-3 flex items-center justify-between">
                  <div>
                    <dt className="text-ink-secondary">PUC Certificate</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(selected.pucExpiry)}</dd>
                  </div>
                  <ShieldCheck className="h-4 w-4 text-status-success" aria-hidden="true" />
                </div>
                <div className="rounded-control border border-line p-3 flex items-center justify-between">
                  <div>
                    <dt className="text-ink-secondary">RTO Fitness</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(selected.fitnessExpiry)}</dd>
                  </div>
                  <ShieldCheck className="h-4 w-4 text-status-success" aria-hidden="true" />
                </div>
                <div className="rounded-control border border-line p-3 flex items-center justify-between">
                  <div>
                    <dt className="text-ink-secondary">Next Service Due</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{formatDate(selected.nextServiceDue)}</dd>
                  </div>
                  <Wrench className="h-4 w-4 text-brand-purple" aria-hidden="true" />
                </div>
              </dl>
            )}

            {detailTab === 'maintenance' && (
              <div className="space-y-2.5 text-xs">
                {selected.maintenanceHistory.length === 0 ? (
                  <p className="text-ink-secondary py-4 text-center">No maintenance logs recorded yet.</p>
                ) : (
                  selected.maintenanceHistory.map((m) => (
                    <div key={m.id} className="rounded-control border border-line p-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-ink-primary">{m.type} — {m.vendor}</p>
                        <p className="mt-0.5 text-ink-secondary">{m.notes}</p>
                        <p className="mt-1 text-ink-muted tabular-nums">
                          {formatDate(m.date)} • {m.odometerKm.toLocaleString('en-IN')} km
                        </p>
                      </div>
                      <span className="font-bold text-ink-primary tabular-nums">{formatCurrency(m.cost)}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'breakdowns' && (
              <div className="space-y-2.5 text-xs">
                {selected.breakdownHistory.length === 0 ? (
                  <p className="text-ink-secondary py-4 text-center">Zero breakdowns recorded.</p>
                ) : (
                  selected.breakdownHistory.map((bd) => (
                    <div key={bd.id} className="rounded-control border border-status-danger/30 bg-status-danger-bg/40 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink-primary tabular-nums">
                          {formatDate(bd.date)} at {bd.time}
                        </span>
                        <StatusBadge label={bd.resolved ? 'Resolved' : 'Open Breakdown'} />
                      </div>
                      <p className="mt-1 text-ink-secondary">{bd.issue}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Register Fleet Vehicle"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="vehicle-form">
              Save Vehicle
            </Button>
          </>
        }
      >
        <form id="vehicle-form" onSubmit={handleSubmit(onCreate)} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <Input label="Fleet code" placeholder="CAR-06" required error={errors.code?.message} {...register('code')} />
          <Input label="Make & model" placeholder="Maruti Swift VXi #6" required error={errors.name?.message} {...register('name')} />
          <Input label="Registration number" placeholder="MH-12-TR-8812" required error={errors.registrationNumber?.message} {...register('registrationNumber')} />
          <Select
            label="Category"
            options={[
              { label: 'Car (Manual)', value: 'Car (Manual)' },
              { label: 'Car (Automatic)', value: 'Car (Automatic)' },
              { label: 'Scooter', value: 'Scooter' },
              { label: 'Simulator', value: 'Simulator' },
            ]}
            {...register('category')}
          />
          <Input label="Odometer (km)" type="number" required error={errors.odometerKm?.message} {...register('odometerKm')} />
          <DatePicker label="Insurance expiry" required {...register('insuranceExpiry')} />
          <DatePicker label="PUC expiry" required {...register('pucExpiry')} />
          <DatePicker label="Next service due" required {...register('nextServiceDue')} />
        </form>
      </Modal>
    </div>
  );
}
