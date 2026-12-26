import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Star,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Booking, Instructor, InstructorSkill, LeaveRequest } from '../../types';
import {
  findConflictingBookingsForLeave,
  formatShortDate,
  formatTime12h,
  getInstructorVehicleCategories,
  isInstructorActive,
  summarizeWorkingShift,
} from '../../utils/domain';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  Modal,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { InstructorFormModal } from './InstructorFormModal';
import { ApplyLeaveModal } from './ApplyLeaveModal';

type StatusFilter = 'all' | 'Active' | 'On Leave' | 'Inactive';
type SkillFilter = 'all' | 'Car' | InstructorSkill;
type SortOption = 'default' | 'name-asc' | 'exp-desc' | 'learners-desc' | 'rating-desc';

export const InstructorsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    instructors,
    learners,
    bookings,
    leaveRequests,
    toggleInstructorStatus,
    updateLeaveStatus,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [leaveFilter, setLeaveFilter] = useState<'all' | LeaveRequest['status']>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState<Instructor | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Instructor | null>(null);
  const [leaveConflictModal, setLeaveConflictModal] = useState<{
    leave: LeaveRequest;
    conflicts: Booking[];
    message: string;
  } | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    window.setTimeout(() => setIsRefreshing(false), 320);
  };

  const stats = useMemo(() => {
    const active = instructors.filter((i) => i.status === 'Active').length;
    const onLeave = instructors.filter((i) => i.status === 'On Leave').length;
    const inactive = instructors.filter((i) => i.status === 'Inactive').length;
    const avgRating =
      instructors.length > 0
        ? instructors.reduce((sum, i) => sum + i.rating, 0) / instructors.length
        : 0;
    return { total: instructors.length, active, onLeave, inactive, avgRating };
  }, [instructors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = instructors.filter((inst) => {
      if (statusFilter !== 'all' && inst.status !== statusFilter) return false;
      if (skillFilter === 'Car') {
        if (!getInstructorVehicleCategories(inst).includes('Car')) return false;
      } else if (skillFilter !== 'all') {
        if (!inst.vehicleSkills.includes(skillFilter)) return false;
      }
      if (q) {
        const hay = `${inst.instructorCode ?? ''} ${inst.name} ${inst.email} ${inst.phone} ${inst.licenseId} ${inst.vehicleSkills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name-asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'exp-desc') return [...list].sort((a, b) => b.experienceYears - a.experienceYears);
    if (sortBy === 'rating-desc') return [...list].sort((a, b) => b.rating - a.rating);
    if (sortBy === 'learners-desc') {
      return [...list].sort(
        (a, b) =>
          learners.filter((l) => l.instructorId === b.id).length -
          learners.filter((l) => l.instructorId === a.id).length,
      );
    }
    return list;
  }, [instructors, learners, search, statusFilter, skillFilter, sortBy]);

  const hasFilters =
    statusFilter !== 'all' || skillFilter !== 'all' || sortBy !== 'default' || search.trim() !== '';

  const columns: DataTableColumn<Instructor>[] = useMemo(
    () => [
      {
        header: 'ID',
        accessorKey: 'instructorCode',
        cell: (i) => (
          <span className="font-mono text-[11px] font-semibold text-[#5B5560] whitespace-nowrap">
            {i.instructorCode ?? i.licenseId}
          </span>
        ),
      },
      {
        header: 'Photo',
        id: 'photo',
        cell: (i) => <Avatar src={i.avatarUrl} name={i.name} size="sm" />,
      },
      {
        header: 'Full Name',
        accessorKey: 'name',
        cell: (i) => (
          <div className="min-w-[140px]">
            <div className="text-xs font-bold text-[#29242F] whitespace-nowrap">{i.name}</div>
            <div className="text-[11px] text-[#77717B] truncate max-w-[165px]">{i.email}</div>
          </div>
        ),
      },
      {
        header: 'Phone',
        accessorKey: 'phone',
        cell: (i) => (
          <span className="text-xs text-[#4B4552] tabular-nums whitespace-nowrap">{i.phone}</span>
        ),
      },
      {
        header: 'Exp.',
        accessorKey: 'experienceYears',
        cell: (i) => (
          <span className="text-xs font-semibold tabular-nums text-[#29242F] whitespace-nowrap">
            {i.experienceYears} yrs
          </span>
        ),
      },
      {
        header: 'Driving Skills',
        id: 'skills',
        cell: (i) => {
          const cats = getInstructorVehicleCategories(i);
          return (
            <div className="max-w-[160px] space-y-0.5">
              <div className="flex flex-wrap gap-1">
                {cats.map((c) => (
                  <span
                    key={c}
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      c === 'Two-Wheeler'
                        ? 'bg-[#FCECD2] text-[#8F5B0F]'
                        : 'bg-[#F2EEF7] text-[#49365F]'
                    }`}
                  >
                    {c}
                  </span>
                ))}
              </div>
              <div className="text-[10px] text-[#77717B] truncate">
                {i.vehicleSkills.join(', ')}
              </div>
            </div>
          );
        },
      },
      {
        header: 'Working Shift',
        id: 'shift',
        cell: (i) => (
          <div className="whitespace-nowrap">
            <div className="text-[11px] font-semibold text-[#29242F]">
              {i.shiftLabel ?? 'Standard'}
            </div>
            <div className="text-[10px] text-[#77717B] tabular-nums">
              {summarizeWorkingShift(i.workingHours)}
            </div>
          </div>
        ),
      },
      {
        header: 'Learners',
        id: 'learners',
        cell: (i) => {
          const count = learners.filter((l) => l.instructorId === i.id).length;
          return (
            <div className="whitespace-nowrap">
              <div className="text-xs font-bold tabular-nums text-[#29242F]">{count}</div>
              <div className="flex items-center gap-0.5 text-[10px] font-semibold text-[#8F5B0F] tabular-nums">
                <Star className="h-2.5 w-2.5 fill-[#E8B94F] text-[#E8B94F]" />
                {i.rating.toFixed(1)}
              </div>
            </div>
          );
        },
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: (i) => (
          <StatusLabel
            label={i.status}
            tone={
              i.status === 'Active'
                ? 'success'
                : i.status === 'On Leave'
                  ? 'warning'
                  : 'neutral'
            }
          />
        ),
      },
      {
        header: 'Actions',
        id: 'actions',
        cell: (i) => (
          <div className="flex items-center gap-0.5" onClick={(ev) => ev.stopPropagation()}>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={`View ${i.name}`}
              title="View profile"
              onClick={() => navigate(`/instructors/${i.id}`)}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={`Edit ${i.name}`}
              title="Edit instructor"
              onClick={() => {
                setEditingInstructor(i);
                setFormOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={isInstructorActive(i) ? `Deactivate ${i.name}` : `Activate ${i.name}`}
              title={isInstructorActive(i) ? 'Mark inactive' : 'Activate instructor'}
              onClick={() => setStatusTarget(i)}
            >
              <Power
                className={`h-3.5 w-3.5 ${
                  isInstructorActive(i) ? 'text-[#8F5B0F]' : 'text-[#22664E]'
                }`}
              />
            </Button>
          </div>
        ),
      },
    ],
    [learners, navigate],
  );

  const visibleLeaves = useMemo(
    () =>
      leaveRequests.filter((lv) => leaveFilter === 'all' || lv.status === leaveFilter),
    [leaveRequests, leaveFilter],
  );

  const handleLeaveDecision = (lv: LeaveRequest, status: 'Approved' | 'Declined') => {
    const res = updateLeaveStatus(lv.id, status);
    if (!res.ok && res.conflicts && res.conflicts.length > 0) {
      setLeaveConflictModal({
        leave: lv,
        conflicts: res.conflicts,
        message: res.error ?? 'Overlapping bookings detected.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Instructor Directory"
        subtitle="Manage driving coaches, Car & Two-Wheeler qualifications, weekly shifts, schedules, and leave approvals."
        actions={
          <>
            <Button variant="secondary" onClick={handleRefresh} aria-label="Refresh instructors">
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Button variant="secondary" onClick={() => setLeaveOpen(true)}>
              <Calendar className="h-4 w-4" /> Apply Leave
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingInstructor(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Instructor
            </Button>
          </>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total Instructors"
          value={stats.total}
          icon={<Users className="h-4 w-4" />}
          accentBg="bg-[#F2EEF7]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Active"
          value={stats.active}
          icon={<UserCheck className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="On Leave"
          value={stats.onLeave}
          icon={<Calendar className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <StatCard
          label="Inactive"
          value={stats.inactive}
          icon={<UserMinus className="h-4 w-4" />}
          accentBg="bg-[#EFEAE0]"
          accentColor="text-[#5B5560]"
        />
        <div className="col-span-2 lg:col-span-1 grid">
          <StatCard
            label="Avg. Rating"
            value={Math.round(stats.avgRating * 10)}
            format={(n) => (Math.round(n) / 10).toFixed(1)}
            icon={<Star className="h-4 w-4" />}
            accentBg="bg-[#FCECD2]"
            accentColor="text-[#8F5B0F]"
          />
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          active={statusFilter}
          onChange={(id) => setStatusFilter(id as StatusFilter)}
          tabs={[
            { id: 'all', label: 'All', count: stats.total },
            { id: 'Active', label: 'Active', count: stats.active },
            { id: 'On Leave', label: 'On Leave', count: stats.onLeave },
            { id: 'Inactive', label: 'Inactive', count: stats.inactive },
          ]}
        />
      </div>

      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B9699]" />
            <input
              type="text"
              aria-label="Search instructors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, phone, licence, or skill..."
              className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] py-2 pl-9 pr-3 text-xs text-[#29242F] placeholder:text-[#9B9699] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by driving skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value as SkillFilter)}
            className="rounded-xl border border-[#EAE5DC] bg-white px-3 py-2 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
          >
            <option value="all">All Skills</option>
            <option value="Car">Car (Any)</option>
            <option value="Two-Wheeler">Two-Wheeler</option>
            <option value="Automatic">Automatic</option>
            <option value="Manual">Manual</option>
            <option value="Dual-Control EV">Dual-Control EV</option>
          </select>

          <select
            aria-label="Sort instructors"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-xl border border-[#EAE5DC] bg-white px-3 py-2 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
          >
            <option value="default">Sort: Featured</option>
            <option value="name-asc">Name (A–Z)</option>
            <option value="exp-desc">Most Experienced</option>
            <option value="learners-desc">Most Learners</option>
            <option value="rating-desc">Highest Rated</option>
          </select>

          <Button
            size="sm"
            variant="ghost"
            disabled={!hasFilters}
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setSkillFilter('all');
              setSortBy('default');
            }}
          >
            Clear
          </Button>
        </div>
      </Card>

      {/* Instructor Directory Table */}
      {isRefreshing ? (
        <Card>
          <SkeletonRows count={5} />
        </Card>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={6}
          emptyTitle="No instructors found"
          emptyDescription="Try clearing your filters or add a new driving instructor to get started."
          onRowClick={(i) => navigate(`/instructors/${i.id}`)}
        />
      )}

      {/* Leave Management Queue */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Leave Requests & Approval Queue
            </h2>
            <p className="text-xs text-[#77717B]">
              Approving leave automatically checks for overlapping lesson bookings before updating schedules.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Tabs
              active={leaveFilter}
              onChange={(id) => setLeaveFilter(id as 'all' | LeaveRequest['status'])}
              tabs={[
                { id: 'all', label: 'All', count: leaveRequests.length },
                {
                  id: 'Pending',
                  label: 'Pending',
                  count: leaveRequests.filter((l) => l.status === 'Pending').length,
                },
                {
                  id: 'Approved',
                  label: 'Approved',
                  count: leaveRequests.filter((l) => l.status === 'Approved').length,
                },
              ]}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {visibleLeaves.length === 0 ? (
            <div className="rounded-xl bg-[#FAF7ED] py-6 text-center text-xs text-[#77717B]">
              No leave requests matching this filter.
            </div>
          ) : (
            visibleLeaves.map((lv) => {
              const inst = instructors.find((i) => i.id === lv.instructorId);
              const conflicts =
                lv.status === 'Pending'
                  ? findConflictingBookingsForLeave(
                      bookings,
                      lv.instructorId,
                      lv.startDate,
                      lv.endDate,
                    )
                  : [];
              return (
                <div
                  key={lv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 text-xs"
                >
                  <div className="flex items-start gap-3">
                    <Avatar src={inst?.avatarUrl} name={inst?.name ?? 'Instructor'} size="sm" />
                    <div>
                      <button
                        type="button"
                        onClick={() => inst && navigate(`/instructors/${inst.id}`)}
                        className="font-bold text-[#29242F] hover:text-[#49365F] hover:underline cursor-pointer"
                      >
                        {inst?.name ?? 'Instructor'}
                      </button>
                      <div className="text-[#5B5560] tabular-nums">
                        {formatShortDate(lv.startDate)}
                        {lv.endDate !== lv.startDate ? ` → ${formatShortDate(lv.endDate)}` : ''} ·{' '}
                        {lv.reason}
                      </div>
                      {conflicts.length > 0 && (
                        <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#FCECD2] px-2 py-0.5 text-[10.5px] font-semibold text-[#8F5B0F]">
                          <AlertTriangle className="h-3 w-3" />
                          {conflicts.length} overlapping booking(s) must be reassigned first
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusLabel
                      label={lv.status}
                      tone={
                        lv.status === 'Approved'
                          ? 'success'
                          : lv.status === 'Declined'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                    {lv.status === 'Pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleLeaveDecision(lv, 'Approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleLeaveDecision(lv, 'Declined')}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <InstructorFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingInstructor(null);
        }}
        instructor={editingInstructor}
      />

      <ApplyLeaveModal open={leaveOpen} onClose={() => setLeaveOpen(false)} />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title={
          statusTarget && isInstructorActive(statusTarget)
            ? `Deactivate ${statusTarget.name}?`
            : `Activate ${statusTarget?.name}?`
        }
        description={
          statusTarget && isInstructorActive(statusTarget)
            ? 'Inactive instructors are blocked from receiving new lesson bookings. All historical lesson records and learner associations remain safely preserved.'
            : 'Activating this instructor allows new lesson assignments based on their availability and vehicle qualifications.'
        }
        confirmLabel={
          statusTarget && isInstructorActive(statusTarget) ? 'Deactivate' : 'Activate'
        }
        tone={statusTarget && isInstructorActive(statusTarget) ? 'primary' : 'primary'}
        onConfirm={() => {
          if (!statusTarget) return;
          toggleInstructorStatus(
            statusTarget.id,
            isInstructorActive(statusTarget) ? 'Inactive' : 'Active',
          );
          setStatusTarget(null);
        }}
      />

      <Modal
        open={Boolean(leaveConflictModal)}
        onClose={() => setLeaveConflictModal(null)}
        title="Leave Approval Blocked — Booking Conflicts"
        subtitle="Resolve or reassign these active lessons before approving this leave request."
      >
        {leaveConflictModal && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-[#8C2F2A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{leaveConflictModal.message}</span>
            </div>
            <div className="space-y-2">
              {leaveConflictModal.conflicts.map((b) => {
                const l = learners.find((x) => x.id === b.learnerId);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-white p-3"
                  >
                    <div>
                      <div className="font-bold text-[#29242F]">{l?.name ?? 'Learner'}</div>
                      <div className="text-[#77717B] tabular-nums">
                        {formatShortDate(b.date)} · {formatTime12h(b.startTime)}–
                        {formatTime12h(b.endTime)} · {b.lessonType}
                      </div>
                    </div>
                    <StatusLabel label={b.status} tone="info" />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setLeaveConflictModal(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const instId = leaveConflictModal.leave.instructorId;
                  setLeaveConflictModal(null);
                  navigate(`/instructors/${instId}`);
                }}
              >
                Open Instructor Schedule
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
