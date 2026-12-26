import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  canDeleteVehicle,
  computeLicenceExpiryState,
  computeVehicleExpensesSummary,
  formatCurrency,
  formatShortDate,
  formatTime12h,
  getAffectedUpcomingBookings,
  getVehicleDocumentAlerts,
  getWeekDates,
  hasPendingMaintenance,
  shiftIsoDate,
} from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import type {
  Booking,
  BreakdownRecord,
  ExpenseCategory,
  MaintenanceStatus,
  PaymentMethod,
  VehicleDocument,
} from '../../types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';
import { NewBookingModal } from '../../components/common/NewBookingModal';
import { VehicleFormModal } from './VehicleFormModal';
import { VehicleReplacementModal } from './VehicleReplacementModal';
import {
  MAINTENANCE_STATUS_TONE,
  VEHICLE_STATUS_GUIDE,
  VEHICLE_STATUS_TONE,
  VEHICLE_TRANSITIONS,
} from './vehicleShared';

const DETAIL_TABS = [
  'overview',
  'specifications',
  'documents',
  'availability',
  'maintenance',
  'breakdowns',
  'expenses',
  'bookings',
] as const;

type DetailTab = (typeof DETAIL_TABS)[number];

export const VehicleDetailPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    vehicles,
    bookings,
    learners,
    instructors,
    expenses,
    updateVehicleStatus,
    deleteVehicle,
    addVehicleDocument,
    removeVehicleDocument,
    addMaintenanceRecord,
    updateMaintenanceStatus,
    addVehicleBlockedSlot,
    removeVehicleBlockedSlot,
    resolveBreakdown,
    reportBreakdownAndReplace,
    addExpense,
  } = useApp();

  const vehicle = vehicles.find((v) => v.id === id);

  const initialTabParam = searchParams.get('tab') as DetailTab | null;
  const activeTab: DetailTab =
    initialTabParam && DETAIL_TABS.includes(initialTabParam) ? initialTabParam : 'overview';

  const setActiveTab = (tab: DetailTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [maintModalOpen, setMaintModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [breakdownModalOpen, setBreakdownModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const [replacingBooking, setReplacingBooking] = useState<Booking | null>(null);
  const [resolvingBreakdown, setResolvingBreakdown] = useState<BreakdownRecord | null>(null);
  const [resolveForm, setResolveForm] = useState<{
    maintenanceAction: string;
    repairCost: string;
    returnToAvailable: boolean;
  }>({
    maintenanceAction: '',
    repairCost: '',
    returnToAvailable: false,
  });

  // Calendar week navigation
  const [weekAnchor, setWeekAnchor] = useState<string>(TODAY_ISO);
  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);

  // Forms
  const [docForm, setDocForm] = useState<{
    name: string;
    type: VehicleDocument['type'];
    documentNumber: string;
    expiryDate: string;
    notes: string;
  }>({
    name: '',
    type: 'Pollution (PUC)',
    documentNumber: '',
    expiryDate: '2027-06-30',
    notes: '',
  });

  const [maintForm, setMaintForm] = useState<{
    date: string;
    type: 'Routine Service' | 'Brakes' | 'Tyres' | 'Clutch' | 'Electrical' | 'Breakdown Repair';
    status: MaintenanceStatus;
    cost: string;
    odometerKm: string;
    vendor: string;
    nextServiceDate: string;
    notes: string;
  }>({
    date: TODAY_ISO,
    type: 'Routine Service',
    status: 'Scheduled',
    cost: '220',
    odometerKm: String(vehicle?.mileageKm ?? 0),
    vendor: 'City Auto Care',
    nextServiceDate: '2027-03-30',
    notes: '',
  });

  const [blockForm, setBlockForm] = useState({
    date: TODAY_ISO,
    endDate: '',
    allDay: false,
    startTime: '10:00',
    endTime: '12:00',
    reason: 'Routine inspection bay hold',
  });

  const [breakdownForm, setBreakdownForm] = useState({
    issue: '',
    location: 'Main Branch Area',
    maintenanceAction: '',
    repairCost: '',
  });

  const [expenseForm, setExpenseForm] = useState<{
    date: string;
    category: ExpenseCategory;
    description: string;
    amount: string;
    paymentMethod: PaymentMethod;
    vendor: string;
  }>({
    date: TODAY_ISO,
    category: 'Fuel',
    description: '',
    amount: '65',
    paymentMethod: 'Card',
    vendor: 'Shell Station',
  });

  if (!vehicle) {
    return (
      <div className="space-y-4">
        <Button variant="secondary" size="sm" onClick={() => navigate('/vehicles')}>
          <ArrowLeft className="h-4 w-4" /> Back to Fleet
        </Button>
        <EmptyState
          icon={<Car className="h-5 w-5" />}
          title="Vehicle not found"
          description="The requested vehicle record may have been removed or the URL is invalid."
          action={
            <Button variant="primary" onClick={() => navigate('/vehicles')}>
              Return to Vehicle List
            </Button>
          }
        />
      </div>
    );
  }

  const docAlerts = getVehicleDocumentAlerts(vehicle, TODAY_ISO);
  const serviceState = computeLicenceExpiryState(vehicle.nextServiceDue, TODAY_ISO);
  const expenseSummary = computeVehicleExpensesSummary(vehicle, expenses);
  const deleteCheck = canDeleteVehicle(vehicle, bookings, expenses);
  const vehicleBookings = bookings
    .filter((b) => b.vehicleId === vehicle.id || b.originalVehicleId === vehicle.id)
    .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  const activeBookings = vehicleBookings.filter(
    (b) => b.status !== 'Cancelled' && b.status !== 'Completed' && b.status !== 'No Show',
  );
  const assignedInstructors = instructors.filter((i) => i.assignedVehicleId === vehicle.id);
  const totalMaintSpend = vehicle.maintenanceHistory.reduce((s, m) => s + m.cost, 0);
  const openBreakdowns = vehicle.breakdownHistory.filter((b) => !b.resolved).length;
  const affectedUpcomingBookings = getAffectedUpcomingBookings(bookings, vehicle.id, TODAY_ISO);
  const pendingMaintState = hasPendingMaintenance(vehicle);
  const availableTransitions = VEHICLE_TRANSITIONS[vehicle.status];

  return (
    <div className="space-y-5">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate('/vehicles')}>
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Fleet
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate('/vehicles/replace')}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Swap Vehicle
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={
              vehicle.status === 'Maintenance' ||
              vehicle.status === 'Breakdown' ||
              vehicle.status === 'Inactive'
            }
            onClick={() => setBookingOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" /> New Booking
          </Button>
        </div>
      </div>

      {/* Hero Summary Card */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center min-w-0">
            <div className="h-28 w-40 shrink-0 overflow-hidden rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] flex items-center justify-center">
              {vehicle.imageUrl ? (
                <img
                  src={vehicle.imageUrl}
                  alt={vehicle.name}
                  className="h-full w-full object-cover"
                />
              ) : vehicle.vehicleCategory === 'Two-Wheeler' ? (
                <Bike className="h-10 w-10 text-[#49365F]" />
              ) : (
                <Car className="h-10 w-10 text-[#49365F]" />
              )}
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#EDE6F5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#49365F]">
                  {vehicle.vehicleCode ?? vehicle.id.toUpperCase()}
                </span>
                <span className="rounded-md border border-[#EAE5DC] bg-[#FAF7ED] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#29242F]">
                  {vehicle.registrationNumber}
                </span>
                <StatusLabel label={vehicle.status} tone={VEHICLE_STATUS_TONE[vehicle.status]} />
                {vehicle.dualControls && (
                  <StatusLabel label="Dual Controls" tone="purple" />
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#29242F] truncate">
                {vehicle.name}
              </h1>
              <p className="text-xs text-[#77717B]">
                {vehicle.make} {vehicle.model} ({vehicle.year}) · {vehicle.vehicleType ?? 'Sedan'} ·{' '}
                {vehicle.transmission} · {vehicle.fuelType} · {vehicle.mileageKm.toLocaleString()} km
              </p>
              <p className="text-[11.5px] text-[#5B5560]">{VEHICLE_STATUS_GUIDE[vehicle.status]}</p>
            </div>
          </div>

          {/* Clear Status Transitions & Quick Actions */}
          <div className="flex flex-col gap-2.5 lg:items-end shrink-0">
            <div className="text-[11px] font-semibold text-[#77717B]">Transition Status</div>
            <div className="flex flex-wrap gap-1.5">
              {availableTransitions.map((next) => (
                <Button
                  key={next}
                  size="sm"
                  variant={next === 'Breakdown' ? 'danger' : next === 'Available' ? 'soft' : 'secondary'}
                  onClick={() => updateVehicleStatus(vehicle.id, next)}
                >
                  Mark {next}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMaintForm((f) => ({ ...f, odometerKm: String(vehicle.mileageKm) }));
                  setMaintModalOpen(true);
                }}
              >
                <Wrench className="h-3.5 w-3.5" /> Schedule Maintenance
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-[#9C3B36] hover:bg-[#FAE2E0]/50"
                onClick={() => setBreakdownModalOpen(true)}
              >
                <AlertTriangle className="h-3.5 w-3.5" /> Report Breakdown
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-[#77717B]"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Alerts Strip */}
      {(vehicle.status === 'Breakdown' || vehicle.status === 'Maintenance') &&
        affectedUpcomingBookings.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-[#D66B65]/40 bg-[#FAE2E0]/55 px-4 py-3.5 text-xs text-[#8C2F2A]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9C3B36]" />
                <div>
                  <strong className="font-semibold">
                    {affectedUpcomingBookings.length} upcoming booking
                    {affectedUpcomingBookings.length === 1 ? '' : 's'} affected by {vehicle.status}
                  </strong>
                  <p className="mt-0.5 text-[11.5px]">
                    Replace the assigned vehicle on each lesson below so learners stay scheduled without delays.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate(`/vehicles/replace?vehicleId=${vehicle.id}`)}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Open Swap Workflow
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {affectedUpcomingBookings.slice(0, 4).map((b) => {
                const l = learners.find((x) => x.id === b.learnerId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EBBFBB] bg-white px-3 py-2 text-[#29242F]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {b.bookingCode ?? b.id} · {l?.name ?? 'Learner'}
                      </div>
                      <div className="text-[11px] tabular-nums text-[#77717B]">
                        {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setReplacingBooking(b)}
                    >
                      Replace Vehicle
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {(docAlerts.total > 0 || serviceState.status === 'expired' || serviceState.status === 'critical') && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#D66B65]/35 bg-[#FAE2E0]/55 px-4 py-3 text-xs text-[#8C2F2A]">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#9C3B36]" />
            <div>
              <strong className="font-semibold">Compliance & Service Attention</strong>
              <p className="mt-0.5 text-[11.5px]">
                {docAlerts.total > 0 &&
                  `${docAlerts.expired} expired and ${docAlerts.expiringSoon} expiring document(s) (${docAlerts.items.map((i) => i.type).join(', ')}). `}
                {(serviceState.status === 'expired' || serviceState.status === 'critical') &&
                  `Next service reminder: ${serviceState.label} (${formatShortDate(vehicle.nextServiceDue)}).`}
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setActiveTab('documents')}>
            View Documents
          </Button>
        </div>
      )}

      {/* 8 Exact Tabs */}
      <Tabs
        active={activeTab}
        onChange={(t) => setActiveTab(t as DetailTab)}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'specifications', label: 'Specifications' },
          { id: 'documents', label: 'Documents', count: vehicle.documents.length },
          { id: 'availability', label: 'Availability' },
          { id: 'maintenance', label: 'Maintenance', count: vehicle.maintenanceHistory.length },
          { id: 'breakdowns', label: 'Breakdown History', count: vehicle.breakdownHistory.length },
          { id: 'expenses', label: 'Expenses', count: expenseSummary.entries.length },
          { id: 'bookings', label: 'Booking History', count: vehicleBookings.length },
        ]}
      />

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Odometer"
              value={vehicle.mileageKm}
              format={(n) => `${Math.round(n).toLocaleString()} km`}
              delta={`Last svc: ${vehicle.lastServiceKm.toLocaleString()} km`}
              deltaTone="neutral"
              icon={<Car className="h-4 w-4" />}
            />
            <StatCard
              label="Total Expenses"
              value={expenseSummary.total}
              format={(n) => formatCurrency(Math.round(n))}
              delta={`Maint: ${formatCurrency(totalMaintSpend)}`}
              deltaTone="neutral"
              icon={<Receipt className="h-4 w-4" />}
              accentBg="bg-[#F8EBC7]"
              accentColor="text-[#8F5B0F]"
            />
            <StatCard
              label="Bookings"
              value={vehicleBookings.length}
              format={(n) => String(Math.round(n))}
              delta={`${activeBookings.length} active upcoming`}
              deltaTone="success"
              icon={<CalendarDays className="h-4 w-4" />}
              accentBg="bg-[#DFECF6]"
              accentColor="text-[#2C5B7D]"
            />
            <StatCard
              label="Compliance Alerts"
              value={docAlerts.total + openBreakdowns}
              format={(n) => String(Math.round(n))}
              delta={openBreakdowns > 0 ? `${openBreakdowns} open breakdown` : 'No open breakdown'}
              deltaTone={docAlerts.expired > 0 || openBreakdowns > 0 ? 'danger' : docAlerts.total > 0 ? 'warning' : 'success'}
              icon={<ShieldAlert className="h-4 w-4" />}
              accentBg="bg-[#FAE2E0]"
              accentColor="text-[#9C3B36]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[#29242F]">
                  Key Dates & Service Reminder
                </h2>
                <StatusLabel
                  label={serviceState.status === 'valid' ? 'On Track' : serviceState.label}
                  tone={serviceState.status === 'expired' ? 'danger' : serviceState.status === 'valid' ? 'success' : 'warning'}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[#77717B]">Insurance Expiry</div>
                  <div className="mt-0.5 font-semibold text-[#29242F]">{formatShortDate(vehicle.insuranceExpiry)}</div>
                </div>
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[#77717B]">Fitness Expiry</div>
                  <div className="mt-0.5 font-semibold text-[#29242F]">
                    {vehicle.fitnessCertificateExpiry ? formatShortDate(vehicle.fitnessCertificateExpiry) : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[#77717B]">Last Service Date</div>
                  <div className="mt-0.5 font-semibold text-[#29242F]">
                    {vehicle.lastServiceDate ? formatShortDate(vehicle.lastServiceDate) : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7ED] p-3">
                  <div className="text-[#77717B]">Next Service Due</div>
                  <div className="mt-0.5 font-semibold text-[#29242F]">{formatShortDate(vehicle.nextServiceDue)}</div>
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <h2 className="font-display text-sm font-bold text-[#29242F]">Assigned Instructors</h2>
              {assignedInstructors.length === 0 ? (
                <p className="text-xs text-[#77717B]">
                  No primary instructor is permanently linked to this vehicle. Any qualified instructor can book it when Available.
                </p>
              ) : (
                <div className="space-y-2">
                  {assignedInstructors.map((inst) => (
                    <Link
                      key={inst.id}
                      to={`/instructors/${inst.id}`}
                      className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 py-2.5 text-xs hover:border-[#CFC7B8]"
                    >
                      <div>
                        <div className="font-semibold text-[#29242F]">{inst.name}</div>
                        <div className="text-[11px] text-[#77717B]">{inst.vehicleSkills.join(', ')}</div>
                      </div>
                      <StatusLabel label={inst.status} tone={inst.status === 'Active' ? 'success' : 'warning'} />
                    </Link>
                  ))}
                </div>
              )}
              <div className="border-t border-[#F1ECE2] pt-3 text-xs text-[#5B5560]">
                <strong>Booking rule:</strong> Only instructors qualified in{' '}
                <span className="font-semibold text-[#29242F]">{vehicle.transmission}</span> can be assigned to this vehicle.
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: Specifications */}
      {activeTab === 'specifications' && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#29242F]">Vehicle Specifications</h2>
            <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" /> Edit Specs
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {[
              ['Vehicle ID', vehicle.vehicleCode ?? vehicle.id],
              ['Registration Number', vehicle.registrationNumber],
              ['Brand / Make', vehicle.make],
              ['Vehicle Model', vehicle.model],
              ['Manufacturing Year', String(vehicle.year)],
              ['Vehicle Type', vehicle.vehicleType ?? 'Sedan'],
              ['Vehicle Category', vehicle.vehicleCategory ?? 'Car'],
              ['Transmission Type', vehicle.transmission],
              ['Fuel Type', vehicle.fuelType],
              ['Dual Controls', vehicle.dualControls ? 'Installed (Certified)' : 'Not Installed'],
              ['Purchase Date', vehicle.purchaseDate ? formatShortDate(vehicle.purchaseDate) : '—'],
              ['Current Odometer', `${vehicle.mileageKm.toLocaleString()} km`],
              ['Insurance Policy No.', vehicle.insuranceNumber || '—'],
              ['Insurance Expiry', formatShortDate(vehicle.insuranceExpiry)],
              [
                'Fitness Certificate Expiry',
                vehicle.fitnessCertificateExpiry ? formatShortDate(vehicle.fitnessCertificateExpiry) : '—',
              ],
              ['Last Service Date', vehicle.lastServiceDate ? formatShortDate(vehicle.lastServiceDate) : '—'],
              ['Last Service Odometer', `${vehicle.lastServiceKm.toLocaleString()} km`],
              ['Next Service Due', formatShortDate(vehicle.nextServiceDue)],
            ].map(([label, val]) => (
              <div key={label} className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 px-3.5 py-3">
                <div className="text-[11px] font-medium text-[#77717B]">{label}</div>
                <div className="mt-0.5 font-semibold text-[#29242F]">{val}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 3: Documents */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <PageHeader
            title="Vehicle Compliance Documents"
            subtitle="Track Insurance, Fitness Certificate, Registration, PUC, Permit, and renewal warnings."
            actions={
              <Button variant="primary" size="sm" onClick={() => setDocModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Document
              </Button>
            }
          />
          {vehicle.documents.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No documents uploaded yet"
              description="Add Insurance, RC, PUC, Permit, or Fitness certificates to monitor expiry reminders."
              action={
                <Button variant="primary" size="sm" onClick={() => setDocModalOpen(true)}>
                  Add First Document
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {vehicle.documents.map((doc) => {
                const state = computeLicenceExpiryState(doc.expiryDate, TODAY_ISO);
                const computedStatus =
                  state.status === 'expired'
                    ? 'Expired'
                    : state.status === 'valid'
                      ? 'Valid'
                      : 'Expiring Soon';
                return (
                  <Card key={doc.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          computedStatus === 'Expired'
                            ? 'bg-[#FAE2E0] text-[#9C3B36]'
                            : computedStatus === 'Expiring Soon'
                              ? 'bg-[#FCECD2] text-[#8F5B0F]'
                              : 'bg-[#DFF2EB] text-[#22664E]'
                        }`}
                      >
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#29242F] truncate">{doc.name}</div>
                        <div className="text-xs text-[#77717B]">
                          {doc.type}
                          {doc.documentNumber ? ` · #${doc.documentNumber}` : ''}
                        </div>
                        <div className="mt-1 text-[11px] text-[#5B5560] tabular-nums">
                          Expires {formatShortDate(doc.expiryDate)} · {state.label}
                        </div>
                        {doc.notes && <p className="mt-1 text-[11px] text-[#77717B]">{doc.notes}</p>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <StatusLabel
                        label={computedStatus}
                        tone={
                          computedStatus === 'Expired'
                            ? 'danger'
                            : computedStatus === 'Expiring Soon'
                              ? 'warning'
                              : 'success'
                        }
                      />
                      <button
                        type="button"
                        onClick={() => removeVehicleDocument(vehicle.id, doc.id)}
                        aria-label={`Remove ${doc.name}`}
                        className="text-[#8D8593] hover:text-[#9C3B36] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Availability (Weekly Calendar) */}
      {activeTab === 'availability' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Weekly Vehicle Availability
              </h2>
              <p className="text-xs text-[#77717B]">
                Inspect available, booked, maintenance, and blocked windows. Overlapping bookings are prevented automatically.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-[#EAE5DC] bg-white px-1 py-1">
                <button
                  type="button"
                  onClick={() => setWeekAnchor((d) => shiftIsoDate(d, -7))}
                  aria-label="Previous week"
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FAF7ED] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-[#29242F] tabular-nums whitespace-nowrap">
                  {formatShortDate(weekDates[0]).replace(/, \d{4}/, '')} – {formatShortDate(weekDates[6])}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekAnchor((d) => shiftIsoDate(d, 7))}
                  aria-label="Next week"
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#FAF7ED] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <Button size="sm" variant="primary" onClick={() => setBlockModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Block Slot
              </Button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#5B5560]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#DFF2EB] border border-[#3D9877]/40" /> Available Slot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#DFECF6] border border-[#5D91B7]/40" /> Booked Slot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FCECD2] border border-[#E7A943]/50" /> Maintenance Slot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FAE2E0] border border-[#D66B65]/40" /> Blocked Slot
            </span>
          </div>

          {/* 7-day Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {weekDates.map((dayIso) => {
              const dayName = new Date(`${dayIso}T00:00:00Z`).toLocaleDateString('en-US', {
                weekday: 'short',
                timeZone: 'UTC',
              });
              const dayNum = dayIso.slice(8);
              const isToday = dayIso === TODAY_ISO;
              const dayBookings = bookings
                .filter((b) => b.vehicleId === vehicle.id && b.date === dayIso && b.status !== 'Cancelled')
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              const dayBlocks = (vehicle.blockedSlots ?? []).filter((blk) => {
                const end = blk.endDate || blk.date;
                return dayIso >= blk.date && dayIso <= end;
              });
              const vehicleUnavailableDay =
                vehicle.status === 'Maintenance' ||
                vehicle.status === 'Breakdown' ||
                vehicle.status === 'Inactive';

              return (
                <div
                  key={dayIso}
                  className={`rounded-2xl border p-3 space-y-2 min-h-[168px] ${
                    isToday
                      ? 'border-[#49365F] bg-white shadow-sm'
                      : 'border-[#EAE5DC] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#F1ECE2] pb-2">
                    <span className="text-[11px] font-semibold uppercase text-[#77717B]">
                      {dayName}
                    </span>
                    <span
                      className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 text-xs font-bold tabular-nums ${
                        isToday ? 'bg-[#49365F] text-white' : 'text-[#29242F]'
                      }`}
                    >
                      {dayNum}
                    </span>
                  </div>

                  {vehicleUnavailableDay && dayBlocks.length === 0 && (
                    <div className="rounded-lg border border-[#E7A943]/40 bg-[#FCECD2]/70 px-2 py-1.5 text-[10.5px] font-semibold text-[#8F5B0F]">
                      {vehicle.status} Hold
                    </div>
                  )}

                  {dayBlocks.map((blk) => {
                    const isMaint = /maint|service|clutch|brake|tyre|inspect|repair/i.test(blk.reason);
                    return (
                      <div
                        key={blk.id}
                        className={`rounded-lg border px-2 py-1.5 text-[10.5px] ${
                          isMaint
                            ? 'border-[#E7A943]/45 bg-[#FCECD2]/75 text-[#6B4408]'
                            : 'border-[#D66B65]/40 bg-[#FAE2E0]/75 text-[#8C2F2A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span>{blk.allDay ? 'All Day' : `${blk.startTime}–${blk.endTime}`}</span>
                          <button
                            type="button"
                            onClick={() => removeVehicleBlockedSlot(vehicle.id, blk.id)}
                            aria-label="Remove blocked slot"
                            className="opacity-70 hover:opacity-100 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                        <div className="truncate">{blk.reason}</div>
                      </div>
                    );
                  })}

                  {dayBookings.map((b) => {
                    const learner = learners.find((l) => l.id === b.learnerId);
                    return (
                      <div
                        key={b.id}
                        className="rounded-lg border border-[#5D91B7]/35 bg-[#DFECF6]/80 px-2 py-1.5 text-[10.5px] text-[#2C5B7D]"
                      >
                        <div className="font-semibold tabular-nums">
                          {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                        </div>
                        <div className="truncate font-medium text-[#29242F]">
                          {learner?.name ?? 'Learner'}
                        </div>
                      </div>
                    );
                  })}

                  {!vehicleUnavailableDay && dayBlocks.length === 0 && dayBookings.length === 0 && (
                    <div className="rounded-lg border border-[#3D9877]/30 bg-[#DFF2EB]/60 px-2 py-1.5 text-[10.5px] font-medium text-[#22664E]">
                      Available 08:00–18:00
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: Maintenance */}
      {activeTab === 'maintenance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Maintenance & Service History
              </h2>
              <p className="text-xs text-[#77717B]">
                Next service reminder: <strong>{formatShortDate(vehicle.nextServiceDue)}</strong> ({serviceState.label}) · Lifetime upkeep: <strong>{formatCurrency(totalMaintSpend)}</strong>
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setMaintForm((f) => ({ ...f, odometerKm: String(vehicle.mileageKm) }));
                setMaintModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Schedule / Log Service
            </Button>
          </div>

          {vehicle.maintenanceHistory.length === 0 ? (
            <EmptyState
              icon={<Wrench className="h-5 w-5" />}
              title="No maintenance logs yet"
              description="Schedule upcoming servicing or record completed repairs to track vehicle health and costs."
            />
          ) : (
            <div className="space-y-2.5">
              {vehicle.maintenanceHistory.map((m) => {
                const st: MaintenanceStatus = m.status ?? 'Completed';
                return (
                  <Card key={m.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#29242F]">{m.type}</span>
                        <StatusLabel label={st} tone={MAINTENANCE_STATUS_TONE[st]} />
                        <span className="text-xs text-[#77717B]">· {m.vendor}</span>
                      </div>
                      <p className="text-xs text-[#5B5560]">{m.notes || 'No extra notes recorded.'}</p>
                      <div className="text-[11px] text-[#77717B] tabular-nums">
                        {formatShortDate(m.date)} · {m.odometerKm.toLocaleString()} km
                        {m.nextServiceDate ? ` · Next due ${formatShortDate(m.nextServiceDate)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-display text-base font-bold tabular-nums text-[#29242F]">
                        {formatCurrency(m.cost)}
                      </span>
                      {st === 'Scheduled' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => updateMaintenanceStatus(vehicle.id, m.id, 'In Progress')}
                        >
                          Start
                        </Button>
                      )}
                      {st !== 'Completed' && (
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => updateMaintenanceStatus(vehicle.id, m.id, 'Completed')}
                        >
                          Complete
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Breakdown History */}
      {activeTab === 'breakdowns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">Breakdown History</h2>
              <p className="text-xs text-[#77717B]">
                Breakdown vehicles automatically become unavailable for lesson bookings until resolved.
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => navigate('/vehicles/replace')}>
                <RefreshCw className="h-3.5 w-3.5" /> Open Swap Workflow
              </Button>
              <Button size="sm" variant="danger" onClick={() => setBreakdownModalOpen(true)}>
                <AlertTriangle className="h-3.5 w-3.5" /> Report Breakdown
              </Button>
            </div>
          </div>

          {vehicle.breakdownHistory.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="Zero breakdowns recorded"
              description="This vehicle has no reported road breakdowns or tow incidents."
            />
          ) : (
            <div className="space-y-2.5">
              {vehicle.breakdownHistory.map((b) => {
                const repl = b.replacementVehicleId
                  ? vehicles.find((v) => v.id === b.replacementVehicleId)
                  : undefined;
                return (
                  <Card
                    key={b.id}
                    className={`p-4 space-y-2 ${
                      b.resolved ? 'border-[#EAE5DC]' : 'border-[#D66B65]/40 bg-[#FAE2E0]/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#29242F]">{b.issue}</span>
                          <StatusLabel
                            label={b.resolved ? 'Resolved' : 'Unresolved'}
                            tone={b.resolved ? 'success' : 'danger'}
                          />
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#77717B]">
                          {formatShortDate(b.date)} · {b.time} · {b.location}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {typeof b.repairCost === 'number' && b.repairCost > 0 && (
                          <span className="font-display text-sm font-bold tabular-nums text-[#29242F]">
                            {formatCurrency(b.repairCost)}
                          </span>
                        )}
                        {!b.resolved && (
                          <Button
                            size="sm"
                            variant="soft"
                            onClick={() => {
                              setResolveForm({
                                maintenanceAction: b.maintenanceAction ?? '',
                                repairCost: b.repairCost ? String(b.repairCost) : '',
                                returnToAvailable: !pendingMaintState.hasPending,
                              });
                              setResolvingBreakdown(b);
                            }}
                          >
                            Update Repair Status
                          </Button>
                        )}
                      </div>
                    </div>
                    {(b.maintenanceAction || repl) && (
                      <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs sm:grid-cols-2">
                        {b.maintenanceAction && (
                          <div>
                            <span className="text-[#77717B]">Maintenance Action: </span>
                            <span className="font-medium text-[#29242F]">{b.maintenanceAction}</span>
                          </div>
                        )}
                        {repl && (
                          <div>
                            <span className="text-[#77717B]">Replacement Vehicle: </span>
                            <Link
                              to={`/vehicles/${repl.id}`}
                              className="font-semibold text-[#49365F] hover:underline"
                            >
                              {repl.name} ({repl.registrationNumber})
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {affectedUpcomingBookings.length > 0 && (
            <Card className="space-y-3 border-[#E7A943]/45 bg-[#FCECD2]/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#6B4408]">
                  Affected Upcoming Bookings ({affectedUpcomingBookings.length})
                </h3>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/vehicles/replace?vehicleId=${vehicle.id}`)}
                >
                  Open Full Swap Page
                </Button>
              </div>
              <div className="space-y-2">
                {affectedUpcomingBookings.map((b) => {
                  const l = learners.find((x) => x.id === b.learnerId);
                  return (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EAE5DC] bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#29242F]">
                          {b.bookingCode ?? b.id} · {l?.name ?? 'Learner'} — {b.lessonType}
                        </div>
                        <div className="text-[11px] tabular-nums text-[#77717B]">
                          {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)}
                        </div>
                      </div>
                      <Button size="sm" variant="primary" onClick={() => setReplacingBooking(b)}>
                        <RefreshCw className="h-3.5 w-3.5" /> Replace Vehicle
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 7: Expenses */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">Vehicle Expenses</h2>
              <p className="text-xs text-[#77717B]">
                Total recorded spend: <strong>{formatCurrency(expenseSummary.total)}</strong> across {expenseSummary.entries.length} entries.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => setExpenseModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Add Expense
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(['Fuel', 'Maintenance', 'Repairs', 'Insurance', 'Other'] as const).map((cat) => (
              <Card key={cat} className="p-3.5">
                <div className="text-[11px] font-medium text-[#77717B]">
                  {cat === 'Maintenance' ? 'Servicing' : cat}
                </div>
                <div className="mt-1 font-display text-lg font-bold tabular-nums text-[#29242F]">
                  {formatCurrency(expenseSummary.byCategory[cat])}
                </div>
              </Card>
            ))}
          </div>

          {expenseSummary.entries.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-5 w-5" />}
              title="No expenses linked to this vehicle"
              description="Log fuel refills, servicing, repairs, or insurance renewals to track true operating cost."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#EAE5DC] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-xs">
                  <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Date</th>
                      <th className="px-4 py-2.5 font-semibold">Category</th>
                      <th className="px-4 py-2.5 font-semibold">Description</th>
                      <th className="px-4 py-2.5 font-semibold">Vendor</th>
                      <th className="px-4 py-2.5 font-semibold">Method</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE2]">
                    {expenseSummary.entries.map((e) => (
                      <tr key={e.id} className="hover:bg-[#FAF7ED]/70">
                        <td className="px-4 py-2.5 tabular-nums whitespace-nowrap">{formatShortDate(e.date)}</td>
                        <td className="px-4 py-2.5"><StatusLabel label={e.category} tone="neutral" /></td>
                        <td className="px-4 py-2.5 text-[#29242F]">{e.description}</td>
                        <td className="px-4 py-2.5 text-[#77717B]">{e.vendor}</td>
                        <td className="px-4 py-2.5 text-[#77717B]">{e.paymentMethod}</td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#29242F]">
                          {formatCurrency(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: Booking History */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Booking & Lesson History
              </h2>
              <p className="text-xs text-[#77717B]">
                All past and upcoming lessons remain permanently preserved even if the vehicle is deactivated.
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={
                vehicle.status === 'Maintenance' ||
                vehicle.status === 'Breakdown' ||
                vehicle.status === 'Inactive'
              }
              onClick={() => setBookingOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> New Booking
            </Button>
          </div>

          {vehicleBookings.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No lesson bookings yet"
              description="Scheduled driving lessons and assessments using this vehicle will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#EAE5DC] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-left text-xs">
                  <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Date & Time</th>
                      <th className="px-4 py-2.5 font-semibold">Learner</th>
                      <th className="px-4 py-2.5 font-semibold">Instructor</th>
                      <th className="px-4 py-2.5 font-semibold">Lesson Type</th>
                      <th className="px-4 py-2.5 font-semibold">Pickup</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE2]">
                    {vehicleBookings.map((b) => {
                      const learner = learners.find((l) => l.id === b.learnerId);
                      const inst = instructors.find((i) => i.id === b.instructorId);
                      const wasSwappedOut = b.originalVehicleId === vehicle.id && b.vehicleId !== vehicle.id;
                      return (
                        <tr key={b.id} className="hover:bg-[#FAF7ED]/70">
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <div className="font-semibold tabular-nums text-[#29242F]">
                              {formatShortDate(b.date)}
                            </div>
                            <div className="text-[11px] text-[#77717B] tabular-nums">
                              {formatTime12h(b.startTime)} – {formatTime12h(b.endTime)}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            {learner ? (
                              <Link
                                to={`/learners/${learner.id}`}
                                className="font-semibold text-[#49365F] hover:underline"
                              >
                                {learner.name}
                              </Link>
                            ) : (
                              'Learner'
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {inst ? (
                              <Link
                                to={`/instructors/${inst.id}`}
                                className="font-medium text-[#29242F] hover:underline"
                              >
                                {inst.name}
                              </Link>
                            ) : (
                              'Instructor'
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <div>{b.lessonType}</div>
                            {wasSwappedOut && (
                              <span className="text-[10.5px] font-semibold text-[#9C3B36]">
                                Swapped out after breakdown
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-[#77717B]">{b.pickupLocation}</td>
                          <td className="px-4 py-2.5">
                            <StatusLabel
                              label={b.status}
                              tone={
                                b.status === 'Completed'
                                  ? 'success'
                                  : b.status === 'Cancelled' || b.status === 'No Show'
                                    ? 'danger'
                                    : 'info'
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Vehicle Modal */}
      <VehicleFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        editingVehicle={vehicle}
      />

      {/* New Booking Modal (pre-fills this vehicle) */}
      <NewBookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        defaultVehicleId={vehicle.id}
      />

      {/* Safe Delete / Deactivate Dialog */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={deleteCheck.allowed ? `Delete ${vehicle.name}?` : `Cannot delete ${vehicle.name}`}
        description={
          deleteCheck.allowed
            ? 'This vehicle has no historical bookings, maintenance, breakdowns, or expenses.'
            : `${deleteCheck.reason} Would you like to mark it Inactive instead?`
        }
        confirmLabel={deleteCheck.allowed ? 'Delete Vehicle' : 'Deactivate Vehicle'}
        tone={deleteCheck.allowed ? 'danger' : 'primary'}
        onConfirm={() => {
          if (deleteCheck.allowed) {
            const res = deleteVehicle(vehicle.id);
            if (res.ok) navigate('/vehicles');
          } else {
            updateVehicleStatus(vehicle.id, 'Inactive');
          }
        }}
      />

      {/* Add Document Modal */}
      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Add Vehicle Document"
        subtitle={`Upload compliance metadata for ${vehicle.name} (${vehicle.registrationNumber}).`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!docForm.name.trim()) return;
            const state = computeLicenceExpiryState(docForm.expiryDate, TODAY_ISO);
            addVehicleDocument(vehicle.id, {
              name: docForm.name.trim(),
              type: docForm.type,
              documentNumber: docForm.documentNumber.trim() || undefined,
              expiryDate: docForm.expiryDate,
              status:
                state.status === 'expired'
                  ? 'Expired'
                  : state.status === 'valid'
                    ? 'Valid'
                    : 'Expiring Soon',
              notes: docForm.notes.trim() || undefined,
            });
            setDocForm({
              name: '',
              type: 'Pollution (PUC)',
              documentNumber: '',
              expiryDate: '2027-06-30',
              notes: '',
            });
            setDocModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <InputField
            label="Document Title"
            required
            placeholder="e.g. Annual PUC Emissions Certificate"
            value={docForm.name}
            onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Document Type"
              value={docForm.type}
              onChange={(e) =>
                setDocForm({ ...docForm, type: e.target.value as VehicleDocument['type'] })
              }
              options={[
                { label: 'Insurance', value: 'Insurance' },
                { label: 'Fitness Certificate', value: 'Fitness Certificate' },
                { label: 'Registration', value: 'Registration' },
                { label: 'Pollution (PUC)', value: 'Pollution (PUC)' },
                { label: 'Permit', value: 'Permit' },
                { label: 'Other', value: 'Other' },
              ]}
            />
            <InputField
              label="Document / Policy Number"
              placeholder="e.g. PUC-2027-904"
              value={docForm.documentNumber}
              onChange={(e) => setDocForm({ ...docForm, documentNumber: e.target.value })}
            />
          </div>
          <InputField
            label="Expiry Date"
            type="date"
            required
            value={docForm.expiryDate}
            onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })}
          />
          <TextareaField
            label="Notes (Optional)"
            placeholder="Renewal office, reminder instructions..."
            value={docForm.notes}
            onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDocModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Document</Button>
          </div>
        </form>
      </Modal>

      {/* Schedule / Log Maintenance Modal */}
      <Modal
        open={maintModalOpen}
        onClose={() => setMaintModalOpen(false)}
        title="Schedule or Log Maintenance"
        subtitle="Logs marked In Progress automatically block the vehicle from new lesson bookings."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMaintenanceRecord(vehicle.id, {
              date: maintForm.date,
              type: maintForm.type,
              status: maintForm.status,
              cost: Number(maintForm.cost) || 0,
              odometerKm: Number(maintForm.odometerKm) || vehicle.mileageKm,
              vendor: maintForm.vendor.trim() || 'City Auto Care',
              notes: maintForm.notes.trim(),
              nextServiceDate: maintForm.nextServiceDate || undefined,
            });
            setMaintModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Service Date"
              type="date"
              required
              value={maintForm.date}
              onChange={(e) => setMaintForm({ ...maintForm, date: e.target.value })}
            />
            <SelectField
              label="Service Type"
              value={maintForm.type}
              onChange={(e) =>
                setMaintForm({ ...maintForm, type: e.target.value as typeof maintForm.type })
              }
              options={['Routine Service', 'Brakes', 'Tyres', 'Clutch', 'Electrical', 'Breakdown Repair'].map(
                (t) => ({ label: t, value: t }),
              )}
            />
            <SelectField
              label="Status"
              value={maintForm.status}
              onChange={(e) =>
                setMaintForm({ ...maintForm, status: e.target.value as MaintenanceStatus })
              }
              options={['Scheduled', 'In Progress', 'Completed'].map((s) => ({ label: s, value: s }))}
            />
            <InputField
              label="Estimated / Actual Cost (USD)"
              type="number"
              min="0"
              value={maintForm.cost}
              onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })}
            />
            <InputField
              label="Odometer (km)"
              type="number"
              min="0"
              value={maintForm.odometerKm}
              onChange={(e) => setMaintForm({ ...maintForm, odometerKm: e.target.value })}
            />
            <InputField
              label="Next Service Reminder"
              type="date"
              value={maintForm.nextServiceDate}
              onChange={(e) => setMaintForm({ ...maintForm, nextServiceDate: e.target.value })}
            />
          </div>
          <InputField
            label="Vendor / Workshop"
            value={maintForm.vendor}
            onChange={(e) => setMaintForm({ ...maintForm, vendor: e.target.value })}
          />
          <TextareaField
            label="Repair / Service Description"
            placeholder="Describe parts replaced or inspections requested..."
            value={maintForm.notes}
            onChange={(e) => setMaintForm({ ...maintForm, notes: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMaintModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Maintenance</Button>
          </div>
        </form>
      </Modal>

      {/* Block Availability Slot Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => {
          setBlockError(null);
          setBlockModalOpen(false);
        }}
        title="Block Vehicle Availability"
        subtitle="Prevent bookings during inspections, servicing, or branch transfers."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setBlockError(null);
            const res = addVehicleBlockedSlot(vehicle.id, {
              date: blockForm.date,
              endDate: blockForm.endDate || undefined,
              allDay: blockForm.allDay,
              startTime: blockForm.startTime,
              endTime: blockForm.endTime,
              reason: blockForm.reason.trim() || 'Blocked slot',
            });
            if (!res.ok) {
              setBlockError(res.error ?? 'Could not block slot.');
              return;
            }
            setBlockModalOpen(false);
          }}
          className="space-y-3.5"
        >
          {blockError && (
            <div className="rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-2.5 text-xs text-[#8C2F2A]">
              {blockError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Start Date"
              type="date"
              required
              value={blockForm.date}
              onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
            />
            <InputField
              label="End Date (Optional)"
              type="date"
              value={blockForm.endDate}
              onChange={(e) => setBlockForm({ ...blockForm, endDate: e.target.value })}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#29242F] cursor-pointer">
            <input
              type="checkbox"
              checked={blockForm.allDay}
              onChange={(e) => setBlockForm({ ...blockForm, allDay: e.target.checked })}
              className="h-4 w-4 accent-[#49365F]"
            />
            Block entire day(s)
          </label>
          {!blockForm.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Start Time"
                type="time"
                value={blockForm.startTime}
                onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
              />
              <InputField
                label="End Time"
                type="time"
                value={blockForm.endTime}
                onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
              />
            </div>
          )}
          <InputField
            label="Reason"
            required
            placeholder="e.g. Scheduled oil service, RTO inspection"
            value={blockForm.reason}
            onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBlockModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Block Slot</Button>
          </div>
        </form>
      </Modal>

      {/* Report Breakdown Modal */}
      <Modal
        open={breakdownModalOpen}
        onClose={() => setBreakdownModalOpen(false)}
        title="Report Vehicle Breakdown"
        subtitle="Marks this vehicle as Breakdown immediately so it cannot receive new bookings."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!breakdownForm.issue.trim()) return;
            reportBreakdownAndReplace({
              originalVehicleId: vehicle.id,
              issue: breakdownForm.issue.trim(),
              location: breakdownForm.location.trim() || 'Unknown location',
              maintenanceAction: breakdownForm.maintenanceAction.trim() || undefined,
              repairCost: breakdownForm.repairCost ? Number(breakdownForm.repairCost) : undefined,
            });
            setBreakdownForm({
              issue: '',
              location: 'Main Branch Area',
              maintenanceAction: '',
              repairCost: '',
            });
            setBreakdownModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <TextareaField
            label="Problem Description"
            required
            placeholder="Describe the mechanical or safety issue..."
            value={breakdownForm.issue}
            onChange={(e) => setBreakdownForm({ ...breakdownForm, issue: e.target.value })}
          />
          <InputField
            label="Location"
            required
            value={breakdownForm.location}
            onChange={(e) => setBreakdownForm({ ...breakdownForm, location: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Maintenance Action Taken"
              placeholder="e.g. Towed to workshop"
              value={breakdownForm.maintenanceAction}
              onChange={(e) =>
                setBreakdownForm({ ...breakdownForm, maintenanceAction: e.target.value })
              }
            />
            <InputField
              label="Estimated Repair Cost (USD)"
              type="number"
              min="0"
              placeholder="e.g. 250"
              value={breakdownForm.repairCost}
              onChange={(e) => setBreakdownForm({ ...breakdownForm, repairCost: e.target.value })}
            />
          </div>
          {affectedUpcomingBookings.length > 0 && (
            <div className="rounded-xl border border-[#E7A943]/45 bg-[#FCECD2]/55 p-3 text-xs text-[#6B4408]">
              <strong>{affectedUpcomingBookings.length} upcoming booking(s)</strong> currently use this vehicle and will appear with a <strong>Replace Vehicle</strong> action after reporting.
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBreakdownModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm Breakdown</Button>
          </div>
        </form>
      </Modal>

      {/* Safe Breakdown Resolution Modal */}
      <Modal
        open={Boolean(resolvingBreakdown)}
        onClose={() => setResolvingBreakdown(null)}
        title="Resolve Breakdown & Update Status"
        subtitle={
          resolvingBreakdown
            ? `${resolvingBreakdown.issue} (${formatShortDate(resolvingBreakdown.date)})`
            : ''
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!resolvingBreakdown) return;
            resolveBreakdown(vehicle.id, resolvingBreakdown.id, {
              maintenanceAction: resolveForm.maintenanceAction.trim() || undefined,
              repairCost: resolveForm.repairCost ? Number(resolveForm.repairCost) : undefined,
              returnToAvailable: !pendingMaintState.hasPending && resolveForm.returnToAvailable,
            });
            setResolvingBreakdown(null);
          }}
          className="space-y-3.5"
        >
          <TextareaField
            label="Repair / Maintenance Action Completed"
            placeholder="Describe repairs completed and road-test confirmation..."
            value={resolveForm.maintenanceAction}
            onChange={(e) =>
              setResolveForm({ ...resolveForm, maintenanceAction: e.target.value })
            }
          />
          <InputField
            label="Final Repair Cost (USD)"
            type="number"
            min="0"
            value={resolveForm.repairCost}
            onChange={(e) => setResolveForm({ ...resolveForm, repairCost: e.target.value })}
          />
          {pendingMaintState.hasPending ? (
            <div className="rounded-xl border border-[#E7A943]/45 bg-[#FCECD2]/55 p-3 text-xs text-[#6B4408]">
              <strong>Maintenance still pending:</strong> This vehicle has {pendingMaintState.count}{' '}
              scheduled or in-progress maintenance record(s). It will remain in{' '}
              <strong>Maintenance</strong> until all pending service items are completed.
            </div>
          ) : (
            <label className="flex items-center gap-2 text-xs font-medium text-[#29242F] cursor-pointer">
              <input
                type="checkbox"
                checked={resolveForm.returnToAvailable}
                onChange={(e) =>
                  setResolveForm({ ...resolveForm, returnToAvailable: e.target.checked })
                }
                className="h-4 w-4 accent-[#49365F]"
              />
              Mark vehicle as Available for bookings (availability will be rechecked automatically)
            </label>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResolvingBreakdown(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Repair Update
            </Button>
          </div>
        </form>
      </Modal>

      {/* Direct Vehicle Replacement Modal for affected upcoming bookings */}
      <VehicleReplacementModal
        open={Boolean(replacingBooking)}
        booking={replacingBooking}
        onClose={() => setReplacingBooking(null)}
        defaultReason={vehicle.status === 'Maintenance' ? 'Unexpected Maintenance' : 'Vehicle Breakdown'}
      />

      {/* Add Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Add Vehicle Expense"
        subtitle={`Linked directly to ${vehicle.name} (${vehicle.registrationNumber}).`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!expenseForm.description.trim()) return;
            addExpense({
              date: expenseForm.date,
              category: expenseForm.category,
              description: expenseForm.description.trim(),
              vehicleId: vehicle.id,
              amount: Number(expenseForm.amount) || 0,
              paymentMethod: expenseForm.paymentMethod,
              vendor: expenseForm.vendor.trim() || 'Direct Vendor',
            });
            setExpenseForm({
              date: TODAY_ISO,
              category: 'Fuel',
              description: '',
              amount: '65',
              paymentMethod: 'Card',
              vendor: 'Shell Station',
            });
            setExpenseModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Date"
              type="date"
              required
              value={expenseForm.date}
              onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
            />
            <SelectField
              label="Category"
              value={expenseForm.category}
              onChange={(e) =>
                setExpenseForm({ ...expenseForm, category: e.target.value as ExpenseCategory })
              }
              options={[
                { label: 'Fuel', value: 'Fuel' },
                { label: 'Servicing / Maintenance', value: 'Maintenance' },
                { label: 'Repairs', value: 'Repairs' },
                { label: 'Insurance', value: 'Insurance' },
                { label: 'Other', value: 'Other' },
              ]}
            />
            <InputField
              label="Amount (USD)"
              type="number"
              min="0"
              required
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
            />
            <SelectField
              label="Payment Method"
              value={expenseForm.paymentMethod}
              onChange={(e) =>
                setExpenseForm({ ...expenseForm, paymentMethod: e.target.value as PaymentMethod })
              }
              options={['Card', 'UPI', 'Cash'].map((m) => ({ label: m, value: m }))}
            />
          </div>
          <InputField
            label="Vendor"
            value={expenseForm.vendor}
            onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })}
          />
          <InputField
            label="Description"
            required
            placeholder="e.g. Full tank petrol refill, brake pad replacement"
            value={expenseForm.description}
            onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setExpenseModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
