import React from 'react';
import { PlatformType } from '../types';

interface BrandMarkProps {
  compact?: boolean;
  dark?: boolean;
  showSubtext?: boolean;
}

export const ByoxLogo: React.FC<BrandMarkProps> = ({
  compact = false,
  dark = false,
  showSubtext = false,
}) => {
  const strokeColor = dark ? '#FFFFFF' : '#0A0E17';
  const textColor = dark ? 'text-white' : 'text-[#0A0E17]';

  if (compact) {
    return (
      <span className="inline-flex items-center whitespace-nowrap shrink-0">
        <span
          className={`font-display font-extrabold tracking-tight border-2 px-2.5 py-0.5 leading-none text-lg ${
            dark ? 'border-white text-white' : 'border-[#0A0E17] text-[#0A0E17]'
          }`}
        >
          BYOX
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-center whitespace-nowrap shrink-0 select-none">
      <span
        className={`relative border-2 px-3 py-1 leading-none font-display font-extrabold tracking-[0.06em] text-[22px] ${textColor}`}
        style={{ borderColor: strokeColor }}
      >
        BYOX
        {showSubtext && (
          <span
            className={`absolute left-1/2 -translate-x-1/2 -bottom-[7px] px-1 text-[6.5px] font-bold tracking-[0.14em] uppercase leading-none ${
              dark ? 'bg-[#0A0E17] text-slate-300' : 'bg-white text-[#0A0E17]'
            }`}
          >
            BE YOUR OWN BRAND
          </span>
        )}
      </span>
    </span>
  );
};

export const PlatformIcon: React.FC<{ platform: PlatformType; className?: string }> = ({
  platform,
  className = 'w-6 h-6',
}) => {
  if (platform === 'Meta') {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path
          d="M11.6 31.8c-2.6 0-4.6-1.9-4.6-5.2 0-4.4 3.4-10.4 7.7-10.4 2.7 0 4.6 1.8 6.8 5.2l1.6 2.5 1.8-2.8c2.1-3.2 4-4.9 6.6-4.9 4.3 0 7.9 6 7.9 10.4 0 3.3-2 5.2-4.6 5.2-2.6 0-4.7-1.9-7.1-5.8L25.4 22l-2.3 3.9c-2.5 4.1-4.6 5.9-7.5 5.9h-4z"
          stroke="#0052FF"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (platform === 'Google') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path fill="#EA4335" d="M24 10c3.6 0 6.8 1.3 9.3 3.4l6.3-6.3C35.7 3.5 30.2 1.2 24 1.2 15.1 1.2 7.5 6.3 3.7 13.7l7.5 5.8C13 14 18 10 24 10z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
        <path fill="#FBBC05" d="M11.2 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.5-5.8C2.1 16.8 1.2 20.3 1.2 24s.9 7.2 2.5 10.3l7.5-5.8z" />
        <path fill="#34A853" d="M24 46.8c6.2 0 11.4-2 15.2-5.5l-7.4-5.7c-2.1 1.4-4.7 2.2-7.8 2.2-6 0-11-4-12.8-9.3l-7.5 5.8C7.5 41.7 15.1 46.8 24 46.8z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M30.5 8c1.1 4.1 4.2 7.2 8.3 8.1v6.2c-3.1-.1-6-.9-8.5-2.4v10.8c0 6.9-5.6 12.5-12.5 12.5S5.3 37.6 5.3 30.7c0-6.6 5.1-12 11.6-12.5v6.4c-3 .5-5.3 3.1-5.3 6.2 0 3.5 2.8 6.3 6.3 6.3s6.3-2.8 6.3-6.3V8h6.3z"
        fill="#0A0E17"
      />
      <path
        d="M28.5 10c1 3.7 3.8 6.6 7.5 7.5"
        stroke="#00F2EA"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
};

export const InstagramBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="byoxIgGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#F58529" />
        <stop offset="35%" stopColor="#DD2A7B" />
        <stop offset="70%" stopColor="#8134AF" />
        <stop offset="100%" stopColor="#515BD4" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="40" height="40" rx="11" fill="url(#byoxIgGrad)" />
    <rect x="11" y="11" width="26" height="26" rx="7" stroke="white" strokeWidth="2.8" fill="none" />
    <circle cx="24" cy="24" r="6" stroke="white" strokeWidth="2.8" fill="none" />
    <circle cx="31.5" cy="16.5" r="1.9" fill="white" />
  </svg>
);
