import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bike,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  GraduationCap,
  IndianRupee,
  LayoutGrid,
  List,
  PauseCircle,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Course, CourseVehicleType } from '../../types';
import {
  canDeleteCourse,
  formatCourseFee,
  getCourseEnrollmentBreakdown,
  isCourseActive,
} from '../../utils/domain';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Modal,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { CourseFormModal } from './CourseFormModal';

type SortOption = 'default' | 'name-asc' | 'fee-asc' | 'fee-desc' | 'lessons-desc' | 'enrolled-desc';

const CARDS_PAGE_SIZE = 6;

const vehicleIcon = (type: CourseVehicleType) =>
  type === 'Two-Wheeler' ? <Bike className="h-5 w-5" /> : <Car className="h-5 w-5" />;

export const CoursesPage: React.FC = () => {
  const { courses, learners, toggleCourseStatus, deleteCourse } = useApp();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [vehicleFilter, setVehicleFilter] = useState<'all' | CourseVehicleType>('all');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'Package' | 'Per Lesson'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [cardPage, setCardPage] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Course | null>(null);

  const handleRefresh = () => {
    setLoadError(null);
    setIsLoading(true);
    window.setTimeout(() => setIsLoading(false), 380);
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setVehicleFilter('all');
    setPricingFilter('all');
    setSortBy('default');
    setSearch('');
    setCardPage(0);
  };

  const hasActiveFilters =
    statusFilter !== 'all' ||
    vehicleFilter !== 'all' ||
    pricingFilter !== 'all' ||
    sortBy !== 'default' ||
    search.trim() !== '';

  const stats = useMemo(() => {
    const activeCount = courses.filter((c) => isCourseActive(c)).length;
    const inactiveCount = courses.length - activeCount;
    const totalEnrolled = courses.reduce((sum, c) => sum + c.enrolledCount, 0);
    const packageCourses = courses.filter((c) => (c.pricingType ?? 'Package') === 'Package');
    const avgFee =
      packageCourses.length > 0
        ? Math.round(packageCourses.reduce((sum, c) => sum + c.fee, 0) / packageCourses.length)
        : 0;
    return {
      total: courses.length,
      active: activeCount,
      inactive: inactiveCount,
      totalEnrolled,
      avgFee,
    };
  }, [courses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = courses.filter((c) => {
      const isActive = isCourseActive(c);
      if (statusFilter === 'Active' && !isActive) return false;
      if (statusFilter === 'Inactive' && isActive) return false;
      if (vehicleFilter !== 'all' && c.vehicleType !== vehicleFilter) return false;
      if (pricingFilter !== 'all' && (c.pricingType ?? 'Package') !== pricingFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.code} ${c.description} ${c.vehicleType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'name-asc') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'fee-asc') return [...list].sort((a, b) => a.fee - b.fee);
    if (sortBy === 'fee-desc') return [...list].sort((a, b) => b.fee - a.fee);
    if (sortBy === 'lessons-desc') return [...list].sort((a, b) => b.totalLessons - a.totalLessons);
    if (sortBy === 'enrolled-desc') return [...list].sort((a, b) => b.enrolledCount - a.enrolledCount);
    return list;
  }, [courses, statusFilter, vehicleFilter, pricingFilter, sortBy, search]);

  const cardPageCount = Math.max(1, Math.ceil(filtered.length / CARDS_PAGE_SIZE));
  const safeCardPage = Math.min(cardPage, cardPageCount - 1);
  const paginatedCards = filtered.slice(
    safeCardPage * CARDS_PAGE_SIZE,
    safeCardPage * CARDS_PAGE_SIZE + CARDS_PAGE_SIZE,
  );

  const deleteCheck = deleteTarget ? canDeleteCourse(deleteTarget.id, learners) : null;

  const columns = useMemo<DataTableColumn<Course>[]>(
    () => [
      {
        header: 'Course',
        accessorKey: 'name',
        cell: (c) => (
          <div className="flex items-center gap-2.5 min-w-[180px] max-w-[240px]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2EEF7] text-[#49365F]">
              {c.vehicleType === 'Two-Wheeler' ? (
                <Bike className="h-4 w-4" />
              ) : (
                <Car className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-[#29242F] truncate">{c.name}</div>
              <div className="text-[10.5px] font-mono text-[#77717B]">{c.code}</div>
            </div>
          </div>
        ),
      },
      {
        header: 'Price',
        accessorKey: 'fee',
        cell: (c) => (
          <div className="whitespace-nowrap">
            <div className="text-xs font-bold tabular-nums text-[#29242F]">
              {formatCourseFee(c.fee, {
                currency: c.currency ?? 'INR',
                pricingType: c.pricingType,
              })}
            </div>
            <div className="text-[10.5px] text-[#77717B]">{c.pricingType ?? 'Package'}</div>
          </div>
        ),
      },
      {
        header: 'Lessons',
        accessorKey: 'totalLessons',
        cell: (c) => (
          <span className="text-xs tabular-nums whitespace-nowrap text-[#4B4552]">
            {c.pricingType === 'Per Lesson' ? 'Flexible' : `${c.totalLessons} lessons`}
          </span>
        ),
      },
      {
        header: 'Duration',
        accessorKey: 'lessonMinutes',
        cell: (c) => (
          <span className="text-xs tabular-nums whitespace-nowrap text-[#77717B]">
            {c.lessonMinutes} min
          </span>
        ),
      },
      {
        header: 'Vehicle Type',
        accessorKey: 'vehicleType',
        cell: (c) => <span className="text-xs whitespace-nowrap text-[#4B4552]">{c.vehicleType}</span>,
      },
      {
        header: 'Enrolled',
        accessorKey: 'enrolledCount',
        cell: (c) => {
          const breakdown = getCourseEnrollmentBreakdown(c.id, learners);
          return (
            <div className="whitespace-nowrap">
              <div className="text-xs font-semibold tabular-nums text-[#29242F]">
                {c.enrolledCount}
              </div>
              {breakdown.active > 0 && (
                <div className="text-[10.5px] text-[#77717B] tabular-nums">
                  {breakdown.active} active
                </div>
              )}
            </div>
          );
        },
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: (c) => (
          <StatusLabel
            label={isCourseActive(c) ? 'Active' : c.status}
            tone={isCourseActive(c) ? 'success' : 'neutral'}
          />
        ),
      },
      {
        header: 'Actions',
        id: 'actions',
        cell: (c) => (
          <div className="flex items-center gap-0.5" onClick={(ev) => ev.stopPropagation()}>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={`View ${c.name}`}
              title="View details"
              onClick={() => navigate(`/courses/${c.id}`)}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={`Edit ${c.name}`}
              title="Edit course"
              onClick={() => {
                setEditingCourse(c);
                setFormOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={isCourseActive(c) ? `Deactivate ${c.name}` : `Activate ${c.name}`}
              title={isCourseActive(c) ? 'Deactivate course' : 'Activate course'}
              onClick={() => setToggleTarget(c)}
            >
              <Power
                className={`h-3.5 w-3.5 ${
                  isCourseActive(c) ? 'text-[#8F5B0F]' : 'text-[#22664E]'
                }`}
              />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              aria-label={`Delete ${c.name}`}
              title="Delete course"
              onClick={() => setDeleteTarget(c)}
            >
              <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" />
            </Button>
          </div>
        ),
      },
    ],
    [learners, navigate],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Course Management"
        subtitle="Manage driving programs, pricing snapshots, lesson structure, and active enrollment availability."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleRefresh}
              disabled={isLoading}
              aria-label="Refresh courses"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingCourse(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Course
            </Button>
          </>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total Courses"
          value={stats.total}
          icon={<GraduationCap className="h-4 w-4" />}
          accentBg="bg-[#F2EEF7]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Active"
          value={stats.active}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Inactive"
          value={stats.inactive}
          icon={<PauseCircle className="h-4 w-4" />}
          accentBg="bg-[#F3EFE6]"
          accentColor="text-[#5B5560]"
        />
        <StatCard
          label="Total Enrolled"
          value={stats.totalEnrolled}
          icon={<Users className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <div className="col-span-2 lg:col-span-1 grid">
          <StatCard
            label="Avg. Package Fee"
            value={stats.avgFee}
            format={(n) => formatCourseFee(Math.round(n), { currency: 'INR' })}
            icon={<IndianRupee className="h-4 w-4" />}
            accentBg="bg-[#FCECD2]"
            accentColor="text-[#8F5B0F]"
          />
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D66B65]/40 bg-[#FAE2E0] px-4 py-3 text-xs text-[#9C3B36]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* Status Tabs & View Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          active={statusFilter}
          onChange={(id) => {
            setStatusFilter(id as typeof statusFilter);
            setCardPage(0);
          }}
          tabs={[
            { id: 'all', label: 'All', count: courses.length },
            { id: 'Active', label: 'Active', count: stats.active },
            { id: 'Inactive', label: 'Inactive', count: stats.inactive },
          ]}
        />

        <div className="inline-flex items-center self-start rounded-xl bg-[#F0EBDD] p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            aria-label="Cards view"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              viewMode === 'cards' ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#6A6370]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            aria-label="Table view"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              viewMode === 'table' ? 'bg-white text-[#29242F] shadow-sm' : 'text-[#6A6370]'
            }`}
          >
            <List className="h-3.5 w-3.5" /> Table
          </button>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="relative md:col-span-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77717B]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCardPage(0);
              }}
              placeholder="Search courses, code, description..."
              aria-label="Search courses"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 pl-9 pr-3 text-sm text-[#29242F] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={vehicleFilter}
              onChange={(e) => {
                setVehicleFilter(e.target.value as typeof vehicleFilter);
                setCardPage(0);
              }}
              aria-label="Filter by vehicle type"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Vehicle Types</option>
              <option value="Two-Wheeler">Two-Wheeler</option>
              <option value="Automatic">Automatic</option>
              <option value="Manual">Manual</option>
              <option value="Dual-Control EV">Dual-Control EV</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={pricingFilter}
              onChange={(e) => {
                setPricingFilter(e.target.value as typeof pricingFilter);
                setCardPage(0);
              }}
              aria-label="Filter by pricing type"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Pricing</option>
              <option value="Package">Package</option>
              <option value="Per Lesson">Per Lesson</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort courses"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="default">Sort: Featured</option>
              <option value="name-asc">Name (A–Z)</option>
              <option value="fee-asc">Fee (Low–High)</option>
              <option value="fee-desc">Fee (High–Low)</option>
              <option value="lessons-desc">Most Lessons</option>
              <option value="enrolled-desc">Most Enrolled</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <Button size="sm" variant="ghost" disabled={!hasActiveFilters} onClick={resetFilters}>
              Clear
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Content */}
      {isLoading ? (
        <Card>
          <SkeletonRows count={5} />
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-5 w-5" />}
          title="No matching courses"
          description="Adjust your search or filters, or create a new driving course."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingCourse(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Course
              </Button>
            )
          }
        />
      ) : viewMode === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={6}
          onRowClick={(c) => navigate(`/courses/${c.id}`)}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginatedCards.map((c) => {
              const active = isCourseActive(c);
              const breakdown = getCourseEnrollmentBreakdown(c.id, learners);
              return (
                <Card
                  key={c.id}
                  className="flex flex-col justify-between gap-4 transition-shadow hover:shadow-[0_6px_22px_rgba(73,54,95,0.08)]"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            active
                              ? 'bg-[#F2EEF7] text-[#49365F]'
                              : 'bg-[#F3EFE6] text-[#77717B]'
                          }`}
                        >
                          {vehicleIcon(c.vehicleType)}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-[#29242F] truncate">
                            {c.name}
                          </h3>
                          <p className="text-[11px] font-mono text-[#77717B]">
                            {c.code} · {c.vehicleType}
                          </p>
                        </div>
                      </div>
                      <StatusLabel
                        label={active ? 'Active' : c.status}
                        tone={active ? 'success' : 'neutral'}
                      />
                    </div>

                    <p className="text-xs text-[#5B5560] line-clamp-2 min-h-[32px]">
                      {c.description}
                    </p>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF7ED] p-3 text-center text-xs">
                      <div>
                        <div className="font-bold tabular-nums text-[#29242F]">
                          {formatCourseFee(c.fee, {
                            currency: c.currency ?? 'INR',
                          })}
                        </div>
                        <div className="text-[10px] text-[#77717B]">
                          {c.pricingType === 'Per Lesson' ? 'Per lesson' : 'Package fee'}
                        </div>
                      </div>
                      <div>
                        <div className="font-bold tabular-nums text-[#29242F]">
                          {c.pricingType === 'Per Lesson' ? 'Flexible' : c.totalLessons}
                        </div>
                        <div className="text-[10px] text-[#77717B]">
                          {c.pricingType === 'Per Lesson' ? 'Bookings' : 'Lessons'}
                        </div>
                      </div>
                      <div>
                        <div className="font-bold tabular-nums text-[#29242F]">
                          {c.lessonMinutes}m
                        </div>
                        <div className="text-[10px] text-[#77717B]">Per session</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] text-[#5B5560]">
                      {(c.theoryClasses ?? 0) > 0 && (
                        <StatusLabel label={`${c.theoryClasses} theory`} tone="purple" />
                      )}
                      {(c.simulatorSessions ?? 0) > 0 && (
                        <StatusLabel label={`${c.simulatorSessions} simulator`} tone="info" />
                      )}
                      {c.licenceAssistance && (
                        <StatusLabel label="Licence assist" tone="warning" />
                      )}
                      {c.pickupAvailable && <StatusLabel label="Pickup" tone="success" />}
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-[#F1ECE2] pt-3">
                    <div className="flex items-center justify-between text-xs text-[#77717B]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="h-3.5 w-3.5" /> {c.enrolledCount} enrolled
                        {breakdown.active > 0 ? ` (${breakdown.active} active)` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5" /> {c.durationWeeks}w
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/courses/${c.id}`)}
                      >
                        View Details
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          aria-label={`Edit ${c.name}`}
                          title="Edit course"
                          onClick={() => {
                            setEditingCourse(c);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          aria-label={active ? `Deactivate ${c.name}` : `Activate ${c.name}`}
                          title={active ? 'Deactivate course' : 'Activate course'}
                          onClick={() => setToggleTarget(c)}
                        >
                          <Power
                            className={`h-3.5 w-3.5 ${
                              active ? 'text-[#8F5B0F]' : 'text-[#22664E]'
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="px-2"
                          aria-label={`Delete ${c.name}`}
                          title="Delete course"
                          onClick={() => setDeleteTarget(c)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {cardPageCount > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-[#EAE5DC] bg-white px-4 py-2.5 text-xs text-[#77717B]">
              <span className="tabular-nums">
                Page {safeCardPage + 1} of {cardPageCount} · {filtered.length} courses
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safeCardPage === 0}
                  onClick={() => setCardPage((p) => Math.max(0, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={safeCardPage >= cardPageCount - 1}
                  onClick={() => setCardPage((p) => Math.min(cardPageCount - 1, p + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      <CourseFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingCourse(null);
        }}
        course={editingCourse}
      />

      {/* Activate / Deactivate Confirmation */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => {
          if (!toggleTarget) return;
          toggleCourseStatus(toggleTarget.id, isCourseActive(toggleTarget) ? 'Inactive' : 'Active');
        }}
        title={
          toggleTarget && isCourseActive(toggleTarget)
            ? `Deactivate "${toggleTarget.name}"?`
            : `Activate "${toggleTarget?.name ?? ''}"?`
        }
        description={
          toggleTarget && isCourseActive(toggleTarget)
            ? 'Deactivating stops new enrollments for this course immediately. Existing enrolled learners and their agreed fee snapshots remain intact.'
            : 'Activating reopens this course for new learner enrollments and enquiry conversions.'
        }
        confirmLabel={
          toggleTarget && isCourseActive(toggleTarget) ? 'Deactivate Course' : 'Activate Course'
        }
        tone={toggleTarget && isCourseActive(toggleTarget) ? 'danger' : 'primary'}
      />

      {/* Safe Delete Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name ?? ''}"`}
        maxWidth="max-w-md"
      >
        {deleteTarget && deleteCheck && (
          <div className="space-y-4">
            {!deleteCheck.allowed ? (
              <>
                <div className="flex items-start gap-2.5 rounded-xl bg-[#FCECD2] border border-[#E7A943]/40 p-3.5 text-xs text-[#8F5B0F]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">Deletion prevented</div>
                    <p>{deleteCheck.reason}</p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                    Close
                  </Button>
                  {isCourseActive(deleteTarget) && (
                    <Button
                      variant="primary"
                      onClick={() => {
                        toggleCourseStatus(deleteTarget.id, 'Inactive');
                        setDeleteTarget(null);
                      }}
                    >
                      Deactivate Instead
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-[#5B5560]">
                  Are you sure you want to permanently remove <strong>{deleteTarget.name}</strong>{' '}
                  ({deleteTarget.code})? No active or frozen enrollments depend on this course.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      deleteCourse(deleteTarget.id);
                      setDeleteTarget(null);
                    }}
                  >
                    Delete Course
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
