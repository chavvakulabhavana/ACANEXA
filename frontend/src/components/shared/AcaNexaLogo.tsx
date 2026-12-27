import React, { useId } from 'react';

interface AcaNexaMarkProps {
  className?: string;
  size?: number;
}

/**
 * AcaNexa geometric emblem: graduation cap crown integrated with
 * connected academic nexus nodes.
 */
export const AcaNexaMark: React.FC<AcaNexaMarkProps> = ({
  className = '',
  size = 36,
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `acanexa-bg-${uid}`;
  const capId = `acanexa-cap-${uid}`;
  const nodeId = `acanexa-node-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="AcaNexa logo mark"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id={capId} x1="14" y1="16" x2="50" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#C7D2FE" />
        </linearGradient>
        <linearGradient id={nodeId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />

      {/* Mortarboard crown */}
      <path d="M32 14L52 24L32 34L12 24L32 14Z" fill={`url(#${capId})`} />

      {/* Lower academic crest */}
      <path
        d="M19 29.5V39.5C19 42.5 24.8 46.5 32 46.5C39.2 46.5 45 42.5 45 39.5V29.5L32 36L19 29.5Z"
        fill="#FFFFFF"
        fillOpacity="0.92"
      />

      {/* Connected nexus paths */}
      <path
        d="M22 40L32 45L42 40"
        stroke="#4F46E5"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.45"
      />

      {/* Tassel */}
      <path
        d="M49 25.5V36.5"
        stroke="#67E8F9"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Nodes */}
      <circle cx="32" cy="24" r="3" fill="#4F46E5" />
      <circle cx="49" cy="38.5" r="3.2" fill={`url(#${nodeId})`} />
      <circle cx="22" cy="40" r="2.2" fill="#67E8F9" />
      <circle cx="42" cy="40" r="2.2" fill="#67E8F9" />
      <circle
        cx="32"
        cy="46.5"
        r="2.6"
        fill="#FFFFFF"
        stroke="#4F46E5"
        strokeWidth="1.2"
      />
    </svg>
  );
};

interface AcaNexaLogoProps {
  /** 'dark' uses light text (for dark surfaces); 'light' uses dark text; 'auto' adapts with dark: mode. */
  variant?: 'dark' | 'light' | 'auto';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  collapsed?: boolean;
  className?: string;
}

/**
 * Full AcaNexa brand lockup (emblem + wordmark + optional tagline).
 */
export const AcaNexaLogo: React.FC<AcaNexaLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
  collapsed = false,
  className = '',
}) => {
  const iconSizes = { sm: 30, md: 36, lg: 48 };
  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  const acaColor =
    variant === 'dark'
      ? 'text-white'
      : variant === 'light'
      ? 'text-slate-900'
      : 'text-slate-900 dark:text-white';

  const nexaColor =
    variant === 'dark'
      ? 'bg-gradient-to-r from-indigo-300 via-primary-400 to-cyan-300 bg-clip-text text-transparent'
      : variant === 'light'
      ? 'bg-gradient-to-r from-primary-600 to-violet-600 bg-clip-text text-transparent'
      : 'bg-gradient-to-r from-primary-600 to-violet-600 dark:from-indigo-300 dark:to-cyan-300 bg-clip-text text-transparent';

  const taglineColor =
    variant === 'dark'
      ? 'text-slate-400'
      : variant === 'light'
      ? 'text-slate-500'
      : 'text-slate-500 dark:text-slate-400';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <AcaNexaMark
        size={iconSizes[size]}
        className="shrink-0 drop-shadow-md"
      />
      {!collapsed && (
        <div className="flex flex-col leading-none text-left">
          <span
            className={`font-extrabold tracking-tight ${textSizes[size]} ${acaColor}`}
          >
            Aca<span className={nexaColor}>Nexa</span>
          </span>
          {showTagline && (
            <span
              className={`text-[10px] font-medium tracking-wide mt-1 ${taglineColor}`}
            >
              One Platform. Every Possibility.
            </span>
          )}
        </div>
      )}
    </div>
  );
};
