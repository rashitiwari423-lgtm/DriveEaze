import React from 'react';

export const BrandLogo: React.FC<{ collapsed?: boolean; darkText?: boolean }> = ({
  collapsed = false,
  darkText = false,
}) => {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          darkText ? 'bg-[#49365F] text-[#E8B94F]' : 'bg-[#E8B94F]/15 text-[#E8B94F]'
        } ring-1 ring-[#E8B94F]/40`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="18" cy="18" r="13.5" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 2.5" />
          <circle cx="18" cy="18" r="9.5" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="18" cy="18" r="2.6" fill="currentColor" />
          <path d="M10 18H15.4M20.6 18H26M18 20.6V27" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div
            className={`font-display text-[17px] font-bold tracking-tight whitespace-nowrap ${
              darkText ? 'text-[#29242F]' : 'text-white'
            }`}
          >
            DriveEaze
          </div>
          <div
            className={`text-[12px] font-medium whitespace-nowrap ${
              darkText ? 'text-[#77717B]' : 'text-[#E8B94F]'
            }`}
          >
            Driving School
          </div>
        </div>
      )}
    </div>
  );
};
