import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bike,
  BookOpen,
  Car,
  CheckCircle2,
  Clock,
  FileBadge2,
  GraduationCap,
  IndianRupee,
  MapPin,
  Monitor,
  Pencil,
  Power,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Learner } from '../../types';
import {
  canDeleteCourse,
  computeCourseEffectiveFee,
  computeLearnerFinance,
  formatCourseFee,
  formatShortDate,
  getCourseEnrollmentBreakdown,
  isCourseActive,
} from '../../utils/domain';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  EmptyState,
  Modal,
  PageHeader,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { CourseFormModal } from './CourseFormModal';

export const CourseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { courses, learners, payments, toggleCourseStatus, deleteCourse } = useApp();

  const [tab, setTab] = useState<'overview' | 'pricing' | 'learners' | 'structure'>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [toggleOpen, setToggleOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [refresherCount, setRefresherCount] = useState(5);

  const course = courses.find((c) => c.id === id);

  const enrolledLearners = useMemo(
    () => (course ? learners.filter((l) => l.courseId === course.id) : []),
    [course, learners],
  );

  const breakdown = useMemo(
    () => (course ? getCourseEnrollmentBreakdown(course.id, learners) : null),
    [course, learners],
  );

  const deleteCheck = useMemo(
    () => (course ? canDeleteCourse(course.id, learners) : null),
    [course, learners],
  );

  const learnerColumns = useMemo<DataTableColumn<Learner>[]>(
    () => [
      {
        header: 'Learner',
        accessorKey: 'name',
        cell: (l) => (
          <div className="flex items-center gap-2.5 min-w-[160px]">
            <Avatar src={l.avatarUrl} name={l.name} size="sm" />
            <div>
              <div className="font-semibold text-[#29242F]">{l.name}</div>
              <div className="text-[11px] font-mono text-[#77717B]">{l.learnerCode ?? l.id}</div>
            </div>
          </div>
        ),
      },
      {
        header: 'Enrolled',
        accessorKey: 'enrollmentDate',
        cell: (l) => (
          <span className="text-xs tabular-nums text-[#77717B]">
            {formatShortDate(l.enrollmentDate)}
          </span>
        ),
      },
      {
        header: 'Agreed Fee Snapshot',
        id: 'agreedFee',
        cell: (l) => {
          const effectiveFee = computeCourseEffectiveFee(course, l);
          const differsFromCurrent = course && effectiveFee !== course.fee;
          return (
            <div className="flex flex-col items-start gap-0.5">
              <span className="text-xs font-bold tabular-nums text-[#29242F]">
                {formatCourseFee(effectiveFee, {
                  currency: course?.currency ?? 'INR',
                  pricingType: course?.pricingType,
                })}
              </span>
              {differsFromCurrent && (
                <StatusLabel label="Locked Snapshot" tone="info" />
              )}
            </div>
          );
        },
      },
      {
        header: 'Progress',
        id: 'progress',
        cell: (l) => {
          const pct = l.totalLessons > 0 ? Math.round((l.completedLessons / l.totalLessons) * 100) : 0;
          return (
            <div className="flex items-center gap-2 min-w-[100px]">
              <div className="h-1.5 flex-1 rounded-full bg-[#ECE7DA] overflow-hidden">
                <div className="h-full rounded-full bg-[#3D9877]" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-xs tabular-nums font-semibold">
                {l.completedLessons}/{l.totalLessons}
              </span>
            </div>
          );
        },
      },
      {
        header: 'Payment',
        id: 'payment',
        cell: (l) => {
          const effectiveFee = computeCourseEffectiveFee(course, l);
          const fin = computeLearnerFinance(payments, l.id, effectiveFee);
          return (
            <StatusLabel
              label={fin.status}
              tone={
                fin.status === 'Paid'
                  ? 'success'
                  : fin.status === 'Partially Paid'
                    ? 'warning'
                    : fin.status === 'Refunded'
                      ? 'purple'
                      : fin.status === 'Pending'
                        ? 'info'
                        : 'danger'
              }
            />
          );
        },
      },
      {
        header: 'Status',
        accessorKey: 'courseStatus',
        cell: (l) => (
          <StatusLabel
            label={l.courseStatus}
            tone={
              l.courseStatus === 'Active'
                ? 'success'
                : l.courseStatus === 'Completed'
                  ? 'info'
                  : l.courseStatus === 'Frozen'
                    ? 'purple'
                    : 'warning'
            }
          />
        ),
      },
    ],
    [course, payments],
  );

  if (!course || !breakdown || !deleteCheck) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Courses
        </button>
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Course not found"
          description="This course record does not exist or may have been removed."
          action={
            <Button variant="primary" onClick={() => navigate('/courses')}>
              Return to Course List
            </Button>
          }
        />
      </div>
    );
  }

  const active = isCourseActive(course);
  const perLessonEstimate =
    course.pricingType === 'Per Lesson'
      ? course.fee
      : Math.round(course.fee / Math.max(1, course.totalLessons));

  const structureWeeks = Array.from({ length: Math.max(1, course.durationWeeks) }, (_, idx) => {
    const start = Math.floor((idx * course.totalLessons) / Math.max(1, course.durationWeeks)) + 1;
    const end = Math.max(
      start,
      Math.floor(((idx + 1) * course.totalLessons) / Math.max(1, course.durationWeeks)),
    );
    const focusOptions = [
      'Vehicle controls, posture, steering & low-speed balance',
      'Urban lanes, signals, braking modulation & junction judgment',
      'Hill starts, reversing, tight parking & dense traffic drills',
      'Highway merging, night visibility & hazard anticipation',
      'RTO mock route rehearsals, examiner checklist & final assessment',
    ];
    return {
      week: idx + 1,
      lessonRange:
        course.pricingType === 'Per Lesson'
          ? 'On-demand custom focus'
          : `Lessons ${start}–${end}`,
      focus: focusOptions[Math.min(idx, focusOptions.length - 1)],
    };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/courses')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Courses
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Course
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setToggleOpen(true)}>
            <Power
              className={`h-3.5 w-3.5 ${active ? 'text-[#8F5B0F]' : 'text-[#22664E]'}`}
            />
            {active ? 'Deactivate' : 'Activate'}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" /> Delete
          </Button>
        </div>
      </div>

      {/* Hero Header Card */}
      <Card className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
              active ? 'bg-[#F2EEF7] text-[#49365F]' : 'bg-[#F3EFE6] text-[#77717B]'
            }`}
          >
            {course.vehicleType === 'Two-Wheeler' ? (
              <Bike className="h-7 w-7" />
            ) : (
              <Car className="h-7 w-7" />
            )}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-[#29242F]">{course.name}</h1>
              <span className="font-mono text-xs font-semibold text-[#49365F] bg-[#EDE6F5] px-2 py-0.5 rounded-md">
                {course.code}
              </span>
              <StatusLabel
                label={active ? 'Active' : course.status}
                tone={active ? 'success' : 'neutral'}
              />
            </div>
            <p className="mt-1 text-xs text-[#5B5560] max-w-2xl">{course.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#77717B]">
              <span>Vehicle: <strong className="text-[#29242F]">{course.vehicleType}</strong></span>
              <span>·</span>
              <span>Model: <strong className="text-[#29242F]">{course.pricingType ?? 'Package'}</strong></span>
              <span>·</span>
              <span className="tabular-nums">{course.lessonMinutes} min / lesson</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF7ED] border border-[#EAE5DC] px-5 py-3.5 text-left md:text-right shrink-0">
          <div className="text-[11px] font-semibold text-[#77717B]">Current Listed Fee</div>
          <div className="font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {formatCourseFee(course.fee, {
              currency: course.currency ?? 'INR',
              pricingType: course.pricingType,
            })}
          </div>
          {!active && (
            <div className="mt-1 text-[11px] font-semibold text-[#8F5B0F]">
              New enrollments paused
            </div>
          )}
        </div>
      </Card>

      {/* Required 4 Tabs */}
      <Tabs
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'pricing', label: 'Pricing' },
          { id: 'learners', label: 'Enrolled Learners', count: enrolledLearners.length },
          { id: 'structure', label: 'Course Structure' },
        ]}
      />

      {/* Tab 1: Overview */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Listed Fee"
              value={course.fee}
              format={(n) => formatCourseFee(Math.round(n), { currency: course.currency ?? 'INR' })}
              delta={course.pricingType === 'Per Lesson' ? 'Per lesson rate' : 'Full package'}
              deltaTone="neutral"
              icon={<IndianRupee className="h-4 w-4" />}
              accentBg="bg-[#FCECD2]"
              accentColor="text-[#8F5B0F]"
            />
            <StatCard
              label="Practical Lessons"
              value={course.totalLessons}
              delta={`${course.lessonMinutes} min each`}
              deltaTone="neutral"
              icon={<Clock className="h-4 w-4" />}
              accentBg="bg-[#F2EEF7]"
              accentColor="text-[#49365F]"
            />
            <StatCard
              label="Active Learners"
              value={breakdown.active}
              delta={`${breakdown.completed} completed`}
              deltaTone="success"
              icon={<Users className="h-4 w-4" />}
              accentBg="bg-[#DFF2EB]"
              accentColor="text-[#22664E]"
            />
            <StatCard
              label="Program Duration"
              value={course.durationWeeks}
              format={(n) => `${Math.round(n)} wks`}
              delta={`${course.vehicleType}`}
              deltaTone="neutral"
              icon={<GraduationCap className="h-4 w-4" />}
              accentBg="bg-[#DFECF6]"
              accentColor="text-[#2C5B7D]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2 space-y-3">
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Course Inclusions
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF7ED] p-3.5">
                  <BookOpen className="h-4 w-4 text-[#49365F] shrink-0" />
                  <div>
                    <div className="font-semibold text-[#29242F]">Theory Classes</div>
                    <div className="text-[#77717B] tabular-nums">
                      {(course.theoryClasses ?? 0) > 0
                        ? `${course.theoryClasses} classroom sessions`
                        : 'Not included'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF7ED] p-3.5">
                  <Monitor className="h-4 w-4 text-[#49365F] shrink-0" />
                  <div>
                    <div className="font-semibold text-[#29242F]">Simulator Sessions</div>
                    <div className="text-[#77717B] tabular-nums">
                      {(course.simulatorSessions ?? 0) > 0
                        ? `${course.simulatorSessions} guided sessions`
                        : 'Not included'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF7ED] p-3.5">
                  <FileBadge2 className="h-4 w-4 text-[#49365F] shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold text-[#29242F]">Licence Assistance</div>
                    <div className="text-[#77717B]">
                      {course.licenceAssistance
                        ? 'Included — RTO slots & paperwork'
                        : 'Not included'}
                    </div>
                  </div>
                  {course.licenceAssistance ? (
                    <CheckCircle2 className="h-4 w-4 text-[#3D9877] shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#A39CA8] shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF7ED] p-3.5">
                  <MapPin className="h-4 w-4 text-[#49365F] shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold text-[#29242F]">Pickup & Drop</div>
                    <div className="text-[#77717B]">
                      {course.pickupAvailable
                        ? 'Available within service area'
                        : 'Branch reporting only'}
                    </div>
                  </div>
                  {course.pickupAvailable ? (
                    <CheckCircle2 className="h-4 w-4 text-[#3D9877] shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#A39CA8] shrink-0" />
                  )}
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Enrollment Policy
              </h2>
              <div className="space-y-2.5 text-xs text-[#5B5560]">
                <div className="flex items-start gap-2 rounded-xl bg-[#FAF7ED] p-3">
                  <ShieldCheck className="h-4 w-4 text-[#3D9877] shrink-0 mt-0.5" />
                  <span>
                    Fee edits apply to new learners only. Existing enrollments keep their agreed
                    price snapshot.
                  </span>
                </div>
                <div className="rounded-xl bg-white border border-[#EAE5DC] p-3">
                  <div className="font-semibold text-[#29242F]">New Enrollments</div>
                  <div className="mt-1">
                    {active ? (
                      <StatusLabel label="Open for Enrollment" tone="success" />
                    ) : (
                      <StatusLabel label="Blocked — Course Inactive" tone="warning" />
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Pricing */}
      {tab === 'pricing' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#29242F]">Pricing Breakdown</h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Pricing Model</span>
                <strong className="text-[#29242F]">{course.pricingType ?? 'Package'}</strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Current Listed Fee</span>
                <strong className="tabular-nums text-[#29242F]">
                  {formatCourseFee(course.fee, {
                    currency: course.currency ?? 'INR',
                    pricingType: course.pricingType,
                  })}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Effective Rate / Lesson</span>
                <strong className="tabular-nums text-[#49365F]">
                  {formatCourseFee(perLessonEstimate, { currency: course.currency ?? 'INR' })}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Currency</span>
                <strong className="text-[#29242F]">{course.currency ?? 'INR'}</strong>
              </div>
            </div>

            {course.pricingType === 'Per Lesson' && (
              <div className="rounded-xl border border-[#E8B94F]/45 bg-[#F8EBC7]/35 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-[#382747]">Refresher Lesson Estimator</div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="refresher-count" className="text-[#5B5560]">
                    Lessons booked:
                  </label>
                  <input
                    id="refresher-count"
                    type="number"
                    min={1}
                    max={25}
                    value={refresherCount}
                    onChange={(e) => setRefresherCount(Math.max(1, Number(e.target.value) || 1))}
                    className="h-8 w-20 rounded-lg border border-[#EAE5DC] bg-white px-2 text-center font-semibold tabular-nums"
                  />
                </div>
                <div className="flex justify-between pt-1 border-t border-[#E8B94F]/30 font-bold text-[#29242F]">
                  <span>Estimated Total</span>
                  <span className="tabular-nums">
                    {formatCourseFee(refresherCount * course.fee, { currency: 'INR' })}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl bg-[#DFF2EB]/60 p-3 text-xs text-[#22664E]">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Updating the course price never overwrites agreed fees for learners already
                enrolled.
              </span>
            </div>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Fee Revision History
              </h2>
              <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                Update Price
              </Button>
            </div>

            {!course.feeHistory || course.feeHistory.length === 0 ? (
              <EmptyState
                icon={<IndianRupee className="h-5 w-5" />}
                title="No price changes recorded"
                description="When you update this course's listed fee, the previous and new rates are logged here automatically."
              />
            ) : (
              <div className="space-y-2.5">
                {course.feeHistory.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#29242F] tabular-nums">
                        {formatCourseFee(h.previousFee, { currency: course.currency ?? 'INR' })} →{' '}
                        {formatCourseFee(h.newFee, { currency: course.currency ?? 'INR' })}
                      </div>
                      <div className="text-[11px] text-[#77717B] mt-0.5">
                        {h.note || 'Price updated'}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-[#77717B] tabular-nums">
                      <div>{formatShortDate(h.changedAt)}</div>
                      <div>{h.changedBy}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: Enrolled Learners */}
      {tab === 'learners' && (
        <div className="space-y-4">
          <PageHeader
            title=""
            subtitle={`${enrolledLearners.length} individual learner records currently linked to ${course.name}. Existing fee snapshots are highlighted when they differ from the current listed fee.`}
          />
          <DataTable
            data={enrolledLearners}
            columns={learnerColumns}
            pageSize={7}
            emptyTitle="No learner records linked yet"
            emptyDescription="Learners enrolled into this course will appear here with their locked agreed fee snapshot."
            onRowClick={(l) => navigate(`/learners/${l.id}`)}
          />
        </div>
      )}

      {/* Tab 4: Course Structure */}
      {tab === 'structure' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-base font-bold text-[#29242F]">Session Mix</h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Practical Driving Lessons</span>
                <strong className="tabular-nums text-[#29242F]">
                  {course.totalLessons} × {course.lessonMinutes}m
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Theory Classes</span>
                <strong className="tabular-nums text-[#29242F]">
                  {course.theoryClasses ?? 0}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Simulator Sessions</span>
                <strong className="tabular-nums text-[#29242F]">
                  {course.simulatorSessions ?? 0}
                </strong>
              </div>
              <div className="flex justify-between rounded-xl bg-[#FAF7ED] p-3">
                <span className="text-[#77717B]">Total Practical Time</span>
                <strong className="tabular-nums text-[#49365F]">
                  {Math.round(((course.totalLessons * course.lessonMinutes) / 60) * 10) / 10} hrs
                </strong>
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-8 space-y-4">
            <h2 className="font-display text-base font-bold text-[#29242F]">
              Curriculum Timeline ({course.durationWeeks}{' '}
              {course.durationWeeks === 1 ? 'Week' : 'Weeks'})
            </h2>
            <div className="space-y-3 border-l-2 border-[#EAE5DC] pl-5 ml-2">
              {structureWeeks.map((w) => (
                <div key={w.week} className="relative rounded-xl bg-[#FAF7ED] p-3.5 text-xs">
                  <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full bg-[#E8B94F] ring-4 ring-white" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[#29242F]">Week {w.week}</strong>
                    <StatusLabel label={w.lessonRange} tone="purple" />
                  </div>
                  <p className="mt-1 text-[#5B5560]">{w.focus}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Modals */}
      <CourseFormModal open={editOpen} onClose={() => setEditOpen(false)} course={course} />

      <ConfirmDialog
        open={toggleOpen}
        onClose={() => setToggleOpen(false)}
        onConfirm={() => toggleCourseStatus(course.id, active ? 'Inactive' : 'Active')}
        title={active ? `Deactivate "${course.name}"?` : `Activate "${course.name}"?`}
        description={
          active
            ? 'New enrollments will be blocked until reactivated. Existing learners remain unaffected.'
            : 'Reopens this course for new learner enrollments.'
        }
        confirmLabel={active ? 'Deactivate' : 'Activate'}
        tone={active ? 'danger' : 'primary'}
      />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete "${course.name}"`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {!deleteCheck.allowed ? (
            <>
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FCECD2] border border-[#E7A943]/40 p-3.5 text-xs text-[#8F5B0F]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Deletion prevented</div>
                  <p className="mt-0.5">{deleteCheck.reason}</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
                  Close
                </Button>
                {active && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      toggleCourseStatus(course.id, 'Inactive');
                      setDeleteOpen(false);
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
                Delete <strong>{course.name}</strong> permanently? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    const res = deleteCourse(course.id);
                    setDeleteOpen(false);
                    if (res.ok) navigate('/courses');
                  }}
                >
                  Delete Course
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};
