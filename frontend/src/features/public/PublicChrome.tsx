import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Car,
  ChevronDown,
  ClipboardList,
  GraduationCap,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Modal } from '../../components/common/UI';
import { CRAFT_EASE } from '../../components/motion/CraftPrimitives';
import { animateScrollProgressBar } from '../../utils/motion';

export const PUBLIC_NAV_LINKS = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'about', label: 'About', to: '/#about' },
  { id: 'features', label: 'Modules', to: '/#features' },
  { id: 'showcase', label: 'Preview', to: '/#showcase' },
  { id: 'contact', label: 'Contact', to: '/#contact' },
] as const;

export type PublicSectionId = (typeof PUBLIC_NAV_LINKS)[number]['id'];

const PORTAL_MENU_ITEMS = [
  {
    label: 'Owner / Admin',
    hint: 'Fleet, finance, analytics & review queue',
    to: '/login/owner',
    icon: ShieldCheck,
  },
  {
    label: 'Instructor',
    hint: 'Schedules, logbooks & assigned cars',
    to: '/login/instructor',
    icon: UserCheck,
  },
  {
    label: 'Learner',
    hint: 'Progress logbook, sharing & fees',
    to: '/login/learner',
    icon: GraduationCap,
  },
  {
    label: 'Staff',
    hint: 'Enquiries, bookings, swaps & receipts',
    to: '/login/staff',
    icon: ClipboardList,
  },
] as const;

export const ResilientPhoto: React.FC<{
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  fallbackLabel?: string;
}> = ({ src, alt, className = '', loading = 'lazy', fallbackLabel = 'DriveEaze Driving School' }) => {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#382747] to-[#23182F] text-[#F8EBC7] ${className}`}
      >
        <Car className="h-8 w-8 text-[#E8B94F]" />
        <span className="text-xs font-medium text-white/80">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

export const PublicNavbar: React.FC<{
  activeSection?: PublicSectionId;
  onSectionNavigate?: (sectionId: PublicSectionId) => void;
  variant?: 'hero' | 'solid';
}> = ({ activeSection = 'home', onSectionNavigate, variant = 'solid' }) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [portalsOpen, setPortalsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 36);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const ctx = animateScrollProgressBar(progressBarRef.current);
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    if (!portalsOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPortalsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPortalsOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [portalsOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const overDark = variant === 'hero' && !scrolled;

  const handleNavClick = (id: PublicSectionId, e: React.MouseEvent) => {
    setMobileOpen(false);
    setPortalsOpen(false);
    if (
      onSectionNavigate &&
      (location.pathname === '/' ||
        location.pathname === '/home' ||
        location.pathname === '/about' ||
        location.pathname === '/contact')
    ) {
      e.preventDefault();
      onSectionNavigate(id);
      return;
    }
    e.preventDefault();
    if (id === 'home') navigate('/');
    else if (id === 'about') navigate('/about');
    else if (id === 'contact') navigate('/contact');
    else navigate(`/#${id}`);
  };

  return (
    <>
      <header
        data-fg-hero="nav"
        className={`fixed inset-x-0 top-0 z-40 h-16 w-full transition-colors duration-250 ${
          overDark
            ? 'bg-[#1F152A]/35 text-white backdrop-blur-md border-b border-white/10'
            : 'bg-[#FAF7ED]/95 text-[#29242F] backdrop-blur-xl border-b border-[#E5DEC9]'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8 lg:px-10">
          {/* Zone 1: Brand Lockup */}
          <Link
            to="/"
            onClick={(e) => {
              if (onSectionNavigate && location.pathname === '/') {
                e.preventDefault();
                onSectionNavigate('home');
              }
            }}
            aria-label="DriveEaze home"
            className="flex shrink-0 items-center"
          >
            <BrandLogo darkText={!overDark} />
          </Link>

          {/* Zone 2: Single-line navigation links */}
          <nav
            aria-label="Primary website navigation"
            className="hidden md:flex items-center gap-7 lg:gap-8"
          >
            {PUBLIC_NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={link.to}
                  onClick={(e) => handleNavClick(link.id, e)}
                  className={`relative py-1 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    overDark
                      ? isActive
                        ? 'text-white'
                        : 'text-white/75 hover:text-white'
                      : isActive
                        ? 'text-[#382747]'
                        : 'text-[#5B5560] hover:text-[#29242F]'
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#E8B94F] transition-opacity duration-200 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Accessible Portals Dropdown + Get Started */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setPortalsOpen((v) => !v)}
                aria-expanded={portalsOpen}
                aria-haspopup="menu"
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                  overDark
                    ? 'text-white/90 hover:bg-white/10 hover:text-white'
                    : 'text-[#382747] hover:bg-[#EFE9DA]'
                }`}
              >
                <span>Portals</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    portalsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {portalsOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.2, ease: CRAFT_EASE }}
                    className="absolute right-0 mt-2.5 w-72 overflow-hidden rounded-2xl border border-[#DFD7C8] bg-white shadow-[0_18px_42px_rgba(35,24,47,0.14)]"
                  >
                    <div className="border-b border-[#EFE9DC] bg-[#FAF7ED] px-4 py-2.5">
                      <p className="text-[11.5px] font-semibold text-[#5B5560]">
                        Select a workspace sign-in
                      </p>
                    </div>
                    <div className="divide-y divide-[#F4EFE3]">
                      {PORTAL_MENU_ITEMS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.to}
                            to={item.to}
                            role="menuitem"
                            onClick={() => setPortalsOpen(false)}
                            className="flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAF7ED]"
                          >
                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2EEF7] text-[#382747]">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between text-[13px] font-semibold text-[#29242F]">
                                <span>{item.label}</span>
                                <ArrowUpRight className="h-3.5 w-3.5 text-[#8D8593]" />
                              </div>
                              <p className="mt-0.5 text-[11.5px] leading-snug text-[#6E6774]">
                                {item.hint}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                    <div className="border-t border-[#EFE9DC] bg-[#FAF7ED] px-4 py-2.5">
                      <Link
                        to="/portals"
                        onClick={() => setPortalsOpen(false)}
                        className="text-xs font-semibold text-[#49365F] hover:underline"
                      >
                        View portal directory
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <a
              href="/#contact"
              onClick={(e) => handleNavClick('contact', e)}
              className={`inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                overDark
                  ? 'bg-[#E8B94F] text-[#23182F] hover:bg-[#F1C96B]'
                  : 'bg-[#382747] text-white hover:bg-[#49365F]'
              }`}
            >
              Get Started
            </a>
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            className={`flex md:hidden h-10 w-10 items-center justify-center rounded-xl cursor-pointer transition-colors ${
              overDark ? 'text-white hover:bg-white/10' : 'text-[#29242F] hover:bg-[#EFE9DA]'
            }`}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {/* GSAP ScrollTrigger hairline progress rail */}
        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#E8B94F]"
        />
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 flex md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="fixed inset-0 bg-[#1B1224]/60 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: '0%' }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: CRAFT_EASE }}
              className="relative flex h-full w-[300px] max-w-[85vw] flex-col justify-between overflow-y-auto bg-[#FAF7ED] p-6 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between pb-5 border-b border-[#E5DEC9]">
                  <BrandLogo darkText />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation menu"
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5B5560] hover:bg-[#EFE9DA] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-5 flex flex-col gap-1" aria-label="Mobile section links">
                  {PUBLIC_NAV_LINKS.map((link) => {
                    const isActive = activeSection === link.id;
                    return (
                      <a
                        key={link.id}
                        href={link.to}
                        onClick={(e) => handleNavClick(link.id, e)}
                        className={`flex h-11 items-center rounded-xl px-3.5 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#382747] text-white'
                            : 'text-[#29242F] hover:bg-[#EFE9DA]'
                        }`}
                      >
                        {link.label}
                      </a>
                    );
                  })}
                </nav>

                <div className="mt-6 border-t border-[#E5DEC9] pt-5">
                  <p className="px-2 text-[11px] font-semibold text-[#77717B]">Role Portals</p>
                  <div className="mt-2 flex flex-col gap-1">
                    {PORTAL_MENU_ITEMS.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className="flex h-10 items-center justify-between rounded-lg px-2 text-sm font-medium text-[#29242F] hover:bg-[#EFE9DA]"
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#77717B]" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 border-t border-[#E5DEC9] pt-5">
                <a
                  href="/#contact"
                  onClick={(e) => handleNavClick('contact', e)}
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-[#E8B94F] text-sm font-semibold text-[#23182F] hover:bg-[#DDA938] transition-colors"
                >
                  Get Started
                </a>
                <Link
                  to="/portals"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[#D8D1C4] bg-white text-sm font-semibold text-[#382747] hover:bg-[#F4EFE0] transition-colors"
                >
                  Open Portal Directory
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export const PublicFooter: React.FC<{
  onSectionNavigate?: (sectionId: PublicSectionId) => void;
}> = ({ onSectionNavigate }) => {
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const goSection = (id: PublicSectionId, e: React.MouseEvent) => {
    if (onSectionNavigate && (location.pathname === '/' || location.pathname === '/home')) {
      e.preventDefault();
      onSectionNavigate(id);
      return;
    }
    e.preventDefault();
    if (id === 'home') navigate('/');
    else if (id === 'about') navigate('/about');
    else if (id === 'contact') navigate('/contact');
    else navigate(`/#${id}`);
  };

  return (
    <footer className="bg-[#1F152A] text-white border-t border-white/10">
      <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-12">
          <div className="md:col-span-5 space-y-5">
            <Link to="/" className="inline-block w-fit" aria-label="DriveEaze home">
              <BrandLogo />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-white/65">
              One structured workspace for driving school owners, staff, instructors, and learners—scheduling, digital logbooks, fleets, licensing, and financial tracking.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-xs font-semibold text-[#E8B94F]">Website</h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li><a href="/" onClick={(e) => goSection('home', e)} className="hover:text-white transition-colors">Home</a></li>
              <li><a href="/#about" onClick={(e) => goSection('about', e)} className="hover:text-white transition-colors">About</a></li>
              <li><a href="/#features" onClick={(e) => goSection('features', e)} className="hover:text-white transition-colors">Modules</a></li>
              <li><a href="/#showcase" onClick={(e) => goSection('showcase', e)} className="hover:text-white transition-colors">Preview</a></li>
              <li><a href="/#contact" onClick={(e) => goSection('contact', e)} className="hover:text-white transition-colors">Contact</a></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-xs font-semibold text-[#E8B94F]">Capabilities</h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li><a href="/#features" onClick={(e) => goSection('features', e)} className="hover:text-white transition-colors">Scheduling &amp; Operations</a></li>
              <li><a href="/#features" onClick={(e) => goSection('features', e)} className="hover:text-white transition-colors">Digital Logbook &amp; Sharing</a></li>
              <li><a href="/#features" onClick={(e) => goSection('features', e)} className="hover:text-white transition-colors">Fleet &amp; Vehicle Swaps</a></li>
              <li><a href="/#features" onClick={(e) => goSection('features', e)} className="hover:text-white transition-colors">Fees, Freeze &amp; Analytics</a></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-xs font-semibold text-[#E8B94F]">Portals</h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li><Link to="/portals" className="hover:text-white transition-colors">Portal Directory</Link></li>
              <li><Link to="/login/owner" className="hover:text-white transition-colors">Owner / Admin</Link></li>
              <li><Link to="/login/instructor" className="hover:text-white transition-colors">Instructor</Link></li>
              <li><Link to="/login/learner" className="hover:text-white transition-colors">Learner</Link></li>
              <li><Link to="/login/staff" className="hover:text-white transition-colors">Staff</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} DriveEaze Driving School Platform.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={legalModal !== null}
        onClose={() => setLegalModal(null)}
        title={legalModal === 'privacy' ? 'Privacy Policy (Placeholder)' : 'Terms & Conditions (Placeholder)'}
        subtitle="Final legal copy should be reviewed and published before production launch."
        maxWidth="max-w-md"
      >
        <p className="text-sm leading-relaxed text-[#5B5560]">
          {legalModal === 'privacy'
            ? 'This application currently runs in a frontend demonstration environment. Your driving school’s finalized privacy notice covering learner records, document handling, and data retention should be published here prior to accepting live data.'
            : 'This application currently runs in a frontend demonstration environment. Your driving school’s finalized terms covering scheduling, cancellations, course freezes, and fee handling should be published here prior to launch.'}
        </p>
      </Modal>
    </footer>
  );
};

export const PublicPageShell: React.FC<{
  children: React.ReactNode;
  activeSection?: PublicSectionId;
}> = ({ children, activeSection = 'home' }) => (
  <div className="flex min-h-screen flex-col bg-[#FAF7ED] text-[#29242F]">
    <PublicNavbar activeSection={activeSection} variant="solid" />
    <main className="flex-1 pt-16">{children}</main>
    <PublicFooter />
  </div>
);
