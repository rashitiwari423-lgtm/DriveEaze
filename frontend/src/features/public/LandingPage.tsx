import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileBadge2,
  GraduationCap,
  Lock,
  Mail,
  Minus,
  Phone,
  Share2,
  ShieldAlert,
  Snowflake,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import heroDrivingImg from '../../assets/images/hero_driving_school_1798315160885.jpg';
import aboutInstructorImg from '../../assets/images/about_instructor_learner_1798315164209.jpg';
import fleetShowcaseImg from '../../assets/images/feature_fleet_management_1798315161748.jpg';
import portalRoadImg from '../../assets/images/portal_driving_road_1798315162817.jpg';
import {
  PublicFooter,
  PublicNavbar,
  ResilientPhoto,
  type PublicSectionId,
} from './PublicChrome';
import {
  ArchitecturalMarquee,
  CRAFT_EASE,
  SpotlightSurface,
} from '../../components/motion/CraftPrimitives';
import {
  animateHeroSequence,
  animateLandingScroll,
  prefersReducedMotion,
} from '../../utils/motion';

type RoleFilter = 'All Roles' | 'Owner' | 'Staff' | 'Instructor' | 'Learner';
type ModuleCategory = 'All' | 'Operations' | 'Training' | 'Finance';
type ShowcaseId = 'logbook' | 'fleet' | 'finance' | 'analytics';

const ROLE_OPTIONS: RoleFilter[] = ['All Roles', 'Owner', 'Staff', 'Instructor', 'Learner'];
const CATEGORY_OPTIONS: ModuleCategory[] = ['All', 'Operations', 'Training', 'Finance'];

const MARQUEE_ITEMS = [
  'Learner Management',
  'Instructor Scheduling',
  'Digital Learner Logbook',
  'Read-Only Progress Sharing',
  'Dual-Control Fleet',
  'Vehicle Replacement',
  'Licence & RTO Tracking',
  'Course Freeze',
  'Payments & Receipts',
  'Expense Audit Trail',
  'Suspicious Activity Review',
  'Business Analytics & P&L',
] as const;

const ABOUT_PILLARS = [
  'Centralized records replacing scattered registers and spreadsheets',
  'Clear learner tracking from initial enquiry to licence test day',
  'Conflict-free scheduling across instructors, learners, and cars',
  'Structured digital logbooks with written instructor observations',
  'Transparent fee collection, pending balances, and receipt history',
  'Calm operational oversight tailored separately for each user role',
] as const;

interface PlatformModule {
  id: string;
  code: string;
  title: string;
  category: Exclude<ModuleCategory, 'All'>;
  summary: string;
  detail: string;
  roles: Exclude<RoleFilter, 'All Roles'>[];
  icon: React.FC<{ className?: string }>;
}

const PLATFORM_MODULES: PlatformModule[] = [
  {
    id: 'learners',
    code: '01',
    title: 'Learner Management',
    category: 'Operations',
    summary: 'Profiles, enrolments, package progress, and training status.',
    detail:
      'Maintain complete learner records including contact details, assigned course, licence readiness, attendance, and training history inside one searchable directory.',
    roles: ['Owner', 'Staff', 'Instructor'],
    icon: Users,
  },
  {
    id: 'instructors',
    code: '02',
    title: 'Instructor Management',
    category: 'Operations',
    summary: 'Availability windows, assigned learners, and daily load.',
    detail:
      'Coordinate teaching assignments, track weekly availability slots, and balance daily practical lessons across the instructor roster.',
    roles: ['Owner', 'Staff'],
    icon: UserCheck,
  },
  {
    id: 'courses',
    code: '03',
    title: 'Course Management',
    category: 'Training',
    summary: 'Structured packages, lesson counts, pricing, and durations.',
    detail:
      'Configure training plans for different licence categories with consistent lesson counts, syllabus items, fee structures, and change logs.',
    roles: ['Owner', 'Staff', 'Learner'],
    icon: GraduationCap,
  },
  {
    id: 'vehicles',
    code: '04',
    title: 'Vehicle Management',
    category: 'Operations',
    summary: 'Fleet availability, service logs, and breakdown swaps.',
    detail:
      'Track dual-control vehicle status, insurance and fitness dates, maintenance history, and seamless replacement swaps when a car needs servicing.',
    roles: ['Owner', 'Staff', 'Instructor'],
    icon: Car,
  },
  {
    id: 'bookings',
    code: '05',
    title: 'Booking & Scheduling',
    category: 'Operations',
    summary: 'Lesson calendar preventing learner, car, or staff conflicts.',
    detail:
      'Schedule, reschedule, and track practical driving sessions with built-in conflict checks across learners, instructors, and available fleet units.',
    roles: ['Owner', 'Staff', 'Instructor'],
    icon: CalendarDays,
  },
  {
    id: 'progress',
    code: '06',
    title: 'Lesson Progress Tracking',
    category: 'Training',
    summary: 'Completed hours, pending lessons, and skill readiness.',
    detail:
      'Monitor practical driving competencies step by step so learners and instructors always know what remains before an RTO road test.',
    roles: ['Owner', 'Staff', 'Instructor', 'Learner'],
    icon: TrendingUp,
  },
  {
    id: 'logbook',
    code: '07',
    title: 'Digital Learner Logbook',
    category: 'Training',
    summary: 'Verified session entries with instructor remarks.',
    detail:
      'Replace handwritten notebooks with structured session logs recording duration, vehicle used, instructor notes, and completion confirmation.',
    roles: ['Owner', 'Staff', 'Instructor', 'Learner'],
    icon: BookOpen,
  },
  {
    id: 'sharing',
    code: '08',
    title: 'Progress Sharing',
    category: 'Training',
    summary: 'Controlled read-only report links for families.',
    detail:
      'Learners can generate a shareable read-only progress summary link and revoke access at any time without exposing private contact or fee data.',
    roles: ['Owner', 'Staff', 'Learner'],
    icon: Share2,
  },
  {
    id: 'licences',
    code: '09',
    title: 'Licence & RTO Tracking',
    category: 'Operations',
    summary: 'Licence numbers, test dates, and expiry reminders.',
    detail:
      'Keep learner and permanent licence records, RTO office appointments, test results, and upcoming expiry alerts clearly visible.',
    roles: ['Owner', 'Staff', 'Instructor', 'Learner'],
    icon: FileBadge2,
  },
  {
    id: 'payments',
    code: '10',
    title: 'Payment Management',
    category: 'Finance',
    summary: 'Fee instalments, pending balances, and printable receipts.',
    detail:
      'Record collected payments, partial instalments, refunds, and pending dues cleanly with structured invoice receipts and status labels.',
    roles: ['Owner', 'Staff', 'Learner'],
    icon: CreditCard,
  },
  {
    id: 'freeze',
    code: '11',
    title: 'Course Freeze',
    category: 'Finance',
    summary: 'Pause and resume eligible enrolments with written trail.',
    detail:
      'Handle learner pauses transparently by recording freeze reasons, eligibility checks, and resume dates without losing completed session history.',
    roles: ['Owner', 'Staff', 'Learner'],
    icon: Snowflake,
  },
  {
    id: 'analytics',
    code: '12',
    title: 'Review & Business Analytics',
    category: 'Finance',
    summary: 'Expenses, P&L statements, CSV exports, and fraud flags.',
    detail:
      'Owners review operating expenses with soft-void audit trails, P&L reconciliation separating cash collected from pending fees, and suspicious lesson alerts.',
    roles: ['Owner'],
    icon: BarChart3,
  },
];

const SHOWCASE_TABS: {
  id: ShowcaseId;
  label: string;
  headline: string;
  description: string;
  points: string[];
}[] = [
  {
    id: 'logbook',
    label: 'Logbook & Sharing',
    headline: 'Every drive logged cleanly—shared strictly on the learner’s terms.',
    description:
      'Instructors record skill progress right after each session. Learners can view their full timeline and toggle a controlled read-only link for parents or guardians.',
    points: ['Structured skill milestones', 'Instructor session notes', 'Instant link revocation'],
  },
  {
    id: 'fleet',
    label: 'Fleet & Swaps',
    headline: 'Keep dual-control vehicles ready and swap seamlessly when needed.',
    description:
      'Scheduled maintenance or sudden breakdowns no longer derail the day. Reassign affected bookings to an available replacement unit with preserved history.',
    points: ['Document & insurance alerts', 'Service history per unit', 'Guided breakdown swaps'],
  },
  {
    id: 'finance',
    label: 'Fees & Freeze',
    headline: 'Clear fee ledgers paired with flexible course pauses.',
    description:
      'Track instalments, receipts, and outstanding balances separately from recognized revenue—while handling eligible course pauses with an auditable trail.',
    points: ['Printable fee receipts', 'Pending vs collected clarity', 'Reason-logged freeze & resume'],
  },
  {
    id: 'analytics',
    label: 'Review & P&L',
    headline: 'Owner-level visibility without manual spreadsheet math.',
    description:
      'Review monthly operating expenses, profit-and-loss summaries, CSV exports, and unusual lesson activity flags inside one restricted owner workspace.',
    points: ['Soft-void expense auditing', 'Formula-safe CSV reports', 'Suspicious activity queue'],
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Set Up Your Driving School',
    description: 'Configure courses, dual-control vehicles, licence categories, and basic rules.',
  },
  {
    step: '02',
    title: 'Onboard Learners & Instructors',
    description: 'Capture enquiries, enrol students into packages, and map instructor schedules.',
  },
  {
    step: '03',
    title: 'Coordinate Daily Driving Lessons',
    description: 'Book practical slots, update digital logbooks, and execute vehicle swaps cleanly.',
  },
  {
    step: '04',
    title: 'Monitor Progress & Performance',
    description: 'Track licence readiness, collected fees, operating expenses, and review alerts.',
  },
] as const;

const ROLE_MATRIX_ROWS = [
  { capability: 'Booking & Daily Schedule', owner: true, staff: true, instructor: true, learner: false },
  { capability: 'Digital Learner Logbook', owner: true, staff: true, instructor: true, learner: true },
  { capability: 'Read-Only Progress Sharing', owner: true, staff: true, instructor: false, learner: true },
  { capability: 'Fleet Availability & Swaps', owner: true, staff: true, instructor: true, learner: false },
  { capability: 'Licence & RTO Expiry Tracking', owner: true, staff: true, instructor: true, learner: true },
  { capability: 'Payments, Receipts & Freezes', owner: true, staff: true, instructor: false, learner: true },
  { capability: 'Expenses, P&L & Owner Exports', owner: true, staff: false, instructor: false, learner: false },
  { capability: 'Suspicious Activity Review Queue', owner: true, staff: false, instructor: false, learner: false },
] as const;

const WHY_DRIVEEAZE = [
  'Centralized Operations',
  'Better Organization',
  'Digital Progress Records',
  'Easier Payment Tracking',
  'Better Scheduling',
  'Improved Visibility',
  'Simplified Daily Management',
] as const;

const ENQUIRY_TOPICS = [
  'Full Driving School Setup',
  'Scheduling & Fleet Management',
  'Digital Logbooks & Sharing',
  'Payments, Freeze & Reports',
  'General Walkthrough Request',
] as const;

interface EnquiryFormState {
  name: string;
  email: string;
  phone: string;
  schoolName: string;
  topic: string;
  message: string;
}

type EnquiryErrors = Partial<Record<keyof EnquiryFormState, string>>;

const EMPTY_FORM: EnquiryFormState = {
  name: '',
  email: '',
  phone: '',
  schoolName: '',
  topic: ENQUIRY_TOPICS[0],
  message: '',
};

function validateEnquiry(form: EnquiryFormState): EnquiryErrors {
  const errors: EnquiryErrors = {};
  if (form.name.trim().length < 2) errors.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  const digits = form.phone.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15) {
    errors.phone = 'Enter a valid phone number (7–15 digits).';
  }
  if (form.schoolName.trim().length < 2) {
    errors.schoolName = 'Please enter your driving school name.';
  }
  if (form.message.trim().length < 10) {
    errors.message = 'Please include a short message (at least 10 characters).';
  }
  return errors;
}

/* ---------- Reusable Accessible Custom Dropdown ---------- */
const CleanSelectDropdown: React.FC<{
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  variant?: 'boxed' | 'underline';
}> = ({ label, value, options, onChange, variant = 'boxed' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={
          variant === 'underline'
            ? 'flex h-11 w-full items-center justify-between gap-2 border-b border-[#C9C0B1] bg-transparent text-left text-sm text-[#29242F] transition-colors focus:border-[#382747] focus:outline-none cursor-pointer'
            : 'flex h-10 min-w-[168px] items-center justify-between gap-3 rounded-lg border border-[#DCD4C6] bg-white px-3.5 text-xs font-semibold text-[#29242F] transition-colors hover:border-[#49365F] cursor-pointer'
        }
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6E6774] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.18, ease: CRAFT_EASE }}
            className="absolute left-0 right-0 z-30 mt-1.5 min-w-[190px] overflow-hidden rounded-xl border border-[#DFD7C8] bg-white py-1 shadow-[0_14px_34px_rgba(35,24,47,0.12)]"
          >
            {options.map((opt) => {
              const selected = opt === value;
              return (
                <li key={opt} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#F4EFE0] text-[#382747] font-semibold'
                        : 'text-[#4A4450] hover:bg-[#FAF7ED]'
                    }`}
                  >
                    <span>{opt}</span>
                    {selected && <Check className="h-3.5 w-3.5 text-[#382747]" />}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ---------- Restrained Interactive Preview Stage ---------- */
const InteractiveStagePreview: React.FC<{ activeTab: ShowcaseId }> = ({ activeTab }) => {
  const [shareEnabled, setShareEnabled] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);

  return (
    <div className="flex h-full min-h-[360px] flex-col justify-between rounded-2xl border border-[#382747]/15 bg-[#23182F] p-6 sm:p-8 text-white shadow-[0_24px_56px_rgba(31,21,42,0.16)]">
      <div className="flex items-center justify-between border-b border-white/10 pb-4 text-xs">
        <span className="font-semibold text-[#F8EBC7]">
          {activeTab === 'logbook' && 'Digital Logbook · Preview'}
          {activeTab === 'fleet' && 'Fleet Readiness · Preview'}
          {activeTab === 'finance' && 'Payments & Freeze · Preview'}
          {activeTab === 'analytics' && 'Owner Review & P&L · Preview'}
        </span>
        <span className="text-white/50">Illustrative UI</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: CRAFT_EASE }}
          className="my-7 flex-1 flex flex-col justify-center"
        >
          {activeTab === 'logbook' && (
            <div className="space-y-5">
              {[
                { skill: 'Clutch & Gear Control', status: 'Completed', pct: 100 },
                { skill: 'City Traffic & Turns', status: 'In Progress', pct: 72 },
                { skill: 'Reverse & Parallel Park', status: 'Scheduled', pct: 44 },
              ].map((row) => (
                <div key={row.skill} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-white">{row.skill}</span>
                    <span className="text-xs text-[#E8B94F]">{row.status}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: row.pct / 100 }}
                      transition={{ duration: 0.55, ease: CRAFT_EASE }}
                      className="h-full origin-left rounded-full bg-[#E8B94F]"
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 border-t border-white/12 pt-5">
                <div className="flex items-center gap-2 text-xs text-white/75">
                  <Lock className="h-3.5 w-3.5 text-[#E8B94F]" />
                  <span>Read-only report link is {shareEnabled ? 'active' : 'revoked'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShareEnabled((v) => !v)}
                  className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
                >
                  {shareEnabled ? 'Revoke Link' : 'Enable Link'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'fleet' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/12 text-white/55">
                  <tr>
                    <th className="pb-2.5 font-medium">Training Unit</th>
                    <th className="pb-2.5 font-medium">Transmission</th>
                    <th className="pb-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-white/90">
                  <tr>
                    <td className="py-3 font-medium">Compact Hatch · Unit A</td>
                    <td className="py-3 text-white/65">Manual · Dual Control</td>
                    <td className="py-3 text-right text-[#7CE0B9]">Available</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium">City Sedan · Unit B</td>
                    <td className="py-3 text-white/65">Automatic</td>
                    <td className="py-3 text-right text-[#E8B94F]">In Service</td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium">Electric Hatch · Unit C</td>
                    <td className="py-3 text-white/65">Automatic · Backup</td>
                    <td className="py-3 text-right text-[#C7B3E6]">Swap Active</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'finance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-4 border-b border-white/12 pb-5">
                <div>
                  <p className="text-[11px] text-white/55">Collected</p>
                  <p className="mt-1 font-display text-sm sm:text-base font-semibold text-white">Verified Fees</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/55">Outstanding</p>
                  <p className="mt-1 font-display text-sm sm:text-base font-semibold text-[#F8EBC7]">Tracked Separately</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/55">Receipts</p>
                  <p className="mt-1 font-display text-sm sm:text-base font-semibold text-white">Print Ready</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-white">Sample Enrolment</p>
                  <p className="text-xs text-white/65">
                    {isFrozen ? 'Paused — reason recorded in history' : 'Active — lessons open for booking'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFrozen((v) => !v)}
                  className="rounded-lg bg-[#E8B94F] px-4 py-2 text-xs font-semibold text-[#23182F] transition-colors hover:bg-[#F1C96B] cursor-pointer whitespace-nowrap"
                >
                  {isFrozen ? 'Resume Course' : 'Preview Freeze'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <div className="flex items-end gap-2.5 h-32 pt-2">
                {[38, 64, 52, 78, 70, 90, 62].map((pct, i) => (
                  <motion.div
                    key={i}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.48, delay: i * 0.04, ease: CRAFT_EASE }}
                    style={{ height: `${pct}%`, transformOrigin: 'bottom' }}
                    className={`flex-1 rounded-t-md ${i === 5 ? 'bg-[#E8B94F]' : 'bg-white/20'}`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-4 text-xs text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#E8B94F]" />
                  Flagged lesson alerts isolated for owner review
                </span>
                <span className="text-[#F8EBC7]">CSV Export Ready</span>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <p className="border-t border-white/10 pt-3.5 text-[11.5px] text-white/50">
        Interactive layout sample only — no live customer or financial data displayed.
      </p>
    </div>
  );
};

export const LandingPage: React.FC<{ initialSection?: PublicSectionId }> = ({ initialSection }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();

  const [activeSection, setActiveSection] = useState<PublicSectionId>(initialSection ?? 'home');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('All Roles');
  const [categoryFilter, setCategoryFilter] = useState<ModuleCategory>('All');
  const [expandedModuleId, setExpandedModuleId] = useState<string>('logbook');
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseId>('logbook');
  const [form, setForm] = useState<EnquiryFormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<EnquiryErrors>({});
  const [submitted, setSubmitted] = useState<{ name: string; schoolName: string; topic: string } | null>(null);

  // Mount GSAP hero entrance, ScrollTrigger reveals, parallax & scrubbed timeline
  useEffect(() => {
    const heroCtx = animateHeroSequence(rootRef.current);
    const scrollCtx = animateLandingScroll(rootRef.current);
    return () => {
      heroCtx?.revert();
      scrollCtx?.revert();
    };
  }, []);

  const scrollToSection = (id: PublicSectionId) => {
    setActiveSection(id);
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const hashId = location.hash.replace('#', '') as PublicSectionId;
    const targetId =
      initialSection ??
      (['about', 'features', 'showcase', 'contact'].includes(hashId) ? hashId : undefined);
    if (targetId) {
      const timer = window.setTimeout(() => scrollToSection(targetId), 90);
      return () => window.clearTimeout(timer);
    }
  }, [initialSection, location.hash]);

  useEffect(() => {
    const sectionIds: PublicSectionId[] = ['home', 'about', 'features', 'showcase', 'contact'];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id as PublicSectionId);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.15, 0.4, 0.7] },
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const filteredModules = useMemo(
    () =>
      PLATFORM_MODULES.filter((mod) => {
        const matchesRole =
          roleFilter === 'All Roles' || mod.roles.includes(roleFilter);
        const matchesCategory =
          categoryFilter === 'All' || mod.category === categoryFilter;
        return matchesRole && matchesCategory;
      }),
    [roleFilter, categoryFilter],
  );

  const currentShowcase =
    SHOWCASE_TABS.find((tab) => tab.id === activeShowcase) ?? SHOWCASE_TABS[0];

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateEnquiry(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitted({
      name: form.name.trim(),
      schoolName: form.schoolName.trim(),
      topic: form.topic,
    });
    setForm(EMPTY_FORM);
    setErrors({});
  };

  const updateField = (key: keyof EnquiryFormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-[#FAF7ED] text-[#29242F]">
      <PublicNavbar activeSection={activeSection} onSectionNavigate={scrollToSection} variant="hero" />

      <main>
        {/* ---------- 1. FULL-BLEED CINEMATIC HERO WITH GSAP DEPTH ---------- */}
        <section
          id="home"
          className="relative flex min-h-[92vh] w-full flex-col justify-between overflow-hidden bg-[#1F152A] text-white"
        >
          <div
            data-fg-hero-bg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
          >
            <ResilientPhoto
              src={heroDrivingImg}
              alt=""
              loading="eager"
              className="h-full w-full object-cover object-[70%_center]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1F152A]/95 via-[#2B1D3B]/82 to-[#2B1D3B]/28" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1F152A] via-transparent to-[#1F152A]/55" />
          </div>

          <div className="h-20" aria-hidden="true" />

          <div className="relative z-10 mx-auto w-full max-w-[1360px] px-5 py-12 sm:px-8 lg:px-10">
            <div className="max-w-3xl space-y-6">
              <p
                data-fg-hero="eyebrow"
                className="text-xs sm:text-[13px] font-semibold tracking-wide text-[#E8B94F]"
              >
                DriveEaze Driving School Management
              </p>

              <h1
                data-fg-hero="title"
                className="font-display font-bold tracking-[-0.035em] text-white"
                style={{ fontSize: 'clamp(2.55rem, 5.8vw, 4.95rem)', lineHeight: 0.99 }}
              >
                Drive Your Driving School Forward.
              </h1>

              <p
                data-fg-hero="subtitle"
                className="font-display text-lg sm:text-xl font-medium text-[#F8EBC7]"
              >
                One Smart Platform to Manage Your Entire Driving School.
              </p>

              <p
                data-fg-hero="copy"
                className="max-w-xl text-sm sm:text-[16px] leading-relaxed text-white/80"
              >
                Manage learners, instructors, vehicles, bookings, lessons, payments and driving progress inside one calm, role-structured workspace.
              </p>

              <div data-fg-hero="actions" className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#E8B94F] px-6 text-sm font-semibold text-[#23182F] transition-colors duration-150 hover:bg-[#F1C96B] whitespace-nowrap cursor-pointer"
                >
                  Explore Platform
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link
                  to="/portals"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/8 px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-white/15 whitespace-nowrap"
                >
                  Access Your Portal
                  <ArrowUpRight className="h-4 w-4 opacity-75" />
                </Link>
              </div>
            </div>
          </div>

          {/* Quiet hairline portal bar at bottom of hero */}
          <div className="relative z-10 border-t border-white/12 bg-[#1F152A]/65 backdrop-blur-sm">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10">
              <span className="text-xs font-medium text-white/60">Role sign-in portals</span>
              <div className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[13px] font-medium">
                {[
                  { label: 'Owner / Admin', to: '/login/owner' },
                  { label: 'Instructor', to: '/login/instructor' },
                  { label: 'Learner', to: '/login/learner' },
                  { label: 'Staff', to: '/login/staff' },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="inline-flex items-center gap-1.5 text-white/85 transition-colors hover:text-[#E8B94F] whitespace-nowrap"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 2. CAPABILITY MARQUEE ---------- */}
        <ArchitecturalMarquee items={MARQUEE_ITEMS} />

        {/* ---------- 3. ABOUT CHAPTER WITH OPPOSING GSAP PARALLAX ---------- */}
        <section
          id="about"
          data-fg-reveal-section
          className="scroll-mt-20 bg-[#FAF7ED] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 space-y-7">
                <div data-fg-reveal-item className="space-y-3">
                  <p className="text-xs font-semibold text-[#705987]">About DriveEaze</p>
                  <h2
                    className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                    style={{ fontSize: 'clamp(1.95rem, 3.6vw, 3rem)', lineHeight: 1.07 }}
                  >
                    Built for the daily rhythm of a real driving school.
                  </h2>
                </div>

                <p data-fg-reveal-item className="max-w-xl text-[15.5px] leading-relaxed text-[#5B5560]">
                  Coordinating learners, instructors, dual-control cars, RTO appointments, and fee instalments should not require five disconnected apps. DriveEaze brings every workflow into one clean operational surface.
                </p>

                <ul
                  data-fg-reveal-item
                  className="grid grid-cols-1 gap-x-8 gap-y-3.5 border-t border-[#E0D8C9] pt-6 sm:grid-cols-2"
                >
                  {ABOUT_PILLARS.map((item, i) => (
                    <li key={item} className="flex items-start gap-3 text-sm text-[#29242F]">
                      <span className="mt-0.5 font-mono text-[11px] tabular-nums text-[#705987]">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Dual-speed GSAP scrubbed parallax photo collage */}
              <div data-fg-parallax-wrap className="lg:col-span-6">
                <div className="grid grid-cols-12 items-end gap-4">
                  <div className="col-span-8 overflow-hidden rounded-2xl border border-[#DFD7C8] bg-white aspect-[4/3]">
                    <div data-fg-parallax-y="26" className="h-[116%] -mt-[8%] w-full">
                      <ResilientPhoto
                        src={aboutInstructorImg}
                        alt="Instructor calmly guiding a learner inside a modern training vehicle"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                  <div className="col-span-4 pb-6 overflow-hidden rounded-2xl border border-[#DFD7C8] bg-white aspect-[3/4]">
                    <div data-fg-parallax-y="-22" className="h-[118%] -mt-[9%] w-full">
                      <ResilientPhoto
                        src={fleetShowcaseImg}
                        alt="Clean compact training fleet parked neatly outside a modern facility"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 4. FILTERABLE MODULES TABLE & DROPDOWN ---------- */}
        <section
          id="features"
          data-fg-reveal-section
          className="scroll-mt-20 border-y border-[#E5DEC9] bg-white py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div data-fg-reveal-item className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-semibold text-[#705987]">Platform Modules</p>
                <h2
                  className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                  style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.85rem)', lineHeight: 1.08 }}
                >
                  Every capability organized by category and role.
                </h2>
              </div>

              {/* Filter Toolbar: Segmented Category Tabs + Custom Role Dropdown */}
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Filter modules by category"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F4EFE0] p-1"
                >
                  {CATEGORY_OPTIONS.map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setCategoryFilter(cat)}
                        className={`relative rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active ? 'text-white' : 'text-[#5B5560] hover:text-[#29242F]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="fg-module-cat"
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                            className="absolute inset-0 rounded-md bg-[#382747]"
                          />
                        )}
                        <span className="relative z-10">{cat}</span>
                      </button>
                    );
                  })}
                </div>

                <CleanSelectDropdown
                  label="Filter modules by role"
                  value={roleFilter}
                  options={ROLE_OPTIONS}
                  onChange={(val) => setRoleFilter(val as RoleFilter)}
                />
              </div>
            </div>

            {/* Clean Hairline SaaS Modules Table */}
            <div
              data-fg-reveal-item
              className="mt-8 overflow-hidden rounded-2xl border border-[#E2DACB] bg-white"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2DACB] bg-[#FAF7ED] text-[11.5px] font-semibold text-[#5B5560]">
                      <th className="w-16 px-5 py-3.5">#</th>
                      <th className="px-5 py-3.5">Module</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">What it covers</th>
                      <th className="px-5 py-3.5">Role access</th>
                      <th className="w-14 px-5 py-3.5 text-right">Info</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DC]">
                    {filteredModules.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#77717B]">
                          No modules match the selected category and role filter.
                        </td>
                      </tr>
                    ) : (
                      filteredModules.map((mod) => {
                        const Icon = mod.icon;
                        const expanded = expandedModuleId === mod.id;
                        return (
                          <React.Fragment key={mod.id}>
                            <tr
                              onClick={() => setExpandedModuleId(expanded ? '' : mod.id)}
                              className={`transition-colors cursor-pointer ${
                                expanded ? 'bg-[#FAF7ED]/85' : 'hover:bg-[#FAF7ED]/55'
                              }`}
                            >
                              <td className="px-5 py-4 font-mono text-xs tabular-nums text-[#8D8593]">
                                {mod.code}
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3 font-semibold text-[#29242F]">
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F4EFE0] text-[#382747]">
                                    <Icon className="h-4 w-4" />
                                  </span>
                                  <span className="whitespace-nowrap">{mod.title}</span>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-xs font-medium text-[#705987]">
                                {mod.category}
                              </td>
                              <td className="px-5 py-4 text-[13px] text-[#5B5560]">
                                {mod.summary}
                              </td>
                              <td className="px-5 py-4 text-xs text-[#4A4450] whitespace-nowrap">
                                {mod.roles.join(' · ')}
                              </td>
                              <td className="px-5 py-4 text-right">
                                <ChevronDown
                                  className={`ml-auto h-4 w-4 text-[#6E6774] transition-transform duration-200 ${
                                    expanded ? 'rotate-180 text-[#382747]' : ''
                                  }`}
                                />
                              </td>
                            </tr>
                            <AnimatePresence initial={false}>
                              {expanded && (
                                <tr className="bg-[#FAF7ED]/65">
                                  <td colSpan={6} className="px-5 py-0">
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.24, ease: CRAFT_EASE }}
                                      className="overflow-hidden"
                                    >
                                      <div className="flex flex-col gap-3 py-4 pl-0 sm:pl-16 pr-4 sm:flex-row sm:items-center sm:justify-between">
                                        <p className="max-w-3xl text-[13.5px] leading-relaxed text-[#4A4450]">
                                          {mod.detail}
                                        </p>
                                        <Link
                                          to="/portals"
                                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#382747] hover:underline whitespace-nowrap shrink-0"
                                        >
                                          Try in portal
                                          <ArrowUpRight className="h-3.5 w-3.5" />
                                        </Link>
                                      </div>
                                    </motion.div>
                                  </td>
                                </tr>
                              )}
                            </AnimatePresence>
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-[#E2DACB] bg-[#FAF7ED] px-5 py-2.5 text-xs text-[#6E6774]">
                <span className="tabular-nums">
                  Showing {filteredModules.length} of {PLATFORM_MODULES.length} modules
                </span>
                <span>Click any row to expand workflow notes</span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 5. INTERACTIVE PRODUCT PREVIEW STAGE ---------- */}
        <section
          id="showcase"
          data-fg-reveal-section
          className="scroll-mt-20 bg-[#FAF7ED] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div data-fg-reveal-item className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl space-y-2.5">
                <p className="text-xs font-semibold text-[#705987]">Interactive Preview</p>
                <h2
                  className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                  style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.85rem)', lineHeight: 1.08 }}
                >
                  Inspect how key workflows feel in practice.
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Preview DriveEaze features"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EFE9DA] p-1"
              >
                {SHOWCASE_TABS.map((tab) => {
                  const active = tab.id === activeShowcase;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveShowcase(tab.id)}
                      className={`relative rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[#5B5560] hover:text-[#29242F]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="fg-showcase-tab"
                          transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-[#382747]"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
              <div data-fg-reveal-item className="lg:col-span-5 flex flex-col justify-between gap-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentShowcase.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: CRAFT_EASE }}
                    className="space-y-5"
                  >
                    <h3 className="font-display text-2xl font-bold tracking-tight leading-snug text-[#29242F]">
                      {currentShowcase.headline}
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[#5B5560]">
                      {currentShowcase.description}
                    </p>
                    <ul className="divide-y divide-[#E2DACB] border-y border-[#E2DACB]">
                      {currentShowcase.points.map((pt, i) => (
                        <li key={pt} className="flex items-center justify-between py-3.5 text-sm font-medium text-[#29242F]">
                          <span>{pt}</span>
                          <span className="font-mono text-xs tabular-nums text-[#705987]">
                            0{i + 1}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </AnimatePresence>

                <Link
                  to="/portals"
                  className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#382747] hover:underline"
                >
                  Open a role portal
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div data-fg-reveal-item className="lg:col-span-7">
                <InteractiveStagePreview activeTab={activeShowcase} />
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 6. HOW IT WORKS WITH GSAP SCRUBBED PROGRESS RAIL ---------- */}
        <section
          id="how-it-works"
          data-fg-timeline
          data-fg-reveal-section
          className="scroll-mt-20 bg-[#23182F] py-20 text-white sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div data-fg-reveal-item className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold text-[#E8B94F]">How It Works</p>
              <h2
                className="font-display font-bold tracking-[-0.03em] text-white"
                style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.85rem)', lineHeight: 1.08 }}
              >
                Four steps from initial setup to daily visibility.
              </h2>
            </div>

            {/* Scrubbed GSAP hairline rail */}
            <div className="relative mt-12 mb-8 hidden h-[2px] w-full bg-white/15 lg:block">
              <div
                data-fg-progress-line
                className="h-full w-full origin-left bg-[#E8B94F]"
              />
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/12 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS_STEPS.map((item) => (
                <SpotlightSurface
                  key={item.step}
                  tone="dark"
                  className="bg-[#2B1D3B] p-7"
                >
                  <div data-fg-reveal-item className="flex h-full flex-col justify-between gap-10">
                    <span className="font-display text-3xl font-bold tabular-nums text-[#E8B94F]">
                      {item.step}
                    </span>
                    <div className="space-y-2">
                      <h3 className="font-display text-lg font-semibold leading-snug text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-white/70">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </SpotlightSurface>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- 7. ROLE ACCESS COMPARISON TABLE ---------- */}
        <section
          id="portals-overview"
          data-fg-reveal-section
          className="scroll-mt-20 border-b border-[#E5DEC9] bg-white py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div data-fg-reveal-item className="max-w-2xl space-y-2.5">
              <p className="text-xs font-semibold text-[#705987]">Role-Based Workspaces</p>
              <h2
                className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                style={{ fontSize: 'clamp(1.9rem, 3.3vw, 2.75rem)', lineHeight: 1.08 }}
              >
                Clear boundaries for every account role.
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5B5560]">
                Each sign-in portal reveals only the screens relevant to that role. In production, backend authorization enforces every permission.
              </p>
            </div>

            <div
              data-fg-reveal-item
              className="mt-10 overflow-hidden rounded-2xl border border-[#E2DACB] bg-white"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2DACB] bg-[#FAF7ED] text-xs font-semibold text-[#29242F]">
                      <th className="px-5 py-4">Capability</th>
                      <th className="px-5 py-4 text-center">Owner / Admin</th>
                      <th className="px-5 py-4 text-center">Staff</th>
                      <th className="px-5 py-4 text-center">Instructor</th>
                      <th className="px-5 py-4 text-center">Learner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DC]">
                    {ROLE_MATRIX_ROWS.map((row) => (
                      <tr key={row.capability} className="hover:bg-[#FAF7ED]/60 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-[#29242F]">
                          {row.capability}
                        </td>
                        {([row.owner, row.staff, row.instructor, row.learner] as const).map(
                          (allowed, idx) => (
                            <td key={idx} className="px-5 py-3.5 text-center">
                              {allowed ? (
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#DFF2EB] text-[#22664E]"
                                  aria-label="Included"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center text-[#BEB6C4]"
                                  aria-label="Not included"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E2DACB] bg-[#FAF7ED] text-xs font-semibold">
                      <td className="px-5 py-4 text-[#6E6774]">Portal entry</td>
                      <td className="px-5 py-4 text-center">
                        <Link to="/login/owner" className="text-[#382747] hover:underline whitespace-nowrap">Owner login</Link>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <Link to="/login/staff" className="text-[#382747] hover:underline whitespace-nowrap">Staff login</Link>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <Link to="/login/instructor" className="text-[#382747] hover:underline whitespace-nowrap">Instructor login</Link>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <Link to="/login/learner" className="text-[#382747] hover:underline whitespace-nowrap">Learner login</Link>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 8. WHY DRIVEEAZE SPLIT WITH GSAP PARALLAX ---------- */}
        <section id="why-driveeaze" data-fg-parallax-wrap className="bg-[#FAF7ED]">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            <div className="overflow-hidden min-h-[340px] lg:min-h-[560px] bg-[#23182F]">
              <div data-fg-parallax-y="28" className="h-[116%] -mt-[8%] w-full">
                <ResilientPhoto
                  src={portalRoadImg}
                  alt="Modern white sedan traveling along a sunlit urban avenue"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-col justify-center px-6 py-16 sm:px-12 lg:px-16 lg:py-24">
              <div className="max-w-lg space-y-7">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#705987]">Why DriveEaze</p>
                  <h2
                    className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                    style={{ fontSize: 'clamp(1.85rem, 3vw, 2.6rem)', lineHeight: 1.1 }}
                  >
                    Practical structure across every day of operation.
                  </h2>
                </div>

                <ul className="divide-y divide-[#E2DACB] border-y border-[#E2DACB]">
                  {WHY_DRIVEEAZE.map((benefit, idx) => (
                    <li
                      key={benefit}
                      className="flex items-center justify-between py-3.5 text-sm font-medium text-[#29242F]"
                    >
                      <span>{benefit}</span>
                      <span className="font-mono text-xs tabular-nums text-[#8D8593]">
                        0{idx + 1}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-1">
                  <Link
                    to="/portals"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#382747] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#49365F] whitespace-nowrap"
                  >
                    Go to Portal Directory
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 9. CONTACT & ENQUIRY WITH CUSTOM TOPIC DROPDOWN ---------- */}
        <section
          id="contact"
          data-fg-reveal-section
          className="scroll-mt-20 border-t border-[#E5DEC9] bg-[#F4EFE0] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-10">
            <div className="grid grid-cols-1 gap-14 lg:grid-cols-12">
              <div data-fg-reveal-item className="lg:col-span-5 space-y-7">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#705987]">Contact &amp; Enquiry</p>
                  <h2
                    className="font-display font-bold tracking-[-0.03em] text-[#29242F]"
                    style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.75rem)', lineHeight: 1.08 }}
                  >
                    Start a conversation about DriveEaze.
                  </h2>
                  <p className="max-w-md text-sm leading-relaxed text-[#5B5560]">
                    Share a few details about your driving school and the workflows you want to simplify. This form validates locally in frontend demo mode.
                  </p>
                </div>

                <div className="space-y-4 border-t border-[#DCD4C6] pt-6 text-sm">
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-4 w-4 text-[#382747]" />
                    <div>
                      <div className="text-xs font-medium text-[#77717B]">Email</div>
                      <div className="text-[#29242F]">Configure your school email address</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="mt-0.5 h-4 w-4 text-[#382747]" />
                    <div>
                      <div className="text-xs font-medium text-[#77717B]">Phone</div>
                      <div className="text-[#29242F]">Configure your school contact number</div>
                    </div>
                  </div>
                </div>
              </div>

              <div data-fg-reveal-item className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  {submitted ? (
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: 0.28, ease: CRAFT_EASE }}
                      className="rounded-2xl border border-[#DFD7C8] bg-white p-8 sm:p-10 space-y-4"
                    >
                      <CheckCircle2 className="h-8 w-8 text-[#3D9877]" />
                      <h3 className="font-display text-2xl font-bold text-[#29242F]">
                        Enquiry recorded (Demo Mode)
                      </h3>
                      <p className="max-w-lg text-sm leading-relaxed text-[#5B5560]">
                        Thank you, <strong className="text-[#29242F]">{submitted.name}</strong>. Your enquiry for{' '}
                        <strong className="text-[#29242F]">{submitted.schoolName}</strong> regarding{' '}
                        <strong className="text-[#29242F]">{submitted.topic}</strong> passed validation. No email was transmitted because no backend is connected.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSubmitted(null)}
                        className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCD4C6] px-5 text-xs font-semibold text-[#382747] transition-colors hover:bg-[#FAF7ED] cursor-pointer"
                      >
                        Submit Another Enquiry
                      </button>
                    </motion.div>
                  ) : (
                    <motion.form
                      key="form"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onSubmit={handleEnquirySubmit}
                      noValidate
                      className="space-y-6 rounded-2xl border border-[#DFD7C8] bg-white p-6 sm:p-9 shadow-[0_6px_24px_rgba(35,24,47,0.04)]"
                    >
                      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                        {[
                          { id: 'enq-name', key: 'name' as const, label: 'Name', type: 'text', placeholder: 'Your full name' },
                          { id: 'enq-email', key: 'email' as const, label: 'Email', type: 'email', placeholder: 'you@drivingschool.example' },
                          { id: 'enq-phone', key: 'phone' as const, label: 'Phone', type: 'tel', placeholder: 'Contact number' },
                          { id: 'enq-school', key: 'schoolName' as const, label: 'Driving School Name', type: 'text', placeholder: 'Your school name' },
                        ].map((field) => (
                          <div key={field.id} className="flex flex-col gap-1.5">
                            <label htmlFor={field.id} className="text-xs font-semibold text-[#29242F]">
                              {field.label}
                            </label>
                            <input
                              id={field.id}
                              type={field.type}
                              value={form[field.key]}
                              onChange={(e) => updateField(field.key, e.target.value)}
                              placeholder={field.placeholder}
                              className={`h-11 w-full border-b bg-transparent px-0 text-sm text-[#29242F] placeholder:text-[#9C94A2] focus:outline-none transition-colors ${
                                errors[field.key]
                                  ? 'border-[#D66B65]'
                                  : 'border-[#C9C0B1] focus:border-[#382747]'
                              }`}
                            />
                            {errors[field.key] && (
                              <span className="text-xs text-[#9C3B36]">{errors[field.key]}</span>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-semibold text-[#29242F]">Primary Focus</span>
                        <CleanSelectDropdown
                          label="Select primary focus topic"
                          value={form.topic}
                          options={ENQUIRY_TOPICS}
                          onChange={(val) => updateField('topic', val)}
                          variant="underline"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="enq-message" className="text-xs font-semibold text-[#29242F]">
                          Message
                        </label>
                        <textarea
                          id="enq-message"
                          rows={3}
                          value={form.message}
                          onChange={(e) => updateField('message', e.target.value)}
                          placeholder="Tell us about your team size, vehicles, or what you want to organize."
                          className={`w-full border-b bg-transparent py-2 text-sm text-[#29242F] placeholder:text-[#9C94A2] focus:outline-none transition-colors ${
                            errors.message
                              ? 'border-[#D66B65]'
                              : 'border-[#C9C0B1] focus:border-[#382747]'
                          }`}
                        />
                        {errors.message && (
                          <span className="text-xs text-[#9C3B36]">{errors.message}</span>
                        )}
                      </div>

                      <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-xs text-[#77717B]">
                          Frontend demo validation — no backend connected.
                        </span>
                        <button
                          type="submit"
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#382747] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#49365F] whitespace-nowrap cursor-pointer"
                        >
                          Submit Enquiry
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter onSectionNavigate={scrollToSection} />
    </div>
  );
};
