import React from 'react';
import { Outlet } from 'react-router-dom';
import { AcaNexaLogo } from '../shared/AcaNexaLogo';
import { ACANEXA_BRAND } from '../../config/brand';

export const AuthLayout: React.FC = () => {
  return (
    <div className="relative flex flex-col items-center justify-center w-full min-h-screen bg-slate-950 px-4 py-8 overflow-hidden">
      {/* Decorative Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-600/15 rounded-full blur-[120px] pointer-events-none" />

      {/* Main card box */}
      <div className="relative w-full max-w-[440px] p-8 md:p-10 bg-slate-900/95 border border-slate-800 rounded-3xl shadow-2xl backdrop-blur-md">
        {/* Branding header */}
        <div className="flex flex-col items-center text-center mb-8">
          <AcaNexaLogo variant="dark" size="lg" className="justify-center" />
          <p className="text-xs text-slate-300 font-medium mt-3 leading-snug max-w-[290px]">
            {ACANEXA_BRAND.subtitle}
          </p>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-400/90 mt-1.5">
            {ACANEXA_BRAND.tagline}
          </p>
        </div>

        <Outlet />
      </div>

      {/* Subtle brand footer */}
      <p className="relative mt-6 text-[11px] text-slate-500 text-center">
        © {new Date().getFullYear()} {ACANEXA_BRAND.name} · {ACANEXA_BRAND.tagline}
      </p>
    </div>
  );
};
