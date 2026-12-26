import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Eye,
  Inbox,
  LayoutGrid,
  List,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Enquiry, EnquiryStatus } from '../../types';
import { formatShortDate, getFollowUpUrgency } from '../../utils/domain';
import { TODAY_ISO } from '../../services/mockData';
import {
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  EmptyState,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { EnquiryFormModal } from './EnquiryFormModal';

const STATUS_TONE: Record<
  EnquiryStatus,
  'info' | 'warning' | 'purple' | 'success' | 'danger' | 'neutral'
> = {
  New: 'info',
  Contacted: 'warning',
  'Trial Scheduled': 'purple',
  'Trial Completed': 'success',
  Enrolled: 'success',
  Lost: 'danger',
};

export const EnquiriesPage: React.FC = () => {
  const { enquiries, courses } = useApp();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'all' | EnquiryStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | Enquiry['source']>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [followUpFilter, setFollowUpFilter] = useState<'all' | 'due' | 'upcoming'>('all');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEnquiry, setEditingEnquiry] = useState<Enquiry | null>(null);

  const handleRefresh = () => {
    setLoadError(null);
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
    }, 380);
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setSourceFilter('all');
    setCourseFilter('all');
    setFollowUpFilter('all');
    setSearch('');
  };

  const hasActiveFilters =
    statusFilter !== 'all' ||
    sourceFilter !== 'all' ||
    courseFilter !== 'all' ||
    followUpFilter !== 'all' ||
    search.trim() !== '';

  const counts = useMemo(() => {
    const dueCount = enquiries.filter((e) => {
      if (e.status === 'Enrolled' || e.status === 'Lost') return false;
      const u = getFollowUpUrgency(e.followUpDate, TODAY_ISO);
      return u === 'overdue' || u === 'today';
    }).length;
    return {
      total: enquiries.length,
      newLeads: enquiries.filter((e) => e.status === 'New').length,
      trials: enquiries.filter((e) => e.status === 'Trial Scheduled').length,
      due: dueCount,
      enrolled: enquiries.filter((e) => e.status === 'Enrolled').length,
    };
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && e.source !== sourceFilter) return false;
      if (courseFilter !== 'all' && e.interestedCourseId !== courseFilter) return false;
      if (followUpFilter !== 'all') {
        const urgency = getFollowUpUrgency(e.followUpDate, TODAY_ISO);
        if (followUpFilter === 'due' && urgency !== 'overdue' && urgency !== 'today') return false;
        if (followUpFilter === 'upcoming' && urgency !== 'upcoming') return false;
      }
      if (q) {
        const hay = `${e.name} ${e.phone} ${e.email} ${e.address ?? ''} ${e.notes} ${e.assignedTo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enquiries, statusFilter, sourceFilter, courseFilter, followUpFilter, search]);

  const columns = useMemo<DataTableColumn<Enquiry>[]>(
    () => [
      {
        header: 'Lead',
        accessorKey: 'name',
        cell: (e) => (
          <div className="min-w-[160px]">
            <div className="font-semibold text-[#29242F]">{e.name}</div>
            <div className="text-[11px] text-[#77717B] truncate max-w-[200px]">
              {e.email || 'No email recorded'}
            </div>
          </div>
        ),
      },
      {
        header: 'Phone',
        accessorKey: 'phone',
        cell: (e) => (
          <span className="text-xs tabular-nums whitespace-nowrap text-[#4B4552]">
            {e.phone}
          </span>
        ),
      },
      {
        header: 'Course',
        accessorKey: 'interestedCourseId',
        cell: (e) => {
          const c = courses.find((x) => x.id === e.interestedCourseId);
          return (
            <div className="min-w-[140px]">
              <div className="text-xs font-medium text-[#29242F]">{c?.name ?? 'General Course'}</div>
              {e.preferredVehicle && (
                <div className="text-[11px] text-[#77717B]">{e.preferredVehicle}</div>
              )}
            </div>
          );
        },
      },
      {
        header: 'Source',
        accessorKey: 'source',
        cell: (e) => <span className="text-xs text-[#5B5560] whitespace-nowrap">{e.source}</span>,
      },
      {
        header: 'Preferred Time',
        accessorKey: 'preferredTime',
        cell: (e) => (
          <span className="text-xs text-[#5B5560] whitespace-nowrap">
            {e.preferredTime || 'Flexible'}
          </span>
        ),
      },
      {
        header: 'Follow-up',
        accessorKey: 'followUpDate',
        cell: (e) => {
          const urgency = getFollowUpUrgency(e.followUpDate, TODAY_ISO);
          if (!e.followUpDate) return <span className="text-xs text-[#A39CA8]">—</span>;
          const badge =
            e.status === 'Enrolled' || e.status === 'Lost'
              ? null
              : urgency === 'overdue'
                ? { label: 'Overdue', tone: 'danger' as const }
                : urgency === 'today'
                  ? { label: 'Today', tone: 'warning' as const }
                  : null;
          return (
            <div className="flex flex-col gap-1 items-start">
              <span className="text-xs tabular-nums whitespace-nowrap text-[#29242F]">
                {formatShortDate(e.followUpDate)}
              </span>
              {badge && <StatusLabel label={badge.label} tone={badge.tone} />}
            </div>
          );
        },
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: (e) => <StatusLabel label={e.status} tone={STATUS_TONE[e.status]} />,
      },
      {
        header: 'Actions',
        id: 'actions',
        cell: (e) => (
          <div className="flex items-center gap-1" onClick={(ev) => ev.stopPropagation()}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => navigate(`/enquiries/${e.id}`)}
              aria-label={`View details for ${e.name}`}
            >
              <Eye className="h-3.5 w-3.5" /> View
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditingEnquiry(e);
                setFormOpen(true);
              }}
              aria-label={`Edit enquiry for ${e.name}`}
            >
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          </div>
        ),
      },
    ],
    [courses, navigate],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Enquiry Management"
        subtitle="Track prospective learners from initial contact and follow-up to trial booking and enrollment."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleRefresh}
              aria-label="Refresh enquiries"
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingEnquiry(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Enquiry
            </Button>
          </>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total Enquiries"
          value={counts.total}
          icon={<Users className="h-4 w-4" />}
          accentBg="bg-[#F2EEF7]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="New Leads"
          value={counts.newLeads}
          icon={<Inbox className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <StatCard
          label="Trials Scheduled"
          value={counts.trials}
          icon={<CalendarClock className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Follow-ups Due"
          value={counts.due}
          delta={counts.due > 0 ? 'Needs action' : 'All caught up'}
          deltaTone={counts.due > 0 ? 'warning' : 'success'}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#FCECD2]"
          accentColor="text-[#8F5B0F]"
        />
        <div className="col-span-2 lg:col-span-1 grid">
          <StatCard
            label="Enrolled"
            value={counts.enrolled}
            icon={<UserCheck className="h-4 w-4" />}
            accentBg="bg-[#DFF2EB]"
            accentColor="text-[#22664E]"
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

      {/* Status Tabs & View Mode */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          active={statusFilter}
          onChange={(id) => setStatusFilter(id as typeof statusFilter)}
          tabs={[
            { id: 'all', label: 'All', count: enquiries.length },
            { id: 'New', label: 'New', count: enquiries.filter((e) => e.status === 'New').length },
            {
              id: 'Contacted',
              label: 'Contacted',
              count: enquiries.filter((e) => e.status === 'Contacted').length,
            },
            {
              id: 'Trial Scheduled',
              label: 'Trial Sched.',
              count: enquiries.filter((e) => e.status === 'Trial Scheduled').length,
            },
            {
              id: 'Trial Completed',
              label: 'Trial Done',
              count: enquiries.filter((e) => e.status === 'Trial Completed').length,
            },
            {
              id: 'Enrolled',
              label: 'Enrolled',
              count: enquiries.filter((e) => e.status === 'Enrolled').length,
            },
            {
              id: 'Lost',
              label: 'Lost',
              count: enquiries.filter((e) => e.status === 'Lost').length,
            },
          ]}
        />

        <div className="inline-flex items-center self-start rounded-xl bg-[#F0EBDD] p-1 lg:self-auto">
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
        </div>
      </div>

      {/* Search & Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="relative md:col-span-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77717B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, notes..."
              aria-label="Search enquiries"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 pl-9 pr-3 text-sm text-[#29242F] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as typeof sourceFilter)}
              aria-label="Filter by source"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Sources</option>
              {(['Website', 'Referral', 'Walk-in', 'Social Media', 'Phone'] as Enquiry['source'][]).map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={followUpFilter}
              onChange={(e) => setFollowUpFilter(e.target.value as typeof followUpFilter)}
              aria-label="Filter by follow-up urgency"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">Any Follow-up</option>
              <option value="due">Overdue / Today</option>
              <option value="upcoming">Upcoming</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={!hasActiveFilters}
              onClick={resetFilters}
            >
              Clear
            </Button>
          </div>
        </div>
      </Card>

      {/* Content */}
      {isLoading ? (
        <Card>
          <SkeletonRows count={6} />
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="No matching enquiries"
          description="Try adjusting your search or filter selections, or add a new lead."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingEnquiry(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Enquiry
              </Button>
            )
          }
        />
      ) : viewMode === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={6}
          onRowClick={(e) => navigate(`/enquiries/${e.id}`)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((e) => {
            const course = courses.find((c) => c.id === e.interestedCourseId);
            const urgency = getFollowUpUrgency(e.followUpDate, TODAY_ISO);
            return (
              <Card key={e.id} className="flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#29242F]">{e.name}</h3>
                      <p className="text-xs text-[#77717B]">
                        {course?.name ?? 'General Course'} · {e.source}
                      </p>
                    </div>
                    <StatusLabel label={e.status} tone={STATUS_TONE[e.status]} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B5560]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="h-3 w-3" /> {e.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" /> {e.followUps.length} notes
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6E6774]">
                    <span>{e.preferredVehicle || 'Any vehicle'}</span>
                    <span>·</span>
                    <span>{e.preferredTime || 'Flexible'}</span>
                    {e.followUpDate && e.status !== 'Enrolled' && e.status !== 'Lost' && (
                      <StatusLabel
                        label={
                          urgency === 'overdue'
                            ? `Overdue (${formatShortDate(e.followUpDate)})`
                            : urgency === 'today'
                              ? 'Follow-up Today'
                              : `Follow-up ${formatShortDate(e.followUpDate)}`
                        }
                        tone={urgency === 'overdue' ? 'danger' : urgency === 'today' ? 'warning' : 'neutral'}
                      />
                    )}
                  </div>
                  {e.notes && <p className="text-xs text-[#6E6774] line-clamp-2">{e.notes}</p>}
                </div>
                <div className="flex items-center justify-between border-t border-[#F1ECE2] pt-3">
                  <span className="text-[11px] text-[#77717B]">Assigned: {e.assignedTo}</span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingEnquiry(e);
                        setFormOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/enquiries/${e.id}`)}
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <EnquiryFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEnquiry(null);
        }}
        enquiry={editingEnquiry}
      />
    </div>
  );
};
