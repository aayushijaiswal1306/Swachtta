import React from 'react';

interface LeafLogoProps {
  accent?: 'green' | 'blue' | 'orange';
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  subtitle?: string;
}

const COLORS = {
  green: { bg: '#075B43', inner: '#13845B', stroke: '#E6F5E8', text: 'text-[#075B43]' },
  blue: { bg: '#1E5FA3', inner: '#3187D5', stroke: '#EBF4FC', text: 'text-[#1E5FA3]' },
  orange: { bg: '#C97A16', inner: '#F39C32', stroke: '#FEF5E7', text: 'text-[#C97A16]' },
};

export const LeafLogo: React.FC<LeafLogoProps> = ({
  accent = 'green',
  size = 'md',
  showText = true,
  subtitle,
}) => {
  const c = COLORS[accent];
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={`${dim} shrink-0`}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill={c.bg} />
        <path
          d="M46 18C32 18 20 26 18 42C26 42 36 38 42 30C38 38 30 44 18 45C17 48 16 50 16 50"
          stroke={c.stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M46 18C46 32 38 43 22 44C21 30 30 20 46 18Z"
          fill={c.inner}
          stroke={c.stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <div className="min-w-0">
          <div className={`font-bold tracking-tight leading-tight ${c.text} text-lg`}>
            Swachtta
          </div>
          {subtitle && (
            <div className="text-xs font-medium text-slate-500 truncate">{subtitle}</div>
          )}
        </div>
      )}
    </div>
  );
};
