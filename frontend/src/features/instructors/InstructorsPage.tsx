import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserCheck,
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
type ShiftFilter = 'all' | 'Morning' | 'Afternoon' | 'Evening' | 'Full Day';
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
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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
    return { total: instructors.length, active, onLeave };
  }, [instructors]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (skillFilter !== 'all' ? 1 : 0) +
    (shiftFilter !== 'all' ? 1 : 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = instructors.filter((inst) => {
      if (statusFilter !== 'all' && inst.status !== statusFilter) return false;
      if (skillFilter === 'Car') {
        if (!getInstructorVehicleCategories(inst).includes('Car')) return false;
      } else if (skillFilter !== 'all') {
        if (!inst.vehicleSkills.includes(skillFilter)) return false;
      }
      if (shiftFilter !== 'all') {
        const shiftText = `${inst.shiftLabel ?? ''} ${summarizeWorkingShift(inst.workingHours)}`.toLowerCase();
        if (!shiftText.includes(shiftFilter.toLowerCase())) return false;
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
  }, [instructors, learners, search, statusFilter, skillFilter, shiftFilter, sortBy]);

  const hasFilters = activeFilterCount > 0 || sortBy !== 'default' || search.trim() !== '';

  const columns: DataTableColumn<Instructor>[] = useMemo(
    () => [
      {
        header: 'Instructor',
        accessorKey: 'name',
        cell: (i) => (
          <div className="flex items-center gap-2.5 min-w-[160px]">
            <Avatar src={i.avatarUrl} name={i.name} size="sm" />
            <span className="text-xs font-bold text-[#29242F] whitespace-nowrap">{i.name}</span>
          </div>
        ),
      },
      {
        header: 'Skills',
        id: 'skills',
        cell: (i) => {
          const cats = getInstructorVehicleCategories(i);
          return (
            <div className="flex flex-wrap gap-1">
              {cats.map((c) => (
                <span
                  key={c}
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                    c === 'Two-Wheeler'
                      ? 'bg-[#FCECD2] text-[#8F5B0F]'
                      : 'bg-[#F2EEF7] text-[#49365F]'
                  }`}
                >
                  {c}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        header: 'Shift',
        id: 'shift',
        cell: (i) => (
          <span className="text-xs text-[#4B4552] whitespace-nowrap">
            {i.shiftLabel ?? summarizeWorkingShift(i.workingHours)}
          </span>
        ),
      },
      {
        header: 'Learners',
        id: 'learners',
        cell: (i) => (
          <span className="text-xs font-semibold tabular-nums text-[#29242F]">
            {learners.filter((l) => l.instructorId === i.id).length}
          </span>
        ),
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
        cell: (i) => {
          const menuOpen = openMenuId === i.id;
          return (
            <div
              className="relative flex items-center gap-1.5 whitespace-nowrap"
              onClick={(ev) => ev.stopPropagation()}
            >
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate(`/instructors/${i.id}`)}
              >
                View
              </Button>
              <div className="relative">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`More actions for ${i.name}`}
                  onClick={() => setOpenMenuId(menuOpen ? null : i.id)}
                >
                  More <ChevronDown className="h-3.5 w-3.5" />
                </Button>
                {menuOpen && (
                  <div className="absolute right-0 mt-1 w-40 rounded-xl border border-[#EAE5DC] bg-white p-1 shadow-lg z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setEditingInstructor(i);
                        setFormOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#29242F] hover:bg-[#FAF7ED] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#5B5560]" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setLeaveOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#29242F] hover:bg-[#FAF7ED] cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#5B5560]" /> Apply Leave
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setStatusTarget(i);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#29242F] hover:bg-[#FAF7ED] cursor-pointer"
                    >
                      <Power
                        className={`h-3.5 w-3.5 ${
                          isInstructorActive(i) ? 'text-[#8F5B0F]' : 'text-[#22664E]'
                        }`}
                      />
                      {isInstructorActive(i) ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        },
      },
    ],
    [learners, navigate, openMenuId],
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
    <div className="space-y-5" onClick={() => openMenuId && setOpenMenuId(null)}>
      <PageHeader
        title="Instructors"
        subtitle="Manage driving coaches, skills, shifts, and leave."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditingInstructor(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Instructor
          </Button>
        }
      />

      {/* Focused 3-Card Summary Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
      </div>

      {/* Single Compact Search + Filters + Sort Toolbar */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B9699]" />
            <input
              type="text"
              aria-label="Search instructors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search instructors..."
              className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] py-2 pl-9 pr-3 text-xs text-[#29242F] placeholder:text-[#9B9699] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="relative">
            <Button
              size="sm"
              variant={activeFilterCount > 0 ? 'primary' : 'secondary'}
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            {filtersOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#EAE5DC] bg-white p-4 shadow-xl space-y-3 z-30">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5B5560]">Status</label>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5B5560]">Skill</label>
                  <select
                    aria-label="Filter by driving skill"
                    value={skillFilter}
                    onChange={(e) => setSkillFilter(e.target.value as SkillFilter)}
                    className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
                  >
                    <option value="all">All Skills</option>
                    <option value="Car">Car (Any)</option>
                    <option value="Two-Wheeler">Two-Wheeler</option>
                    <option value="Automatic">Automatic</option>
                    <option value="Manual">Manual</option>
                    <option value="Dual-Control EV">Dual-Control EV</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5B5560]">Shift</label>
                  <select
                    aria-label="Filter by shift"
                    value={shiftFilter}
                    onChange={(e) => setShiftFilter(e.target.value as ShiftFilter)}
                    className="w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-2.5 py-1.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
                  >
                    <option value="all">All Shifts</option>
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                    <option value="Full Day">Full Day</option>
                  </select>
                </div>
                <div className="flex justify-between pt-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setStatusFilter('all');
                      setSkillFilter('all');
                      setShiftFilter('all');
                    }}
                  >
                    Reset
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => setFiltersOpen(false)}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>

          <select
            aria-label="Sort instructors"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="h-8 rounded-xl border border-[#EAE5DC] bg-white px-2.5 text-xs text-[#29242F] focus:border-[#49365F] focus:outline-none"
          >
            <option value="default">Sort: Featured</option>
            <option value="name-asc">Name (A–Z)</option>
            <option value="exp-desc">Most Experienced</option>
            <option value="learners-desc">Most Learners</option>
            <option value="rating-desc">Highest Rated</option>
          </select>

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh instructors"
            title="Refresh"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          {hasFilters && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setSkillFilter('all');
                setShiftFilter('all');
                setSortBy('default');
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </Card>

      {/* Clean Instructor Table */}
      {isRefreshing ? (
        <Card>
          <SkeletonRows count={5} />
        </Card>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={8}
          emptyTitle="No instructors found"
          emptyDescription="Try clearing your filters or add a new driving instructor to get started."
          onRowClick={(i) => navigate(`/instructors/${i.id}`)}
        />
      )}

      {/* Compact Leave Management Section */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#29242F]">Leave Requests</h2>
            <p className="text-xs text-[#77717B]">
              Approving leave automatically checks for overlapping lesson bookings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button size="sm" variant="secondary" onClick={() => setLeaveOpen(true)}>
              <Calendar className="h-3.5 w-3.5" /> Apply Leave
            </Button>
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
        tone="primary"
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
