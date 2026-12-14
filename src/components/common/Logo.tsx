import React from 'react';
import { Activity } from 'lucide-react';

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ dark = false, compact = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
        <Activity className="h-5 w-5" strokeWidth={2.3} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-base font-bold tracking-tight ${dark ? 'text-white' : 'text-navy-900'}`}>
            MEDILINK <span className="text-teal-500">AI</span>
          </div>
          <div className={`text-[10px] font-medium tracking-wide uppercase ${dark ? 'text-navy-300' : 'text-slate-500'}`}>
            Predictive Supply Network
          </div>
        </div>
      )}
    </div>
  );
};
