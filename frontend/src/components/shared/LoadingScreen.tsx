import React from 'react';
import { AcaNexaMark } from './AcaNexaLogo';
import { ACANEXA_BRAND } from '../../config/brand';

export const LoadingScreen: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm text-center">
      <div className="relative flex items-center justify-center">
        {/* Outer pulsating ring */}
        <div className="absolute w-20 h-20 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
        {/* Brand symbol in center */}
        <AcaNexaMark size={48} className="relative z-10 shadow-xl shadow-primary-950/50 animate-pulse rounded-2xl" />
      </div>
      <p className="text-xs font-bold text-white mt-5 tracking-wider uppercase animate-pulse">
        Loading {ACANEXA_BRAND.name}...
      </p>
      <p className="text-[10px] font-medium text-primary-300/80 mt-1 tracking-wide">
        {ACANEXA_BRAND.tagline}
      </p>
    </div>
  );
};
