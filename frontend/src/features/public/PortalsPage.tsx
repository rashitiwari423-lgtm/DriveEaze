import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Building2,
  ClipboardList,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import portalRoadImg from '../../assets/images/portal_driving_road_1798315162817.jpg';
import { PublicPageShell, ResilientPhoto } from './PublicChrome';
import {
  BlurReveal,
  CRAFT_EASE,
  SplitHeadline,
  SpotlightSurface,
} from '../../components/motion/CraftPrimitives';

const PORTALS = [
  {
    index: '01',
    role: 'Owner / Admin',
    to: '/login/owner',
    icon: ShieldCheck,
    description:
      'Oversee bookings, fleet maintenance, revenue, expenses, staff permissions, review queues, and business analytics.',
    action: 'Enter Owner Portal',
  },
  {
    index: '02',
    role: 'Instructor',
    to: '/login/instructor',
    icon: UserCheck,
    description:
      'View daily lesson schedules, update availability, record skill progress in digital logbooks, and track assigned cars.',
    action: 'Enter Instructor Portal',
  },
  {
    index: '03',
    role: 'Learner',
    to: '/login/learner',
    icon: GraduationCap,
    description:
      'Review upcoming driving sessions, inspect your digital logbook, share read-only progress links, and check balances.',
    action: 'Enter Learner Portal',
  },
  {
    index: '04',
    role: 'Staff',
    to: '/login/staff',
    icon: ClipboardList,
    description:
      'Manage new enquiries, coordinate bookings and vehicle swaps, record receipts, and handle course freeze requests.',
    action: 'Enter Staff Portal',
  },
] as const;

export const PortalsPage: React.FC = () => {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <PublicPageShell>
      {/* Cinematic Slim Header */}
      <section className="relative overflow-hidden bg-[#23182F] text-white">
        <ResilientPhoto
          src={portalRoadImg}
          alt="Modern sedan driving smoothly along a sunlit urban avenue"
          loading="eager"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#23182F]/95 via-[#23182F]/80 to-[#23182F]/50" />
        <div className="relative mx-auto max-w-[1360px] px-5 py-16 sm:px-8 sm:py-22 lg:px-10">
          <div className="max-w-2xl space-y-3">
            <BlurReveal immediate y={8}>
              <p className="text-xs font-semibold tracking-wide text-[#E8B94F]">
                FirstGear Portal Directory
              </p>
            </BlurReveal>
            <SplitHeadline
              text="Choose your workspace."
              as="h1"
              immediate
              delay={0.08}
              className="font-display font-bold tracking-[-0.03em] text-white"
              style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.6rem)', lineHeight: 1.05 }}
            />
            <BlurReveal immediate delay={0.22}>
              <p className="text-sm sm:text-base leading-relaxed text-white/78">
                Select your assigned role to continue directly to the matching FirstGear sign-in page.
              </p>
            </BlurReveal>
          </div>
        </div>
      </section>

      {/* Hairline Bento Portal Matrix with Spotlight hover */}
      <section className="mx-auto max-w-[1360px] px-5 py-14 sm:px-8 sm:py-20 lg:px-10">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-[#DCD4C6] bg-[#DCD4C6] md:grid-cols-2">
          {PORTALS.map((portal, idx) => {
            const Icon = portal.icon;
            return (
              <SpotlightSurface key={portal.role} tone="light" className="bg-white p-7 sm:p-10">
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: idx * 0.06, ease: CRAFT_EASE }}
                  className="flex h-full flex-col justify-between gap-10"
                >
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4EFE0] text-[#382747] transition-colors duration-200 group-hover:bg-[#382747] group-hover:text-[#E8B94F]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#8D8593]">
                        {portal.index}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-display text-2xl font-bold tracking-tight text-[#29242F]">
                        {portal.role}
                      </h2>
                      <p className="max-w-md text-sm leading-relaxed text-[#5B5560]">
                        {portal.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EAE5DC] pt-5">
                    <Link
                      to={portal.to}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#382747] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#49365F] whitespace-nowrap"
                    >
                      <span>{portal.action}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <span className="font-mono text-[11px] text-[#8D8593]">{portal.to}</span>
                  </div>
                </motion.div>
              </SpotlightSurface>
            );
          })}
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-[#DCD4C6] pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#382747]" />
            <p className="max-w-2xl text-xs leading-relaxed text-[#5B5560]">
              Role selection only routes to the matching sign-in screen—it does not grant permissions. Backend authentication and server-side authorization remain authoritative in production.
            </p>
          </div>
          <Link
            to="/#contact"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#E8B94F] px-5 text-xs font-semibold text-[#29242F] whitespace-nowrap shrink-0 hover:bg-[#DDA938] transition-colors"
          >
            Enquire About FirstGear
          </Link>
        </div>
      </section>
    </PublicPageShell>
  );
};
