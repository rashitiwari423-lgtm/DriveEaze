import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  canDeleteVehicle,
  computeLicenceExpiryState,
  formatShortDate,
  getVehicleDocumentAlerts,
} from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import type { TransmissionType, Vehicle, VehicleStatus, VehicleType } from '../../types';
import {
  Button,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { VehicleFormModal } from './VehicleFormModal';
import { VEHICLE_STATUS_TONE } from './vehicleShared';

const VehicleThumb: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => {
  const [errored, setErrored] = useState(false);
  if (!vehicle.imageUrl || errored) {
    return (
      <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] text-[#49365F]">
        {vehicle.vehicleCategory === 'Two-Wheeler' ? (
          <Bike className="h-4 w-4" />
        ) : (
          <Car className="h-4 w-4" />
        )}
      </div>
    );
  }
  return (
    <img
      src={vehicle.imageUrl}
      alt={vehicle.name}
      onError={() => setErrored(true)}
      className="h-9 w-12 shrink-0 rounded-lg border border-[#EAE5DC] bg-[#FAF7ED] object-cover"
    />
  );
};

export const VehiclesPage: React.FC = () => {
  const { vehicles, bookings, expenses, updateVehicleStatus, deleteVehicle } = useApp();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | VehicleType>('all');
  const [transmissionFilter, setTransmissionFilter] = useState<'all' | TransmissionType>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'code' | 'model' | 'insurance' | 'service'>('code');

  const [formOpen, setFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Vehicle | null>(null);

  const fleetStats = useMemo(() => {
    const available = vehicles.filter((v) => v.status === 'Available').length;
    const booked = vehicles.filter((v) => v.status === 'Booked').length;
    const offline = vehicles.filter(
      (v) => v.status === 'Maintenance' || v.status === 'Breakdown',
    ).length;
    const docAlerts = vehicles.reduce(
      (acc, v) => acc + (getVehicleDocumentAlerts(v, TODAY_ISO).total > 0 ? 1 : 0),
      0,
    );
    const totalExpiredDocs = vehicles.reduce(
      (acc, v) => acc + getVehicleDocumentAlerts(v, TODAY_ISO).expired,
      0,
    );
    return { total: vehicles.length, available, booked, offline, docAlerts, totalExpiredDocs };
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (typeFilter !== 'all' && (v.vehicleType ?? 'Sedan') !== typeFilter) return false;
      if (transmissionFilter !== 'all' && v.transmission !== transmissionFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.registrationNumber.toLowerCase().includes(q) ||
        (v.vehicleCode ?? '').toLowerCase().includes(q) ||
        v.make.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'model') return a.model.localeCompare(b.model);
      if (sortBy === 'insurance') return a.insuranceExpiry.localeCompare(b.insuranceExpiry);
      if (sortBy === 'service') return a.nextServiceDue.localeCompare(b.nextServiceDue);
      return (a.vehicleCode ?? a.id).localeCompare(b.vehicleCode ?? b.id);
    });
  }, [vehicles, statusFilter, typeFilter, transmissionFilter, search, sortBy]);

  const deleteCheck = pendingDelete
    ? canDeleteVehicle(pendingDelete, bookings, expenses)
    : { allowed: true, recordCount: 0 };

  const columns: DataTableColumn<Vehicle>[] = [
    {
      id: 'code',
      header: 'ID',
      accessorKey: 'vehicleCode',
      cell: (v) => (
        <span className="font-mono text-[11px] font-semibold text-[#49365F] whitespace-nowrap">
          {v.vehicleCode ?? v.id.toUpperCase()}
        </span>
      ),
    },
    {
      id: 'image',
      header: 'Image',
      sortable: false,
      cell: (v) => <VehicleThumb vehicle={v} />,
    },
    {
      id: 'reg',
      header: 'Reg. No.',
      accessorKey: 'registrationNumber',
      cell: (v) => (
        <span className="inline-flex rounded-md border border-[#EAE5DC] bg-[#FAF7ED] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#29242F] whitespace-nowrap">
          {v.registrationNumber}
        </span>
      ),
    },
    {
      id: 'model',
      header: 'Model',
      accessorKey: 'name',
      cell: (v) => (
        <div className="min-w-[118px]">
          <div className="text-[12.5px] font-semibold text-[#29242F] whitespace-nowrap">{v.name}</div>
          <div className="text-[10.5px] text-[#77717B] whitespace-nowrap">
            {v.year} · {v.mileageKm.toLocaleString()} km
          </div>
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      accessorKey: 'vehicleType',
      cell: (v) => (
        <div>
          <div className="text-[12px] font-medium text-[#29242F] whitespace-nowrap">
            {v.vehicleType ?? 'Sedan'}
          </div>
          <div className="text-[10.5px] text-[#77717B] whitespace-nowrap">
            {v.vehicleCategory === 'Training Dual-Control'
              ? 'Dual-Control'
              : v.vehicleCategory ?? 'Car'}
          </div>
        </div>
      ),
    },
    {
      id: 'transmission',
      header: 'Transmission',
      accessorKey: 'transmission',
      cell: (v) => (
        <div>
          <div className="text-[12px] font-medium text-[#29242F] whitespace-nowrap">
            {v.transmission === 'Dual-Control EV' ? 'EV Auto' : v.transmission}
          </div>
          <div className="text-[10.5px] text-[#77717B] whitespace-nowrap">{v.fuelType}</div>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: (v) => <StatusLabel label={v.status} tone={VEHICLE_STATUS_TONE[v.status]} />,
    },
    {
      id: 'insurance',
      header: 'Insurance',
      accessorKey: 'insuranceExpiry',
      cell: (v) => {
        const state = computeLicenceExpiryState(v.insuranceExpiry, TODAY_ISO);
        const docAlerts = getVehicleDocumentAlerts(v, TODAY_ISO);
        return (
          <div className="whitespace-nowrap">
            <div className="text-[11.5px] tabular-nums text-[#29242F]">
              {formatShortDate(v.insuranceExpiry)}
            </div>
            {state.status === 'expired' ? (
              <span className="text-[10.5px] font-semibold text-[#9C3B36]">Expired</span>
            ) : state.status !== 'valid' ? (
              <span className="text-[10.5px] font-semibold text-[#8F5B0F]">
                {state.daysRemaining}d left
              </span>
            ) : docAlerts.total > 0 ? (
              <span className="text-[10.5px] font-semibold text-[#8F5B0F]">
                {docAlerts.expired > 0
                  ? `${docAlerts.expired} doc expired`
                  : `${docAlerts.expiringSoon} doc expiring`}
              </span>
            ) : (
              <span className="text-[10.5px] text-[#22664E]">Compliant</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'service',
      header: 'Next Service',
      accessorKey: 'nextServiceDue',
      cell: (v) => {
        const state = computeLicenceExpiryState(v.nextServiceDue, TODAY_ISO);
        return (
          <div className="whitespace-nowrap">
            <div className="text-[11.5px] tabular-nums text-[#29242F]">
              {formatShortDate(v.nextServiceDue)}
            </div>
            {state.status === 'expired' ? (
              <span className="text-[10.5px] font-semibold text-[#9C3B36]">Overdue</span>
            ) : state.status === 'critical' ? (
              <span className="text-[10.5px] font-semibold text-[#8F5B0F]">
                Due in {state.daysRemaining}d
              </span>
            ) : (
              <span className="text-[10.5px] text-[#77717B]">Scheduled</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      sortable: false,
      cell: (v) => (
        <div
          className="flex items-center gap-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title="View vehicle details"
            aria-label={`View ${v.name}`}
            onClick={() => navigate(`/vehicles/${v.id}`)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE5DC] bg-white text-[#49365F] hover:bg-[#EDE6F5] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Edit vehicle"
            aria-label={`Edit ${v.name}`}
            onClick={() => {
              setEditingVehicle(v);
              setFormOpen(true);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete or deactivate vehicle"
            aria-label={`Remove ${v.name}`}
            onClick={() => setPendingDelete(v)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE5DC] bg-white text-[#9C3B36] hover:bg-[#FAE2E0]/60 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fleet & Vehicles"
        subtitle="Manage training cars and two-wheelers, compliance expiries, maintenance windows, and live booking eligibility."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/vehicles/replace')}>
              <RefreshCw className="h-4 w-4" /> Vehicle Swap
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingVehicle(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Vehicle
            </Button>
          </>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Fleet"
          value={fleetStats.total}
          format={(n) => String(Math.round(n))}
          delta="Cars & two-wheelers"
          deltaTone="neutral"
          icon={<Car className="h-4 w-4" />}
        />
        <StatCard
          label="Available"
          value={fleetStats.available}
          format={(n) => String(Math.round(n))}
          delta="Ready for dispatch"
          deltaTone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Booked"
          value={fleetStats.booked}
          format={(n) => String(Math.round(n))}
          delta="On active lessons"
          deltaTone="neutral"
          icon={<RefreshCw className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Maint. / Breakdown"
          value={fleetStats.offline}
          format={(n) => String(Math.round(n))}
          delta={fleetStats.offline > 0 ? 'Blocked from bookings' : 'All healthy'}
          deltaTone={fleetStats.offline > 0 ? 'warning' : 'success'}
          icon={<Wrench className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Docs Attention"
          value={fleetStats.docAlerts}
          format={(n) => String(Math.round(n))}
          delta={
            fleetStats.totalExpiredDocs > 0
              ? `${fleetStats.totalExpiredDocs} expired`
              : 'Expiring ≤ 30 days'
          }
          deltaTone={fleetStats.totalExpiredDocs > 0 ? 'danger' : fleetStats.docAlerts > 0 ? 'warning' : 'success'}
          icon={<ShieldAlert className="h-4 w-4" />}
          accentBg="bg-[#FAE2E0]"
          accentColor="text-[#9C3B36]"
        />
      </div>

      {/* Compliance Warning Strip */}
      {fleetStats.docAlerts > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7A943]/40 bg-[#FCECD2]/55 px-4 py-3 text-xs text-[#6B4408]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B87714]" />
            <span>
              <strong>{fleetStats.docAlerts} vehicle(s)</strong> have expired or soon-expiring compliance documents
              {fleetStats.totalExpiredDocs > 0
                ? ` (${fleetStats.totalExpiredDocs} expired).`
                : '.'}{' '}
              Open a vehicle profile to renew Insurance, PUC, Permit, or Fitness records.
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const flagged = vehicles.find((v) => getVehicleDocumentAlerts(v, TODAY_ISO).total > 0);
              if (flagged) navigate(`/vehicles/${flagged.id}?tab=documents`);
            }}
          >
            Review Documents
          </Button>
        </div>
      )}

      {/* Filters & Toolbar */}
      <div className="flex flex-col gap-3">
        <Tabs
          active={statusFilter}
          onChange={(id) => setStatusFilter(id as typeof statusFilter)}
          tabs={[
            { id: 'all', label: 'All Fleet', count: vehicles.length },
            { id: 'Available', label: 'Available', count: vehicles.filter((v) => v.status === 'Available').length },
            { id: 'Booked', label: 'Booked', count: vehicles.filter((v) => v.status === 'Booked').length },
            { id: 'Maintenance', label: 'Maintenance', count: vehicles.filter((v) => v.status === 'Maintenance').length },
            { id: 'Breakdown', label: 'Breakdown', count: vehicles.filter((v) => v.status === 'Breakdown').length },
            { id: 'Inactive', label: 'Inactive', count: vehicles.filter((v) => v.status === 'Inactive').length },
          ]}
        />

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8593]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, plate, brand, or model..."
              aria-label="Search vehicles"
              className="h-9 w-full rounded-xl border border-[#EAE5DC] bg-white pl-9 pr-3 text-xs text-[#29242F] placeholder:text-[#A39CA8] focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by vehicle type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
              className="h-9 rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="Sedan">Sedan</option>
              <option value="Hatchback">Hatchback</option>
              <option value="SUV">SUV</option>
              <option value="EV Crossover">EV Crossover</option>
              <option value="Scooter">Scooter</option>
              <option value="Motorcycle">Motorcycle</option>
            </select>
            <select
              aria-label="Filter by transmission"
              value={transmissionFilter}
              onChange={(e) => setTransmissionFilter(e.target.value as typeof transmissionFilter)}
              className="h-9 rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Transmissions</option>
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
              <option value="Dual-Control EV">Dual-Control EV</option>
            </select>
            <select
              aria-label="Sort vehicles"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-9 rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="code">Sort: Vehicle ID</option>
              <option value="model">Sort: Model (A–Z)</option>
              <option value="insurance">Sort: Insurance Expiry</option>
              <option value="service">Sort: Next Service</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        data={filtered}
        columns={columns}
        pageSize={6}
        emptyTitle="No vehicles match your filters"
        emptyDescription="Clear the search or switch status tabs to see all fleet vehicles."
        onRowClick={(v) => navigate(`/vehicles/${v.id}`)}
      />

      {/* Add / Edit Modal */}
      <VehicleFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingVehicle(null);
        }}
        editingVehicle={editingVehicle}
      />

      {/* Safe Delete / Deactivate Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title={
          deleteCheck.allowed
            ? `Delete ${pendingDelete?.name}?`
            : `Cannot delete ${pendingDelete?.name}`
        }
        description={
          deleteCheck.allowed
            ? 'This vehicle has no linked bookings, expenses, maintenance, or breakdown history and can be permanently removed.'
            : `${deleteCheck.reason} Would you like to deactivate this vehicle instead?`
        }
        confirmLabel={deleteCheck.allowed ? 'Delete Vehicle' : 'Deactivate Vehicle'}
        tone={deleteCheck.allowed ? 'danger' : 'primary'}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (deleteCheck.allowed) {
            deleteVehicle(pendingDelete.id);
          } else {
            updateVehicleStatus(pendingDelete.id, 'Inactive');
          }
        }}
      />
    </div>
  );
};
