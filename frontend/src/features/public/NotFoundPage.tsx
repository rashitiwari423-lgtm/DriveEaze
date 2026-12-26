import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { PublicPageShell } from './PublicChrome';

export const NotFoundPage: React.FC = () => (
  <PublicPageShell>
    <section className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6 sm:py-32">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2EEF7] text-[#49365F]">
        <Compass className="h-7 w-7" />
      </div>
      <p className="text-xs font-semibold text-[#77717B]">Page not found · 404</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#29242F] sm:text-4xl">
        We couldn’t find that page.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5B5560]">
        The link you opened may have moved or no longer exists. Return to the DriveEaze homepage or open the portal directory to continue.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#E8B94F] px-5 text-sm font-semibold text-[#29242F] hover:bg-[#DDA938] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          to="/portals"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-[#EAE5DC] bg-white px-5 text-sm font-semibold text-[#49365F] hover:bg-[#F4EFE0] transition-colors whitespace-nowrap"
        >
          Access Your Portal
        </Link>
      </div>
    </section>
  </PublicPageShell>
);
