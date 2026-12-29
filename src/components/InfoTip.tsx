import React from 'react';
import { HelpCircle } from 'lucide-react';

interface InfoTipProps {
  text: string;
  className?: string;
}

/**
 * Lightweight hover tooltip for explaining Sheltered save fields in plain English.
 */
export const InfoTip: React.FC<InfoTipProps> = ({ text, className = '' }) => {
  return (
    <span className={`group relative inline-flex items-center align-middle ${className}`}>
      <HelpCircle className="w-3.5 h-3.5 text-zinc-500 hover:text-amber-400 transition-colors cursor-help" />
      <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-60 rounded-lg border border-zinc-700 bg-zinc-950/95 px-2.5 py-2 text-[11px] leading-snug text-zinc-200 shadow-2xl font-normal normal-case tracking-normal text-left">
        {text}
      </span>
    </span>
  );
};
