import React from 'react';

interface ToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  label?: string;
}

export const Toggle: React.FC<ToggleProps> = ({ enabled, onChange, label }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={() => onChange(!enabled)}
      className={`${label ? 'flex w-full rounded-lg' : 'inline-flex rounded-full'} items-center gap-2.5 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background text-left`}
    >
      <span className={`relative inline-flex h-6 w-10 px-0.5 shrink-0 items-center rounded-full border transition-colors duration-150 ease-glide ${enabled ? 'bg-indigo-600 border-indigo-400/30' : 'bg-zinc-800 border-white/10 group-hover:border-white/20'}`}>
        <span
          className={`${
            enabled ? 'translate-x-[18px]' : 'translate-x-0'
          } inline-block h-4 w-4 shrink-0 transform rounded-full bg-white shadow-sm transition-transform duration-150 ease-glide`}
        />
      </span>
      {label && <span className="text-xs font-medium text-zinc-300 group-hover:text-white transition-colors leading-snug">{label}</span>}
    </button>
  );
};